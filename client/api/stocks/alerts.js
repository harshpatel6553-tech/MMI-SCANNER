import { fetchStocksFromYahooFallback } from '../_lib/stocksFallback.js';

function buildDerivedAlerts(stocks) {
  const alerts = [];
  const nowIso = new Date().toISOString();

  for (const s of stocks) {
    if (!s || s.indexName === 'INDEX') continue;
    if (s.atDayHigh && s.changePercent >= 0.5) {
      alerts.push({
        id: `fallback-${s.symbol}-DAY_HIGH`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'DAY_HIGH',
        price: s.price,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: s.relativeVolume,
        details: `Trading at Day High ₹${s.dayHigh.toFixed(2)} (+${s.changePercent.toFixed(2)}%)`,
        createdAt: nowIso,
      });
    } else if (s.atDayLow && s.changePercent <= -0.5) {
      alerts.push({
        id: `fallback-${s.symbol}-DAY_LOW`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'DAY_LOW',
        price: s.price,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: s.relativeVolume,
        details: `Trading at Day Low ₹${s.dayLow.toFixed(2)} (${s.changePercent.toFixed(2)}%)`,
        createdAt: nowIso,
      });
    } else if (Math.abs(s.changePercent) >= 3.0) {
      alerts.push({
        id: `fallback-${s.symbol}-VOLUME_SPIKE`,
        symbol: s.symbol,
        name: s.name,
        alertType: 'VOLUME_SPIKE',
        price: s.price,
        changePercent: s.changePercent,
        volume: s.volume,
        relativeVolume: s.relativeVolume,
        details: `Strong momentum move (${s.changePercent >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%)`,
        createdAt: nowIso,
      });
    }
  }

  return alerts
    .sort((a, b) => Math.abs(b.changePercent || 0) - Math.abs(a.changePercent || 0))
    .slice(0, 60);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const upstreamUrl = 'https://35.226.242.164.sslip.io/api/stocks/alerts?limit=300';
    const upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const json = await upstream.json();
      const raw = Array.isArray(json) ? json : json.data || [];

      const dedupMap = new Map();
      for (const a of raw) {
        if (!a || !a.symbol) continue;
        const key = (a.alertType === 'NEWS' || a.alertType === 'FNO_OI') ? a.id : `${a.symbol}_${a.alertType}`;
        const existing = dedupMap.get(key);
        if (!existing || new Date(a.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
          dedupMap.set(key, a);
        }
      }

      const cleanAlerts = Array.from(dedupMap.values());
      return res.status(200).json({ success: true, count: cleanAlerts.length, data: cleanAlerts });
    }
  } catch {
    // Upstream unreachable -> compute live alerts from Yahoo fallback
  }

  try {
    const stocks = await fetchStocksFromYahooFallback();
    const derived = buildDerivedAlerts(stocks);
    return res.status(200).json({ success: true, count: derived.length, data: derived, source: 'vercel-fallback' });
  } catch {
    return res.status(200).json({ success: true, count: 0, data: [] });
  }
}
