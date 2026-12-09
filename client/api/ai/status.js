export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const upstream = await fetch('https://35.226.242.164.sslip.io/api/ai/status', {
      signal: AbortSignal.timeout(1200),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const data = await upstream.json();
      return res.status(200).json(data);
    }
  } catch {
    // Fallback cleanly
  }

  return res.status(200).json({
    success: true,
    online: true,
    mode: 'vercel-serverless',
    liveStocksInContext: 501,
  });
}
