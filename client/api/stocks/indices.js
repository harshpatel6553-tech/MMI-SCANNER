import { fetchStocksFromYahooFallback } from '../_lib/stocksFallback.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const upstreamUrl = 'https://35.226.242.164.sslip.io/api/stocks/indices';
    const upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const json = await upstream.json();
      if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
        return res.status(200).json(json);
      }
    }
  } catch {
    // Fallback below
  }

  try {
    const all = await fetchStocksFromYahooFallback();
    const indices = all.filter((s) => s.indexName === 'INDEX');
    return res.status(200).json({
      success: true,
      count: indices.length,
      data: indices,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || 'Failed to fetch indices' });
  }
}
