import {studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from '../classroom/access-state.js';
import { readFile } from 'node:fs/promises';
import { createDecipheriv, createHash } from 'node:crypto';
import { supabaseAdmin } from '../lib/supabase.js';

import {readProgress,advance} from '../lib/goseong-progress.js';

import {firstDayAccess} from '../lib/cardnews-first-use.js';

function roomBucket(value) {
  const code = typeof value === 'string' ? value.trim().toLowerCase().replace(/^20(?=\d{6}[a-z]$)/, '') : '';
  if (!/^(?:\d{6}[a-z]|\d{8}[a-z]{2,8})$/.test(code)) return null;
  const hash = createHash('sha256').update(code).digest('hex');
  // 2026-12-08 cardnews room (20261208card) opened at the instructor's request.
  if (hash === '1ea908560ec1db8e6aa7b5c2649524af3be36335959fff5ba3926bcba23eded1') return 'cardnews-room-' + hash.slice(0,24);
  // Keep existing attendance, progress and works when correcting the room code.
  if (hash === '4f2c1ed43407e9ea51acdff7672555f68d4cb3b3c07c51d36b2d90476b47e21b') return 'cardnews-room-a471e3ee9ca43b7f7088629a';
  const allowed = (process.env.CARDNEWS_ROOM_HASHES || '').split(',');
  return allowed.includes(hash) ? 'cardnews-room-' + hash.slice(0,24) : null;
}
const consent = 'BCC의 AI 홍보 콘텐츠 강의 모집 안내를 이메일로 받겠습니다.';
async function ensurePrivate(db,bucket) {
  let result = await db.storage.getBucket(bucket);
  if (!result.data && String(result.error?.message).includes('not found')) {
    await db.storage.createBucket(bucket, {public:false});
    result = await db.storage.getBucket(bucket);
  }
  if (result.error || result.data?.public !== false) throw Error('storage');
  return db.storage.from(bucket);
}
async function hasRecord(store,folder,name){
  const result=await store.list(folder,{search:name,limit:2});
  if(result.error)throw result.error;
  return result.data.some(row=>row.name===name);
}
async function listRoomUsers(store, folder) {
  const ids=[];
  for(let offset=0;;offset+=100){
    const {data,error}=await store.list(folder,{limit:100,offset,sortBy:{column:'name',order:'asc'}});
    if(error)throw error;
    for(const row of data){
      if(/^[a-f0-9-]{36}\.json$/.test(row.name))ids.push(row.name.slice(0,-5));
    }
    if(data.length<100)return ids;
  }
}

async function roomRoster(db,store,ownerId){
  const groups=await Promise.all(['attendance','first-use'].map(folder=>listRoomUsers(store,folder)));
  const ids=[...new Set(groups.flat())].filter(id=>id!==ownerId);
  const emails=[];
  for(let i=0;i<ids.length;i+=10){
    const users=await Promise.all(ids.slice(i,i+10).map(id=>db.auth.admin.getUserById(id)));
    for(const {data,error} of users){
      if(error && error.status!==404)throw error;
      if(data?.user?.email)emails.push(data.user.email);
    }
  }
  return emails.sort();
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const action=req.query.action;
  const closed=studentEntryClosed('cardnews');
  if(action==='status') return res.json({open:!closed,message:closed?CLASSROOM_CLOSED_MESSAGE:undefined});
  if(req.method!=='POST') return res.status(405).end();
  if(closed && !['role','admin','view','advance'].includes(action))return res.status(410).json({error:'classroom_closed',message:CLASSROOM_CLOSED_MESSAGE});
  try {
    const bucket=roomBucket(req.body?.room);
    const progressFolder=bucket==='cardnews-room-a471e3ee9ca43b7f7088629a'?'progress-261130-live':'progress';
    if(!bucket)return res.status(403).end();
    if(action==='join')return res.json({ok:true});
    const db=supabaseAdmin();
    const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if(!token) return res.status(401).end();
    const {data:{user},error}=await db.auth.getUser(token);
    if(error||!user) return res.status(401).end();
    if(['role','admin','view','advance'].includes(action)){
      const owner=user.email_confirmed_at && user.email?.toLowerCase()==='ohdana08@gmail.com';
      if(!owner)return action==='role'?res.json({admin:false}):res.status(403).end();
      const {data}=await db.from('profiles').select('is_admin').eq('id',user.id).single();
      if(action==='role')return res.json({admin:data?.is_admin===true});
      if(!data?.is_admin) return res.status(403).end();
      const store=await ensurePrivate(db,bucket);
      if(action==='advance')return res.json(await advance(store,req.body?.step,progressFolder));
      if(action==='admin'){
        const entries=[];
        for(let offset=0;;offset+=100){
          const page=await store.list('works',{limit:100,offset});
          if(page.error) throw page.error;
          entries.push(...page.data.map(x=>x.name));
          if(page.data.length<100)break;
        }
        return res.json({entries,progress:await readProgress(store,progressFolder),roster:await roomRoster(db,store,user.id)});
      }
      const name=req.body?.name;
      if(!/^[\da-f-]{36}(?:\.[\da-f-]{36})?\.json$/.test(name))return res.status(400).end();
      const work=await store.download('works/'+name);
      if(work.error)throw work.error;
      const record=JSON.parse(await work.data.text());
      const optedIn=await hasRecord(store,'consents',name.split('.')[0]+'.json');
      return res.json({...record,consented:optedIn});
    }
    if(!user.email||!user.identities?.some(x=>x.provider==='google'))return res.status(403).end();
    const store=await ensurePrivate(db,bucket);
    if(action==='progress')return res.json(await readProgress(store,progressFolder));
    const name=user.id+'.json';
    const entries=[];
    for(let offset=0;;offset+=100){
      const page=await store.list('works',{search:user.id,offset,limit:100,sortBy:{column:'created_at',order:'desc'}});
      if(page.error)throw page.error;
      entries.push(...page.data.map(row=>row.name).filter(key=>key===name||key.startsWith(user.id+'.')));
      if(page.data.length<100)break;
    }
    if(action==='mine-list'){
      const saved=await store.upload('attendance/'+name,'1',{contentType:'text/plain',upsert:false});
      if(saved.error && String(saved.error.statusCode)!=='409' && !/already exists|duplicate/i.test(saved.error.message))throw saved.error;
      return res.json({entries});
    }
    if(action==='mine'){
      const key=req.body?.name||entries[0];
      if(!key)return res.json({cards:[]});
      if(!entries.includes(key))return res.status(403).end();
      const work=await store.download('works/'+key);
      if(work.error)throw work.error;
      return res.json({cards:(JSON.parse(await work.data.text())).cards});
    }
    if(!entries.length){
      let instructor=false;
      if(user.email_confirmed_at && user.email?.toLowerCase()==='ohdana08@gmail.com'){
        const profile=await db.from('profiles').select('is_admin').eq('id',user.id).single();
        instructor=profile.data?.is_admin===true;
      }
      if(!instructor && !await firstDayAccess(store,user.id,action==='lesson'))return res.status(410).end();
    }
    if(action==='lesson'){
      const bytes=await readFile(new URL('../classroom/goseong/lesson.bin',import.meta.url));
      const cipher=createDecipheriv('aes-256-gcm',Buffer.from(process.env.BCC_CARDNEWS_INSTRUCTOR_KEY,'hex'),bytes.subarray(0,12));
      cipher.setAuthTag(bytes.subarray(-16));
      const html=Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()]).toString();
      return res.json({html,progress:await readProgress(store,progressFolder)});
    }
    if(action==='submit'){
      const cards=req.body?.cards;
      if(!Array.isArray(cards)||cards.length!==8||!cards.every(s=>typeof s==='string'&&s.length<500000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(s)))return res.status(400).end();
      const attempt=req.body?.attempt;
      if(attempt!==undefined && !/^[a-f0-9-]{36}$/.test(attempt))return res.status(400).end();
      const path='works/'+(attempt?user.id+'.'+attempt+'.json':name);
      const saved=await store.upload(path,JSON.stringify({email:user.email,cards,submitted:new Date().toISOString()}),{contentType:'application/json',upsert:false});
      if(saved.error && String(saved.error.statusCode)!=='409'&&!/already exists/i.test(saved.error.message))throw saved.error;
      return res.json({submitted:true});
    }
    const exists=entries.length>0;
    if(action==='check')return res.json({submitted:exists});
    if(action!=='consent'||!exists)return res.status(400).end();
    const result=await store.upload('consents/'+name,JSON.stringify({email:user.email,consent,time:new Date().toISOString()}),{contentType:'application/json',upsert:false});
    if(result.error && String(result.error.statusCode)!=='409'&&!/already exists/i.test(result.error.message))throw result.error;
    return res.json({consented:true});
  }catch{return res.status(503).json({error:'처리에 실패했습니다. 잠시 후 다시 시도해 주세요.'});}
}
