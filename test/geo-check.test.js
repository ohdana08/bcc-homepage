import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assess,readFileData} from '../geo-check/model.js';
import {audit,publicAddress,publicPage} from '../lib/geo-check/public-audit.js';
import handler from '../api/geo-audit.js';
test('all 1,024 answer patterns separate unknowns, readiness and actual visibility',()=>{
  for(let n=0;n<1024;n++){
    const input=Array.from({length:5},(_,k)=>(n>>(2*k))&3);
    const r=assess(input);
    assert.equal(r.total,input.reduce((sum,i)=>sum+(i===3?0:i*10),0));
    assert.equal(r.scale,input.filter(i=>i!==3).length*20);
    assert.ok(r.plan.length>0);
    assert.ok(r.total<=r.scale);
  }
  assert.equal(assess([3,3,3,3,3]).summary,'확인 전');
  assert.throws(()=>assess([0,1,2]));
});
test('public page policy is enforced again for every hop and every resolved address',async()=>{
  for(const v of ['127.0.0.1','192.168.0.1','10.2.3.4','::1','169.254.1.1','100.64.1.2','224.1.1.1'])assert.equal(publicAddress(v),false);
  for(const v of ['http://example.org','https://localhost/','https://example.org:3000/','https://example.org/?token=a','https://example.org/#a','https://[::1]/']) assert.throws(()=>publicPage(v));
  const url='https://www.example.org/';
  const lookup=async()=>['1.1.1.1'];
  let hits=0;
  const redirect=async()=>{hits++;return new Response(null,{status:302,headers:{location:'https://unrelated.example.org/'}})};
  await assert.rejects(audit(url,async()=>['1.1.1.1','10.1.1.1'],redirect));
  assert.equal(hits,0);
  await assert.rejects(audit(url,lookup,redirect));
  assert.equal(hits,1);
});
test('existing engine, desktop format and AI observations round-trip',async()=>{
  const src=readFileSync(new URL('../geo-check/index.html',import.meta.url),'utf8');
  const report=await audit('https://www.example.org/',async()=>['1.1.1.1'],async (url,ip)=>{
    assert.equal(ip,'1.1.1.1');
    return url.pathname.endsWith('.txt')? new Response(null,{status:404}):new Response(src,{headers:{'content-type':'text/html'}});
  });
  assert.ok(report.items.length>10);
  assert.ok(!JSON.stringify(report).includes('<!doctype html>'));
  const rows=readFileData(report);
  rows.observations.push({question:'test',mention:'없음',time:'2026-12-14T19:00',model:'test',note:'',citation:''});
  assert.deepEqual(readFileData(JSON.parse(JSON.stringify(rows))),rows);
  for(const invalid of [null,{}, {reports:[],observations:[{}]}, {...report,score:101}])assert.throws(()=>readFileData(invalid));
});
test('API rejects invalid requests without running a scan',async()=>{
  const req={headers:{origin:'https://bccconsulting.kr','content-type':'application/json'},method:'POST',body:{url:'invalid'}};
  const response={setHeader(){},status(code){this.code=code;return this},json(){return this.code}};
  assert.equal(await handler(req,response),400);
  assert.equal(await handler({...req,headers:{}},response),403);
  assert.equal(await handler({...req,method:'GET'},response),405);
});
