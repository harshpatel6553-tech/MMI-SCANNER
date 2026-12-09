// Zero-dependency RSS parser to avoid missing package errors on Vercel serverless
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
const CACHE_TTL_MS = 2500; // 2.5s local memory cache to prevent spamming upstream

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
  if (typeof rawDesc === 'object' && rawDesc?.__cdata) {
    rawDesc = rawDesc.__cdata;
  }
  if (typeof rawDesc !== 'string') rawDesc = String(rawDesc || '');

  // Strip HTML and clean entities from RSS description to get untruncated tweet text
  let clean = rawDesc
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

  let title = item.title;
  if (typeof title === 'object' && title?.__cdata) {
    title = title.__cdata;
  }
  title = typeof title === 'string' ? title.trim() : '';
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
    if (!cleanIsTrunc) {
      return clean;
    }
    if (!titleIsTrunc && title.length >= clean.length) {
      return title;
    }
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
      signal: AbortSignal.timeout(3500)
    });
    if (res.ok) {
      const json = await res.json();
      const full = json?.tweet?.text || json?.tweet?.raw_text?.text;
      if (full && typeof full === 'string' && full.trim().length > 0) {
        const cleanFull = full
          .replace(/https?:\/\/t\.co\/\S+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleanFull.length >= currentText.length) {
          fullTweetApiCache.set(idStr, cleanFull);
          return cleanFull;
        }
      }
    }
  } catch {
    // Return existing text if network fallback fails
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

  // 1. Redbox format: prefix ticker before colon (e.g. "CRAFTSMAN: Q2...", "BAJAJELEC: Q2...", "20MICRONS: Q2...", "VAKRANGEE: Q2...", "WAAREE: CO...")
  const prefixMatch = title.match(/^([A-Za-z0-9_\-\.]{2,15}):/i);
  if (prefixMatch) {
    const p = prefixMatch[1].toUpperCase();
    const STOP_TOKENS = new Set(['ALERT', 'BREAKING', 'UPDATE', 'NEWS', 'EXCLUSIVE', 'JUST IN', 'REPORT', 'SOURCE', 'WATCH', 'MARKET', 'NIFTY', 'SENSEX', 'REDBOXINDIA', 'YATINMOTA']);
    if (!STOP_TOKENS.has(p)) {
      matched.add(p);
    }
  }

  // 2. Match any $TICKER mentions (e.g. $TECHM, $KPITTECH, $CRAFTSMAN)
  const dollarMatches = title.match(/\$([A-Za-z][A-Za-z0-9_\-]{1,14})\b/g) || [];
  for (const m of dollarMatches) {
    const s = m.replace('$', '').toUpperCase();
    if (s.length >= 2 && s.length <= 15) matched.add(s);
  }

  // 3. Known Company Name to Stock Symbol mappings
  const NAME_MAPPINGS = [
    { re: /\b(PVR\s*INOX|PVR)\b/i, sym: 'PVRINOX' },
    { re: /\b(BAJAJ\s*ELECTRIC(?:ALS)?|BAJAJELEC)\b/i, sym: 'BAJAJELEC' },
    { re: /\b(UNITED\s*BREWERIES)\b/i, sym: 'UBL' },
    { re: /\b(UNITED\s*SPIRITS|MCDOWELL)\b/i, sym: 'UNITDSPR' },
    { re: /\b(KPIT\s*TECH(?:NOLOGIES)?)\b/i, sym: 'KPITTECH' },
    { re: /\b(CRAFTSMAN\s*(?:AUTOMATION)?)\b/i, sym: 'CRAFTSMAN' },
    { re: /\b(20\s*MICRONS|20MICRONS)\b/i, sym: '20MICRONS' },
    { re: /\b(VAKRANGEE)\b/i, sym: 'VAKRANGEE' },
    { re: /\b(WAAREE\s*(?:ENERGIES)?)\b/i, sym: 'WAAREEENER' },
    { re: /\b(BHARTI\s*AIRTEL|AIRTEL)\b/i, sym: 'BHARTIARTL' },
    { re: /\b(TATA\s*MOTORS)\b/i, sym: 'TATAMOTORS' },
    { re: /\b(TATA\s*STEEL)\b/i, sym: 'TATASTEEL' },
    { re: /\b(TATA\s*POWER)\b/i, sym: 'TATAPOWER' },
    { re: /\b(HDFC\s*BANK)\b/i, sym: 'HDFCBANK' },
    { re: /\b(ICICI\s*BANK)\b/i, sym: 'ICICIBANK' },
    { re: /\b(KOTAK\s*BANK)\b/i, sym: 'KOTAKBANK' },
    { re: /\b(AXIS\s*BANK)\b/i, sym: 'AXISBANK' },
    { re: /\b(STATE\s*BANK\s*OF\s*INDIA|SBI)\b/i, sym: 'SBIN' },
    { re: /\b(ASIAN\s*PAINTS?)\b/i, sym: 'ASIANPAINT' },
    { re: /\b(SUN\s*PHARMA)\b/i, sym: 'SUNPHARMA' },
    { re: /\b(MARUTI\s*SUZUKI)\b/i, sym: 'MARUTI' },
    { re: /\b(RELIANCE\s*(?:IND|INDUSTRIES)?|RIL)\b/i, sym: 'RELIANCE' },
    { re: /\b(LARSEN\s*(&|AND)?\s*TOUBRO|L&T)\b/i, sym: 'LT' },
  ];

  for (const map of NAME_MAPPINGS) {
    if (map.re.test(title)) {
      matched.add(map.sym);
    }
  }

  // 4. Common symbols check
  const COMMON_SYMBOLS = [
    'RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'BHARTIARTL',
    'ITC', 'KOTAKBANK', 'LT', 'AXISBANK', 'HINDUNILVR', 'BAJFINANCE', 'MARUTI',
    'TATASTEEL', 'WIPRO', 'TITAN', 'TATAMOTORS', 'ADANIENT', 'ADANIPORTS',
    'TECHM', 'ASIANPAINT', 'ZOMATO', 'PAYTM', 'JIOFIN', 'VEDL', 'HAL', 'BEL',
    'BSE', 'CDSL', 'IRCTC', 'SUZLON'
  ];

  const tUpper = title.toUpperCase();
  for (const sym of COMMON_SYMBOLS) {
    if (new RegExp(`\\b${sym}\\b`).test(tUpper)) {
      matched.add(sym);
    }
  }

  return Array.from(matched).slice(0, 4);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  // Disable all CDN and browser caching so live breaking news appears immediately
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // Return from quick in-memory cache if freshly fetched within 2.5s
  if (Date.now() - lastFetchTime < CACHE_TTL_MS && newsCache.length > 0) {
    return res.status(200).json({
      success: true,
      data: newsCache,
      timestamp: new Date().toISOString()
    });
  }

  const accounts = ['RedboxIndia', 'yatinmota'];
  const earningsRegex = /\b(Q[1-4]|FY\d{2}|Quarterly Results|Net Profit|Revenue|EBITDA|PAT|Earnings)\b/i;
  const blockDealRegex = /\b(Block Deal|Bulk Deal|Stake Sale|Promoter|Pledge|OFS|Acquisition|Buyback)\b/i;

  try {
    const fetchPromises = accounts.map(async (account) => {
      const endpoints = [
        `https://fxtwitter.com/${encodeURIComponent(account)}/feed.xml`,
        `https://fixupx.com/${encodeURIComponent(account)}/feed.xml`
      ];

      for (const url of endpoints) {
        try {
          const upstream = await fetch(url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
              'Accept': 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
            },
            signal: AbortSignal.timeout(5000)
          });

          if (!upstream.ok) continue;
          const xml = await upstream.text();
          if (!xml || !xml.includes('<rss')) continue;

          const items = parseRssItems(xml);

          if (items.length === 0) continue;

          const mapped = await Promise.all(items.map(async (item) => {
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
              isEarningsResult: earningsRegex.test(fullText),
              isPromoterAction: blockDealRegex.test(fullText)
            };
          }));

          return mapped.filter(t => t.title && t.title.length > 5 && !BLACKLISTED_TITLE_PATTERNS.some(p => p.test(t.title)));
        } catch {
          continue;
        }
      }
      return [];
    });

    const results = await Promise.all(fetchPromises);
    const allTweets = results.flat();

    if (allTweets.length > 0) {
      allTweets.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
      const titleMap = new Map();
      const uniqueTweets = [];
      for (const item of allTweets) {
        const norm = (item.title || '')
          .replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
          .replace(/[^a-zA-Z0-9]/g, '').toLowerCase().substring(0, 45);
        if (norm && !titleMap.has(norm)) {
          titleMap.set(norm, true);
          uniqueTweets.push(item);
        }
      }
      newsCache = uniqueTweets.slice(0, 100);
      lastFetchTime = Date.now();
    }

    return res.status(200).json({
      success: true,
      data: newsCache,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    if (newsCache.length > 0) {
      return res.status(200).json({
        success: true,
        data: newsCache,
        timestamp: new Date().toISOString()
      });
    }
    return res.status(500).json({ success: false, error: err.message });
  }
}
