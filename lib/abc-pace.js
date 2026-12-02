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
    if(write){
      const db=supabaseAdmin();
      if(!req.headers.authorization)return res.status(401).end();
      const user=await requireAdmin(db,req);
      if(!user.email_confirmed_at || user.email?.toLowerCase()!=='ohdana08@gmail.com')return res.status(403).end();
    }
    if(write && req.body?.action==='preview'){
      const suffix=new Map([['fm-report','a'],['first-report','b'],['agentic-practice','c']]).get(req.body.course);
      if(!suffix)return res.status(400).end();
      return classroomEntry({...req,body:{course:req.body.course,code:'20261202'+suffix}},res);
    }
    return res.json({step:abcSteps.length,day:koreaClassDate()});
  }catch(e){return res.status([401,403].includes(e.status)?e.status:503).end()}
}
