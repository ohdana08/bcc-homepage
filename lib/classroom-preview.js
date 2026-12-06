import { requireAdmin } from './project-instruction/handler.js';
import {createHmac} from 'node:crypto';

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
    const user=await requireAdmin(db, req);
    if(!user.email_confirmed_at || user.email?.toLowerCase()!=='ohdana08@gmail.com')return res.status(403).end();
    if (req.query?.course === "instructor-access") return res.json({ instructor: true });
    const env = deps.env || process.env;
    const keys = new Map([
      ['reels-skills', env.BCC_REELS_SKILLS_INSTRUCTOR_KEY],
      ['reels', env.BCC_CLASSROOM_PREVIEW_V5],
      ['shorts', env.BCC_SHORTS_INSTRUCTOR_KEY],
      ['seo', env.BCC_SEO_INSTRUCTOR_KEY_V2],
      ['stock-report', env.BCC_STOCK_REPORT_INSTRUCTOR_KEY],
      ['camellia-scroll', env.BCC_STOCK_REPORT_INSTRUCTOR_KEY && createHmac('sha256', env.BCC_STOCK_REPORT_INSTRUCTOR_KEY).update('bcc-camellia-scroll-v1').digest('hex')],
      ['game-agent', env.BCC_GAME_AGENT_INSTRUCTOR_KEY],
      ['fm-report', env.BCC_FM_REPORT_INSTRUCTOR_KEY],
      ['card-publishing', env.BCC_CARD_PUBLISHING_INSTRUCTOR_KEY],
      ['creative-promo', env.BCC_CREATIVE_PROMO_INSTRUCTOR_KEY],
      ['instagram-dm', env.BCC_INSTAGRAM_DM_INSTRUCTOR_KEY],
      ['instagram-reels', env.BCC_INSTAGRAM_REELS_INSTRUCTOR_KEY],
      ['cardnews', env.BCC_CARDNEWS_INSTRUCTOR_KEY]
    ]);
    const course = req.query?.course ?? 'reels';
    if (!keys.has(course)) return res.status(403).end();
    const key = keys.get(course);
    if (!key || !/^[a-f0-9]{64}$/.test(key)) throw new Error();
    // Video previews import protected setup modules. Student setup sessions stay closed.
    if (['reels','shorts'].includes(course) && env.SUPABASE_SERVICE_ROLE_KEY) {
      const expires=String(Date.now()+3600000);
      const signature=createHmac('sha256',env.SUPABASE_SERVICE_ROLE_KEY).update('instructor-setup:'+expires).digest('hex');
      res.setHeader('Set-Cookie','__Secure-bcc-instructor-setup='+expires+'.'+signature+'; Path=/classroom; Max-Age=3600; Secure; HttpOnly; SameSite=Lax');
    }
    return res.json({key});
  } catch (error) {
    return res.status([401, 403].includes(error.status) ? error.status : 503).end();
  }
}
