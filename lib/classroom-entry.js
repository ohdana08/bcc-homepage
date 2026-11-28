import { createHash, timingSafeEqual } from 'node:crypto';

export function classroomEntry(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const digest = process.env.BCC_REELS_CLASS_CODE_HASH;
  const key = process.env.BCC_CLASSROOM_PREVIEW_V5;
  if (![digest, key].every(value => /^[a-f0-9]{64}$/.test(value || ''))) {
    return res.status(503).end();
  }
  const code = req.body?.code;
  if (typeof code !== 'string' || code.length > 40) return res.status(403).end();
  const normalized = code.toUpperCase().replace(/[\s-]/g, '');
  const supplied = createHash('sha256').update(normalized).digest();
  if (!timingSafeEqual(supplied, Buffer.from(digest, 'hex'))) return res.status(403).end();
  return res.json({key});
}
