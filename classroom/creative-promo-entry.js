import {readLesson} from './read-lesson.js';
import {studentEntryClosed, CLASSROOM_CLOSED_MESSAGE} from './access-state.js';

const course = 'creative-promo';
const destination = '/classroom/creative-promo.html';
const ticketName = 'bcc-promo-pending-ticket';
const form = document.querySelector('[data-promo-entry]');
const button = form.querySelector('button');
const status = form.querySelector('[role=status]');
async function authClient() {
  const config = await fetch('/api/config').then(r => r.json());
  const {createClient} = await import('https://esm.sh/@supabase/supabase-js@2.108.2');
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth:{flowType:'pkce',detectSessionInUrl:false,storage:window.bccBrowserSession}
  });
}
async function enter(body, token) {
  const response = await fetch('/api/claude101-suite?fn=classroom-entry', {
    method:'POST', cache:'no-store', headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify({course,...body})
  });
  if (!response.ok) throw Error(response.status===410 ? CLASSROOM_CLOSED_MESSAGE : response.status===403 ? '수업 코드를 다시 확인해 주세요.' : '잠시 후 다시 시도해 주세요.');
  return response.json();
}
function reset() {
  sessionStorage.removeItem(ticketName);
  if(sessionStorage.getItem('bcc-classroom-return')===destination) sessionStorage.removeItem('bcc-classroom-return');
}
async function run(action) {
  button.disabled=true;
  try {await action();} catch(error) {
    reset();
    status.textContent=error.message || '코드를 입력하고 다시 시도해 주세요.';
    button.disabled=studentEntryClosed(course);
  }
}
form.onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
    const {ticket}=await enter({code:form.querySelector('input').value.trim()});
    sessionStorage.setItem(ticketName,ticket);
    sessionStorage.setItem('bcc-classroom-return',destination);
    status.textContent='코드를 확인했어요. Google 계정을 선택해 주세요.';
    const client=await authClient();
    const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin.html',queryParams:{prompt:'select_account'}}});
    if(error) throw error;
  });
};
const oauthCode=new URLSearchParams(location.search).get('code');
if(studentEntryClosed(course)) status.textContent=CLASSROOM_CLOSED_MESSAGE;
else if(location.pathname===destination && oauthCode && sessionStorage.getItem(ticketName)){
  run(async()=>{
    history.replaceState(null,'',destination);
    const client=await authClient();
    const {data,error}=await client.auth.exchangeCodeForSession(oauthCode);
    if(error || !data.session) throw Error('Google 로그인을 완료한 뒤 다시 입장해 주세요.');
    const {key}=await enter({ticket:sessionStorage.getItem(ticketName)},data.session.access_token);
    if(!key) throw Error('Google 계정으로 다시 로그인해 주세요.');
    const html=await readLesson(key,'./student-creative-promo-lesson-v1.bin');
    reset();
    location.replace(URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})));
  });
}else button.disabled=false;
