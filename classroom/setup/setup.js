import { guides } from './video-lessons.js';
const tools = {antigravity:'안티그래비티',claude:'클로드 코드',codex:'코덱스'};
const get = s => document.querySelector(s);
const choose = get('.chooser'), main = get('main'), dialog = get('dialog');
for (const [id, name] of Object.entries(tools)) {
  const row = document.createElement('article');
  row.innerHTML = '<h2>'+name+'</h2><a href="#'+id+'-windows/1">Windows</a><a href="#'+id+'-mac/1">Mac</a>';
  choose.append(row);
}
const videoHeading = document.createElement('h2');
videoHeading.textContent = '영상 편집 도구 11종';
choose.append(videoHeading);
lessons["video-windows"] = [["Claude Code에서 영상 편집 폴더 열기", "<p>다운로드 폴더에 <b>video-tools</b> 폴더를 만드세요. Claude 앱에서 <b>Code → 새 세션 → 폴더 열기</b>를 눌러 연결하세요.</p><p>다음 장부터는 원하는 도구를 목차에서 골라 설치할 수 있습니다. 마지막 세 장은 얼굴·목소리 실습용입니다.</p><p class=\"check\">입력칸 아래에 video-tools가 보이면 준비가 끝났습니다.</p>", "<figure><img style=\"width:100%\" src=\"images/video-input.png\" alt=\"Claude Code의 작업 입력칸\"><figcaption>Mac 화면 예시 · 다음 장의 문장을 이 입력칸에 붙여넣으세요.</figcaption></figure>"], ...Object.entries(guides["video-windows"]).map(([name, content]) => [name + " 설치하기", ...content])];
lessons["video-mac"] = [["Claude Code에서 영상 편집 폴더 열기", "<p>다운로드 폴더에 <b>video-tools</b> 폴더를 만드세요. Claude 앱에서 <b>Code → 새 세션 → 폴더 열기</b>를 눌러 연결하세요.</p><p>다음 장부터는 원하는 도구를 목차에서 골라 설치할 수 있습니다. 각 도구의 장에서 이 맥의 실행 결과를 확인하세요.</p><p class=\"check\">입력칸 아래에 video-tools가 보이면 준비가 끝났습니다.</p>", "<figure><img loading=\"lazy\" style=\"width:100%;display:block\" src=\"images/code.png\" alt=\"Claude 앱 왼쪽 위에서 Code를 누르세요.\"><figcaption>Claude 앱 왼쪽 위에서 Code를 누르세요.</figcaption></figure><figure><img loading=\"lazy\" style=\"width:100%;display:block\" src=\"images/new.png\" alt=\"새로 만들기를 누르세요.\"><figcaption>새로 만들기를 누르세요.</figcaption></figure><figure><img loading=\"lazy\" style=\"width:100%;display:block\" src=\"images/folder.png\" alt=\"입력칸 아래 폴더 메뉴를 누르세요.\"><figcaption>입력칸 아래 폴더 메뉴를 누르세요.</figcaption></figure><figure><img loading=\"lazy\" style=\"width:100%;display:block\" src=\"images/open.png\" alt=\"폴더 열기를 누른 뒤 Finder에서 video-tools를 선택하고 열기를 누르세요.\"><figcaption>폴더 열기를 누른 뒤 Finder에서 video-tools를 선택하고 열기를 누르세요.</figcaption></figure><figure><img style=\"width:100%\" src=\"images/video-input.png\" alt=\"Claude Code의 작업 입력칸\"><figcaption>Mac 화면 예시 · 다음 장의 문장을 이 입력칸에 붙여넣으세요.</figcaption></figure>"], ...Object.entries(guides["video-mac"]).map(([name, content]) => [name + " 설치하기", ...content])];
tools.video = '영상 편집 도구';
Object.keys(guides['video-mac']).forEach((name, index) => {
  const row = document.createElement('article');
  const step = index + 2;
  row.innerHTML = '<h2>'+name+'</h2><a href="#video-windows/'+step+'">Windows</a><a href="#video-mac/'+step+'">Mac</a>';
  choose.append(row);
});
const environmentChecks = [
  ['프로젝트 지시 확인하기', '프로젝트 폴더를 연 Claude Code 대화에 아래 문장을 보내세요.', '현재 프로젝트의 CLAUDE.md와 그 파일에서 참조하는 업무 지침을 확인해 줘. 적용 범위와 내가 작업 전에 알아야 할 규칙을 요약해 줘. 파일이 없으면 없다고 알려 줘. 파일을 만들거나 고치지는 마.', '지침 파일의 위치와 적용 규칙 또는 지침이 없다는 답을 확인하세요.'],
  ['파일 접근 범위 확인하기', '같은 대화에서 이 프로젝트의 파일 접근 설정을 점검하세요.', '비밀 파일이나 .env 내용은 열거나 출력하지 마. 확인 가능한 Claude Code 권한 설정에서 .env 파일 읽기 제한과 샌드박스 설정을 각각 살펴봐. 설정으로 확인한 사실과 이 환경에서 확인할 수 없는 부분을 구분해 줘. 권한이나 설정은 바꾸지 마.', '비밀 파일 읽기 제한과 샌드박스 상태가 각각 확인됐는지 살펴보세요.'],
  ['테스트 자동 실행 여부 확인하기', '코드를 만드는 프로젝트에서 사용하세요. 문서 작업이라면 여기서 마쳐도 됩니다.', '프로젝트에 등록된 테스트 명령과 Claude Code 훅 설정만 확인해 줘. 테스트가 있는지, 어떤 동작 뒤 자동으로 실행되도록 연결됐는지 따로 설명해 줘. 명령을 실행하거나 훅을 추가하지 마. 연결이 없으면 수동 확인이 필요한 항목을 알려 줘.', '테스트 명령이 있는지와 자동 실행 연결 여부를 따로 확인하면 완료예요.']
];
for (const os of ['windows', 'mac']) {
  lessons['environment-' + os] = environmentChecks.map(([title, instruction, prompt, done], index) => [
    title, '<p>' + instruction + '</p><p class="check">' + done + '</p>' +
    '<figure><img src="images/action-' + (index+1) + '.png" alt="복사 버튼 위치"><figcaption>빨간 테두리의 복사 버튼을 누르세요.</figcaption></figure>',
    '<div class="prompt"><div class="head"><h2>Claude Code에 붙여넣기</h2><button class="cp" data-copy>복사</button></div><pre style="white-space:pre-wrap">' + prompt + '</pre><output role="status"></output></div>' +
    '<figure><img src="images/result-' + (index+1) + '.png" alt="실제 점검 결과 예시"><figcaption>연습 폴더에서 Claude Code로 점검한 응답을 텍스트로 열어 본 화면입니다. 내 폴더의 결과와 비교하세요.</figcaption></figure>'
  ]);
}
function show(){
  const [key,number] = location.hash.slice(1).split('/');
  const steps = lessons[key], active = Array.isArray(steps);
  choose.hidden = active;
  for(const selector of ['main','footer','#toc','.back','.pos'])get(selector).hidden=!active;
  if(!active)return;
  const i=Math.max(1,Math.min(steps.length,Number.parseInt(number)||1));
  const [name,os]=key.split('-'),[title,body,image]=steps[i-1];
  main.innerHTML='<section><span class="stage">'+(name==='environment'?'작업 환경 점검':tools[name])+' · '+(os==='mac'?'Mac':'Windows')+'</span><h1>'+title+'</h1>'+body+'</section><section>'+image+'</section>';
  get('.pos').textContent=i+' / '+steps.length;
  get('#prev').onclick=()=>location.hash=i===1?'':key+'/'+(i-1);
  get('#next').textContent=i===steps.length?'도구 선택으로':'다음 →';
  get('#next').onclick=()=>location.hash=i===steps.length?'':key+'/'+(i+1);
  get('nav').innerHTML=steps.map(([t],j)=>'<a href="#'+key+'/'+(j+1)+'">'+(j+1)+'. '+t+'</a>').join('');
  window.scrollTo(0,0);
}
get('#toc').onclick=()=>dialog.showModal();
get('#close').onclick=()=>dialog.close();
get('nav').onclick=()=>dialog.close();
window.onhashchange=show;
show();

main.addEventListener('click', async event => {
  if (!event.target.closest('[data-copy]')) return;
  const prompt = main.querySelector('pre');
  const status = main.querySelector('output');
  try {
    await navigator.clipboard.writeText(prompt.textContent);
    status.textContent = '복사했습니다.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(prompt);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = '선택한 문장을 복사하세요.';
  }
});
