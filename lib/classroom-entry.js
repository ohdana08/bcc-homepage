import {supabaseAdmin} from "./supabase.js";
import {abcCourses,matchesClassDate,koreaClassDate,studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from '../classroom/access-state.js';
import { randomBytes, createCipheriv, createDecipheriv, createHmac, createHash, scryptSync, timingSafeEqual } from 'node:crypto';

export function classroomEntry(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  if (studentEntryClosed(req.body?.course)) return res.status(410).json({error:'classroom_closed',message:CLASSROOM_CLOSED_MESSAGE});
  const course = req.body?.course ?? 'reels';
  const courses = new Map([
    ['reels-skills', {digest: 'd4e97b39f32c1ca09c6de06824d15654282f09727257bcfca8084ab888ae9bfb', bundleKey: process.env.BCC_REELS_SKILLS_STUDENT_KEY}],
    ['reels', {digest: process.env.BCC_REELS_CLASS_CODE_HASH}],
    ['shorts', {digest: process.env.BCC_SHORTS_STUDENT_CODE_HASH, salt: 'bcc-shorts-student-v1'}],
    ['higgsfield', {digest: process.env.BCC_HIGGSFIELD_STUDENT_CODE_HASH, salt: 'bcc-higgsfield-student-v1'}],
    ['stock-report', {digest: process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH, salt: 'bcc-stock-report-student-v1'}],
    ['card-publishing', {digest: '4ec0dc2c887a80d0af2608f376c909180de8cb472d35db9f7d16c170f05d57b2', salt: 'bcc-card-publishing-student-v1'}],
    ['creative-promo', {digest: '978484cbba83ec81a8ca76455440ad3bab306dff35921ff1ea8841c69107f74c', salt: 'bcc-creative-promo-student-v1'}],
    ['instagram-dm', {digest: process.env.BCC_INSTAGRAM_DM_CODE_HASH, salt: 'bcc-instagram-dm-student-v1'}],
    ['agentic-practice', {digest: process.env.BCC_AGENTIC_PRACTICE_CODE_HASH, salt: 'bcc-agentic-practice-student-v1'}],
    ['homepage-prompt', {digest: process.env.BCC_HOMEPAGE_PROMPT_CODE_HASH, salt: 'bcc-homepage-prompt-student-v1'}],
    ['youtube-plan', {digest: 'e79dcfbb528da6217f0584474962a3481e346900923aab8d73813c9cee9421ce', salt: 'bcc-youtube-plan-student-v1'}],
    ['first-report', {digest: process.env.BCC_FIRST_REPORT_STUDENT_CODE_HASH, salt: 'bcc-first-report-student-v1'}],
    ['fm-report', {digest: process.env.BCC_FM_REPORT_STUDENT_CODE_HASH, salt: 'bcc-fm-report-student-v1'}],
    ['instagram-reels', {digest: process.env.BCC_INSTAGRAM_REELS_STUDENT_CODE_HASH, salt: 'bcc-instagram-reels-student-v1'}],
    ['cardnews', {digest: process.env.BCC_CARDNEWS_STUDENT_CODE_HASH, salt: 'bcc-cardnews-student-v1'}]
  ]);
  const config = courses.get(course);
  if (!config) return res.status(403).end();
  const {digest, salt} = config;
  const key = Object.hasOwn(config, 'bundleKey') ? config.bundleKey : process.env.BCC_CLASSROOM_PREVIEW_V5;
  if (!(salt ? [digest] : [digest, key]).every(value => /^[a-f0-9]{64}$/.test(value || ''))) {
    return res.status(503).end();
  }
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return res.status(503).end();
  const now = Date.now();
  const ticketKey = createHmac('sha256',secret).update('classroom-resume-v1').digest();
  const context = Buffer.from(course+':'+koreaClassDate(now));
  let code = req.body?.code;
  if(req.body?.ticket !== undefined){
    try {
      const ticket=req.body.ticket;
      if(typeof ticket!=='string' || !/^[a-zA-Z0-9_-]{47,52}$/.test(ticket)) throw Error();
      const bytes=Buffer.from(ticket,'base64url');
      const decrypt=createDecipheriv('aes-256-gcm',ticketKey,bytes.subarray(0,12));
      decrypt.setAAD(context);
      decrypt.setAuthTag(bytes.subarray(12,28));
      code=Buffer.concat([decrypt.update(bytes.subarray(28)),decrypt.final()]).toString();
    } catch { return res.status(403).end(); }
  }
  if (typeof code !== 'string' || code.length > 40) return res.status(403).end();
  let normalized = code.toUpperCase().replace(/[\s-]/g, '');
  if(abcCourses.includes(course)){
    const source=abcCourses['ABC'.indexOf(normalized.slice(-1))];
    if(!source || createHash('sha256').update(normalized).digest('hex')!==courses.get(source).digest)return res.status(403).end();
    normalized=normalized.slice(0,-1)+'ABC'[abcCourses.indexOf(course)];
  }
  const verifier = config.bundleKey ? createHmac('sha256', config.bundleKey) : createHash('sha256');
  const supplied = verifier.update(normalized).digest();
  if (!timingSafeEqual(supplied, Buffer.from(digest, 'hex'))) return res.status(403).end();
  if (!matchesClassDate(normalized, now)) return res.status(410).json({error:'classroom_closed',message:CLASSROOM_CLOSED_MESSAGE});
  const promo = course === 'creative-promo';
  const day = koreaClassDate(now);
  const iv=randomBytes(12);
  const encrypt=createCipheriv('aes-256-gcm',ticketKey,iv);
  encrypt.setAAD(context);
  const encrypted=Buffer.concat([encrypt.update(normalized),encrypt.final()]);
  const ticket=Buffer.concat([iv,encrypt.getAuthTag(),encrypted]).toString('base64url');
  function grant(){
  const signature = createHmac('sha256',secret).update(((promo || abcCourses.includes(course))?'google-lesson:':'student-lesson:')+course+':'+day).digest('hex');
  const midnight = new Date(day.slice(0,4)+'-'+day.slice(4,6)+'-'+day.slice(6)+'T00:00:00+09:00').getTime()+86400000;
  res.setHeader('Set-Cookie','__Secure-bcc-lesson-'+course+'='+signature+'; Path=/classroom/; Secure; HttpOnly; SameSite=Strict; Expires='+new Date(midnight).toUTCString());
  const lessonKey = promo ? createHmac('sha256', process.env.BCC_CREATIVE_PROMO_INSTRUCTOR_KEY).update('creative-promo/student/google/v2').digest('hex') : salt ? scryptSync(normalized, salt, 32).toString('hex') : key;
    return res.json({key: lessonKey,ticket,day});
  }
  if(promo && !req.body?.ticket) return res.json({loginRequired:true,ticket,day});
  if(!promo && !abcCourses.includes(course))return grant();
  const token=req.headers?.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return res.json({loginRequired:true,ticket,day});
  return supabaseAdmin().auth.getUser(token).then(({data,error})=>{
    const u=data?.user;
    if(error || !(u?.app_metadata?.provider==='google' || u?.identities?.some(i=>i.provider==='google')))return res.json({loginRequired:true,ticket,day});
    return grant();
  });
}
