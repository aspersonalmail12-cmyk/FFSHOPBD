module.exports = async (req, res) => {
  const { uid, server = 'BD' } = req.query;
  if (!uid) return res.status(400).json({ ok: false, error: 'UID is required' });

  const upstream = process.env.NAMECHECK_API_URL;
  if (!upstream) {
    return res.status(200).json({
      ok: true,
      uid,
      region: server,
      nickname: `Player_${uid.slice(-4)}`,
      level: 'N/A',
      note: 'Set NAMECHECK_API_URL in Vercel env to connect your live Free Fire Namecheck API.'
    });
  }
  try {
    const url = `${upstream}${upstream.includes('?') ? '&' : '?'}uid=${encodeURIComponent(uid)}&server=${encodeURIComponent(server)}`;
    const r = await fetch(url);
    const data = await r.json();
    return res.status(200).json({
      ok: true,
      uid,
      region: data.region || server,
      nickname: data.nickname || data.name || data.player_name || 'Unknown',
      level: data.level || 'N/A',
      raw: data
    });
  } catch (err) {
    return res.status(502).json({ ok: false, error: 'Namecheck upstream failed: ' + err.message });
  }
};
