import {abcCourses,abcDay,koreaClassDate,STUDENT_ACCESS_CLOSED,studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from './classroom/access-state.js';
export const config={matcher:['/classroom/:path*']};
export default async function middleware(req){
 const url=new URL(req.url);
 const studentAsset=/^\/classroom\/student-([^/]+)\.bin$/.exec(url.pathname);
 const setup=url.pathname==='/classroom/setup'||url.pathname.startsWith('/classroom/setup/')||url.pathname==='/classroom/common-setup-v1.bin';
 const instructorOnly=setup||url.pathname==='/classroom/reels-v5.bin';
 if(instructorOnly){
  const instructor=(req.headers.get('cookie')||'').match(/(?:^|;\s*)__Secure-bcc-instructor-setup=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
  if(instructor&&Number(instructor[1])>Date.now()&&process.env.SUPABASE_SERVICE_ROLE_KEY){
   const enc=new TextEncoder();
   const key=await crypto.subtle.importKey('raw',enc.encode(process.env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
   if(await crypto.subtle.verify('HMAC',key,Uint8Array.from(instructor[2].match(/../g),part=>parseInt(part,16)),enc.encode('instructor-setup:'+instructor[1])))return;
  }
 }
 if(setup && url.pathname!=='/classroom/common-setup-v1.bin' && koreaClassDate()===abcDay){
  for(const course of abcCourses){
   const value=(req.headers.get('cookie')||'').split(/;\s*/).find(v=>v.startsWith('__Secure-bcc-lesson-'+course+'='))?.split('=')[1];
   if(!/^[a-f0-9]{64}$/.test(value||'') || !process.env.SUPABASE_SERVICE_ROLE_KEY)continue;
   const enc=new TextEncoder();
   const key=await crypto.subtle.importKey('raw',enc.encode(process.env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
   if(await crypto.subtle.verify('HMAC',key,Uint8Array.from(value.match(/../g),v=>parseInt(v,16)),enc.encode('google-lesson:'+course+':'+abcDay)))return;
  }
  if(['/classroom/setup','/classroom/setup/','/classroom/setup/index.html'].includes(url.pathname))return Response.redirect(new URL('/classroom/setup-entry.html',url),302);
  return new Response(null,{status:403});
 }
 // Send visitors to the existing class status page while keeping lesson files protected.
 if(STUDENT_ACCESS_CLOSED && ['/classroom/setup','/classroom/setup/','/classroom/setup/index.html'].includes(url.pathname)){
  return new Response(null,{status:302,headers:{Location:new URL('/classroom/setup-entry.html',url).href,'Cache-Control':'private, no-store'}});
 }
 if(STUDENT_ACCESS_CLOSED && (instructorOnly || (studentAsset && studentEntryClosed(/^(.+)-lesson-v1$/.exec(studentAsset[1])?.[1]))))return new Response(CLASSROOM_CLOSED_MESSAGE,{status:410,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store'}});
 if(studentAsset){
  const course=/^([a-z-]+)-lesson-v1$/.exec(studentAsset[1])?.[1];
  const signature=course && (req.headers.get('cookie')||'').split(/;\s*/).find(v=>v.startsWith('__Secure-bcc-lesson-'+course+'='))?.split('=')[1];
  if(signature && /^[a-f0-9]{64}$/.test(signature) && process.env.SUPABASE_SERVICE_ROLE_KEY){
   const enc=new TextEncoder();
   const key=await crypto.subtle.importKey('raw',enc.encode(process.env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
   if(await crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),p=>parseInt(p,16)),enc.encode(((course==='creative-promo'||abcCourses.includes(course))?'google-lesson:':'student-lesson:')+course+':'+koreaClassDate())))return;
  }
  return new Response(null,{status:403,headers:{'Cache-Control':'private, no-store'}});
 }
 if(!setup && !url.pathname.includes('/owner'))return;
 if(url.pathname.includes('/owner'))return Response.redirect(new URL('/classroom/',url),302);
 const cookie=(req.headers.get('cookie')||'').match(/(?:^|;\s*)__Secure-bcc-setup=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
 if(cookie&&Number(cookie[1])>Date.now()&&process.env.SUPABASE_SERVICE_ROLE_KEY){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(process.env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(await crypto.subtle.verify('HMAC',key,Uint8Array.from(cookie[2].match(/../g),part=>parseInt(part,16)),enc.encode('setup:'+cookie[1])))return;
 }
 if(url.pathname.endsWith('/')||url.pathname.endsWith('/setup')||url.pathname.endsWith('.html'))return Response.redirect(new URL('/classroom/setup-entry.html',url),302);
 return new Response(null,{status:403,headers:{'Cache-Control':'private, no-store'}});
}
