import {normalizeAI} from '../ai-attribution.js';
import {validTags,isId} from '../../geo-check/traffic.js';

const limits=new Map();
export async function handleGeoFunnel(req,res,dependencies={}){
  res.setHeader('Cache-Control','private, no-store');
  const reply=status=>res.status(status).json({ok:status===200});
  if(req.method!=='POST')return reply(405);
  if(!['https://bccconsulting.kr','https://www.bccconsulting.kr'].includes(req.headers.origin)
    || !/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')
    || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin'))return reply(403);
  const row=req.body;
  const ai=row?.step==='ai_visit'?normalizeAI(row):null;
  if(ai){
    if(!ai.visit || Object.keys(row).length!==4 || JSON.stringify(row).length>200)return reply(400);
  }else{
  if(Number(req.headers['content-length'])>512 || !row || typeof row!=='object' || JSON.stringify(row).length>512
    || !isId(row.id) || !validTags(row) || (row.step==='landing'&&!row.audience) || !['landing','visit','start','finish','audit','submitted'].includes(row.step))return reply(400);
  if('audience' in row && !['test','class','prospect','unknown'].includes(row.audience))return reply(400);
  const keys=['audience','id','channel','medium','campaign','content','step'];
  if(row.step==='submitted'){
    if(typeof row.afterCheck!=='boolean'||!isId(row.reference)||!['agency','education'].includes(row.intent))return reply(400);
    keys.push('reference','intent','afterCheck');
  }
  if(Object.keys(row).some(k=>!keys.includes(k)))return reply(400);
  }
  // A short per-instance burst guard. No network address goes into a database or log.
  const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'').split(',')[0];
  const now=Date.now();
  for(const [key,b] of limits)if(b.until<=now)limits.delete(key);
  const bucket=limits.get(ip)||{n:0,leads:0,until:now+60000};
  if(limits.size>=2000 || ++bucket.n>120 || (row.reference && ++bucket.leads>15))return reply(429);
  limits.set(ip,bucket);
  try{
    const db=dependencies.db||(await import('../supabase.js')).supabaseAdmin();
    if(ai){
      const {error}=await db.from('bcc_ai_visits').insert({id:ai.visit,provider:ai.provider,evidence:ai.evidence});
      return reply(error && error.code!=='23505'?503:200);
    }
    if(row.step==='landing'){
      const {error}=await db.rpc('geo_landing',{p_id:row.id,p_channel:row.channel,
        p_medium:row.audience[0]+':'+row.medium,p_campaign:row.campaign,p_content:row.content});
      return reply(error?503:200);
    }
    const {error}=await db.rpc('geo_record',{p_id:row.id,p_step:row.afterCheck?'submitted_after_check':row.step,p_channel:row.channel,
      // Legacy rows have no prefix. Two characters plus longest allowed medium fits varchar limit 16.
      p_medium:(row.audience?row.audience[0]+':':'')+row.medium,p_campaign:row.campaign,p_content:row.content,
      p_reference:row.reference||null,p_intent:row.intent||null});
    return reply(error?503:200);
  }catch{return reply(503)}
}
