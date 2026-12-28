import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {entry,recentCheck,attribution,cleanPath,testing,leadSource,channels,mediums} from '../geo-check/traffic.js';
import {handleGeoFunnel} from '../lib/geo-check/funnel.js';
import {totals} from '../lecture-operations/geo.js';

const origin='https://bccconsulting.kr';
test('short profile paths preserve the full campaign and channel on BCC',()=>{
  const {redirects}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  for(const [slug,channel] of Object.entries({ig:'instagram',tt:'tiktok',nc:'naver_clip'})){
    const routes=redirects.filter(r=>r.source==='/g/'+slug);
    assert.equal(routes.length,1);
    assert.equal(routes[0].permanent,false);
    const target=new URL(routes[0].destination,origin);
    assert.equal(target.origin,origin);
    assert.equal(target.pathname,'/geo-check/');
    assert.deepEqual(attribution(target),{channel,medium:'social',campaign:'geo_check',content:'profile'});
  }
});
const url=(s='')=>new URL(origin+'/geo-check/'+s);
const tagged=url('?utm_source=ig&utm_medium=social&utm_campaign=geo_check&utm_content=profile');
const sample={id:randomUUID(),...attribution(tagged),step:'finish'};
test('specific channel beats referrer, private query and spoofed domains never propagate',()=>{
  assert.equal(attribution(tagged,'https://www.youtube.com/').channel,'instagram');
  for(const [host,channel] of [['m.blog.naver.com','naver_blog'],['clip.naver.com','naver_clip'],['instagram.com.evil.example','other'],['l.instagram.com','instagram'],['gemini.google.com','gemini'],['chatgpt.com','chatgpt']]){
    assert.equal(attribution(url(),'https://'+host+'/a').channel,channel);
  }
  const raw=url('?utm_source=naver-clip&email=secret@example.com&utm_campaign=01012345678&utm_content=person%40example.com&token=secret#consult');
  assert.equal(cleanPath(raw,attribution(raw)),'/geo-check/?utm_source=naver_clip#consult');
  for(const query of ['?qa=1','?bcc_analytics_debug=1','#qa','?utm_source=internal_qa'])assert.ok(testing(url(query)));
});
test('same-tab tagged landing survives internal referrer, campaign change and expiry create fresh visits',()=>{
  let stored;
  const storage={getItem:()=>stored,setItem:(_,v)=>{stored=v}};
  const first=entry(new URL(origin+'/?utm_source=naver_clip'),'',storage,0,randomUUID,true);
  assert.equal(recentCheck(storage,0),undefined);
  const next=entry(url(),origin+'/geo-education/',storage,1,randomUUID);
  assert.deepEqual(next,first);
  assert.deepEqual(recentCheck(storage,1),next);
  assert.equal(attribution(url("?utm_campaign=geo-video")).campaign,"geo-video");
  const social=entry(tagged,'',storage,2,randomUUID);
  assert.notEqual(social.id,next.id);
  assert.deepEqual(entry(tagged,'',storage,3,randomUUID),social);
  const later=entry(url(),'',storage,1800003,randomUUID);
  assert.notEqual(later.id,social.id);
  assert.equal(later.channel,'direct');
  assert.equal(entry(tagged,'',{getItem(){throw Error()},setItem(){throw Error()}},5,randomUUID).channel,'instagram');
});
test('accepted lead reference, source and intent fit existing intake limit',()=>{
  for(const channel of Object.keys(channels))for(const medium of mediums){
    const ref=randomUUID(),s=leadSource({channel,medium,campaign:'a'.repeat(32)},ref,'education');
    assert.ok(s.length<=200);assert.equal(new URLSearchParams(s).get('ref'),ref);
  }
});
test('public events accept known fields only, no financial, raw user or identity payload',async()=>{
  const calls=[];
  const db={rpc:async(...args)=>{calls.push(args);return {error:null}}};
  const res={setHeader(){},status(code){this.code=code;return this},json(){return this.code}};
  const run=(body,host=origin)=>handleGeoFunnel({body,method:'POST',headers:{origin:host,'content-type':'application/json'}},res,{db});
  for(const bad of [{audience:'invalid'},{id:'abc'},{channel:'custom'},{campaign:'name@example.com'},{campaign:'phone_010_2222_3333'},
    {case_id:randomUUID()},{step:'won'},{step:'payment'},{step:'submitted'},{intent:'agency'},{amount:1000},{name:'abc'},{message:'abc'}]){
    assert.equal(await run({...sample,...bad}),400);
  }
  assert.equal(await run(sample,'https://unrelated.example'),403);
  assert.equal(calls.length,0);
  assert.equal(await run(sample),200);
  const reference=randomUUID();
  assert.equal(await run({...sample,step:'submitted',reference,intent:'education',afterCheck:true}),200);
  for(const audience of ['test','class','prospect','unknown']){
    assert.equal(await run({...sample,audience,medium:'organic_social'}),200);
    assert.equal(calls.at(-1)[1].p_medium,audience[0]+':organic_social');
  }
  assert.equal(calls[1][1].p_reference,reference);assert.equal(calls[1][1].p_step,'submitted_after_check');
});
test('distinct confirmed cases, partial/refunded net deposits and unavailable ledger remain separate',()=>{
  const a={channel:'instagram',status:'won',amounts:{contract:100000,received:30000},case_id:'a'};
  const data={finance:true,groups:[],applications:[a,a,{...a,case_id:'b',amounts:null},{...a,case_id:'c',status:'lost',amounts:{contract:200000,received:0}},{...a,case_id:null}]};
  const {total}=totals(data);
  assert.equal(total.contracts,2);assert.equal(total.missing,1);assert.equal(total.received,30000);assert.equal(total.contract,100000);
  assert.equal(totals({...data,finance:false}).total.received,0);
});
test('audience segments retain legacy totals and campaign attribution',()=>{
  const groups=['t:','c:','p:','u:',''].map(prefix=>({channel:'instagram',medium:prefix+'social',visits:1,starts:1,finishes:0,audits:0,converted:0}));
  const data={groups,applications:[]};
  assert.equal(totals(data,'purpose').result.length,5);
  assert.equal(totals(data,'campaign').result.length,1);
  assert.equal(totals(data).total.visits,5);
});
