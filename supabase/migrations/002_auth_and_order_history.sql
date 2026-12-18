-- Run once as postgres after 001. No owner is inferred for historical rows.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.orders
  ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  DROP CONSTRAINT orders_request_id_key,
  ADD CONSTRAINT orders_user_request_key UNIQUE (user_id, request_id);

CREATE INDEX orders_user_history_idx ON public.orders (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Grant only the fields needed for history. No client writes or access to retry data.
REVOKE ALL ON public.orders, public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, created_at, total_amount) ON public.orders TO authenticated;
GRANT SELECT (order_id, product_id, quantity, unit_price, line_total)
  ON public.order_items TO authenticated;

-- Supabase anonymous sign-ins also use the authenticated database role.
CREATE POLICY orders_read_own ON public.orders FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid())
    AND NOT coalesce((SELECT auth.jwt() ->> 'is_anonymous')::boolean, false));

-- The parent query is itself filtered by orders_read_own.
CREATE POLICY order_items_read_own ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id));

GRANT USAGE ON SCHEMA auth TO coffee_order_writer;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.jwt() TO coffee_order_writer;
GRANT SELECT (user_id) ON public.orders TO coffee_order_writer;
REVOKE INSERT ON public.orders, public.order_items FROM coffee_order_writer;
GRANT INSERT (id, user_id, request_id, request_items, total_amount)
  ON public.orders TO coffee_order_writer;
GRANT INSERT (order_id, product_id, quantity, unit_price)
  ON public.order_items TO coffee_order_writer;

ALTER POLICY writer_read_orders ON public.orders
  USING (user_id = (SELECT auth.uid()));
ALTER POLICY writer_insert_orders ON public.orders
  WITH CHECK (user_id = (SELECT auth.uid()) AND total_amount > 0);
ALTER POLICY writer_insert_order_items ON public.order_items
  WITH CHECK (quantity BETWEEN 1 AND 99 AND unit_price BETWEEN 1 AND 100000
    AND EXISTS (SELECT 1 FROM public.orders o
                WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid())));

-- 001 transferred ownership to this NOLOGIN role. Replace in place and keep the API signature.
GRANT CREATE ON SCHEMA public TO coffee_order_writer;
SET LOCAL ROLE coffee_order_writer;
CREATE OR REPLACE FUNCTION public.create_demo_order(p_request_id uuid, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_item jsonb;
  v_product_id text;
  v_quantity integer;
  v_request_items jsonb := '{}'::jsonb;
  v_existing_items jsonb;
  v_lines jsonb;
  v_total bigint;
  v_found integer;
BEGIN
  IF v_user_id IS NULL OR coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'Invalid request ID' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid cart format' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 15 THEN
    RAISE EXCEPTION 'Invalid cart size' USING ERRCODE = '22023';
  END IF;
  IF octet_length(p_items::text) > 8192 THEN
    RAISE EXCEPTION 'Cart payload too large' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Invalid cart item' USING ERRCODE = '22023';
    END IF;
    IF (v_item - 'product_id' - 'quantity') <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Unexpected item fields' USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(v_item -> 'product_id') IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION 'Invalid product ID' USING ERRCODE = '22023';
    END IF;
    v_product_id := v_item ->> 'product_id';
    IF v_product_id !~ '^[a-z0-9-]{1,50}$' THEN
      RAISE EXCEPTION 'Invalid product ID' USING ERRCODE = '22023';
    END IF;
    IF v_request_items ? v_product_id THEN
      RAISE EXCEPTION 'Duplicate product' USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(v_item -> 'quantity') IS DISTINCT FROM 'number'
       OR (v_item ->> 'quantity') !~ '^[1-9][0-9]?$' THEN
      RAISE EXCEPTION 'Invalid quantity' USING ERRCODE = '22023';
    END IF;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_request_items := v_request_items || jsonb_build_object(v_product_id, v_quantity);
  END LOOP;

  -- Serialize retries before checking historical prices or availability.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_request_id::text, 0)
  );
  SELECT o.id, o.total_amount, o.request_items
    INTO v_order_id, v_total, v_existing_items
    FROM public.orders AS o WHERE o.user_id = v_user_id AND o.request_id = p_request_id;
  IF FOUND THEN
    IF v_existing_items IS DISTINCT FROM v_request_items THEN
      RAISE EXCEPTION 'Request ID already used for another cart' USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_total);
  END IF;

  SELECT count(*)::integer, sum(requested.value::integer * p.price),
    jsonb_agg(jsonb_build_object(
      'product_id', p.id, 'quantity', requested.value::integer, 'unit_price', p.price
    ))
    INTO v_found, v_total, v_lines
    FROM jsonb_each_text(v_request_items) AS requested
    JOIN public.products AS p ON p.id = requested.key
    WHERE p.is_available = true;

  IF v_found <> jsonb_array_length(p_items) OR v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'One or more products are unavailable' USING ERRCODE = '22023';
  END IF;

  v_order_id := gen_random_uuid();
  INSERT INTO public.orders (id, user_id, request_id, request_items, total_amount)
    VALUES (v_order_id, v_user_id, p_request_id, v_request_items, v_total);
  INSERT INTO public.order_items (order_id, product_id, quantity, unit_price)
    SELECT v_order_id, line ->> 'product_id', (line ->> 'quantity')::integer,
      (line ->> 'unit_price')::integer
    FROM jsonb_array_elements(v_lines) AS saved(line);

  RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_total);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_demo_order(uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_demo_order(uuid, jsonb) TO authenticated;
RESET ROLE;
REVOKE CREATE ON SCHEMA public FROM coffee_order_writer;

-- Fail closed if inherited privileges or a different installation of 001 defeat the grants.
DO $check$
DECLARE
  client name;
  relation regclass;
BEGIN
  IF has_function_privilege('anon', 'public.create_demo_order(uuid,jsonb)', 'EXECUTE')
    OR NOT has_function_privilege('authenticated', 'public.create_demo_order(uuid,jsonb)', 'EXECUTE')
    OR NOT has_schema_privilege('coffee_order_writer', 'auth', 'USAGE')
    OR NOT has_function_privilege('coffee_order_writer', 'auth.uid()', 'EXECUTE')
    OR NOT has_function_privilege('coffee_order_writer', 'auth.jwt()', 'EXECUTE')
    OR has_schema_privilege('coffee_order_writer', 'public', 'CREATE')
    OR EXISTS (SELECT FROM pg_roles WHERE rolname = 'coffee_order_writer'
               AND (rolcanlogin OR rolbypassrls OR rolsuper)) THEN
    RAISE EXCEPTION 'Unexpected RPC or writer privileges';
  END IF;

  FOREACH client IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH relation IN ARRAY ARRAY['public.orders'::regclass, 'public.order_items'::regclass] LOOP
      IF has_any_column_privilege(client, relation, 'INSERT,UPDATE')
        OR has_table_privilege(client, relation, 'DELETE,TRUNCATE')
        OR (client = 'anon' AND has_any_column_privilege(client, relation, 'SELECT'))
        OR pg_has_role(client, 'coffee_order_writer', 'MEMBER') THEN
        RAISE EXCEPTION 'Unexpected privileges for % on %', client, relation;
      END IF;
    END LOOP;
  END LOOP;
END;
$check$;

NOTIFY pgrst, 'reload schema';
COMMIT;
