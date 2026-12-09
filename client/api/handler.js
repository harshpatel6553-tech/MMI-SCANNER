import handleIndices from './_routes/indices.js';
import handleNews from './_routes/news.js';
import handleChart from './_routes/chart.js';
import handleCalendar from './_routes/calendar.js';
import handleSmartMoney from './_routes/smartMoney.js';
import handleAi from './_routes/ai.js';
import handleFno from './_routes/fno.js';
import { handleStocks, handleAlerts } from './_routes/stocks.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  // Resolve route path cleanly from rewrite param `?__path=...` or raw `req.url`
  let subPath = '';
  if (req.query && req.query.__path) {
    subPath = Array.isArray(req.query.__path) ? req.query.__path.join('/') : String(req.query.__path);
  } else if (req.url) {
    const pathname = req.url.split('?')[0];
    subPath = pathname.replace(/^\/api\/?/, '');
  }
  subPath = subPath.replace(/^\/+|\/+$/g, '');

  // Strip internal __path from req.url query string before passing downstream
  if (req.url && req.url.includes('__path=')) {
    const [p, qs] = req.url.split('?');
    const params = new URLSearchParams(qs || '');
    params.delete('__path');
    const cleanQs = params.toString();
    req.url = cleanQs ? `${p}?${cleanQs}` : p;
  }

  if (subPath === 'indices') return handleIndices(req, res);
  if (subPath === 'news') return handleNews(req, res);
  if (subPath === 'chart') return handleChart(req, res);
  if (subPath === 'alerts') return handleAlerts(req, res);
  if (subPath === 'calendar/today') return handleCalendar(req, res);
  if (subPath === 'smart-money/flow') return handleSmartMoney(req, res);
  if (subPath.startsWith('ai/')) return handleAi(req, res, subPath);
  if (subPath.startsWith('fno/')) return handleFno(req, res, subPath);
  if (subPath === 'stocks' || subPath.startsWith('stocks/')) return handleStocks(req, res, subPath);

  return res.status(404).json({ success: false, error: `Unknown API route: /api/${subPath}` });
}
