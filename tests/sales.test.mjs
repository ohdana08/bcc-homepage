import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,build} from '../tools/chatbots/sales.mjs'
const d={item:'시험',problem:'누락',price:29000,target:10,goal:2,channel:'점주',test:'판매',rule:'2명',sent:10,paid:1,gross:29000,refund:0,deposit:1,sell:60,talk:30,make:45,edit:15,hour:15000,direct:2000,ads:0,demo:true}
test('계획과 거래 분리',()=>{assert.match(analyze(d,false),/58,000원/);assert.doesNotMatch(build(d,false).report,/완납 총액/)})
test('예약금 제외, 영업 포함',()=>{assert.match(analyze(d,true),/10.0%.*[\s\S]*-10,500원/);assert.match(build(d,true).prompt,/가상 실습/)})
test('누락은 0과 다름',()=>assert.match(analyze({...d,ads:''},true),/잔여액 미확인/))
test('과대 집계와 초과 환불 방지',()=>{for(const x of [{refund:30000},{deposit:10},{paid:0},{sell:-1}])assert.throws(()=>analyze({...d,...x},true))})
test('무결제와 전액 환불',()=>{assert.match(analyze({...d,paid:0,gross:0},true),/전환 검토/);assert.match(analyze({...d,refund:29000},true),/중단 검토/)})
test('잔여액이 양수여도 가용 시간 초과 표시',()=>assert.match(analyze({...d,limit:120,paid:2,gross:58000},true),/가용 시간 30분 초과/))
