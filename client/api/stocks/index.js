import { fetchStocksFromYahooFallback } from '../_lib/stocksFallback.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=10');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // 1. Try primary GCP VM backend with fast 1.5s fail-over
  try {
    const query = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const upstreamUrl = `https://35.226.242.164.sslip.io/api/stocks${query}`;
    const upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const data = await upstream.json();
      const list = Array.isArray(data) ? data : data?.data || [];
      if (list.length > 0) {
        return res.status(200).json(data);
      }
    }
  } catch {
    // Primary VM offline/timed out -> use live Yahoo Spark serverless fallback
  }

  // 2. Live Yahoo Finance Spark serverless fallback (501 NSE stocks + indices in ~450ms)
  try {
    let stocks = await fetchStocksFromYahooFallback();

    const indexParam = String(req.query?.index || '').toUpperCase();
    if (indexParam && indexParam !== 'ALL') {
      stocks = stocks.filter((s) => s.indexName === indexParam);
    }

    const searchParam = String(req.query?.search || '').trim().toLowerCase();
    if (searchParam) {
      stocks = stocks.filter(
        (s) => s.symbol.toLowerCase().includes(searchParam) || s.name.toLowerCase().includes(searchParam)
      );
    }

    return res.status(200).json({
      success: true,
      count: stocks.length,
      data: stocks,
      source: 'vercel-yahoo-fallback',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message || 'Failed to fetch stocks' });
  }
}
