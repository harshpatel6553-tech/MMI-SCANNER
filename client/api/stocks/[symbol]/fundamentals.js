export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const rawSymbol = String(req.query?.symbol || '').toUpperCase() || 'RELIANCE';

  try {
    const upstream = await fetch(`https://35.226.242.164.sslip.io/api/stocks/${encodeURIComponent(rawSymbol)}/fundamentals`, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const json = await upstream.json();
      return res.status(200).json(json);
    }
  } catch {
    // Fallback to Yahoo Chart metadata
  }

  try {
    const yfSym = rawSymbol.endsWith('.NS') ? rawSymbol : `${rawSymbol}.NS`;
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yfSym)}?interval=1d&range=1y`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4000),
    });
    const j = await r.json();
    const meta = j?.chart?.result?.[0]?.meta || {};
    const price = meta.regularMarketPrice ? `₹${Number(meta.regularMarketPrice).toFixed(2)}` : '—';
    const high52 = meta.fiftyTwoWeekHigh ? Number(meta.fiftyTwoWeekHigh).toFixed(2) : '—';
    const low52 = meta.fiftyTwoWeekLow ? Number(meta.fiftyTwoWeekLow).toFixed(2) : '—';
    return res.status(200).json({
      marketCap: 'NSE Cash',
      currentPrice: price,
      highLow: `₹${high52} / ₹${low52}`,
      peRatio: '—',
      roce: '—',
      roe: '—',
      bookValue: '—',
      dividendYield: '—',
      faceValue: '₹10',
    });
  } catch (err) {
    return res.status(200).json({
      marketCap: '—',
      currentPrice: '—',
      highLow: '—',
      peRatio: '—',
      roce: '—',
      roe: '—',
      bookValue: '—',
      dividendYield: '—',
      faceValue: '—',
    });
  }
}
