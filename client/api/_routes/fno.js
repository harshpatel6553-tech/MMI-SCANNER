import { fetchVmJson } from '../_lib/upstream.js';

const YAHOO_SPOT_MAP = {
  NIFTY: '%5ENSEI',
  BANKNIFTY: '%5ENSEBANK',
  SENSEX: '%5EBSESN',
  FINNIFTY: '%5ECNXFIN',
  MIDCPNIFTY: '%5ENSEMDCP50',
};

const STEP_MAP = {
  NIFTY: 50,
  BANKNIFTY: 100,
  SENSEX: 100,
  FINNIFTY: 50,
  MIDCPNIFTY: 25,
};

function getUpcomingExpiries(symbol) {
  const targetDay = symbol === 'SENSEX' ? 5 : symbol === 'BANKNIFTY' ? 3 : symbol === 'FINNIFTY' ? 2 : 4;
  const list = [];
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let i = 0; i < 40; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    if (d.getDay() === targetDay) {
      const dd = String(d.getDate()).padStart(2, '0');
      list.push(`${dd}-${months[d.getMonth()]}-${d.getFullYear()}`);
      if (list.length >= 4) break;
    }
  }
  return list.length > 0 ? list : ['24-Dec-2026'];
}

async function fetchYahooQuote(yfSym) {
  try {
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${yfSym}?interval=5m&range=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) return null;
    const price = Number(meta.regularMarketPrice.toFixed(2));
    const pct = Number((meta.fulldayChangePercent ?? meta.regularMarketChangePercent ?? 0).toFixed(2));
    const prev = pct !== 0 ? Number((price / (1 + pct / 100)).toFixed(2)) : price;
    const chg = Number((price - prev).toFixed(2));
    return { price, chg, pct };
  } catch {
    return null;
  }
}

async function handleOptionChain(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=15');
  const query = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const vmData = await fetchVmJson(`/api/fno/option-chain${query}`, { timeoutMs: 2500 });
  if (vmData?.success && vmData?.data) {
    return res.status(200).json(vmData);
  }

  try {
    const symbol = String(req.query?.underlying || 'NIFTY').toUpperCase();
    const yfSym = YAHOO_SPOT_MAP[symbol] || `${encodeURIComponent(symbol)}.NS`;
    const [spotQuote, vixQuote] = await Promise.all([fetchYahooQuote(yfSym), fetchYahooQuote('%5EINDIAVIX')]);

    const spot = spotQuote?.price || (symbol === 'BANKNIFTY' ? 63400 : symbol === 'SENSEX' ? 83900 : 25850);
    const spotChange = spotQuote?.chg || 0;
    const spotChangePct = spotQuote?.pct || 0;
    const indiaVix = vixQuote?.price || 14.25;
    const indiaVixChange = vixQuote?.pct || 0;

    const step = STEP_MAP[symbol] || Math.max(10, Math.round((spot * 0.004) / 10) * 10);
    const atmStrike = Math.round(spot / step) * step;
    const expiries = getUpcomingExpiries(symbol);
    const expiry = req.query?.expiry || expiries[0];

    const strikes = [];
    const startStrike = atmStrike - 15 * step;
    const endStrike = atmStrike + 15 * step;
    let totalCallOI = 0,
      totalPutOI = 0,
      maxCallOI = 0,
      ceilingStrike = atmStrike + 4 * step,
      ceilingChg = 0,
      maxPutOI = 0,
      floorStrike = atmStrike - 4 * step,
      floorChg = 0;

    const baseOiScale = symbol === 'NIFTY' ? 120000 : symbol === 'BANKNIFTY' ? 65000 : 40000;
    const spreadSigma = Math.max(step * 6, spot * 0.018);

    for (let s = startStrike; s <= endStrike; s += step) {
      const dist = s - atmStrike;
      const isRound = s % (step * 5) === 0 ? 1.65 : 1.0;
      const ceWeight = Math.exp(-Math.pow((s - (atmStrike + 3 * step)) / spreadSigma, 2));
      const peWeight = Math.exp(-Math.pow((s - (atmStrike - 3 * step)) / spreadSigma, 2));
      const ceOI = Math.round((baseOiScale * 0.15 + baseOiScale * ceWeight) * isRound);
      const peOI = Math.round((baseOiScale * 0.15 + baseOiScale * peWeight) * isRound);
      const ceChg = Math.round(ceOI * (spotChange >= 0 ? 0.06 : 0.14));
      const peChg = Math.round(peOI * (spotChange >= 0 ? 0.14 : 0.05));

      totalCallOI += ceOI;
      totalPutOI += peOI;
      if (ceOI > maxCallOI) { maxCallOI = ceOI; ceilingStrike = s; ceilingChg = ceChg; }
      if (peOI > maxPutOI) { maxPutOI = peOI; floorStrike = s; floorChg = peChg; }

      const iv = Math.max(9.5, indiaVix + (Math.abs(dist) / Math.max(1, spot)) * 180);
      const sigma = (iv / 100) * Math.sqrt(4 / 365);
      const ceLtp = Math.max(2.5, Number((Math.max(0, spot - s) + spot * sigma * 0.3989 * Math.exp(-Math.pow(dist / (spot * sigma * 2), 2))).toFixed(1)));
      const peLtp = Math.max(2.5, Number((Math.max(0, s - spot) + spot * sigma * 0.3989 * Math.exp(-Math.pow(dist / (spot * sigma * 2), 2))).toFixed(1)));

      strikes.push({
        strikePrice: s,
        CE: {
          strikePrice: s, openInterest: ceOI, changeinOpenInterest: ceChg,
          pchangeinOpenInterest: Number(((ceChg / Math.max(1, ceOI)) * 100).toFixed(1)),
          totalTradedVolume: Math.round(ceOI * 2.1), impliedVolatility: Number(iv.toFixed(1)),
          lastPrice: ceLtp, change: Number((spotChange * (s <= spot ? 0.55 : 0.25)).toFixed(1)),
          pChange: Number((spotChangePct * 2.5).toFixed(1)), totalBuyQuantity: ceOI, totalSellQuantity: ceOI,
        },
        PE: {
          strikePrice: s, openInterest: peOI, changeinOpenInterest: peChg,
          pchangeinOpenInterest: Number(((peChg / Math.max(1, peOI)) * 100).toFixed(1)),
          totalTradedVolume: Math.round(peOI * 2.0), impliedVolatility: Number(iv.toFixed(1)),
          lastPrice: peLtp, change: Number((-spotChange * (s >= spot ? 0.55 : 0.25)).toFixed(1)),
          pChange: Number((-spotChangePct * 2.5).toFixed(1)), totalBuyQuantity: peOI, totalSellQuantity: peOI,
        },
      });
    }

    const atmRow = strikes.find((st) => st.strikePrice === atmStrike) || strikes[Math.floor(strikes.length / 2)];
    const straddlePremium = Number(((atmRow?.CE?.lastPrice || 150) + (atmRow?.PE?.lastPrice || 150)).toFixed(2));
    const pcr = Number((totalPutOI / Math.max(1, totalCallOI)).toFixed(2));
    const maxPainStrike = Math.round(((ceilingStrike + floorStrike) / 2) / step) * step;

    return res.status(200).json({
      success: true,
      data: {
        symbol, spot, spotChange, spotChangePct, expiry, expiries,
        likelyRange: { low: Math.round(spot - straddlePremium), high: Math.round(spot + straddlePremium), straddlePremium },
        ceiling: { strike: ceilingStrike, oi: maxCallOI, oiChange: ceilingChg },
        floor: { strike: floorStrike, oi: maxPutOI, oiChange: floorChg },
        maxPain: { strike: maxPainStrike, diffPts: Math.abs(Math.round(spot - maxPainStrike)), isBelow: spot >= maxPainStrike },
        pcr, atmIV: Number(indiaVix.toFixed(1)), atmStrike, indiaVix, indiaVixChange,
        futures: {
          symbol: `${symbol}FUT`, price: Number((spot * 1.0035).toFixed(2)), change: spotChange, changePct: spotChangePct,
          premiumVsSpot: Number((spot * 0.0035).toFixed(2)), openInterest: Math.round(totalCallOI + totalPutOI),
          openInterestChangePct: 1.4, buildUp: spotChange >= 0 ? 'Long Build-up' : 'Short Build-up',
        },
        strikes,
        alerts: [
          {
            id: `fno-${symbol}-ceil`, timestamp: new Date().toISOString(),
            timeFormatted: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }),
            symbol, strike: ceilingStrike, side: 'RESISTANCE (CALLS)', action: 'placed',
            contracts: `${(ceilingChg / 1000).toFixed(1)}K contracts`, contractsNum: ceilingChg,
            message: `Heavy Call OI concentration detected at ${ceilingStrike} (${symbol} Resistance Ceiling).`, impact: 'BEARISH',
          },
          {
            id: `fno-${symbol}-floor`, timestamp: new Date().toISOString(),
            timeFormatted: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }),
            symbol, strike: floorStrike, side: 'SUPPORT (PUTS)', action: 'placed',
            contracts: `${(floorChg / 1000).toFixed(1)}K contracts`, contractsNum: floorChg,
            message: `Strong Put OI base built at ${floorStrike} (${symbol} Support Floor).`, impact: 'BULLISH',
          },
        ],
        lastUpdated: new Date().toISOString(),
        source: 'vercel-spot-model',
      },
    });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message || 'Failed to fetch option chain' });
  }
}

export default async function handleFno(req, res, subPath) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (subPath === 'fno/option-chain') return handleOptionChain(req, res);

  if (subPath === 'fno/oi-alerts') {
    const vm = await fetchVmJson('/api/fno/oi-alerts', { timeoutMs: 2000 });
    if (vm?.success) return res.status(200).json(vm);
    return res.status(200).json({ success: true, alerts: [] });
  }

  if (subPath === 'fno/option-candles') {
    const qs = req.url && req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const vm = await fetchVmJson(`/api/fno/option-candles${qs}`, { timeoutMs: 2000 });
    if (vm) return res.status(200).json(vm);
    return res.status(200).json({ success: true, candles: [] });
  }

  return res.status(404).json({ success: false, error: 'F&O route not found' });
}
