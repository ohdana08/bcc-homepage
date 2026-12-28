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
