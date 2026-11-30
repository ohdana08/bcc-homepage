import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const $=id=>document.getElementById(id);
const status=text=>{$('status').textContent=text};
const admin=location.search.includes('admin=1')||sessionStorage.getItem('goseong-mode')==='admin';
let db,attempt,cards=[],stopSync=()=>{};
async function api(action,body={}){
 const {data:{session}}=await db.auth.getSession();
 const response=await fetch('/api/goseong?action='+action,{method:'POST',headers:{Authorization:'Bearer '+(session?.access_token||''),'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw Error(response.status===410?'수업이 마감됐어요.':response.status===403?'이 계정에는 열람 권한이 없어요.':'처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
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
function after(){for(const id of ['lesson','upload'])$(id).hidden=true;$('after').hidden=false;status('고성도시재생센터 수업결과물에 저장했어요.');window.scrollTo(0,0)}
async function compress(file){
 const image=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas'),scale=Math.min(1,1400/Math.max(image.width,image.height));
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.88,.77,.65,.5,.35]){const result=canvas.toDataURL('image/jpeg',quality);if(result.length<490000)return result}
  throw Error('이미지 크기를 줄인 뒤 다시 선택해 주세요.');
 }finally{image.close()}
}
function previews(){
 $('thumbs').replaceChildren();cards.forEach((src,i)=>{const button=document.createElement('button'),img=new Image();img.src=src;button.type='button';button.textContent=(i+1)+'장';button.append(img);
 button.onclick=()=>{if(i){[cards[i-1],cards[i]]=[cards[i],cards[i-1]];previews()}};$('thumbs').append(button)});
}
$('files').onchange=async()=>{const input=$('files');input.disabled=true;$('submit').disabled=true;cards=[];previews();
 try{if(input.files.length!==8)throw Error('카드뉴스 이미지 8장을 선택해 주세요.');
 for(const file of input.files)cards.push(await compress(file));previews();$('submit').disabled=false;status('제출 전에 1~8장 순서를 확인하세요.');
 }catch(e){cards=[];status(e.message)}finally{input.disabled=false}};
$('submit').onclick=handle(async()=>{await api('submit',{cards,attempt});after();await myWorks()});
$('yes').onclick=handle(async()=>{await api('consent');$('after').hidden=true;status('강의 모집 메일 수신을 신청했어요. 수업을 마쳤습니다.')});
$('finish').onclick=()=>{$('after').hidden=true;status('수업을 마쳤습니다. 제출한 카드뉴스는 저장됐어요.')};
function renderControls(state){
 const area=$('controls');area.hidden=false;area.replaceChildren();
 const label=document.createElement('h2');
 label.textContent=state.free?'자유 실습 · '+state.step+'단계까지 열림':'현재 함께 보는 단계 · '+state.step+'단계';
 area.append(label);
 function add(text,step){
  const button=document.createElement('button');button.textContent=text;
  button.onclick=handle(async()=>renderControls(await api('advance',{step})));area.append(button);
 }
 if(!state.sixth && state.canOpenSixth)add('6단계 열기 · 블로그·인스타그램·뉴스레터 활용',6);
 if(!state.canOpenSixth){const note=document.createElement('p');note.textContent='6단계는 12월 7일부터 강사가 직접 열 수 있어요.';area.append(note)}
}
async function adminView(){
 const {entries,progress}=await api('admin');renderControls(progress);status('제출 작품 '+entries.length+'건');
 for(const [i,name] of entries.entries()){const article=document.createElement('article'),button=document.createElement('button');button.textContent='작품 '+(i+1)+' 열기';button.onclick=handle(async()=>{const work=await api('view',{name});const label=document.createElement('p');label.textContent=work.email+' · '+(work.consented?'모집 메일 수신 동의':'모집 메일 미신청');article.replaceChildren(label);work.cards.forEach(src=>{const img=new Image();img.src=src;article.append(img)})});article.append(button);$('works').append(article)}
}
async function init(){
 const gate=await fetch('/api/goseong?action=status',{cache:'no-store'}).then(r=>r.json());
 if(!gate.open&&!admin){status('첫 실습은 12월 1일에 열려요. 당일 작품을 제출했다면 이후에도 같은 계정으로 계속 이용할 수 있어요.');$('login').textContent='Google로 내 작품함 열기'}
 const config=await fetch('/api/config').then(r=>r.json());
 db=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{flowType:'pkce',storage:sessionStorage,storageKey:'bcc-goseong-session',detectSessionInUrl:false}});
 const code=new URLSearchParams(location.search).get('code');
 if(code){sessionStorage.removeItem('goseong-pending');history.replaceState(null,'',location.pathname+(admin?'?admin=1':''));const {error}=await db.auth.exchangeCodeForSession(code);if(error)status('로그인을 다시 시도해 주세요.')}
 const {data:{session}}=await db.auth.getSession();
 $('login').onclick=handle(async()=>{sessionStorage.setItem('goseong-pending','1');sessionStorage.setItem('goseong-mode',admin?'admin':'student');const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin.html',queryParams:{prompt:'select_account'}}});if(error)throw error});
 if(!session){$('entry').hidden=false;return}
 if(admin){await adminView();return}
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
 if(!gate.open){status('첫 이용은 12월 1일에 가능합니다. 수업 후에는 당일 제출한 계정으로 로그인해 주세요.');return}
 await startLesson();
}
$('again').onclick=handle(startLesson);
async function startLesson(){
 stopSync();
 const {html,progress}=await api('lesson');
 const frame=$('lesson');
 let current=progress,active=true,busy=false;
 const publish=()=>frame.contentWindow.postMessage({type:'progress',state:current},'*');
 async function sync(){
  if(!active||busy||document.hidden)return;
  busy=true;
  try{const state=await api('progress');if(active && (current.step!==state.step||current.free!==state.free)){current=state;publish();if(state.sixth){frame.hidden=false;$('after').hidden=true;frame.scrollIntoView()}}}
  catch{if(active)status('진도 연결을 다시 확인하고 있어요.')}
  finally{busy=false}
 }
 const timer=setInterval(sync,4000);
 document.addEventListener('visibilitychange',sync);
 stopSync=()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',sync)};
 attempt=crypto.randomUUID();cards=[];$('files').value='';previews();$('submit').disabled=true;
 if(!progress.sixth)$('works').replaceChildren();$('again').hidden=true;$('after').hidden=true;
 status('8장을 제출해 저장하면 수업이 끝난 뒤에도 계속 이용할 수 있어요.');
 window.onmessage=e=>{if(e.source!==frame.contentWindow)return;if(e.data==='lesson-ready')publish();if(e.data==='goseong-upload' && current.step>=5){frame.hidden=true;$('upload').hidden=false;$('files').focus()}};
 frame.srcdoc=html;frame.hidden=false;
}
init().catch(e=>status(e.message));
