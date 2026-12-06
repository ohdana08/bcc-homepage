import test from 'node:test';
import assert from 'node:assert/strict';
import {classroomPreview} from '../lib/classroom-preview.js';

for (const [label, token, user, admin, expected] of [
  ['anonymous', null, null, false, 401],
  ['expired session', 'expired', null, false, 401],
  ['ordinary account', 'valid', {id:'student'}, false, 403],
  ['instructor', 'valid', {id:'instructor',email:'ohdana08@gmail.com',email_confirmed_at:'2026-01-01'}, true, 200]
]) {
  test('classroom preview access: '+label, async () => {
    const db = {
      auth:{getUser:async () => ({data:{user}})},
      from:() => ({select:() => ({eq:() => ({maybeSingle:async () => ({data:{is_admin:admin}})})})})
    };
    const headers = {};
    const res = {code:200, setHeader:(k,v)=>{headers[k]=v;},status(n){this.code=n;return this;}, end(){},json(body){this.body=body;}};
    await classroomPreview({method:'GET',headers:token?{authorization:'Bearer '+token}:{}},res,{db,env:{BCC_CLASSROOM_PREVIEW_V5:'a'.repeat(64)}});
    assert.equal(res.code,expected);
    assert.equal(Boolean(res.body?.key),expected===200);
    assert.match(headers['Cache-Control'],/no-store/);
  });
}

test('game-agent uses its instructor key and keeps student entry closed', async () => {
  const {studentEntryClosed} = await import('../classroom/access-state.js');
  assert.equal(studentEntryClosed('game-agent'), true);
  const env = {BCC_GAME_AGENT_INSTRUCTOR_KEY:'b'.repeat(64)};
  const db = {
    auth:{getUser:async () => ({data:{user:{id:'instructor',email:'ohdana08@gmail.com',email_confirmed_at:'2026-01-01'}}})},
    from:() => ({select:() => ({eq:() => ({maybeSingle:async () => ({data:{is_admin:true}})})})})
  };
  const res = {setHeader(){},status(n){this.code=n;return this;},end(){},json(body){this.body=body;}};
  await classroomPreview({method:'GET',query:{course:'game-agent'},headers:{authorization:'Bearer synthetic'}},res,{db,env});
  assert.equal(res.body?.key,env.BCC_GAME_AGENT_INSTRUCTOR_KEY);
});
