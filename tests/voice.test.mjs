import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,compile,prompt} from '../tools/chatbots/voice.mjs'
const previous='문제: 마감 누락\n후보: 사진\n후보: 진단\n[글](https://example.org/a?id=1)'
const row='https://example.org/a?id=1 | 미확인 | 근무자 | 게시글 | 누락 | 재작업 | 반례'
test('원문 확인·주소 중복·기존 링크와 후보 인계',()=>{
 const rows=parse([row,row.replace('id=1','utm_source=b&id=1#comment'),row.replace('id=1','id=2')].join('\n'))
 rows[0].checked=rows[1].checked=true
 const d=compile(previous,rows,'보류')
 assert.equal(d.problem,'마감 누락')
 assert.equal(d.names,'사진\n진단')
 assert.match(d.notes,/기존 1건, 추가 0건/)
 assert.ok(prompt(previous).includes(previous))
})
test('가상 인터뷰, 잘못된 주소, 형식 오류는 체크해도 제외',()=>{
 const rows=parse([row.replace('게시글','가상 인터뷰'),row.replace('https:','javascript:'),'누락'].join('\n'))
 rows.forEach(r=>r.checked=true)
 assert.match(compile(previous,rows,'').notes,/원문 0건/)
})
