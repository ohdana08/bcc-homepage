import test from 'node:test'
import assert from 'node:assert/strict'
import {prompt,formats,classify} from '../tools/chatbots/plan.mjs'
const d={primaryItem:'본안',idea:'시작',sales:'가상 실습 10건',salesKind:'실제 활동 기록'}
test('BMC 선택, 잘못 분류한 모의 실적은 실적 제외',()=>{
 assert.match(prompt(d),/가상 포함 · 실적 사용 금지/)
 assert.match(prompt({...d,bmc:'추가자료'}),/추가자료/)
 assert.match(classify('모의 인터뷰','실제 활동 기록'),/금지/)
})
test('양식 선택과 자료 길이',()=>{
 for(const format of Object.keys(formats))assert.ok(prompt({...d,format,form:'공식',idea:'한'.repeat(40000)+'끝'}).includes('한끝'))
 assert.throws(()=>prompt({...d,format:'기관 지정 양식'}))
})
test('본안·수정본 구분',()=>{
 assert.throws(()=>prompt({...d,primaryItem:''}))
 assert.throws(()=>prompt(d,true))
 assert.match(prompt({...d,draft:'첫 버전',feedback:'검산'},true),/첫 버전/)
})
