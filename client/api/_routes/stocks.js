import { fetchStocksFromYahooFallback } from '../_lib/stocksFallback.js';
import { fetchVmJson } from '../_lib/upstream.js';
import handleChart from './chart.js';

const fallbackAlertTimestamps = new Map();
let fallbackAlertDay = '';

function getStableAlertTimestamp(key, istDay, nowIso) {
  if (fallbackAlertDay !== istDay) {
    fallbackAlertTimestamps.clear();
    fallbackAlertDay = istDay;
  }
  let ts = fallbackAlertTimestamps.get(key);
  if (!ts) {
    ts = nowIso;
    fallbackAlertTimestamps.set(key, ts);
  }
  return ts;
}

function buildDerivedAlerts(stocks) {
  const alerts = [];
  const now = new Date();
  const nowIso = now.toISOString();
  const istDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

  for (const s of stocks) {
    if (!s || s.indexName === 'INDEX') continue;
    if (s.price <= 0 || s.dayHigh <= 0 || s.dayLow <= 0 || s.dayHigh <= s.dayLow) continue;
    if ((s.dayHigh - s.dayLow) <= 0.05 || (s.volume ?? 0) <= 0) continue;

    if (s.lastUpdated) {
      const quoteIstDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(s.lastUpdated));
      if (quoteIstDay && quoteIstDay < istDay) continue;
    }

    const rvol = s.relativeVolume ?? 0;
    const avgVol = s.averageVolume ?? 0;

    if (s.price >= s.dayHigh && (s.changePercent ?? 0) > 0.05 && (s.change ?? 0) > 0) {
      const key = `${s.symbol}_DAY_HIGH`;
      alerts.push({
        id: `fallback-${s.symbol}-DAY_HIGH`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'DAY_HIGH',
        price: s.price,
        change: s.change,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: rvol,
        details: `Cleared Day High ₹${s.dayHigh.toFixed(2)} (+${s.changePercent.toFixed(2)}%)`,
        createdAt: getStableAlertTimestamp(key, istDay, s.lastUpdated || nowIso),
      });
    } else if (s.price <= s.dayLow && (s.changePercent ?? 0) < -0.05 && (s.change ?? 0) < 0) {
      const key = `${s.symbol}_DAY_LOW`;
      alerts.push({
        id: `fallback-${s.symbol}-DAY_LOW`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'DAY_LOW',
        price: s.price,
        change: s.change,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: rvol,
        details: `Broke Day Low ₹${s.dayLow.toFixed(2)} (${s.changePercent.toFixed(2)}%)`,
        createdAt: getStableAlertTimestamp(key, istDay, s.lastUpdated || nowIso),
      });
    } else if (avgVol > 0 && rvol >= 3.5 && Math.abs(s.changePercent ?? 0) >= 1.5) {
      const key = `${s.symbol}_VOLUME_SPIKE`;
      alerts.push({
        id: `fallback-${s.symbol}-VOLUME_SPIKE`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'VOLUME_SPIKE',
        price: s.price,
        change: s.change,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: rvol,
        details: `Volume Surge: ${rvol.toFixed(1)}x institutional velocity`,
        createdAt: getStableAlertTimestamp(key, istDay, s.lastUpdated || nowIso),
      });
    }
  }
  return alerts.sort((a, b) => Math.abs(b.changePercent || 0) - Math.abs(a.changePercent || 0)).slice(0, 60);
}

export async function handleAlerts(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const json = await fetchVmJson('/api/stocks/alerts?limit=300', { timeoutMs: 2500 });
  if (json) {
    const raw = Array.isArray(json) ? json : json.data || [];
    const dedupMap = new Map();
    for (const a of raw) {
      if (!a || !a.symbol) continue;
      const key = a.alertType === 'NEWS' || a.alertType === 'FNO_OI' ? a.id : `${a.symbol}_${a.alertType}`;
      const existing = dedupMap.get(key);
      if (!existing || new Date(a.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
        dedupMap.set(key, a);
      }
    }
    const cleanAlerts = Array.from(dedupMap.values());
    return res.status(200).json({ success: true, count: cleanAlerts.length, data: cleanAlerts });
  }

  try {
    const stocks = await fetchStocksFromYahooFallback();
    const derived = buildDerivedAlerts(stocks);
    return res.status(200).json({ success: true, count: derived.length, data: derived, source: 'vercel-fallback' });
  } catch {
    return res.status(200).json({ success: true, count: 0, data: [] });
  }
}

export async function handleStockIndices(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const vmData = await fetchVmJson('/api/stocks/indices', { timeoutMs: 2500 });
  if (vmData?.success && Array.isArray(vmData.data) && vmData.data.length > 0) {
    return res.status(200).json(vmData);
  }

  const all = await fetchStocksFromYahooFallback();
  const indices = all.filter((s) => s.indexName === 'INDEX');
  return res.status(200).json({ success: true, count: indices.length, data: indices, timestamp: new Date().toISOString() });
}

export async function handleFundamentals(req, res, rawSymbol) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const sym = decodeURIComponent(String(rawSymbol || 'RELIANCE')).toUpperCase();
  const vmData = await fetchVmJson(`/api/stocks/${encodeURIComponent(sym)}/fundamentals`, { timeoutMs: 2500 });
  if (vmData) return res.status(200).json(vmData);

  try {
    const yfSym = sym.endsWith('.NS') ? sym : `${sym}.NS`;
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
  } catch {
    return res.status(200).json({ marketCap: '—', currentPrice: '—', highLow: '—', peRatio: '—', roce: '—', roe: '—', bookValue: '—', dividendYield: '—', faceValue: '—' });
  }
}

export async function handleStocks(req, res, subPath) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (subPath === 'stocks/indices') return handleStockIndices(req, res);
  if (subPath === 'stocks/alerts' || subPath === 'alerts') return handleAlerts(req, res);

  if (subPath.startsWith('stocks/chart/')) {
    const sym = decodeURIComponent(subPath.slice('stocks/chart/'.length));
    const qs = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const vmChart = await fetchVmJson(`/api/stocks/chart/${encodeURIComponent(sym)}${qs}`, { timeoutMs: 2500 });
    if (vmChart && Array.isArray(vmChart.candles) && vmChart.candles.length > 0) {
      return res.status(200).json(vmChart);
    }
    return handleChart(req, res, sym);
  }

  const fundMatch = subPath.match(/^stocks\/([^/]+)\/fundamentals$/i);
  if (fundMatch) {
    return handleFundamentals(req, res, fundMatch[1]);
  }

  // Default: GET /api/stocks
  res.setHeader('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=10');
  const query = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const vmStocks = await fetchVmJson(`/api/stocks${query}`, { timeoutMs: 3000 });
  if (vmStocks) {
    const list = Array.isArray(vmStocks) ? vmStocks : vmStocks?.data || [];
    if (list.length > 0) return res.status(200).json(vmStocks);
  }

  try {
    let stocks = await fetchStocksFromYahooFallback();
    const indexParam = String(req.query?.index || '').toUpperCase();
    if (indexParam && indexParam !== 'ALL') {
      stocks = stocks.filter((s) => s.indexName === indexParam);
    }
    const searchParam = String(req.query?.search || '').trim().toLowerCase();
    if (searchParam) {
      stocks = stocks.filter((s) => s.symbol.toLowerCase().includes(searchParam) || s.name.toLowerCase().includes(searchParam));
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
