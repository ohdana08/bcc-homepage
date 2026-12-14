import {questions,labels,points,assess,validReport,readFileData} from './model.js';

const $ = id => document.getElementById(id);
const make = (tag,text) => {const e=document.createElement(tag);e.textContent=text;return e};
const focus = (block,title) => {
  $(block).hidden=false;
  $(title).focus({preventScroll:true});
  $(block).scrollIntoView({block:'start'});
};
const notice = (id,text,error=false) => {$(id).textContent=text; $(id).classList.toggle('error',error)};
const download = (name, text, type) => {
  const a = make('a','');
  a.href=URL.createObjectURL(new Blob([text],{type}));
  a.download=name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
const live = ['https://bccconsulting.kr','https://www.bccconsulting.kr'].includes(location.origin);
const qa = new URLSearchParams(location.search).has('qa');
if(live && !qa && !location.search){
  const script=document.createElement('script');
  script.src='/assets/bcc-analytics.js?v=geo261214';document.head.append(script);
}
function event(action){
  if (!qa && live) window.gtag?.('event','geo_check_'+action,{page_type:'geo_check'});
}
if (matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)').matches) {
  const hero=document.querySelector('.hero');
  hero.addEventListener('pointermove',e=>{
    const box=hero.getBoundingClientRect();
    hero.style.setProperty('--x',e.clientX-box.left+'px');hero.style.setProperty('--y',e.clientY-box.top+'px');
  });
}

// The self-assessment never requests a website or infers an AI response.
let business='', result=null, answers=[], step=0;
function start(){
  business=$('business').value.trim();
  if(!business.includes('?') && /^(https:\/\/|(?:[a-z\d-]+\.)+[a-z]{2,})/i.test(business)) $('url').value=business;
  answers=[];step=0;result=null;
  $('result').hidden=true;$('attach').hidden=true;$('lead').elements.include.checked=false;
  $('direct').textContent='무료 자가진단 시작';
  renderQuestion();event('start');
}
function renderQuestion(){
  const current=questions[step];
  $('category').textContent=current.label;
  $('step').textContent=(step+1)+' / '+questions.length;
  document.querySelector('progress').value=step;
  $('question').textContent=current.title;$('hint').textContent=current.hint;
  $('prev').disabled=step===0;
  $('choices').replaceChildren(...[2,1,0,3].map(index=>{
    const button=make('button','');
    button.append(make('span',labels[index]),make('span',points[index]===null?'미확인':points[index]+'점'));
    button.setAttribute('aria-pressed',String(answers[step]===index));
    button.addEventListener('click',e=>{
      if(e.detail>1) return;
      answers[step]=index;
      if(++step===questions.length) showResult(); else renderQuestion();
    });
    return button;
  }));
  focus('quiz','question');
}
$('begin').onsubmit=e=>{e.preventDefault(); start()};
$('prev').onclick=()=>{if(step>0){step--; renderQuestion()}};
$('restart').onclick=start;
$('redo').onclick=()=>{$('begin').scrollIntoView({block:'center'});$('business').focus({preventScroll:true})};
function showResult(){
  result=assess(answers);
  const {total,scale,rows,plan}=result;
  $('quiz').hidden=true;
  $('brand-result').textContent=business||'우리 업체';
  $('score').textContent=scale ? total : '—';
  $('scale').textContent=scale?'/ '+scale+'점':'확인 전';
  document.querySelector('.gauge').style.setProperty('--done',(scale?total*100/scale:0)+'%');
  $('verdict').textContent=scale<100?'확인할 항목이 남았어요':total===100?'공개 정보가 준비됐어요':total>=60?'조금 더 채워 보세요':'기본 정보부터 정리해 보세요';
  $('basis').textContent=scale<100?'5개 중 '+(5-scale/20)+'개 미확인 · 확인한 항목만 합산':'5개 항목을 모두 확인했어요.';
  $('breakdown').replaceChildren(...rows.map(r=>{
    const item=make('div','');item.className='between';
    item.append(make('b',r.label),make('span',r.value===null?'미확인':r.value+' / 20점'));return item;
  }));
  $('plan').replaceChildren(...plan.slice(0,3).map((r,i)=>{
    const li=make('li','');li.append(make('b',(i+1)+'단계 · '+r.label),make('p',r.text));return li;
  }));
  $('copy-status').textContent='';
  $('attach').hidden=false;
  $('direct').textContent='체크리스트 받기 ↓';
  focus('result','result-title');event('finish');
}
function summary(){
  return ['AI 검색노출 준비도 자가진단',result.summary,...result.rows.map(r=>r.label+' · '+r.answer)].join('\n');
}
function checklist(){
  return [business||'우리 업체',summary(),'','먼저 할 일',...result.plan.map(r=>'□ '+r.text),'',
    '다음 점검','□ 고객이 물을 질문을 정해 새 대화에서 확인하기','□ 같은 조건에서 업체 언급과 실제 인용 출처를 별도로 기록하기',
    '□ 홈페이지 수정일과 다음 확인일을 적고 비교하기','','이 기록은 본인이 선택한 답변으로 작성했습니다. 실제 AI 추천 여부는 별도로 확인하세요.',
    'BCC GEO 진단실 https://bccconsulting.kr/geo-check/#lab','GEO 교육 https://bccconsulting.kr/geo-education/'].join('\n');
}
$('checklist').onclick=()=>{if(result){download('BCC-GEO-checklist.txt','\ufeff'+checklist(),'text/plain;charset=utf-8');event('checklist')}};
$('direct').onclick=()=>result?$('checklist').click():start();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(checklist());notice('copy-status','체크리스트를 복사했어요.')}
  catch{notice('copy-status','복사를 사용할 수 없어요. 체크리스트 받기를 이용하세요.',true)}
};

// Reports and actual observations use the desktop studio's exchange format.
let reports=[], observations=[];
const tabs=document.querySelectorAll('[data-panel]');
function selectPanel(id) {
  tabs.forEach(btn=>{
    const selected=btn.dataset.panel===id;
    btn.setAttribute('aria-pressed',String(selected));$(btn.dataset.panel).hidden=!selected;
  });
}
tabs.forEach(btn=>btn.onclick=()=>selectPanel(btn.dataset.panel));
$('no-site').onclick=()=>{selectPanel('answers');$('lab').scrollIntoView()};
function renderLab(){
  const prior=new Map();
  $('reports').replaceChildren(...reports.map(r=>{
    const card=make('details','');
    const prev=prior.get(r.inputUrl);
    const change=prev ? r.score-prev.score : null;
    prior.set(r.inputUrl,r);
    card.append(make('summary',r.inputUrl+' · 기술 '+r.score+'점'));
    const at=new Date(r.checkedAt);
    const time=Number.isFinite(at.valueOf()) ? at.toLocaleString('ko-KR') : r.checkedAt;
    card.append(make('p',time+' · 주의 '+r.counts.WARN+' · 실패 '+r.counts.FAIL+
      (prev?' · 직전 기록 대비 '+(change>0?'+':'')+change+'점':'')));
    const list=make('ul','');
    for(const item of r.items){
      const names={WARN:'주의',FAIL:'실패',PASS:'통과',INFO:'참고'};
      const li=make('li',(names[item.level]||'참고')+' · '+item.label+' — '+item.detail);
      if(['WARN','FAIL'].includes(item.level))li.className='warn';
      list.append(li);
    }
    card.append(list);return card;
  }));
  const measured=observations.filter(o=>o.mention!=='미측정');
  $('log-summary').textContent=observations.length?'응답 '+measured.length+'건 중 언급 '+measured.filter(o=>o.mention==='있음').length+
    '건 · 미측정 '+(observations.length-measured.length)+'건':'아직 기록한 답변이 없습니다.';
  $('notes').replaceChildren(...observations.map((o,i)=>{
    const li=make('li','');
    li.append(make('b',o.model+' · '+o.time.replace('T',' ')),make('p',o.question),
      make('p',o.mention==='미측정'?'미측정':'언급 '+o.mention+' · '+(o.recommendation||'추천 여부 미확인')+' · '+(o.citation||'기록한 출처 없음')),make('p',o.note||''));
    const remove=make('button','기록 삭제');remove.className='text';
    remove.onclick=()=>{observations.splice(i,1);renderLab()};
    li.append(remove);return li;
  }));
  $('save').disabled=$('print').disabled=!(reports.length+observations.length);
}
function merge(data){
  const nextR=[...reports],nextO=[...observations];
  for(const r of data.reports)if(!nextR.some(a=>a.inputUrl===r.inputUrl&&a.checkedAt===r.checkedAt)) nextR.push(r);
  for(const o of data.observations)if(!nextO.some(a=>JSON.stringify(a)===JSON.stringify(o)))nextO.push(o);
  if(nextR.length>60 || nextO.length>400 || new Blob([JSON.stringify({reports:nextR,observations:nextO})]).size>5000000) throw Error('capacity');
  reports=nextR.sort((a,b)=>Date.parse(a.checkedAt)-Date.parse(b.checkedAt));
  observations=nextO;renderLab();
}
$('audit').onsubmit=async e=>{
  e.preventDefault();
  const btn=$('audit').querySelector('button');
  if(btn.disabled)return;
  const raw=$('url').value.trim();
  const url=raw.includes('://')?raw:'https://'+raw;
  if(!/^https:\/\/[^/?#@\s]+\.[^/?#@\s]+(\/[^?#\s]*)?$/i.test(url)){
    return notice('audit-status','공개 HTTPS 주소만 입력하세요. 물음표와 # 뒤의 내용은 빼 주세요.',true);
  }
  btn.disabled=true;notice('audit-status','공개 페이지와 검색 로봇 설정을 확인하고 있습니다…');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),22000);
  try{
    const response=await fetch('/api/geo-audit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url}),signal:controller.signal});
    if(!response.ok) throw Error(String(response.status));
    const report=await response.json();if(!validReport(report))throw Error();
    merge({reports:[report],observations:[]});
    notice('audit-status','점검 완료 · 아래 주소를 눌러 항목별 근거를 확인하세요.');event('audit');
  }catch(err){
    const codes={'400':'검색 조건이나 로그인 정보가 없는 공개 HTTPS 주소를 확인해 주세요.','429':'점검 요청이 많습니다. 1분 뒤 다시 시도해 주세요.',
      capacity:'파일을 저장한 뒤 새 창에서 이어서 점검하세요.'};
    notice('audit-status',codes[err.message]||'페이지를 확인하지 못했습니다. 주소와 공개 상태를 확인하세요. 외부 접근이 제한된 사이트는 AI 답변 기록을 이용해 주세요.',true);
  }finally{clearTimeout(timer);btn.disabled=false}
};
const obs=$('observe').elements;
function now(){const date=new Date();return new Date(date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)}
obs.time.value=now();
$('example').onclick=()=>{obs.question.value=document.querySelector('.bubble').textContent;obs.question.focus()};
obs.mention.onchange=()=>{
  obs.recommendation.disabled=obs.mention.value!=='있음';
  obs.citation.disabled=obs.mention.value==='미측정';
  if(obs.recommendation.disabled) obs.recommendation.value=obs.citation.disabled?'확인 전':'추천 안 함';
};
obs.mention.onchange();
$('observe').onsubmit=e=>{
  e.preventDefault();
  const row=Object.fromEntries(new FormData(e.currentTarget));
  for (const key of ['question','model']) if(!row[key].trim()){obs[key].focus();return}
  if(row.citation&&!/^https?:\/\//i.test(row.citation)){notice('log-summary','출처는 http 또는 https 주소로 입력해 주세요.',true);return}
  if(!row.recommendation)row.recommendation=obs.recommendation.value;
  if(!row.citation)row.citation='';
  const before=observations.length;
  try{
    merge({reports:[],observations:[row]});
    if(before===observations.length){$('log-summary').textContent+=' · 이미 저장한 기록입니다.';return}
    $('log-summary').classList.remove('error');
    $('observe').reset();obs.question.value=row.question;obs.time.value=now();obs.mention.onchange();event('observe');
  }catch{notice('log-summary','기록을 파일로 저장한 뒤 새 창에서 이어서 점검하세요.',true)}
};
$('upload').onchange=async e=>{
  let ok=0, bad=0, hasNotes=false;
  for(const file of e.target.files){
    try{
      if(file.size>5000000)throw Error();
      const data=readFileData(JSON.parse(await file.text()));
      merge(data);ok++;hasNotes ||= data.observations.length>0;
    }catch{bad++}
  }
  if(ok)selectPanel(hasNotes?'answers':'technical');
  notice('file-status',ok+'개 파일 불러옴 · 기술 점검 '+reports.length+'건 · AI 기록 '+observations.length+'건'+
    (bad?' · '+bad+'개 파일의 형식이나 용량을 확인하세요. 합계 5MB까지 가능합니다.':''),!!bad);
  e.target.value='';
};
$('save').onclick=()=>download('BCC-GEO.json',JSON.stringify({reports,observations}),'application/json');
$('print').onclick=()=>window.print();
renderLab();

// Only a deliberate form submission can contact BCC. No auto-attachment of URLs or notes.
const form=$('lead'), fields=form.elements;
const topics={agency:'AI 검색노출 진단·대행 상담',education:'GEO 교육 문의'};
function setTopic(value){
  fields.intent.value=value;
  $('consult-title').textContent=topics[value];
  fields.message.placeholder=value==='education'?'교육 대상과 인원, 희망 일정, 실습할 내용을 적어 주세요.':'홈페이지나 SNS 주소, 고객이 물어볼 질문, 정비를 맡기고 싶은 부분을 적어 주세요.';
  notice('lead-status','');
}
fields.intent.onchange=()=>setTopic(fields.intent.value);
document.querySelectorAll('[data-intent]').forEach(a=>a.onclick=e=>{
  e.preventDefault();
  setTopic(a.dataset.intent);focus('consult','consult-title');event(a.dataset.intent);
});
if(location.hash==='#consult'){setTopic('agency');focus('consult','consult-title')}
form.onsubmit=async e=>{
  e.preventDefault();
  const btn=form.querySelector('button');
  if(btn.disabled || !form.reportValidity())return;
  const kind=fields.intent.value;
  const name=fields.namedItem('name').value.trim(),contact=fields.contact.value.trim();
  if(!name||!contact){notice('lead-status','이름과 연락처를 입력해 주세요.',true);return}
  const payload={name,contact,request_type:'general',consent:fields.consent.checked,website:fields.website.value,
    message:['문의 분야 · '+topics[kind],fields.message.value.trim(),result&&fields.include.checked?summary():''].filter(Boolean).join('\n'),
    source:'page=geo-check&intent='+kind};
  btn.disabled=true;notice('lead-status','보내는 중입니다…');
  try{
    const response=await fetch('https://bcc-admin-eight.vercel.app/api/lead',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(response.status!==201)throw Error(String(response.status));
    form.reset();setTopic(kind);
    notice('lead-status','문의가 접수되었습니다. 남겨주신 연락처로 안내드리겠습니다.');event(kind+'_submitted');
  }catch(err){
    notice('lead-status',err.message==='429'?'요청이 많습니다. 잠시 후 다시 시도하세요.':'접수를 확인하지 못했습니다. 입력 내용을 확인하거나 카카오톡 상담을 이용해 주세요.',true);
  }finally{btn.disabled=false}
};

$('studio').hidden=false;
