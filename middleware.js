export const config={matcher:['/classroom/owner.html','/classroom/owner-login.html']};
export default function middleware(req){
 return Response.redirect(new URL('/classroom/',req.url),302);
}
