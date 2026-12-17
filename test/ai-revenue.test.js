import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {groupAI} from '../lecture-operations/ai.js';
import {handleGeoFunnel} from '../lib/geo-check/funnel.js';
const js=readFileSync(new URL('../assets/ai-entry.js',import.meta.url),'utf8');
function browser(){
 const data=new Map(), sent=[];
 const sessionStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 return (path,referrer='',navigator={})=>{
  const window={};
  vm.runInNewContext(js,{Date,window,sessionStorage,navigator,document:{referrer,addEventListener(){}},URL,location:new URL(path,'https://bccconsulting.kr'),crypto,fetch:async(_,o)=>sent.push(JSON.parse(o.body))});
  return {ai:window.BCCAI.get(),sent};
 };
}
test('AI landing survives BCC internal CTA without retaining private strings',()=>{
 const page=browser();
 const {ai,sent}=page('/?utm_source=chatgpt.com&private=hidden','https://chatgpt.com/c/hidden');
 assert.equal(ai.evidence,'both');
 for(const src of ['homepage','student_works','institution-menu','course_cardnews','course_shorts','ittools_gpts','project_instruction']){
  assert.equal(page('/lecture-request/?utm_source='+src,'https://bccconsulting.kr/').ai.visit,ai.visit);
 }
 assert.equal(sent.length,1);assert(!JSON.stringify(sent).includes('hidden'));
 assert.equal(page('/','https://naver.com/').ai,null);
});
test('ambiguous sources, opt out, QA, lookalikes and expired entries',()=>{
 const page=browser();
 for(const url of ['/?utm_source=gemini','/?utm_source=chatgpt&utm_source=gemini','/?qa=1'])
  assert.equal(page(url,'https://chatgpt.com/').ai,null);
 assert.equal(page('/','https://chatgpt.com.evil.example').ai,null);
 assert.equal(page('/','https://chatgpt.com/',{doNotTrack:'1'}).ai,null);
 const now=Date.now;
 try{assert(page('/?utm_source=chatgpt.com').ai);Date.now=()=>now()+1800100;assert.equal(page('/lecture-request/').ai,null)}finally{Date.now=now}
});
test('AI visit insert allowlist and duplicate retry',async()=>{
 const written=[];
 const db={from:t=>({insert:async v=>{assert.equal(t,'bcc_ai_visits');written.push(v);return {error:{code:'23505'}}}})};
 const send=body=>handleGeoFunnel({method:'POST',headers:{origin:'https://bccconsulting.kr','content-type':'application/json'},body},
 {setHeader(){},status(status){return {json(){return status}}}},{db});
 const [row]=browser()('/','https://gemini.google.com/app').sent;
 assert.equal(await send(row),200);assert.equal(await send({...row,email:'x'}),400);assert.equal(written.length,1);
});
test('confirmed contracts, partial receipts, mismatches and disabled finance',()=>{
 const a={provider:'claude',evidence:'utm',status:'won',kind:'lecture',case_id:'a',amounts:{contract:500,received:350}};
 const d={finance:true,visits:[],applications:[a,{...a,case_id:'b',reported:'ChatGPT'},{...a,case_id:'c',duplicate:true}]};
 const [valid,held]=groupAI(d);
 assert.deepEqual([valid.amount,valid.received,valid.contracts,held.received],[500,350,1,0]);
 assert.equal(groupAI({...d,finance:false})[0].received,0);
});
