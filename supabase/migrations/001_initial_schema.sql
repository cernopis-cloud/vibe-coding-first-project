-- COFFEE HOUSE. Initial migration, already applied in the configured project.
BEGIN;

CREATE ROLE coffee_order_writer NOLOGIN NOINHERIT;
GRANT coffee_order_writer TO postgres;
GRANT USAGE ON SCHEMA public TO coffee_order_writer;

CREATE TABLE public.products (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,50}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  category text NOT NULL CHECK (category IN ('coffee', 'cold', 'bakery')),
  size text NOT NULL CHECK (char_length(size) BETWEEN 1 AND 30),
  price integer NOT NULL CHECK (price BETWEEN 1 AND 100000),
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL UNIQUE CHECK (sort_order > 0)
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  request_items jsonb NOT NULL CHECK (jsonb_typeof(request_items) = 'object'),
  total_amount bigint NOT NULL CHECK (total_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.order_items (
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  unit_price integer NOT NULL CHECK (unit_price BETWEEN 1 AND 100000),
  line_total bigint GENERATED ALWAYS AS (quantity::bigint * unit_price) STORED,
  PRIMARY KEY (order_id, product_id)
);

CREATE INDEX order_items_product_id_idx ON public.order_items(product_id);
CREATE INDEX orders_created_at_idx ON public.orders(created_at DESC);

INSERT INTO public.products (id, name, category, size, price, sort_order) VALUES
  ('espresso', 'Эспрессо', 'coffee', '40 мл', 180, 1),
  ('filter', 'Фильтр-кофе', 'coffee', '250 мл', 220, 2),
  ('cappuccino', 'Капучино', 'coffee', '250 мл', 270, 3),
  ('latte', 'Латте', 'coffee', '350 мл', 310, 4),
  ('flat-white', 'Флэт уайт', 'coffee', '200 мл', 290, 5),
  ('iced-latte', 'Айс-латте', 'cold', '350 мл', 330, 6),
  ('cold-brew', 'Колд брю', 'cold', '300 мл', 280, 7),
  ('tonic', 'Эспрессо-тоник', 'cold', '350 мл', 350, 8),
  ('bumble', 'Бамбл', 'cold', '350 мл', 370, 9),
  ('lemonade', 'Ягодный лимонад', 'cold', '400 мл', 290, 10),
  ('croissant', 'Круассан', 'bakery', '80 г', 190, 11),
  ('almond', 'Миндальный круассан', 'bakery', '120 г', 290, 12),
  ('cinnamon', 'Улитка с корицей', 'bakery', '110 г', 230, 13),
  ('brioche', 'Бриошь с вишней', 'bakery', '100 г', 250, 14),
  ('muffin', 'Шоколадный маффин', 'bakery', '90 г', 210, 15);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.products, public.orders, public.order_items
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;

CREATE POLICY products_read_available ON public.products
  FOR SELECT TO anon, authenticated USING (is_available = true);

GRANT SELECT (id, price, is_available) ON public.products TO coffee_order_writer;
GRANT SELECT (id, request_id, request_items, total_amount)
  ON public.orders TO coffee_order_writer;
GRANT INSERT ON public.orders, public.order_items TO coffee_order_writer;

CREATE POLICY writer_read_products ON public.products
  FOR SELECT TO coffee_order_writer USING (is_available = true);
CREATE POLICY writer_read_orders ON public.orders
  FOR SELECT TO coffee_order_writer USING (true);
CREATE POLICY writer_insert_orders ON public.orders
  FOR INSERT TO coffee_order_writer WITH CHECK (total_amount > 0);
CREATE POLICY writer_insert_order_items ON public.order_items
  FOR INSERT TO coffee_order_writer
  WITH CHECK (quantity BETWEEN 1 AND 99 AND unit_price BETWEEN 1 AND 100000);

CREATE FUNCTION public.create_demo_order(p_request_id uuid, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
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
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );
  SELECT o.id, o.total_amount, o.request_items
    INTO v_order_id, v_total, v_existing_items
    FROM public.orders AS o WHERE o.request_id = p_request_id;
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
  INSERT INTO public.orders (id, request_id, request_items, total_amount)
    VALUES (v_order_id, p_request_id, v_request_items, v_total);
  INSERT INTO public.order_items (order_id, product_id, quantity, unit_price)
    SELECT v_order_id, line ->> 'product_id', (line ->> 'quantity')::integer,
      (line ->> 'unit_price')::integer
    FROM jsonb_array_elements(v_lines) AS saved(line);

  RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_total);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_demo_order(uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT CREATE ON SCHEMA public TO coffee_order_writer;
ALTER FUNCTION public.create_demo_order(uuid, jsonb) OWNER TO coffee_order_writer;
REVOKE CREATE ON SCHEMA public FROM coffee_order_writer;

DO $check$
BEGIN
  IF has_function_privilege('anon', 'public.create_demo_order(uuid,jsonb)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.create_demo_order(uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Public RPC access must remain disabled';
  END IF;
  IF has_table_privilege('anon', 'public.orders', 'SELECT,INSERT,UPDATE,DELETE')
    OR has_table_privilege('anon', 'public.order_items', 'SELECT,INSERT,UPDATE,DELETE')
    OR has_table_privilege('authenticated', 'public.orders', 'SELECT,INSERT,UPDATE,DELETE')
    OR has_table_privilege('authenticated', 'public.order_items', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Unexpected access to order tables';
  END IF;
END;
$check$;

NOTIFY pgrst, 'reload schema';
COMMIT;
