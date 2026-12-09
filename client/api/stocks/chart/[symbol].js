import chartHandler from '../../chart.js';

export default async function handler(req, res) {
  if (!req.query) req.query = {};
  if (!req.query.symbol && req.url) {
    const pathPart = req.url.split('?')[0];
    const segs = pathPart.split('/').filter(Boolean);
    const last = segs[segs.length - 1];
    if (last && last !== 'chart') req.query.symbol = decodeURIComponent(last);
  }
  return chartHandler(req, res);
}
