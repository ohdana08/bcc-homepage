import {createHmac} from 'node:crypto';
import {requireOwner} from '../lib/classroom-owner.js';
import {supabaseAdmin} from '../lib/supabase.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST')return res.status(405).end();
 try{
  await requireOwner(supabaseAdmin(),req);
  const expires=String(Date.now()+30*60*1000);
  const sig=createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY).update('classroom-owner:'+expires).digest('hex');
  res.setHeader('Set-Cookie','__Secure-bcc-classroom='+expires+'.'+sig+'; Path=/classroom; Max-Age=1800; HttpOnly; Secure; SameSite=Strict');
  return res.status(204).end();
 }catch(e){return res.status(e.status||503).end()}
}
