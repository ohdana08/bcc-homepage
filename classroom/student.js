import {koreaClassDate,studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
let authClient;
function account(){
  return authClient ??= (async()=>{
    const config=await fetch('/api/config').then(r=>r.json());
    const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');
    return createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{flowType:'pkce',storage:window.bccBrowserSession,detectSessionInUrl:false}});
  })();
}
const frame = document.querySelector('#lesson');
document.querySelectorAll('form.entry, form#entry').forEach(form => {
const code = form.querySelector('input');
const status = form.querySelector('[role=status]');
if(studentEntryClosed(form.dataset.course)){
  status.textContent=CLASSROOM_CLOSED_MESSAGE;
  form.querySelectorAll('input,button').forEach(control=>{control.disabled=true;});
  form.addEventListener('submit',event=>event.preventDefault());
  return;
}

const course=form.dataset.course;
const recordName='bcc_classroom_'+course.replaceAll('-','_');
let saved;
try { saved=JSON.parse(localStorage.getItem(recordName)); } catch {}
if(saved?.day!==koreaClassDate()) saved=null;
const google=document.createElement('button');
google.type='submit';
google.formNoValidate=true;
google.textContent='Google 계정으로 실습 저장·이어가기';
form.append(google);
const hint=document.createElement('small');
hint.textContent='입장하면 이 브라우저에 오늘 수업이 저장됩니다. 같은 Google 계정으로 열면 다른 컴퓨터에서도 저장한 실습을 이어갑니다.';
form.append(hint);
const start=form.querySelector('button[type=submit]');
function showResume(){
  code.required=!saved;
  if(saved) start.textContent='오늘 수업 다시 열기';
}
showResume();
const callback=sessionStorage.getItem('bcc-classroom-return')===location.pathname &&
  sessionStorage.getItem('bcc-classroom-course')===course && new URLSearchParams(location.search).get('code');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter || form.querySelector('button');
  if (form.dataset.busy) return;
  form.dataset.busy = 'true';
  button.disabled = true;
  status.textContent = '수업을 여는 중이에요.';
  try {
    if (form.dataset.course === 'cardnews') {
      const room = code.value.trim().toLowerCase();
      const result = await fetch('/api/goseong?action=join', {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({room})
      });
      if (!result.ok) {
        status.textContent = result.status === 410 ? CLASSROOM_CLOSED_MESSAGE : result.status === 403 ? '수업 코드를 다시 확인해 주세요.' : '연결을 다시 확인해 주세요.';
        code.focus();
        return;
      }
      sessionStorage.setItem('cardnews-entry-room', room);
      location.assign('/classroom/goseong/');
      return;
    }
    if (form.dataset.course === 'seo') {
      const {openSeoLesson} = await import('./seo-entry.js');
      await openSeoLesson(code.value, form.dataset.bundle);
      code.value = '';
      return;
    }
    let client,user;
    const abc=['fm-report','first-report','agentic-practice'].includes(course);
    if(abc && !callback){
      client=await account();
      const session=(await client.auth.getSession()).data.session;
      if(session){
        const check=await fetch('/api/claude101-suite?fn=abc-pace',{method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'preview',course})});
        if(check.ok){
          const {key}=await check.json();
          const {readLesson}=await import('./read-lesson.js');
          const html=await readLesson(key,form.dataset.bundle);
          location.assign(URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})));
          return;
        }
      }
    }
    const useGoogle=event.submitter===google;
    if(!useGoogle && document.cookie.includes('bcc-session-key=')){
      client=await account();
      user=(await client.auth.getSession()).data.session?.user;
    }
    if(useGoogle || user){
      client=await account();
      if(callback && new URLSearchParams(location.search).has('code')){
        history.replaceState(null,'',location.pathname);
        sessionStorage.removeItem('bcc-classroom-return');
        sessionStorage.removeItem('bcc-classroom-course');
        const result=await client.auth.exchangeCodeForSession(callback);
        if(result.error) throw result.error;
      }
      const session=(await client.auth.getSession()).data.session;
      user=session?.user;
      if(user && !code.value && !saved){
        const remote=user.user_metadata?.[recordName];
        if(remote?.day===koreaClassDate()) saved=remote;
        if(!saved){status.textContent='이 계정의 오늘 입장 기록이 없습니다. 수업 코드를 입력하고 Google 저장 버튼을 눌러 주세요.';return;}
      }
    }
    async function signIn(){
      sessionStorage.setItem('bcc-classroom-return',course==='youtube-plan' ? '/classroom/youtube-plan.html' : '/classroom/');
      sessionStorage.setItem('bcc-classroom-course',course);
      const result=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin.html',queryParams:{prompt:'select_account'}}});
      if(result.error)throw result.error;
    }
    if(useGoogle && !user && !code.value && !saved){await signIn();return;}
    const response = await fetch('/api/claude101-suite?fn=classroom-entry', {
      method: 'POST',
      cache: 'no-store',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(code.value ? {code:code.value,course} : {ticket:saved?.ticket,course})
    });
    if(response.status===410){status.textContent=CLASSROOM_CLOSED_MESSAGE;return;}
    if (response.status === 403) {
      saved=null; localStorage.removeItem(recordName); code.required=true; start.textContent='수업 열기';
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      code.focus();
      code.select();
      return;
    }
    if (!response.ok) throw new Error();
    const {key,ticket,day} = await response.json();
    saved={ticket,day};
    try {localStorage.setItem(recordName,JSON.stringify(saved));} catch {}
    showResume();
    if(useGoogle || user){
      if(!user){await signIn();return;}
      const result=await client.auth.updateUser({data:{[recordName]:saved}});
      if(result.error){status.textContent='계정에 저장하지 못했습니다. Google 저장 버튼을 다시 눌러 주세요.';return;}
    }
    const {readLesson} = await import('./read-lesson.js');
    let html = await readLesson(key, form.dataset.bundle);
    if(['fm-report','first-report','agentic-practice'].includes(course)){
      const {paceLesson}=await import('./abc-student.js');
      try{html=await paceLesson(course,html)}catch(error){status.textContent=error.message+' 강사라면 강사 진행판에서 미리보기를 여세요.';const link=document.createElement('a');link.href='/classroom/abc-pace.html';link.textContent=' 강사 진행판';status.append(link);return}
    }
    if(user && course!=='fm-report'){
      const {openAccountLesson}=await import('./account-lesson.js');
      await openAccountLesson({client,user,course,html});
      return;
    }
    if (['youtube-plan', 'card-publishing', 'instagram-dm', 'homepage-prompt', 'agentic-practice', 'first-report', 'fm-report', 'instagram-reels', 'stock-report'].includes(form.dataset.course)) {
      const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
      location.assign(url);
      return;
    }
    frame.srcdoc = html;
    frame.hidden = false;
    document.querySelector('main').hidden = true;
    document.querySelector('header').hidden = true;
    code.value = '';
    status.textContent = '';
    frame.focus();
  } catch (error) {
    if (form.dataset.course === 'seo' && error.name === 'OperationError') {
      saved=null; localStorage.removeItem(recordName); code.required=true; start.textContent='수업 열기';
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      code.focus();
      code.select();
      return;
    }
    status.textContent = '수업을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
  } finally {
    delete form.dataset.busy;
    button.disabled = false;
  }
});
if(callback) form.requestSubmit(google);
});
