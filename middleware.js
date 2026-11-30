export const config={matcher:'/classroom/:path*'};
export default async function middleware(req){
 const url=new URL(req.url),path=url.pathname;
 if(['/classroom','/classroom/','/classroom/index.html','/classroom/cardnews-student.html','/classroom/owner-login.html','/classroom/owner-login.js'].includes(path)||path.startsWith('/classroom/goseong/'))return;
 const cookie=(req.headers.get('cookie')||'').match(/(?:^|;\s*)__Secure-bcc-classroom=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
 if(cookie && Number(cookie[1])>Date.now() && process.env.SUPABASE_SERVICE_ROLE_KEY){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(process.env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const signature=Uint8Array.from(cookie[2].match(/../g),s=>parseInt(s,16));
  if(await crypto.subtle.verify('HMAC',key,signature,enc.encode('classroom-owner:'+cookie[1])))return;
 }
 if(path.endsWith('/')||path.endsWith('.html')||!path.split('/').pop().includes('.')){
  const target=new URL('/classroom/owner-login.html',url);
  target.searchParams.set('next',path+url.search);
  return new Response(null,{status:302,headers:{Location:target.href,'Cache-Control':'private, no-store'}});
 }
 return new Response(null,{status:403,headers:{'Cache-Control':'private, no-store'}});
}
