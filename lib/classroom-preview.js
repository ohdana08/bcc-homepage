import { requireAdmin } from './project-instruction/handler.js';

export async function classroomPreview(req, res, deps = {}) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Authorization');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  if (!req.headers?.authorization) return res.status(401).end();
  try {
    const db = deps.db || (await import('./supabase.js')).supabaseAdmin();
    await requireAdmin(db, req);
    const env = deps.env || process.env;
    const key = req.query?.course === 'shorts' ? env.BCC_SHORTS_INSTRUCTOR_KEY : env.BCC_CLASSROOM_PREVIEW_V5;
    if (!key || !/^[a-f0-9]{64}$/.test(key)) throw new Error();
    return res.json({key});
  } catch (error) {
    return res.status([401, 403].includes(error.status) ? error.status : 503).end();
  }
}
