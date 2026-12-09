import { fetchVmJson } from '../_lib/upstream.js';

export default async function handleCalendar(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const vmData = await fetchVmJson('/api/calendar/today', { timeoutMs: 2500 });
  if (vmData) {
    return res.status(200).json(vmData);
  }

  return res.status(200).json({ success: true, data: [] });
}
