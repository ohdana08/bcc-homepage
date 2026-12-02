import {supabaseAdmin} from './supabase.js';
import {requireAdmin} from './project-instruction/handler.js';
import {koreaClassDate} from '../classroom/access-state.js';
import {classroomEntry} from './classroom-entry.js';
import {abcSteps} from '../classroom/abc-steps.js';

export async function abcPace(req,res){
  res.setHeader('Cache-Control','no-store');
  const write=req.method==='POST';
  if(!write && req.method!=='GET')return res.status(405).end();
  try{
    const db=supabaseAdmin();
    if(write){
      if(!req.headers.authorization)return res.status(401).end();
      const user=await requireAdmin(db,req);
      if(!user.email_confirmed_at || user.email?.toLowerCase()!=='ohdana08@gmail.com')return res.status(403).end();
    }
    if(write && req.body?.action==='preview'){
      const suffix=new Map([['fm-report','a'],['first-report','b'],['agentic-practice','c']]).get(req.body.course);
      if(!suffix)return res.status(400).end();
      return classroomEntry({...req,body:{course:req.body.course,code:'20261202'+suffix}},res);
    }
    const folder='abc-pace/'+koreaClassDate();
    const store=db.storage.from('cardnews-room-a471e3ee9ca43b7f7088629a');
    const {data,error}=await store.list(folder,{limit:100});
    if(error)throw error;
    const names=new Set(data.map(row=>row.name));
    let step=1;
    while(names.has('step-'+(step+1)) && step<abcSteps.length)step++;
    if(write){
      const target=req.body?.step;
      if(target!==step+1 || target>abcSteps.length)return res.status(409).json({step});
      const saved=await store.upload(folder+'/step-'+target,'1',{upsert:false,contentType:'text/plain'});
      if(saved.error && !/already exists|duplicate/i.test(saved.error.message))throw saved.error;
      step=target;
    }
    return res.json({step,day:koreaClassDate()});
  }catch(e){return res.status([401,403].includes(e.status)?e.status:503).end()}
}
