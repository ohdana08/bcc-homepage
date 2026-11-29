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
function show(){
  const [key,number] = location.hash.slice(1).split('/');
  const steps = lessons[key], active = Array.isArray(steps);
  choose.hidden = active;
  for(const selector of ['main','footer','#toc','.back','.pos'])get(selector).hidden=!active;
  if(!active)return;
  const i=Math.max(1,Math.min(steps.length,Number.parseInt(number)||1));
  const [name,os]=key.split('-'),[title,body,image]=steps[i-1];
  main.innerHTML='<section><span class="stage">'+tools[name]+' · '+(os==='mac'?'Mac':'Windows')+'</span><h1>'+title+'</h1>'+body+'</section><section>'+image+'</section>';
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
