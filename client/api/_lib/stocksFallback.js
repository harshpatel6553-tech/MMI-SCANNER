import { STOCK_UNIVERSE } from './universe.js';

let cachedSnapshot = null;
let lastFetchTs = 0;
const CACHE_TTL_MS = 6000;

const INDEX_TICKERS = [
  { yf: '^NSEI', symbol: 'NIFTY 50', name: 'NIFTY 50' },
  { yf: '^NSEBANK', symbol: 'BANKNIFTY', name: 'Bank NIFTY' },
  { yf: '^BSESN', symbol: 'SENSEX', name: 'BSE SENSEX' },
];

function computeStockMetrics(meta, base) {
  const price = Number((meta.regularMarketPrice ?? 0).toFixed(2));
  if (!price || price <= 0) return null;

  let changePercent = Number((meta.fulldayChangePercent ?? meta.regularMarketChangePercent ?? 0).toFixed(2));
  let change = Number((meta.fulldayChange ?? meta.regularMarketChange ?? 0).toFixed(2));
  let prevClose = price;

  if (price > 0 && changePercent !== 0) {
    prevClose = Number((price / (1 + changePercent / 100)).toFixed(2));
    const impliedChange = Number((price - prevClose).toFixed(2));
    if (change === 0 || Math.sign(change) !== Math.sign(changePercent) || Math.abs(change - impliedChange) > price * 0.001) {
      change = impliedChange;
    }
  } else if (change !== 0) {
    prevClose = Number((price - change).toFixed(2));
    if (prevClose > 0) {
      changePercent = Number(((change / prevClose) * 100).toFixed(2));
    }
  } else {
    const rawPrev = meta.previousClose || meta.chartPreviousClose || price;
    if (rawPrev > 0 && Math.abs(price - rawPrev) / price < 0.15) {
      prevClose = Number(rawPrev.toFixed(2));
      change = Number((price - prevClose).toFixed(2));
      changePercent = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;
    }
  }

  const rawHigh = meta.regularMarketDayHigh ?? 0;
  const rawLow = meta.regularMarketDayLow ?? 0;
  const dayHigh = rawHigh > 0 ? Math.max(rawHigh, price) : price;
  const dayLow = rawLow > 0 ? Math.min(rawLow, price) : price;
  const open = meta.regularMarketOpen && meta.regularMarketOpen > 0 ? meta.regularMarketOpen : price;
  const volume = meta.regularMarketVolume ?? 0;
  const hasSpread = dayHigh > dayLow && dayHigh - dayLow > 0.05;
  const quoteTs = typeof meta.regularMarketTime === 'number' && meta.regularMarketTime > 0
    ? new Date(meta.regularMarketTime * 1000).toISOString()
    : new Date().toISOString();

  // Yahoo spark metadata does not provide historical average volume; avoid fabricating fake spikes
  const avgVol = meta.averageDailyVolume10Day || meta.averageDailyVolume3Month || 0;
  const realRelVol = avgVol > 0 && volume > 0 ? Number((volume / avgVol).toFixed(2)) : 0;

  return {
    symbol: base.symbol,
    name: base.name,
    price,
    previousClose: prevClose,
    open: Number(open.toFixed(2)),
    dayHigh: Number(dayHigh.toFixed(2)),
    dayLow: Number(dayLow.toFixed(2)),
    change,
    changePercent,
    volume,
    sector: base.sector || 'Others',
    averageVolume: avgVol,
    relativeVolume: base.indexName === 'INDEX' ? 0 : realRelVol,
    volumeSpike: base.indexName !== 'INDEX' && realRelVol >= 3.5 && Math.abs(changePercent) >= 1.5,
    indexName: base.indexName,
    lastUpdated: quoteTs,
    atDayHigh: volume > 0 && hasSpread && price >= dayHigh,
    atDayLow: volume > 0 && hasSpread && price <= dayLow,
    fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh ?? dayHigh,
    fiftyTwoWeekLow: meta.fiftyTwoWeekLow ?? dayLow,
    marketCap: 0,
  };
}

export async function fetchStocksFromYahooFallback() {
  if (cachedSnapshot && Date.now() - lastFetchTs < CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  const symbolMap = new Map();
  const yahooSymbols = [];

  for (const idx of INDEX_TICKERS) {
    symbolMap.set(idx.yf, { symbol: idx.symbol, name: idx.name, indexName: 'INDEX', sector: 'Index' });
    yahooSymbols.push(idx.yf);
  }

  for (const st of STOCK_UNIVERSE) {
    const ySym = `${st.symbol}.NS`;
    symbolMap.set(ySym, st);
    yahooSymbols.push(ySym);
  }

  const CHUNK_SIZE = 20;
  const chunks = [];
  for (let i = 0; i < yahooSymbols.length; i += CHUNK_SIZE) {
    chunks.push(yahooSymbols.slice(i, i + CHUNK_SIZE));
  }

  const chunkResults = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${chunk.map(encodeURIComponent).join(',')}&range=1d&interval=1m&includeTimestamps=false`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'application/json' },
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) return [];
        const json = await res.json();
        return json?.spark?.result || [];
      } catch {
        return [];
      }
    })
  );

  const stocks = [];
  for (const item of chunkResults.flat()) {
    const meta = item?.response?.[0]?.meta;
    if (!meta?.symbol) continue;
    const base = symbolMap.get(meta.symbol);
    if (!base) continue;
    const mapped = computeStockMetrics(meta, base);
    if (mapped) {
      stocks.push(mapped);
      if (mapped.symbol === 'BANKNIFTY') {
        stocks.push({ ...mapped, symbol: 'BANK NIFTY' });
      }
    }
  }

  if (stocks.length > 0) {
    cachedSnapshot = stocks;
    lastFetchTs = Date.now();
  }
  return stocks;
}
