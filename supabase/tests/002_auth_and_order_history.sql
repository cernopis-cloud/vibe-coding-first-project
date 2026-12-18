-- Run the whole file as postgres in an isolated test project after 001 and 002.
-- Requires two permanent test accounts and an available latte. No real login or JWT issuance.
-- Each client query runs under its actual database role with simulated PostgREST claims.
BEGIN;
DO $test$
DECLARE
  users uuid[];
  request uuid := gen_random_uuid();
  legacy uuid := gen_random_uuid();
  ids uuid[] := '{}';
  cart jsonb := '[{"product_id":"latte","quantity":2}]';
  result jsonb;
  price integer;
  i integer;
BEGIN
  SELECT array_agg(id) INTO users FROM (
    SELECT id FROM auth.users WHERE NOT is_anonymous ORDER BY id LIMIT 2
  ) t;
  IF cardinality(users) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'Two permanent test accounts required';
  END IF;
  SELECT p.price INTO STRICT price FROM public.products p WHERE id = 'latte' AND is_available;
  INSERT INTO public.orders (id, request_id, request_items, total_amount)
    VALUES (legacy, request, '{"latte":1}', price);
  INSERT INTO public.order_items (order_id, product_id, quantity, unit_price)
    VALUES (legacy, 'latte', 1, price);

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  SET LOCAL ROLE anon;
  IF has_any_column_privilege(current_user, 'public.orders', 'SELECT')
    OR has_any_column_privilege(current_user, 'public.order_items', 'SELECT')
    OR has_function_privilege(current_user, 'public.create_demo_order(uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Guest access permitted';
  END IF;
  BEGIN
    PERFORM public.create_demo_order(request, cart);
    RAISE EXCEPTION 'Guest checkout succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  SET LOCAL ROLE authenticated;
  -- Test the function guard separately from EXECUTE grants.
  FOR i IN 1..2 LOOP
    PERFORM set_config('request.jwt.claims', CASE WHEN i = 1 THEN '{"role":"authenticated"}'
      ELSE jsonb_build_object('role','authenticated','sub',users[1],'is_anonymous',true)::text END, true);
    BEGIN
      PERFORM public.create_demo_order(request, cart);
      RAISE EXCEPTION 'Missing UID or anonymous sign-in accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  IF has_any_column_privilege(current_user, 'public.orders', 'INSERT,UPDATE')
    OR has_any_column_privilege(current_user, 'public.order_items', 'INSERT,UPDATE')
    OR has_table_privilege(current_user, 'public.orders', 'DELETE,TRUNCATE')
    OR has_table_privilege(current_user, 'public.order_items', 'DELETE,TRUNCATE')
    OR has_column_privilege(current_user, 'public.orders', 'request_items', 'SELECT')
    OR has_column_privilege(current_user, 'public.orders', 'request_id', 'SELECT') THEN
    RAISE EXCEPTION 'Unexpected client privileges';
  END IF;

  FOR i IN 1..2 LOOP
    PERFORM set_config('request.jwt.claims', jsonb_build_object(
      'role','authenticated','sub',users[i],'is_anonymous',false)::text, true);
    result := public.create_demo_order(request, cart);
    ids[i] := (result->>'order_id')::uuid;
    IF ids[i] IS NULL OR (result->>'total_amount')::bigint IS DISTINCT FROM 2 * price
      OR public.create_demo_order(request, cart) IS DISTINCT FROM result THEN
      RAISE EXCEPTION 'Incorrect total or non-idempotent retry for account %', i;
    END IF;
    BEGIN
      PERFORM public.create_demo_order(request, '[{"product_id":"latte","quantity":1}]');
      RAISE EXCEPTION 'Changed retry accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
  END LOOP;
  IF ids[1] = ids[2] THEN RAISE EXCEPTION 'Shared order across accounts'; END IF;

  FOR i IN 1..2 LOOP
    PERFORM set_config('request.jwt.claims', jsonb_build_object(
      'role','authenticated','sub',users[i],'is_anonymous',false)::text, true);
    IF NOT EXISTS (SELECT FROM public.orders WHERE id = ids[i] AND total_amount = 2 * price)
      OR NOT EXISTS (SELECT FROM public.order_items WHERE order_id = ids[i]
                     AND product_id = 'latte' AND quantity = 2 AND unit_price = price AND line_total = 2 * price)
      OR EXISTS (SELECT FROM public.orders WHERE id IN (legacy, ids[3-i]))
      OR EXISTS (SELECT FROM public.order_items WHERE order_id IN (legacy, ids[3-i])) THEN
      RAISE EXCEPTION 'History isolation failed for account %', i;
    END IF;
  END LOOP;
  RESET ROLE;

  IF (SELECT count(*) FROM public.orders WHERE request_id = request) <> 3 THEN
    RAISE EXCEPTION 'Unexpected number of orders including the legacy fixture';
  END IF;
END;
$test$;
ROLLBACK;
