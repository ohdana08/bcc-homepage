const tools = {antigravity:'안티그래비티',claude:'클로드 코드',codex:'코덱스',video:'영상 편집 도구'};
const get = s => document.querySelector(s);
const choose = get('.chooser'), main = get('main'), dialog = get('dialog');
for (const [id, name] of Object.entries(tools)) {
  const row = document.createElement('article');
  row.innerHTML = '<h2>'+name+'</h2><a href="#'+id+'-windows/1">Windows</a><a href="#'+id+'-mac/1">Mac</a>';
  choose.append(row);
}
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
