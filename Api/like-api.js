module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  const { uid, server = 'BD', quantity = 100, custom_api_url } = req.body || {};
  if (!uid) return res.status(400).json({ ok: false, error: 'UID is required' });

  const apiUrl = custom_api_url || process.env.LIKE_API_URL;
  const apiKey = process.env.LIKE_API_KEY || '';
  if (!apiUrl) {
    return res.status(200).json({
      ok: false,
      error: 'LIKE_API_URL is not configured in Vercel environment variables.'
    });
  }
  try {
    const url = `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}uid=${encodeURIComponent(uid)}&server=${encodeURIComponent(server)}&count=${encodeURIComponent(quantity)}${apiKey ? `&key=${encodeURIComponent(apiKey)}` : ''}`;
    const r = await fetch(url);
    const text = await r.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch { parsed = { response: text }; }
    return res.status(200).json({ ok: r.ok, result: parsed });
  } catch (err) {
    return res.status(502).json({ ok: false, error: err.message });
  }
};
