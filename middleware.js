export const config={matcher:['/classroom/owner.html','/classroom/owner-login.html','/classroom/setup/:path*','/classroom/common-setup-v1.bin']};
export default async function middleware(req){
 const url=new URL(req.url);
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
