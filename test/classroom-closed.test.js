import {koreaClassDate,matchesClassDate,cardnewsOpen,abcDay} from '../classroom/access-state.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {classroomEntry} from '../lib/classroom-entry.js';
import {classroomPreview} from '../lib/classroom-preview.js';
import setupEntry from '../api/setup-entry.js';
import goseong from '../api/goseong.js';
import middleware from '../middleware.js';

const response=()=>({code:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},end(){},json(body){this.body=body;}});
function closed(res){
  assert.equal(res.code,410);
  assert.equal(res.body.error,'classroom_closed');
  assert.equal(res.body.key,undefined);
  assert.equal(res.headers['Set-Cookie'],undefined);
  assert.match(res.headers['Cache-Control'],/no-store/);
}
test('closed code entry courses reject the requested code and normalized variants',()=>{
  for(const course of ['reels','shorts','higgsfield','stock-report','instagram-reels',...(cardnewsOpen()?[]:['cardnews'])]){
    for(const code of ['20261201a','20261201A','2026-1201a']){
      const res=response();classroomEntry({method:'POST',body:{course,code}},res);closed(res);
    }
  }
});
test('setup does not issue a session even for a matching configured code',()=>{
  const prior=process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH;
  process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH=createHash('sha256').update('20261201A').digest('hex');
  try{const res=response();setupEntry({method:'POST',body:{code:'20261201a'}},res);closed(res);}
  finally{if(prior===undefined)delete process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH;else process.env.BCC_STOCK_REPORT_STUDENT_CODE_HASH=prior;}
});
test('cardnews rejects new and existing student sessions before accessing stored records',{skip:cardnewsOpen()&&'cardnews open on its class day'},async()=>{
  for(const action of ['join','lesson','progress','mine-list','mine','submit','consent','check']){
    const res=response();await goseong({method:'POST',query:{action},body:{room:'20261201a'},headers:{authorization:'Bearer synthetic'}},res);closed(res);
  }
  const res=response();await goseong({method:'GET',query:{action:'status'}},res);assert.equal(res.body.open,false);
});
test('cardnews window is 2026-12-08 10:00 to 2026-12-10 23:59 KST',()=>{
  for(const [t,v] of [['2026-12-07T22:30:00+09:00',false],['2026-12-08T09:59:59+09:00',false],['2026-12-08T10:00:00+09:00',true],['2026-12-08T23:59:59+09:00',true],['2026-12-09T12:00:00+09:00',true],['2026-12-10T23:59:59+09:00',true],['2026-12-11T00:00:00+09:00',false]])assert.equal(cardnewsOpen(Date.parse(t)),v,t);
});
test('cardnews room 20261208card opens only inside its window',async()=>{
  const open=cardnewsOpen();
  for(const room of ['20261208card','20261208CARD',' 20261208card ']){
    const res=response();await goseong({method:'POST',query:{action:'join'},body:{room},headers:{}},res);
    if(open)assert.deepEqual([res.code,res.body],[200,{ok:true}]);else closed(res);
  }
  if(open)for(const room of ['20261208cards','20261208car','20261207card']){
    const res=response();await goseong({method:'POST',query:{action:'join'},body:{room},headers:{}},res);assert.equal(res.code,403);
  }
});
test('instructor cardnews actions retain authentication instead of becoming public',async()=>{
  const saved=Object.fromEntries(['CARDNEWS_ROOM_HASHES','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'].map(k=>[k,process.env[k]]));
  process.env.CARDNEWS_ROOM_HASHES=createHash('sha256').update('991231z').digest('hex');
  process.env.SUPABASE_URL='https://example.test';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-test-key';
  try{
    for(const action of ['role','admin','view','advance']){
      const res=response();await goseong({method:'POST',query:{action},body:{room:'991231z'},headers:{}},res);assert.equal(res.code,401);
    }
  }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
test('student bundles and setup routes are denied even with an existing cookie',async()=>{
  for(const path of ['/classroom/student-stock-report-lesson-v1.bin','/classroom/student-seo-lesson-v1.bin','/classroom/student-shorts-editor-v1.bin','/classroom/setup','/classroom/setup/','/classroom/setup/index.html','/classroom/common-setup-v1.bin','/classroom/reels-v5.bin']){
    const res=await middleware(new Request('https://example.test'+path,{headers:{cookie:'__Secure-bcc-setup=9999999999999.'+'a'.repeat(64)}}));
    assert.equal(res.status,410,path);assert.match(res.headers.get('cache-control'),/no-store/);
  }
});
test('instructor assets, preview pages, and catalog still pass through',async()=>{
  for(const path of ['/classroom/','/classroom/stock-report.html','/classroom/stock-report-lesson-v1.bin','/classroom/cardnews.html','/classroom/preview.js']){
    assert.equal(await middleware(new Request('https://example.test'+path)),undefined,path);
  }
});
test('authenticated video instructor can load setup dependencies while student and forged cookies remain blocked',async()=>{
  const prior=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret='synthetic-signing-secret';process.env.SUPABASE_SERVICE_ROLE_KEY=secret;
  const db={auth:{getUser:async()=>({data:{user:{id:'instructor',email:'ohdana08@gmail.com',email_confirmed_at:'2026-01-01'}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:true}})})})})};
  try{
    const res=response();
    await classroomPreview({method:'GET',headers:{authorization:'Bearer synthetic'},query:{course:'reels'}},res,{db,env:{BCC_CLASSROOM_PREVIEW_V5:'a'.repeat(64),SUPABASE_SERVICE_ROLE_KEY:secret}});
    assert.equal(res.code,200);
    const cookie=res.headers['Set-Cookie'].split(';')[0];
    assert.match(res.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Lax/);
    for(const path of ['/classroom/setup/video-lessons.js','/classroom/setup/examples/example.mp4','/classroom/reels-v5.bin']){
      assert.equal(await middleware(new Request('https://example.test'+path,{headers:{cookie}})),undefined);
      const expires=String(Date.now()+3600000);
      for(const invalid of ['__Secure-bcc-setup='+expires+'.'+createHmac('sha256',secret).update('setup:'+expires).digest('hex'),cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a'),'__Secure-bcc-instructor-setup=1000000000000.'+createHmac('sha256',secret).update('instructor-setup:1000000000000').digest('hex')]){
        assert.equal((await middleware(new Request('https://example.test'+path,{headers:{cookie:invalid}}))).status,410);
      }
    }
    assert.equal((await middleware(new Request('https://example.test/classroom/student-seo-lesson-v1.bin',{headers:{cookie}}))).status,410);
    const student=response();
    const studentDb={auth:{getUser:async()=>({data:{user:{id:'student',email:'student@example.test'}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{is_admin:false}})})})})};
    await classroomPreview({method:'GET',headers:{authorization:'Bearer synthetic'}},student,{db:studentDb,env:{BCC_CLASSROOM_PREVIEW_V5:'a'.repeat(64),SUPABASE_SERVICE_ROLE_KEY:secret}});
    assert.equal(student.code,403);assert.equal(student.headers['Set-Cookie'],undefined);
  }finally{if(prior===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=prior;}
});

test('open courses require their own codes and allow their encrypted bundles', async () => {
  for (const [course, name] of [['instagram-dm','BCC_INSTAGRAM_DM_CODE_HASH'], ['homepage-prompt','BCC_HOMEPAGE_PROMPT_CODE_HASH']]) {
    const prior = process.env[name];
    const code = koreaClassDate()+'A';
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
    process.env[name] = createHash('sha256').update(code.replace('-', '').toUpperCase()).digest('hex');
    try {
      const ok = response(), wrong = response();
      classroomEntry({method:'POST',body:{course,code}},ok);
      classroomEntry({method:'POST',body:{course,code:'other'}},wrong);
      assert.equal(ok.code,200);
      const again=response(),altered=response(),other=response();
      classroomEntry({method:'POST',body:{course,ticket:ok.body.ticket}},again);
      assert.equal(again.body.key,ok.body.key);
      classroomEntry({method:'POST',body:{course,ticket:'X'+ok.body.ticket.slice(2)}},altered);
      assert.equal(altered.code,403);
      classroomEntry({method:'POST',body:{course:'youtube-plan',ticket:ok.body.ticket}},other);
      assert.equal(other.code,403);
      assert.equal(wrong.code,403);
      const url='https://example.test/classroom/student-'+course+'-lesson-v1.bin';
      assert.equal((await middleware(new Request(url))).status,403);
      assert.equal(await middleware(new Request(url,{headers:{cookie:ok.headers['Set-Cookie'].split(';')[0]}})),undefined);
    } finally {
      if(secret===undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY=secret;
      if (prior === undefined) delete process.env[name]; else process.env[name] = prior;
    }
  }
});

test('ABC courses open only on their class day and then require Google sign-in', t => {
  const names={'fm-report':'BCC_FM_REPORT_STUDENT_CODE_HASH','first-report':'BCC_FIRST_REPORT_STUDENT_CODE_HASH','agentic-practice':'BCC_AGENTIC_PRACTICE_CODE_HASH'};
  const prior=Object.fromEntries(Object.values(names).concat('SUPABASE_SERVICE_ROLE_KEY').map(n=>[n,process.env[n]]));
  process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
  Object.entries(names).forEach(([course,n],i)=>{process.env[n]=createHash('sha256').update(abcDay+'ABC'[i]).digest('hex');});
  t.mock.timers.enable({apis:['Date']});
  try {
    for(const [course,i] of Object.keys(names).map((c,i)=>[c,i])){
      const code=abcDay+'ABC'[i];
      t.mock.timers.setTime(Date.parse(abcDay.slice(0,4)+'-'+abcDay.slice(4,6)+'-'+abcDay.slice(6)+'T12:00:00+09:00'));
      const open=response(), wrong=response();
      classroomEntry({method:'POST',body:{course,code}},open);
      classroomEntry({method:'POST',body:{course,code:abcDay+'Z'}},wrong);
      assert.equal(open.code,200);
      assert.equal(open.body.loginRequired,true);
      assert.equal(open.body.key,undefined);
      assert.equal(open.headers['Set-Cookie'],undefined);
      assert.equal(wrong.code,403);
      t.mock.timers.setTime(Date.parse('2026-12-07T12:00:00+09:00'));
      const later=response();
      classroomEntry({method:'POST',body:{course,code}},later);
      closed(later);
    }
  } finally {
    t.mock.timers.reset();
    for(const [n,v] of Object.entries(prior)){if(v===undefined)delete process.env[n];else process.env[n]=v;}
  }
});

test('class code follows Korean midnight at both boundaries',()=>{
 const check=t=>matchesClassDate('20261202A',Date.parse(t));
 assert.equal(check('2026-12-01T14:59:59Z'),false);
 assert.equal(check('2026-12-01T15:00:00Z'),true);
 assert.equal(check('2026-12-02T14:59:59Z'),true);
 assert.equal(check('2026-12-02T15:00:00Z'),false);
});
