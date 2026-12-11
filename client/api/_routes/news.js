import { fetchVmJson } from '../_lib/upstream.js';

function extractTag(block, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  let val = m[1].trim();
  const cdata = val.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i);
  if (cdata) val = cdata[1];
  return val.trim();
}

function parseRssItems(xml) {
  const items = [];
  const itemMatches = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  for (const block of itemMatches) {
    items.push({
      title: extractTag(block, 'title'),
      description: extractTag(block, 'description'),
      'content:encoded': extractTag(block, 'content:encoded'),
      link: extractTag(block, 'link'),
      guid: extractTag(block, 'guid'),
      pubDate: extractTag(block, 'pubDate'),
    });
  }
  return items;
}

let newsCache = [];
let lastFetchTime = 0;
const CACHE_TTL_MS = 2500;

const BLACKLISTED_TITLE_PATTERNS = [
  /outlook\s*(&|and)?\s*prediction/i,
  /stock market this week/i,
  /market this week/i,
  /weekly market/i,
  /technical analysis/i,
  /share market (live|news|today)/i,
  /open(s|ed)? flat/i,
  /end(s|ed)? flat/i,
  /amid selling in/i,
  /among \d+ companies/i,
  /nifty (may|could|will|prediction)/i,
  /prediction/i,
  /market watch/i,
  /top stocks to buy/i,
  /stocks in focus/i,
  /trading guide/i,
  /expert advice/i,
  /brokerage radar/i,
];

const fullTweetApiCache = new Map();

function extractFullTweetText(item) {
  let rawDesc = item.description || item['content:encoded'] || '';
  if (typeof rawDesc !== 'string') rawDesc = String(rawDesc || '');

  const clean = rawDesc
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*[\/]?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  let title = typeof item.title === 'string' ? item.title.trim() : '';
  title = title
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();

  const titleIsTrunc = title.endsWith('…') || title.endsWith('...') || title.endsWith('..');
  const cleanIsTrunc = clean.endsWith('…') || clean.endsWith('...') || clean.endsWith('..');

  if (clean && clean.length > 0) {
    if (!cleanIsTrunc) return clean;
    if (!titleIsTrunc && title.length >= clean.length) return title;
    return clean.length >= title.length ? clean : title;
  }
  return title;
}

async function resolveUntruncatedTweetText(username, idStr, currentText) {
  if (!idStr) return currentText;
  const cached = fullTweetApiCache.get(idStr);
  if (cached) return cached;

  try {
    const res = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(username)}/status/${idStr}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = await res.json();
      const full = json?.tweet?.text || json?.tweet?.raw_text?.text;
      if (full && typeof full === 'string' && full.trim().length > 0) {
        const cleanFull = full.replace(/https?:\/\/t\.co\/\S+/g, '').replace(/\s+/g, ' ').trim();
        if (cleanFull.length >= currentText.length) {
          fullTweetApiCache.set(idStr, cleanFull);
          return cleanFull;
        }
      }
    }
  } catch {
    // fallback cleanly
  }
  return currentText;
}

function computeQuickSentiment(title) {
  if (/\b(surge|jumps?|rall(?:y|ies)|gains?|beats?|rises?|profit up|record high|bullish|buy|upgrade|positive|expansion|orders? won|contract won|strong growth)\b/i.test(title)) {
    return 'Bullish';
  }
  if (/\b(plunges?|falls?|drops?|slumps?|miss(?:es)?|loss|profit down|bearish|sell|downgrade|probe|fraud|penalty|crackdown|warning|cut|resign|resigns)\b/i.test(title)) {
    return 'Bearish';
  }
  return 'Neutral';
}

function extractAffectedStocks(title) {
  const matched = new Set();
  const prefixMatch = title.match(/^([A-Za-z0-9_\-\.]{2,15}):/i);
  if (prefixMatch) {
    const p = prefixMatch[1].toUpperCase();
    const STOP = new Set(['ALERT', 'BREAKING', 'UPDATE', 'NEWS', 'EXCLUSIVE', 'JUST IN', 'REPORT', 'SOURCE', 'WATCH', 'MARKET', 'NIFTY', 'SENSEX', 'REDBOXINDIA', 'YATINMOTA']);
    if (!STOP.has(p)) matched.add(p);
  }
  const dollarMatches = title.match(/\$([A-Za-z][A-Za-z0-9_\-]{1,14})\b/g) || [];
  for (const m of dollarMatches) {
    const s = m.replace('$', '').toUpperCase();
    if (s.length >= 2 && s.length <= 15) matched.add(s);
  }
  const COMMON_SYMBOLS = [
    'RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'BHARTIARTL',
    'ITC', 'KOTAKBANK', 'LT', 'AXISBANK', 'HINDUNILVR', 'BAJFINANCE', 'MARUTI',
    'TATASTEEL', 'WIPRO', 'TITAN', 'ADANIENT', 'ADANIPORTS', 'TECHM', 'ASIANPAINT',
    'ZOMATO', 'PAYTM', 'JIOFIN', 'VEDL', 'HAL', 'BEL', 'BSE', 'CDSL', 'IRCTC', 'SUZLON',
  ];
  const tUpper = title.toUpperCase();
  for (const sym of COMMON_SYMBOLS) {
    if (new RegExp(`\\b${sym}\\b`).test(tUpper)) matched.add(sym);
  }
  return Array.from(matched).slice(0, 4);
}

const EARNINGS_REGEX = /\b(Q[1-4]|FY\d{2}|Quarterly Results|Net Profit|Revenue|EBITDA|PAT|Earnings)\b/i;
const BLOCK_DEAL_REGEX = /\b(Block Deal|Bulk Deal|Stake Sale|Promoter|Pledge|OFS|Acquisition|Buyback)\b/i;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchTelegramRedbox() {
  try {
    const res = await fetch('https://t.me/s/Indiaredboxglobal', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const html = await res.text();
    if (!html || !html.includes('tgme_widget_message_wrap')) return [];

    const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
    const items = [];
    for (const block of blocks) {
      const postMatch = block.match(/data-post="([^"]+)"/);
      const timeMatch = block.match(/<time[^>]+datetime="([^"]+)"/);
      const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
      if (!textMatch || !timeMatch) continue;

      const fullText = decodeHtmlEntities(textMatch[1]);
      if (!fullText || fullText.length <= 5) continue;
      if (BLACKLISTED_TITLE_PATTERNS.some((p) => p.test(fullText))) continue;

      const postRef = postMatch ? postMatch[1] : '';
      const postNum = postRef ? postRef.split('/').pop() || '' : '';
      items.push({
        id: postNum ? `tg-${postNum}` : `msg-${Buffer.from(fullText.substring(0, 40) + 'RedboxIndia').toString('hex')}`,
        title: fullText,
        link: postRef ? `https://t.me/${postRef}` : 'https://t.me/Indiaredboxglobal',
        pubDate: new Date(timeMatch[1]).toISOString(),
        source: 'RedboxIndia',
        sentiment: computeQuickSentiment(fullText),
        affectedStocks: extractAffectedStocks(fullText),
        isEarningsResult: EARNINGS_REGEX.test(fullText),
        isPromoterAction: BLOCK_DEAL_REGEX.test(fullText),
      });
    }
    return items.reverse();
  } catch {
    return [];
  }
}

export default async function handleNews(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (Date.now() - lastFetchTime < CACHE_TTL_MS && newsCache.length > 0) {
    return res.status(200).json({ success: true, data: newsCache, timestamp: new Date().toISOString() });
  }

  const accounts = ['RedboxIndia', 'yatinmota'];

  try {
    // Run VM API + real-time Telegram Redbox mirror + RSS fallbacks in parallel
    const [vmData, tgItems, rssResults] = await Promise.all([
      fetchVmJson('/api/news', { timeoutMs: 2500 }).catch(() => null),
      fetchTelegramRedbox(),
      Promise.all(
        accounts.map(async (account) => {
          const endpoints = [
            `https://fixupx.com/${encodeURIComponent(account)}/feed.xml`,
            `https://fxtwitter.com/${encodeURIComponent(account)}/feed.xml`,
          ];

          for (const url of endpoints) {
            try {
              const upstream = await fetch(url, {
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                  Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
                },
                signal: AbortSignal.timeout(3500),
              });
              if (!upstream.ok) continue;
              const xml = await upstream.text();
              if (!xml || !xml.includes('<rss')) continue;

              const items = parseRssItems(xml);
              if (items.length === 0) continue;

              const mapped = await Promise.all(
                items.map(async (item) => {
                  const link = item.link || item.guid || '';
                  const idMatch = String(link).match(/status\/(\d+)/);
                  const id_str = idMatch ? idMatch[1] : '';
                  let fullText = extractFullTweetText(item);
                  if (id_str && (fullText.endsWith('…') || fullText.endsWith('...') || fullText.endsWith('..'))) {
                    fullText = await resolveUntruncatedTweetText(account, id_str, fullText);
                  }
                  const pubDate = item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString();
                  return {
                    id: id_str ? `tweet-${id_str}` : `msg-${Buffer.from(fullText.substring(0, 40) + account).toString('hex')}`,
                    title: fullText,
                    link: link || `https://x.com/${account}`,
                    pubDate,
                    source: account,
                    sentiment: computeQuickSentiment(fullText),
                    affectedStocks: extractAffectedStocks(fullText),
                    isEarningsResult: EARNINGS_REGEX.test(fullText),
                    isPromoterAction: BLOCK_DEAL_REGEX.test(fullText),
                  };
                })
              );

              return mapped.filter((t) => t.title && t.title.length > 5 && !BLACKLISTED_TITLE_PATTERNS.some((p) => p.test(t.title)));
            } catch {
              continue;
            }
          }
          return [];
        })
      ),
    ]);

    const vmItems = vmData?.success && Array.isArray(vmData.data) ? vmData.data : [];
    const allTweets = [...tgItems, ...rssResults.flat(), ...vmItems];

    if (allTweets.length > 0) {
      allTweets.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
      const titleMap = new Map();
      const uniqueTweets = [];
      for (const item of allTweets) {
        const norm = (item.title || '')
          .replace(/&apos;/g, "'")
          .replace(/&#39;/g, "'")
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toLowerCase()
          .substring(0, 45);
        const key = norm || item.id;
        if (!key) continue;
        const existingIdx = titleMap.get(key);
        if (existingIdx === undefined) {
          titleMap.set(key, uniqueTweets.length);
          uniqueTweets.push(item);
        } else if ((item.title || '').length > (uniqueTweets[existingIdx].title || '').length) {
          uniqueTweets[existingIdx] = { ...uniqueTweets[existingIdx], ...item };
        }
      }
      newsCache = uniqueTweets.slice(0, 100);
      lastFetchTime = Date.now();
    }

    return res.status(200).json({ success: true, data: newsCache, timestamp: new Date().toISOString() });
  } catch (err) {
    return res.status(200).json({ success: true, data: newsCache, timestamp: new Date().toISOString() });
  }
}
