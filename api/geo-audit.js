import { audit, publicPage } from '../lib/geo-check/public-audit.js';

// Small per-instance burst limits. Accept only explicit requests from the BCC tool.
const attempts = new Map();
let active = 0;
export default async function handler(req, res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const fail = (status, error) => res.status(status).json({error});
  if (req.method !== 'POST') return fail(405, 'method');
  if (!['https://bccconsulting.kr','https://www.bccconsulting.kr'].includes(req.headers.origin) ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return fail(403, 'origin');
  let url;
  try {
    if (Number(req.headers['content-length']) > 2048) throw Error();
    url = publicPage(req.body?.url);
  } catch { return fail(400,'url'); }
  const now = Date.now();
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  for (const [key, bucket] of attempts) if (bucket.until <= now) attempts.delete(key);
  const bucket = attempts.get(ip) || {uses:0,until:now + 60000};
  if (active >= 6 || attempts.size >= 1000 || ++bucket.uses > 8) return fail(429,'limit');
  attempts.set(ip,bucket);
  active++;
  try { return res.status(200).json(await audit(url.href)); }
  catch { return fail(422,'unavailable'); }
  finally { active--; }
}
