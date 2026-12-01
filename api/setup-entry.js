import {STUDENT_ACCESS_CLOSED,CLASSROOM_CLOSED_MESSAGE} from '../classroom/access-state.js';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
export default function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST')return res.status(405).end();
 if(STUDENT_ACCESS_CLOSED)return res.status(410).json({error:'classroom_closed',message:CLASSROOM_CLOSED_MESSAGE});
 const input=req.body?.code;
 if(typeof input!=='string'||!input.trim()||input.length>40)return res.status(403).end();
 const digest=createHash('sha256').update(input.toUpperCase().replace(/[\s-]/g,'')).digest();
 const valid=Object.entries(process.env).some(([name,value])=>
  /^BCC_(REELS_CLASS|[A-Z_]+_STUDENT)_CODE_HASH$/.test(name)&&/^[a-f0-9]{64}$/.test(value)&&timingSafeEqual(digest,Buffer.from(value,'hex')));
 if(!valid)return res.status(403).end();
 const exp=String(Date.now()+4*3600000);
 const sig=createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY).update('setup:'+exp).digest('hex');
 res.setHeader('Set-Cookie','__Secure-bcc-setup='+exp+'.'+sig+'; Path=/classroom; Max-Age=14400; Secure; HttpOnly; SameSite=Lax');
 return res.status(204).end();
}
