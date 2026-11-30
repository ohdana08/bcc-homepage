import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,scryptSync} from 'node:crypto';
import {classroomEntry} from '../lib/classroom-entry.js';
import {classroomPreview} from '../lib/classroom-preview.js';
const response=()=>({code:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},end(){},json(body){this.body=body;}});
test('stock classroom rejects absent/wrong/cross-course codes and derives only its key',()=>{
  const saved=process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH;
  process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH=createHash('sha256').update('TESTSTOCK99').digest('hex');
  try {
    for(const code of [undefined,'','WRONG','OTHERCOURSE99']){
      const res=response();classroomEntry({method:'POST',body:{course:'stock-report',code}},res);
      assert.equal(res.code,403);assert.equal(res.body,undefined);
    }
    const res=response();classroomEntry({method:'POST',body:{course:'stock-report',code:'test-stock99'}},res);
    assert.equal(res.code,200);assert.equal(res.body.key,scryptSync('TESTSTOCK99','bcc-stock-report-student-v1',32).toString('hex'));
    assert.notEqual(res.body.key,scryptSync('TESTSTOCK99','bcc-fm-report-student-v1',32).toString('hex'));
    assert.match(res.headers['Cache-Control'],/no-store/);
    const get=response();classroomEntry({method:'GET'},get);assert.equal(get.code,405);
    delete process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH;
    const missing=response();classroomEntry({method:'POST',body:{course:'stock-report',code:'TESTSTOCK99'}},missing);assert.equal(missing.code,503);
  }finally{if(saved===undefined)delete process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH;else process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH=saved;}
});
test('stock instructor access is separate from students and other courses',async()=>{
  for(const [label,user,admin,expected] of [
    ['anonymous',null,false,401],
    ['student',{id:'student',email:'student@example.test',email_confirmed_at:'2026-01-01'},false,403],
    ['different admin',{id:'admin',email:'other@example.test',email_confirmed_at:'2026-01-01'},true,403],
    ['instructor',{id:'owner',email:'ohdana08@gmail.com',email_confirmed_at:'2026-01-01'},true,200]
  ]){
    const db={auth:{getUser:async()=>({data:{user}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:admin}})})})})};
    const res=response();await classroomPreview({method:'GET',headers:user?{authorization:'Bearer synthetic'}:{},query:{course:'stock-report'}},res,{db,env:{BCC_STOCK_REPORT_INSTRUCTOR_KEY:'b'.repeat(64),BCC_FM_REPORT_INSTRUCTOR_KEY:'c'.repeat(64)}});
    assert.equal(res.code,expected,label);if(expected===200)assert.equal(res.body.key,'b'.repeat(64));else assert.equal(res.body,undefined);
  }
});
