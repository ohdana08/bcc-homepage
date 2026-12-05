import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { normalizePayload } from '../lib/lecture-request.js';
const script = readFileSync(new URL('../assets/lecture-entry.js', import.meta.url),'utf8');
for (const [ref, query, channel, label = channel] of [
  ['https://m.search.naver.com/', '', '네이버 검색'],
  ['https://chatgpt.com/', '', '생성형 AI 검색', 'ChatGPT'],
  ['https://chat.openai.com/', '', '생성형 AI 검색', 'ChatGPT 기존 주소'],
  ['https://gemini.google.com/app', '', '생성형 AI 검색', 'Gemini'],
  ['https://perplexity.ai/', '', '생성형 AI 검색', 'Perplexity'],
  ['https://www.perplexity.ai/', '', '생성형 AI 검색', 'Perplexity www'],
  ['https://claude.ai/', '', '생성형 AI 검색', 'Claude'],
  ['https://copilot.microsoft.com/', '', '생성형 AI 검색', 'Copilot'],
  ['https://www.google.com/', '', '구글 검색', '일반 Google'],
  ['https://chatgpt.com.example.org/', '', '기타 외부 사이트', '유사 도메인'],
  ['', '?utm_source=chatgpt', '출처 확인 불가', 'AI 태그만 있음'],
  ['https://example.org/?next=https://chatgpt.com', '?utm_source=gemini', '기타 외부 사이트', '외부 도메인과 AI 태그'],
  ['http://chatgpt.com/', '', '기타 외부 사이트', '비 HTTPS 주소'],
  ['https://m.blog.naver.com/', '', '네이버 블로그'],
  ['https://search.daum.net/', '', '다음 검색'],
  ['', '?utm_source=kakao&utm_medium=messenger', '카카오톡'],
  ['', '', '출처 확인 불가'],
]) {
  test('접수까지 유입 경로 보존 · ' + label, () => {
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

test('직접 응답과 자동 유입은 서로 덮어쓰지 않는다', () => {
  const required = {institution_name:'기관',contact_name:'담당',contact_email:'qa@example.org',audience:'실무자',purpose:'교육'};
  const ai = '생성형 AI 검색 (ChatGPT·Gemini 등)';
  const html = readFileSync(new URL('../lecture-request/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<option>' + ai + '</option>'));
  const normalize = (channel, discovery_source) => normalizePayload({
    ...required, discovery_source, entry:{channel,landing:'강의 의뢰서',blogPost:'biz_cc/123456',referrer:'https://example.org/private'}
  });
  const self = normalize('출처 확인 불가', ai);
  assert.equal(self.discovery_source, ai);
  assert.deepEqual(self.entry, {channel:'출처 확인 불가',landing:'강의 의뢰서'});
  const auto = normalize('생성형 AI 검색', undefined);
  assert.equal(auto.discovery_source, '');
  assert.deepEqual(auto.entry, {channel:'생성형 AI 검색',landing:'강의 의뢰서'});
  const mixed = normalize('생성형 AI 검색', '지인·기관 추천');
  assert.equal(mixed.discovery_source, '지인·기관 추천');
  assert.equal(mixed.entry.channel, '생성형 AI 검색');
});

test('다른 탭의 AI 쿠키만으로 직접 방문을 AI 유입으로 기록하지 않는다', () => {
  const window = {};
  vm.runInNewContext(script, {
    window, URL, location:new URL('https://bccconsulting.kr/lecture-request/'),
    document:{referrer:'',cookie:'bcc_lecture_entry_v1=8.2'},
    sessionStorage:{ getItem:()=>null,setItem:()=>{} }
  });
  assert.equal(window.BCCLectureEntry.channel, '출처 확인 불가');
  assert.equal(window.BCCLectureEntry.landing, '강의 의뢰서');
});

test('AI 유입을 공유 쿠키에 쓰지 않는다', () => {
  const document = {referrer:'https://chatgpt.com/',cookie:''};
  vm.runInNewContext(script, {
    window:{}, URL, location:new URL('https://bccconsulting.kr/'),
    document, sessionStorage:{getItem:()=>null,setItem:()=>{}}
  });
  assert.equal(document.cookie, '');
});
