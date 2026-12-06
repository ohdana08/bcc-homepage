const el = id => document.getElementById(id);
const labels = ['작품과 참고 자료','시작 장면','사용자의 행동','화면의 반응','내 작품의 특징','완성 기준'];
const answers = Array(labels.length).fill('');
let step = 0;
function excerpt(i) {
  const value = answers[i];
  return value.length > 65 ? value.slice(0,65)+'…' : value;
}
function draw(focus = true) {
  const questions = ['위 참고작의 장면을 보세요. 내 작품에서는 무엇을 어떻게 바꾸고 싶나요?', '처음 열면 친구에게 무엇이 보이나요?', '그 화면에서 친구가 처음으로 무엇을 하나요?', '친구가 그렇게 하면, 화면에서 어떤 일이 일어나나요?', '이 작품에서 특히 살리고 싶은 나만의 설정이나 기능은 무엇인가요?', '친구가 어디까지 해보면 오늘 만든 작품이 완성인가요?'];
  const hints = ['참고작에서 본 행동과 내가 만들 행동을 구체적으로 적어주세요.','방금 적은 작품: '+excerpt(0)+' · 첫 화면을 떠올려 보세요.','내가 정한 첫 화면: '+excerpt(1),'방금 정한 행동: '+excerpt(2),'앞에서 정한 반응: '+excerpt(3)+' · 예를 들어 캐릭터, 규칙, 이용 대상 중 무엇을 어떻게 정하고 싶나요?','친구 휴대폰에서 실제로 확인할 수 있는 행동을 적으세요.'];
  el('count').textContent=(step+1)+' / '+labels.length;
  el('question').textContent=questions[step]; el('hint').textContent=hints[step];
  el('answer').value=answers[step]; el('error').textContent='';
  el('back').hidden=step===0; el('next').textContent=step===5?'내 기획 확인하기':'다음 질문';
  if(focus) el('answer').focus();
}
function documentText() {
  return '# 내 작품 제작지시서\n\n## 참고작 분석 근거\n'+referenceText+'\n\n## 내가 선택한 기획\n\n'+labels.map((key,i)=>'## '+key+'\n'+answers[i]).join('\n\n')+'\n\n## 제작과 공유\n위 기획으로 실행 가능한 첫 버전을 만들어 주세요. 참고 자료의 공개 화면에서 확인한 동작과 추측을 구분하고, 직접 만든 예시 자료를 사용하세요. 실제 서버나 유료 기능이 필요하면 먼저 확인해 주세요. 내 컴퓨터에서 핵심 동작을 테스트한 뒤 배포용 폴더 최상단에 index.html과 필요한 공개 파일만 준비해 주세요. Netlify Drop에 올리고 친구 휴대폰으로 확인하는 방법을 알려주세요.\n';
}
el('back').onclick=()=>{answers[step]=el('answer').value.trim();step--;draw()};
el('next').onclick=()=>{
  const answer=el('answer').value.trim();
  if(!answer){el('error').textContent='내 답을 먼저 한 줄 적어주세요.';el('answer').focus();return}
  answers[step]=answer;
  if(step<labels.length-1){step++;draw();return}
  el('preview').textContent=documentText();el('form').hidden=true;el('review').hidden=false;el('reviewTitle').focus();
};
el('edit').onclick=()=>{el('form').hidden=false;el('review').hidden=true;step=0;draw()};
el('save').onclick=()=>{
  const url=URL.createObjectURL(new Blob([documentText()],{type:'text/markdown;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='내작품_제작지시서.md';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
draw(false);
let referenceText='';
const sample='https://gabrielecirulli.github.io/2048/';
el('example').onclick=()=>{el('refUrl').value=sample;el('refUrl').focus()};
el('analyze').onclick=async()=>{
 el('findings').hidden=true;referenceText='';el('analyze').disabled=true;el('example').disabled=true;el('refUrl').disabled=true;
 try{
  const u=new URL(el('refUrl').value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error('공개 HTTPS 주소를 입력하세요.');
  el('status').textContent='참고작을 확인하고 있어요…';
  if(u.origin+u.pathname.replace(/\/$/,'')===sample.slice(0,-1)){
   referenceText='2048 · REA 6.5.0 사전 분석\n참고 주소: '+u.href+'\n새 게임: 숫자 타일 두 개로 시작합니다.\n행동: 한 방향으로 타일을 밉니다.\n반응: 같은 값의 타일이 합쳐지면 새 타일 값만큼 점수가 오릅니다. 2048 타일에 도달하면 승리 상태가 됩니다.\n근거: 원작 공개 코드 game_manager.js (478b6ec), 새 게임·이동·합치기 처리. 현재 배포판과의 차이는 확인하지 않았습니다.\nhttps://github.com/gabrielecirulli/2048/blob/478b6ec346e3787f589e4af751378d06ded4cbbc/js/game_manager.js';
  }else{
   const r=await fetch('/api/student-reference?url='+encodeURIComponent(u.href));const d=await r.json();if(!r.ok)throw Error(d.error);
   referenceText=d.title+' · 공개 페이지 관찰\n참고 주소: '+u.href+'\n제목·화면 구역: '+(d.heads.join(' / ')||d.title)+'\n문서에 표시된 버튼: '+(d.buttons.join(' / ')||'확인되지 않음')+'\n이 링크에는 검증된 REA 동작 분석이 없습니다. 클릭 뒤의 반응은 직접 사용해 확인하세요.';
  }
  el('facts').textContent=referenceText;el('findings').hidden=false;el('status').textContent='분석 결과를 확인하세요.';el('begin').focus();
 }catch(e){el('status').textContent=e.message?.includes('주소')?e.message:'링크를 확인하지 못했어요. 공개 HTTPS 페이지 주소를 확인하세요.'}
 finally{el('analyze').disabled=false;el('example').disabled=false;el('refUrl').disabled=false}
};
el('refUrl').oninput=()=>{el('findings').hidden=true;referenceText=''};
el('begin').onclick=()=>{el('reference').hidden=true;el('begin').hidden=true;el('form').hidden=false;draw()};
