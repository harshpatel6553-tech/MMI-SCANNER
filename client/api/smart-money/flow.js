import { fetchStocksFromYahooFallback } from '../_lib/stocksFallback.js';

function computeServerlessSmartMoney(stocks) {
  const valid = stocks.filter((s) => s && s.indexName !== 'INDEX' && s.price > 0);
  const accumulators = [];
  const distributors = [];
  const sectorMap = new Map();

  let totalTurnoverCr = 0;
  let totalInflowCr = 0;
  let totalOutflowCr = 0;
  let adv = 0;
  let dec = 0;
  let neu = 0;

  for (const s of valid) {
    const chgPct = s.changePercent || 0;
    if (chgPct > 0.05) adv++;
    else if (chgPct < -0.05) dec++;
    else neu++;

    const turnoverCr = Number(((s.price * (s.volume || 0)) / 10000000).toFixed(2));
    totalTurnoverCr += turnoverCr;
    const rvol = s.relativeVolume || 1;
    const secName = s.sector || 'Others';

    if (!sectorMap.has(secName)) {
      sectorMap.set(secName, { inflowCr: 0, outflowCr: 0, advancing: 0, declining: 0, stocks: [] });
    }
    const sec = sectorMap.get(secName);
    if (chgPct >= 0) sec.advancing++;
    else sec.declining++;

    if (chgPct > 0.2) {
      const inflow = Number((turnoverCr * Math.min(1, 0.35 + chgPct / 12)).toFixed(2));
      totalInflowCr += inflow;
      sec.inflowCr += inflow;
      const target = {
        symbol: s.symbol,
        name: s.name,
        price: s.price,
        change: s.change,
        changePercent: chgPct,
        volume: s.volume,
        turnoverCr,
        flowCr: inflow,
        relativeVolume: rvol,
        footprint: rvol >= 2 ? 'INSTITUTIONAL SWEEP' : 'STEADY ACCUMULATION',
        institution: 'FII / DII CASH DESK',
        sector: secName,
      };
      accumulators.push(target);
      sec.stocks.push(target);
    } else if (chgPct < -0.2) {
      const outflow = Number((turnoverCr * Math.min(1, 0.35 + Math.abs(chgPct) / 12)).toFixed(2));
      totalOutflowCr += outflow;
      sec.outflowCr += outflow;
      const target = {
        symbol: s.symbol,
        name: s.name,
        price: s.price,
        change: s.change,
        changePercent: chgPct,
        volume: s.volume,
        turnoverCr,
        flowCr: -outflow,
        relativeVolume: rvol,
        footprint: rvol >= 2 ? 'BLOCK DISTRIBUTION' : 'SUPPLY OVERHANG',
        institution: 'INSTITUTIONAL SUPPLY',
        sector: secName,
      };
      distributors.push(target);
      sec.stocks.push(target);
    }
  }

  accumulators.sort((a, b) => b.flowCr - a.flowCr);
  distributors.sort((a, b) => a.flowCr - b.flowCr);

  const net = Number((totalInflowCr - totalOutflowCr).toFixed(2));
  const sumFlow = totalInflowCr + totalOutflowCr;
  const ratio = sumFlow > 0 ? Number(((totalInflowCr / sumFlow) * 100).toFixed(1)) : 50;
  const marketPhase =
    ratio >= 65 ? 'HEAVY_ACCUMULATION' :
    ratio >= 54 ? 'SELECTIVE_BUYING' :
    ratio <= 35 ? 'HEAVY_LIQUIDATION' :
    ratio <= 46 ? 'SELECTIVE_DISTRIBUTION' : 'NEUTRAL_ROTATION';

  const sectorRotation = [];
  for (const [sector, val] of sectorMap.entries()) {
    const sNet = Number((val.inflowCr - val.outflowCr).toFixed(2));
    const sorted = [...val.stocks].sort((a, b) => b.flowCr - a.flowCr);
    sectorRotation.push({
      sector,
      inflowCr: Number(val.inflowCr.toFixed(2)),
      outflowCr: Number(val.outflowCr.toFixed(2)),
      netFlowCr: sNet,
      advancing: val.advancing,
      declining: val.declining,
      sentiment: sNet > 200 ? 'STRONG_ACCUMULATION' : sNet > 30 ? 'MILD_INFLOW' : sNet < -200 ? 'HEAVY_DISTRIBUTION' : sNet < -30 ? 'MILD_OUTFLOW' : 'NEUTRAL',
      topAccumulator: sorted[0]?.flowCr > 0 ? sorted[0].symbol : '-',
      topDistributor: sorted[sorted.length - 1]?.flowCr < 0 ? sorted[sorted.length - 1].symbol : '-',
    });
  }
  sectorRotation.sort((a, b) => b.netFlowCr - a.netFlowCr);

  return {
    timestamp: new Date().toISOString(),
    totalMarketTurnoverCr: Number(totalTurnoverCr.toFixed(2)),
    totalInstitutionalInflowCr: Number(totalInflowCr.toFixed(2)),
    totalInstitutionalOutflowCr: Number(totalOutflowCr.toFixed(2)),
    netSmartMoneyFlowCr: net,
    accumulationRatioPct: ratio,
    marketPhase,
    fiiNetEstimatedCr: Number((net * 0.58).toFixed(2)),
    diiNetEstimatedCr: Number((net * 0.42).toFixed(2)),
    advancingStocks: adv,
    decliningStocks: dec,
    neutralStocks: neu,
    topAccumulators: accumulators.slice(0, 25),
    topDistributors: distributors.slice(0, 25),
    sectorRotation,
    derivativesPositioning: {
      longBuildupCount: adv,
      shortBuildupCount: dec,
      shortCoveringCount: Math.round(adv * 0.4),
      longUnwindingCount: Math.round(dec * 0.4),
      smartMoneyPutFloor: 25500,
      smartMoneyCallCeiling: 26200,
      pcr: 1.02,
      maxPain: 25800,
      bias: net >= 0 ? 'Bullish Institutional Absorption' : 'Defensive Hedging',
      recentBigMoneyAlerts: [],
    },
    recentBlockDeals: [],
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=15');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const upstreamUrl = 'https://35.226.242.164.sslip.io/api/smart-money/flow';
    const upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json' },
    });
    if (upstream.ok) {
      const data = await upstream.json();
      if (data?.status === 'success' && data?.data) {
        return res.status(200).json(data);
      }
    }
  } catch {
    // Primary VM offline -> compute live from Yahoo Spark stocks
  }

  try {
    const stocks = await fetchStocksFromYahooFallback();
    const data = computeServerlessSmartMoney(stocks);
    return res.status(200).json({ status: 'success', data, source: 'vercel-fallback' });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message || 'Failed to compute smart money flow' });
  }
}
