import {studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from '../access-state.js';
const STUDENT_ACCESS_CLOSED=studentEntryClosed('cardnews');
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const $=id=>document.getElementById(id);
const status=text=>{$('status').textContent=text};
let room,db,attempt,cards=[],stopSync=()=>{};
async function api(action,body={}){
 const {data:{session}}=await db.auth.getSession();
 const response=await fetch('/api/goseong?action='+action,{method:'POST',headers:{Authorization:'Bearer '+(session?.access_token||''),'Content-Type':'application/json'},body:JSON.stringify({...body,room})});
 if(!response.ok)throw Error(response.status===410?CLASSROOM_CLOSED_MESSAGE:response.status===403?'이 계정에는 열람 권한이 없어요.':'처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
 return response.json();
}
function handle(fn){return async event=>{const button=event.currentTarget;button.disabled=true;try{await fn()}catch(e){status(e.message)}finally{button.disabled=false}}}
async function myWorks(){
 const {entries}=await api('mine-list');
 const area=$('works');area.replaceChildren();
 if(!entries.length)return false;
 const title=document.createElement('h2');title.textContent='내 작품함 · '+entries.length+'개';area.append(title);
 for(const [i,name] of entries.entries()){
  const box=document.createElement('article'),button=document.createElement('button');
  button.textContent='작품 '+(entries.length-i)+' · 8장 열기';
  button.onclick=handle(async()=>{const {cards}=await api('mine',{name});
   box.replaceChildren();for(const [index,src] of cards.entries()){const img=new Image();img.src=src;img.alt=(index+1)+'장';box.append(img)}});
  box.append(button);area.append(box);
 }
 $('again').hidden=false;
 return true;
}
function after(){$('nextClass').hidden=false;window.onpopstate=null;for(const id of ['lesson','upload'])$(id).hidden=true;$('after').hidden=false;status('내 작품함에 저장했어요.');window.scrollTo(0,0)}
async function compress(file){
 const image=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas'),scale=Math.min(1,1400/Math.max(image.width,image.height));
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.88,.77,.65,.5,.35]){const result=canvas.toDataURL('image/jpeg',quality);if(result.length<490000)return result}
  const small=document.createElement('canvas');
  small.width=Math.max(1,Math.round(canvas.width/2));small.height=Math.max(1,Math.round(canvas.height/2));
  small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);
  const compact=small.toDataURL('image/jpeg',.7);
  if(compact.length<490000)return compact;
  throw Error('이미지 크기를 줄인 뒤 다시 선택해 주세요.');
 }finally{image.close()}
}
let uploading=false;
function previews(){
 const grid=$('thumbs');grid.replaceChildren();
 cards.forEach((src,i)=>{
  const tile=document.createElement('article'),img=new Image(),label=document.createElement('strong');
  img.src=src;img.alt=(i+1)+'장 미리보기';label.textContent=(i+1)+'장';tile.append(label,img);
  function control(text,disabled,action){
   const button=document.createElement('button');button.type='button';button.textContent=text;button.disabled=disabled;
   button.setAttribute('aria-label',(i+1)+'장 '+text);button.onclick=()=>{action();previews()};tile.append(button);
  }
  function move(to){[cards[to],cards[i]]=[cards[i],cards[to]]}
  control('앞으로',i===0,()=>move(i-1));control('뒤로',i===cards.length-1,()=>move(i+1));control('삭제',false,()=>cards.splice(i,1));
  grid.append(tile);
 });
 $('count').textContent='선택한 이미지 '+cards.length+' / 8장'+(cards.length<8?' · '+(8-cards.length)+'장 더 추가하세요.':' · 제출할 수 있어요.');
 $('submit').disabled=uploading||cards.length!==8;
}
async function addFiles(files){
 if(uploading||!files.length)return;
 uploading=true;$('picker').disabled=true;$('submit').disabled=true;
 const notices=[];
 try{
  for(const file of files){
   if(cards.length===8){notices.push('최대 8장까지 담을 수 있어요. 교체하려면 먼저 삭제하세요.');break}
   $('uploadStatus').textContent=file.name+' 읽는 중…';
   try{cards.push(await compress(file))}catch{notices.push(file.name+' 파일을 읽지 못했어요. JPG 또는 PNG로 다시 추가하세요.')}
  }
 }finally{
  uploading=false;$('picker').disabled=false;$('files').value='';previews();
  $('uploadStatus').textContent=notices.join(' ');
 }
}
$('files').onchange=e=>addFiles(Array.from(e.target.files));
const drop=$('drop');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');addFiles(Array.from(e.dataTransfer.files))};
$('submit').onclick=async()=>{
 if(uploading||cards.length!==8)return;
 uploading=true;$('picker').disabled=true;$('submit').disabled=true;$('uploadStatus').textContent='8장을 저장하고 있어요…';
 try{await api('submit',{cards,attempt});after();await myWorks()}
 catch(e){$('uploadStatus').textContent=e.message;status(e.message)}
 finally{uploading=false;$('picker').disabled=false;previews()}
};
$('yes').onclick=handle(async()=>{await api('consent');$('after').hidden=true;status('강의 모집 메일 수신을 신청했어요. 수업을 마쳤습니다.')});
$('finish').onclick=()=>{$('after').hidden=true;status('수업을 마쳤습니다. 제출한 카드뉴스는 저장됐어요.')};
const channelNames=['인스타 프로필','인스타그램','블로그','뉴스레터','강의 PDF'];
function renderControls(state){
 const area=$('controls');area.hidden=false;area.replaceChildren();
 const label=document.createElement('h2');
 label.textContent=state.free?'자유 실습 · '+state.step+'단계까지 열림':'현재 함께 보는 단계 · '+state.step+'단계';
 area.append(label);
 function add(text,step){
  const button=document.createElement('button');button.textContent=text;
  button.onclick=handle(async()=>renderControls(await api('advance',{step})));area.append(button);
 }
 if(state.step<10)add('학생들과 함께 '+(state.step+1)+'단계 열기 · '+channelNames[state.step-5],state.step+1);

}
async function adminView(){
 const {entries,progress,roster}=await api('admin');renderControls(progress);
 const title=document.createElement('h3');
 title.textContent=room+' 입장 명단 · '+roster.length+'명';
 const refresh=document.createElement('button');refresh.textContent='명단 새로고침';refresh.onclick=handle(adminView);
 const list=document.createElement('ul');
 for(const email of roster){const item=document.createElement('li');item.textContent=email;list.append(item)}
 $('roster').replaceChildren(title,refresh,list);
 const submissions=$('submissions');
 const heading=document.createElement('h3');heading.textContent='제출 작품 '+entries.length+'건';submissions.replaceChildren(heading);
 for(const [i,name] of entries.entries()){const article=document.createElement('article'),button=document.createElement('button');button.textContent='작품 '+(i+1)+' 열기';button.onclick=handle(async()=>{const work=await api('view',{name});const label=document.createElement('p');label.textContent=work.email+' · '+(work.consented?'모집 메일 수신 동의':'모집 메일 미신청');article.replaceChildren(label);work.cards.forEach(src=>{const img=new Image();img.src=src;article.append(img)})});article.append(button);submissions.append(article)}
}
async function init(){
 const config=await fetch('/api/config').then(r=>r.json());
 db=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{flowType:'pkce',storage:window.bccBrowserSession,detectSessionInUrl:false}});
 const code=new URLSearchParams(location.search).get('code');
 if(code){sessionStorage.removeItem('goseong-pending');history.replaceState(null,'',location.pathname);const {error}=await db.auth.exchangeCodeForSession(code);if(error)status('로그인을 다시 시도해 주세요.')}
 const {data:{session}}=await db.auth.getSession();
 $('login').onclick=handle(async()=>{sessionStorage.setItem('goseong-pending','1');const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin.html',queryParams:{prompt:'select_account'}}});if(error)throw error});
 if(!session){$('entry').hidden=false;if(!code)status('');return}
 if((await api('role')).admin){
  const manage=$('manage');manage.hidden=false;
  manage.ontoggle=async()=>{if(manage.open){try{await adminView()}catch(e){$('submissions').textContent=e.message}}};
  await startLesson();return;
 }
 if(await myWorks()){
  status('제출한 작품을 열거나 새 카드뉴스를 만들어 보세요.');
  let busy=false,active=true;
  async function checkRelease(){
   if(!active||busy||document.hidden)return;
   busy=true;
   try{if((await api('progress')).sixth && active)await startLesson()}catch{status('수업 연결을 다시 확인하고 있어요.')}finally{busy=false}
  }
  const timer=setInterval(checkRelease,4000);
  document.addEventListener('visibilitychange',checkRelease);
  stopSync=()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',checkRelease)};
  await checkRelease();return;
 }
 await startLesson();
}
$('again').onclick=handle(startLesson);
async function startLesson(){
 stopSync();
 const {html,progress}=await api('lesson');
 const frame=$('lesson');
 let current=progress,active=true,busy=false;
 const publish=()=>frame.contentWindow.postMessage({type:'progress',state:current,instructor:!$('manage').hidden},'*');
 function showSixth(){
  $('upload').hidden=true;$('after').hidden=true;$('nextClass').hidden=true;frame.hidden=false;
  publish();frame.contentWindow.postMessage({type:'open-sixth'},'*');frame.scrollIntoView();
 }
 function nextInfo(){
  $('releaseHint').textContent=current.sixth?current.step+'단계까지 열렸어요.':$('manage').hidden?'선생님이 열면 이 화면에서 함께 시작해요.':'준비가 되면 아래 버튼으로 학생 화면도 함께 넘길 수 있어요.';
  $('releaseNext').hidden=!current.sixth && $('manage').hidden;
  $('releaseNext').textContent=current.sixth?current.step+'단계 프롬프트 보기':'학생들과 함께 6단계 열기';
 }
 $('releaseNext').onclick=handle(async()=>{if(!current.sixth)current=await api('advance',{step:6});if(current.sixth){nextInfo();showSixth()}});
 nextInfo();$('nextClass').hidden=true;
 async function sync(){
  if(!active||busy||document.hidden)return;
  busy=true;
  try{const state=await api('progress');if(active && (current.step!==state.step||current.free!==state.free)){current=state;nextInfo();if(state.sixth)showSixth();else publish()}}
  catch{if(active)status('진도 연결을 다시 확인하고 있어요.')}
  finally{busy=false}
 }
 const timer=setInterval(sync,4000);
 document.addEventListener('visibilitychange',sync);
 stopSync=()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',sync)};
 attempt=crypto.randomUUID();cards=[];$('uploadStatus').textContent='';$('files').value='';previews();$('submit').disabled=true;
 if(!progress.sixth)$('works').replaceChildren();$('again').hidden=true;$('after').hidden=true;
 status('8장을 제출하면 내 작품함에 저장돼요. 제출하지 않아도 다시 들어와 실습할 수 있어요.');
 function showUpload(){
  nextInfo();$('nextClass').hidden=false;
  frame.hidden=true;$('upload').hidden=false;$('files').focus();
 }
 function reviewCards(){
  $('nextClass').hidden=true;
  $('upload').hidden=true;frame.hidden=false;
  frame.contentWindow.postMessage({type:'review-cards'},'*');frame.focus();
 }
 window.onpopstate=event=>{
  if(event.state?.cardUpload===attempt)showUpload();
  else if(!$('upload').hidden)reviewCards();
 };
 $('reviewCards').onclick=()=>{
  if(history.state?.cardUpload===attempt)history.back();
  else reviewCards();
 };
 window.onmessage=e=>{
  if(e.source!==frame.contentWindow)return;
  if(e.data==='lesson-ready')publish();
  if(e.data?.type==='release-channel' && !$('manage').hidden && e.data.step===current.step+1){
   api('advance',{step:e.data.step}).then(state=>{current=state;nextInfo();showSixth();renderControls(state)}).catch(err=>status(err.message));
  }
  if(e.data==='goseong-upload' && current.step>=5){
   if(history.state?.cardUpload!==attempt)history.pushState({cardUpload:attempt},'');
   showUpload();
  }
 };
 frame.srcdoc=html;frame.hidden=false;
}
function showRoomGate(message){
 $('roomGate').hidden=false;status(message);
}
async function enterRoom(value){
 if(STUDENT_ACCESS_CLOSED)throw Error(CLASSROOM_CLOSED_MESSAGE);
 $('roomGate').hidden=true;status('수업을 준비하고 있어요…');
 room=value.trim().toLowerCase();
 const response=await fetch('/api/goseong?action=join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room})});
 if(!response.ok)throw Error(response.status===410?CLASSROOM_CLOSED_MESSAGE:response.status===403?'수업 코드를 확인해 주세요.':'연결을 다시 확인해 주세요.');
 sessionStorage.setItem('cardnews-room',room);
 await init();
 $('roomGate').hidden=true;
}
$('roomGate').onsubmit=async event=>{
 event.preventDefault();
 const button=event.currentTarget.querySelector('button');button.disabled=true;
 try{status('');await enterRoom($('roomCode').value)}catch(e){showRoomGate(e.message)}finally{button.disabled=false}
};
const entryRoom=sessionStorage.getItem('cardnews-entry-room');
sessionStorage.removeItem('cardnews-entry-room');
if(STUDENT_ACCESS_CLOSED){
 $('roomGate').hidden=true;$('entry').hidden=true;status(CLASSROOM_CLOSED_MESSAGE);
}else if(entryRoom){
 enterRoom(entryRoom).catch(e=>showRoomGate(e.message));
}else if(new URLSearchParams(location.search).has('code') && sessionStorage.getItem('cardnews-room')){
 enterRoom(sessionStorage.getItem('cardnews-room')).catch(e=>showRoomGate(e.message));
}else{
 showRoomGate('');
}
