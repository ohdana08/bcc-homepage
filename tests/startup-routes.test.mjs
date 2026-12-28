import test from 'node:test';
import assert from 'node:assert/strict';
import {configure, routes} from '../tools/chatbots/startup.mjs';
import {buildPrompt} from '../tools/chatbots/prompt-lib.js';

for (const [key,route] of Object.entries(routes)) {
  test('창업 코치 '+key, () => {
    const bot = configure({id:'business-process'},route);
    assert.equal(bot.steps.length,5);
    const answers = Object.fromEntries(bot.steps.map(s=>[s.key,key+s.key]));
    const result = buildPrompt(bot,answers);
    for (const value of Object.values(answers)) assert.ok(result.includes(value));
    assert.ok(result.includes(route.start));
    assert.match(result,/제1원칙/);
    assert.match(result,/9\. 성공 및 실패 판단 기준/);
    assert.doesNotMatch(result,/\{\{|추가 질문 없이/);
  });
}

test('발굴 전용 질문과 선택 절차는 다른 유형에 섞이지 않는다', () => {
  for (const [key,route] of Object.entries(routes)) {
    const bot = configure({id:'business-process'},route);
    const prompt = buildPrompt(bot,{q0:'통학',q1:'몰라요',q2:'없어요',q3:'영상',q4:'수요일'});
    assert.deepEqual(bot.steps.map(s => s.key), ['q0','q1','q2','q3','q4']);
    assert.equal(prompt.includes('[아이디어 발산'),key==='discover');
    if (key==='discover') {
      for (const rule of ['최대 2번','3개 업종','3개 고객군','새 분야로 다시 뽑기','선택한 소재만','무료 대안','통학','수요일']) assert.ok(prompt.includes(rule));
    }
  }
});

test('상품화 결과물과 수익성 검증 인계는 2번에서만 요구한다', () => {
  for (const [key,route] of Object.entries(routes)) {
    const bot = configure({id:'business-process'},route);
    const prompt = buildPrompt(bot,{q0:'알바 첫날',q1:'사장님',q2:'누락 확인',q3:'사진',q4:'수요일'});
    assert.equal(prompt.includes('[상품 설계 실습]'),key==='design');
    if (key !== 'design') continue;
    for (const field of ['수정 횟수','실제 지불 의사','건당 원가','고객에게 보여줄 샘플','판매용 상품 소개서','첫 제안 메시지','예상 반론 3개','3번 수익성 검증에 붙여넣기',routes.validate.questions.map(q=>q[0]).join(' / ')]) assert.ok(prompt.includes(field),field);
  }
});
