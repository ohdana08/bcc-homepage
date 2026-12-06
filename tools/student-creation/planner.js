const el = id => document.getElementById(id);
const labels = ['누구를 위한 어떤 작품인가요?','시작 장면','사용자의 행동','화면의 반응','내 작품의 특징','완성 기준'];
const answers = Array(labels.length).fill('');
let step = 0;
function excerpt(i) {
  const value = answers[i];
  return value.length > 65 ? value.slice(0,65)+'…' : value;
}
function draw(focus = true) {
  const questions = ['누가 어떤 상황에서 쓸 게임이나 앱을 만들고 싶나요?', '처음 열면 친구에게 무엇이 보이나요?', '그 화면에서 친구가 처음으로 무엇을 하나요?', '친구가 그렇게 하면, 화면에서 어떤 일이 일어나나요?', '이 작품에서 특히 살리고 싶은 나만의 설정이나 기능은 무엇인가요?', '친구가 어디까지 해보면 오늘 만든 작품이 완성인가요?'];
  const hints = ['위에서 확인한 화면 변화를 떠올리며 작품을 한 문장으로 소개해 보세요. 예를 들어 ‘새내기가 친구와 캠퍼스를 탐험하는 게임’처럼요.','방금 적은 작품: '+excerpt(0)+' · 첫 화면을 떠올려 보세요.','내가 정한 첫 화면: '+excerpt(1),'방금 정한 행동: '+excerpt(2),'앞에서 정한 반응: '+excerpt(3)+' · 예를 들어 캐릭터, 규칙, 이용 대상 중 무엇을 어떻게 정하고 싶나요?','친구 휴대폰에서 실제로 확인할 수 있는 행동을 적으세요.'];
  el('count').textContent=(step+1)+' / '+labels.length+' 질문';
  el('question').textContent=questions[step]; el('hint').textContent=step===0 && chosenScene ? '내가 고른 장면 · '+chosenScene+' 이 행동과 반응이 내 작품에서는 누구에게 어떤 재미나 도움을 줄까요?' : hints[step];
  el('answer').value=answers[step]; el('error').textContent='';
  el('back').hidden=step===0; el('next').textContent=step===5?'내 기획 확인하기':'다음 질문';
  if(focus) el('answer').focus();
}
function documentText() {
  return '# 내 작품 제작지시서\n\n## 참고작 분석 근거\n'+referenceUrl+'\n\n'+referenceText+'\n\n## 내가 참고할 장면\n'+chosenScene+'\n\n## 내가 선택한 기획\n\n'+labels.map((key,i)=>'## '+key+'\n'+answers[i]).join('\n\n')+'\n\n## 제작과 공유\n위 기획으로 실행 가능한 첫 버전을 만들어 주세요. 참고 자료의 공개 화면에서 확인한 동작과 추측을 구분하고, 직접 만든 예시 자료를 사용하세요. 실제 서버나 유료 기능이 필요하면 먼저 확인해 주세요. 내 컴퓨터에서 핵심 동작을 테스트한 뒤 배포용 폴더 최상단에 index.html과 필요한 공개 파일만 준비해 주세요. Netlify Drop에 올리고 친구 휴대폰으로 확인하는 방법을 알려주세요.\n';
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

let referenceText = '';
let referenceUrl = '';
let chosenScene = '';
draw(false);
const linkInput = el('refUrl');
const status = el('status');

function clearReference() {
  referenceText = '';
  referenceUrl = '';
  chosenScene = '';
  el('findings').hidden = true;
  status.textContent = '';
}

linkInput.oninput = clearReference;
el('referenceForm').onsubmit = async event => {
  event.preventDefault();
  clearReference();
  let url;
  try {
    url = new URL(linkInput.value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) throw Error();
  } catch {
    status.textContent = 'https://로 시작하는 공개 웹 주소를 입력해 주세요.';
    return;
  }
  el('analyze').disabled = true;
  linkInput.disabled = true;
  status.textContent = '참고작을 열어 동작 전후의 화면을 비교하고 있어요…';
  try {
    const response = await fetch('/api/student-reference?url=' + encodeURIComponent(url.href), {cache:'no-store', headers:{'X-BCC-Reference':'1'}});
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.observation !== 'string' || !result.observation.trim()) {
      throw Error(result.error || '화면 변화를 확인하지 못했어요. 브라우저에서 바로 실행되는 다른 공개 링크를 입력해 주세요.');
    }
    referenceUrl = url.href;
    referenceText = result.observation;
    el('source').href = referenceUrl;
    el('facts').textContent = referenceText;
    el('referenceTitle').textContent = result.title || url.hostname;
    const choices = el('choices');
    choices.querySelectorAll('label').forEach(label => label.remove());
    const scenes = Array.isArray(result.observations) ? result.observations.filter(scene => scene && typeof scene.action === 'string' && typeof scene.change === 'string' && scene.action.trim() && scene.change.trim()) : [];
    if (!scenes.length) throw Error('행동과 화면 변화를 함께 확인하지 못했어요. 다른 공개 링크를 입력해 주세요.');
    el('begin').disabled = true;
    for (const scene of scenes) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'scene';
      const content = document.createElement('span');
      const action = document.createElement('strong');
      action.textContent = scene.action;
      const change = document.createElement('span');
      change.textContent = scene.change;
      content.append(action, change);
      label.append(radio, content);
      choices.append(label);
      radio.onchange = () => {
        chosenScene = scene.action + ' → ' + scene.change;
        el('begin').disabled = false;
      };
    }
    el('findings').hidden = false;
    status.textContent = '';
    el('findingsTitle').focus();
  } catch (error) {
    status.textContent = error instanceof TypeError ? '연결이 끊겼어요. 인터넷 연결을 확인하고 다시 시도해 주세요.' : error.message;
  } finally {
    el('analyze').disabled = false;
    linkInput.disabled = false;
  }
};
el('begin').onclick = () => {
  el('choices').disabled = true;
  el('reference').hidden = true;
  el('begin').hidden = true;
  el('form').hidden = false;
  draw();
};
