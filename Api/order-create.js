module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  const { package_id, uid, server = 'BD', payment_method = 'manual_bkash', trx_id = '', note = '', user_id = null } = req.body || {};
  if (!package_id || !uid) return res.status(400).json({ ok: false, error: 'package_id and uid are required' });

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ ok: false, error: 'Supabase environment variables missing on Vercel.' });
  }

  try {
    // 1. Fetch package from Supabase
    const pkgRes = await fetch(`${supabaseUrl}/rest/v1/packages?id=eq.${encodeURIComponent(package_id)}&select=*`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }
    });
    const pkgs = await pkgRes.json();
    const pkg = pkgs && pkgs[0];
    if (!pkg) return res.status(404).json({ ok: false, error: 'Package not found' });

    // 2. Insert order into Supabase
    const orderPayload = {
      user_id,
      package_id: pkg.id,
      package_name: pkg.name,
      system_type: pkg.system_type,
      target_uid: uid,
      server,
      price: pkg.price,
      payment_method,
      trx_id,
      note,
      status: 'pending'
    };

    const insRes = await fetch(`${supabaseUrl}/rest/v1/orders`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(orderPayload)
    });
    const inserted = await insRes.json();
    const order = inserted && inserted[0];
    if (!insRes.ok || !order) {
      return res.status(500).json({ ok: false, error: 'Failed to save order', detail: inserted });
    }

    // 3. Optional auto-trigger Like API when system_type === 'like' and LIKE_API_URL is set
    let like_triggered = false;
    const likeUrl = pkg.custom_api_url || process.env.LIKE_API_URL;
    if (pkg.system_type === 'like' && likeUrl) {
      like_triggered = true;
      // You can call likeUrl here directly after NagorikPay payment confirmation is enabled.
    }

    return res.status(200).json({
      ok: true,
      order_id: order.id,
      status: order.status,
      system_type: pkg.system_type,
      like_triggered,
      payment_note: payment_method === 'nagorikpay' ? 'NagorikPay integration hook ready to enable.' : 'Manual TrxID recorded.'
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
