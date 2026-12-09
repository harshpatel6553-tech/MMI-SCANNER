export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const upstream = await fetch('https://35.226.242.164.sslip.io/api/fno/oi-alerts', {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const json = await upstream.json();
      if (json?.success) return res.status(200).json(json);
    }
  } catch {
    // Fallback cleanly
  }

  return res.status(200).json({ success: true, alerts: [] });
}
