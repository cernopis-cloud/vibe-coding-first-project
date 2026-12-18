// @supabase/supabase-js 2.120.1, browser bundle in vendor/supabase-js.
const coffeeApi = (() => {
  const db = window.supabase.createClient(
    'https://avrfmaxuepzlqebdaylj.supabase.co',
    'sb_publishable_c7AM-EP1hJw66DCkN2fkgA_cPdlxFki',
    {
      auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true},
      global: {
        fetch: (url, options) => fetch(url, {
          ...options, signal: options?.signal ?? AbortSignal.timeout(15000)
        })
      }
    }
  );

  async function catalog() {
    const {data, error} = await db.from('products')
      .select('id,name,category,size,price')
      .eq('is_available', true).order('sort_order')
      .abortSignal(AbortSignal.timeout(10000));
    if (error) throw error;
    return data;
  }

  // Bind this request to the session that initiated it, even if another tab signs in.
  async function authenticated(query, userId) {
    const {data: {session}, error} = await db.auth.getSession();
    if (error) throw error;
    if (!session || session.user.id !== userId || session.user.is_anonymous) {
      throw new Error('Session changed', {cause: 401});
    }
    const result = await query.setHeader('Authorization', 'Bearer ' + session.access_token)
      .abortSignal(AbortSignal.timeout(15000));
    if (result.status === 401) throw new Error('Session expired', {cause: 401});
    if (result.error) throw result.error;
    return result.data;
  }

  function history(userId, offset, limit) {
    // Migration 002 enforces ownership on both relations and restricts readable columns.
    return authenticated(db.from('orders')
      .select('id,created_at,total_amount,order_items(product_id,quantity,unit_price,line_total)')
      .order('created_at', {ascending: false}).order('id')
      .range(offset, offset + limit - 1), userId);
  }

  async function order(request, userId) {
    const data = await authenticated(db.rpc('create_demo_order', request), userId);
    if (!isUuid(data?.order_id)
        || !Number.isSafeInteger(data.total_amount) || data.total_amount <= 0) {
      throw new Error('Invalid order response');
    }
    return data;
  }

  return {catalog, order, history, auth: db.auth};
})();

function isUuid(value) {
  return typeof value === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
