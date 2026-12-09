export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const query = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const upstream = await fetch(`https://35.226.242.164.sslip.io/api/fno/option-candles${query}`, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const json = await upstream.json();
      return res.status(200).json(json);
    }
  } catch {
    // Fallback cleanly so client chart uses underlying synthetic candle fallback immediately
  }

  return res.status(200).json({ success: true, candles: [] });
}
