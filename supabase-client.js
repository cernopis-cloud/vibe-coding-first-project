// @supabase/supabase-js 2.120.1, browser bundle in vendor/supabase-js.
const coffeeApi = (() => {
  const db = window.supabase.createClient(
    'https://avrfmaxuepzlqebdaylj.supabase.co',
    'sb_publishable_c7AM-EP1hJw66DCkN2fkgA_cPdlxFki',
    {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}}
  );

  async function catalog() {
    const {data, error} = await db.from('products')
      .select('id,name,category,size,price')
      .eq('is_available', true).order('sort_order')
      .abortSignal(AbortSignal.timeout(10000));
    if (error) throw error;
    return data;
  }

  async function order(request) {
    const {data, error} = await db.rpc('create_demo_order', request)
      .abortSignal(AbortSignal.timeout(15000));
    if (error) throw error;
    if (!isUuid(data?.order_id)
        || !Number.isSafeInteger(data.total_amount) || data.total_amount <= 0) {
      throw new Error('Invalid order response');
    }
    return data;
  }

  return {catalog, order};
})();

function isUuid(value) {
  return typeof value === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
