import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { normalizePayload } from '../lib/lecture-request.js';
const script = readFileSync(new URL('../assets/lecture-entry.js', import.meta.url),'utf8');
for (const [ref, query, channel] of [
  ['https://m.search.naver.com/', '', '네이버 검색'],
  ['https://m.blog.naver.com/', '', '네이버 블로그'],
  ['', '?utm_source=kakao&utm_medium=messenger', '카카오톡'],
  ['', '', '출처 확인 불가'],
]) {
  test('접수까지 유입 경로 보존 · ' + channel, () => {
    const storage = new Map();
    function visit(path, referrer) {
      const window = {};
      vm.runInNewContext(script, { window, URL, location: new URL(path,'https://bccconsulting.kr'), document:{referrer,cookie:''}, sessionStorage:{ getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)} });
      return window.BCCLectureEntry;
    }
    visit('/education.html'+query, ref);
    const entry = visit('/lecture-request/','https://bccconsulting.kr/education.html');
    const result = normalizePayload({institution_name:'기관',contact_name:'담당',contact_email:'qa@example.org',audience:'실무자',purpose:'교육',entry});
    assert.deepEqual(result.entry,{channel,landing:'교육 소개'});
    assert.equal(visit('/lecture-request/?mode=edit',''),undefined);
  });
}
test('네이버 글별 링크와 모바일 원문 주소를 접수 메타데이터로 보존', () => {
  for (const [query, referrer] of [
    ['?utm_source=naver_blog&bcc_post=biz_cc%2F123456',''],
    ['', 'https://m.blog.naver.com/biz_cc/123456'],
    ['', 'https://blog.naver.com/PostView.naver?blogId=biz_cc&logNo=123456'],
  ]) {
    const store = new Map();
    function visit(path, referrer) {
      const window = {};
      vm.runInNewContext(script,{window,URL,location:new URL(path,'https://bccconsulting.kr'),document:{referrer,cookie:''},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
      return window.BCCLectureEntry;
    }
    visit('/education.html'+query,referrer);
    const entry=visit('/lecture-request/','https://bccconsulting.kr/education.html');
    assert.equal(normalizePayload({institution_name:'기관',contact_name:'담당',contact_email:'qa@example.org',audience:'실무자',purpose:'교육',entry}).entry.blogPost,'biz_cc/123456');
  }
});
