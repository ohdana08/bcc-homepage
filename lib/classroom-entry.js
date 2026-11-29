import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';

export function classroomEntry(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const course = req.body?.course ?? 'reels';
  const setup = req.body?.resource === 'setup';
  const common = setup && course === 'common';
  if (!common && !['reels', 'shorts'].includes(course)) return res.status(403).end();
  const shorts = course === 'shorts';
  const reelsDigest = process.env.BCC_REELS_CLASS_CODE_HASH;
  const shortsDigest = process.env.BCC_SHORTS_STUDENT_CODE_HASH;
  const digests = common ? [reelsDigest, shortsDigest] : [shorts ? shortsDigest : reelsDigest];
  if (!digests.every(value => /^[a-f0-9]{64}$/.test(value || ''))) return res.status(503).end();
  const code = req.body?.code;
  if (typeof code !== 'string' || code.length > 40) return res.status(403).end();
  const normalized = code.toUpperCase().replace(/[\s-]/g, '');
  const supplied = createHash('sha256').update(normalized).digest();
  if (!digests.some(digest => timingSafeEqual(supplied, Buffer.from(digest, 'hex')))) return res.status(403).end();
  if (setup) {
    const setupKey = process.env.BCC_COMMON_SETUP_KEY;
    if (!/^[a-f0-9]{64}$/.test(setupKey || '')) return res.status(503).end();
    return res.json({key: setupKey});
  }
  const key = process.env.BCC_CLASSROOM_PREVIEW_V5;
  if (!shorts && !/^[a-f0-9]{64}$/.test(key || '')) return res.status(503).end();
  const lessonKey = shorts ? scryptSync(normalized, 'bcc-shorts-student-v1', 32).toString('hex') : key;
  return res.json({key: lessonKey});
}
