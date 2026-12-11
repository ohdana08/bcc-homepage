import {studentEntryClosed} from './access-state.js';
const notice = document.querySelector('#notice');
const retry = document.querySelector('#retry');
const params = new URLSearchParams(location.search);
const pending = 'bcc-practice-login-course';
const callback = params.has('code') || params.has('error');
const course = callback ? sessionStorage.getItem(pending) : params.get('course');
async function openEntry() {
  const source = await fetch('/classroom/index.html').then(r => r.text());
  const doc = new DOMParser().parseFromString(source,'text/html');
  const article = [...doc.querySelectorAll('article:has(form)')].find(a =>
    (a.id || a.querySelector('input')?.id.slice(5)) === course);
  if (!article) throw Error('수업을 찾을 수 없습니다.');
  document.querySelector('h1').textContent = article.querySelector('h2').textContent.trim();
  const config = await fetch('/api/config').then(r => r.json());
  const {createClient} = await import('https://esm.sh/@supabase/supabase-js@2');
  const client = createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{
    flowType:'pkce',storage:window.bccBrowserSession,detectSessionInUrl:false
  }});
  async function login() {
    sessionStorage.setItem(pending,course);
    const {error} = await client.auth.signInWithOAuth({provider:'google',options:{
      redirectTo:location.origin+'/admin.html',queryParams:{prompt:'select_account'}
    }});
    if (error) throw error;
  }
  retry.onclick = () => login().catch(()=>{notice.textContent='로그인을 다시 시도해 주세요.'});
  if (callback) {
    history.replaceState(null,'','/classroom/entrance.html?course='+encodeURIComponent(course));
    sessionStorage.removeItem(pending);
    if (!params.has('code') || (await client.auth.exchangeCodeForSession(params.get('code'))).error) {
      retry.hidden=false;notice.textContent='로그인을 다시 시도해 주세요.';return;
    }
  }
  const {data:{user}} = await client.auth.getUser();
  if (!user || !(user.identities || []).some(i=>i.provider==='google')) {
    retry.hidden=false;await login();return;
  }
  const container = document.querySelector('#entry');
  const form = document.importNode(article.querySelector('form'),true);
  container.append(form);
  if(form.matches('[data-reels-entry]')) await import('./reels-skills-entry.js');
  else if(form.matches('[data-promo-entry]')) await import('./creative-promo-entry.js');
  else await import('./student.js');
  const confirm = form.querySelector('button');
  confirm.textContent='확인';
  for(const extra of form.querySelectorAll(':scope > button,:scope > small')) if(extra!==confirm) extra.hidden=true;
  const input=form.querySelector('input');
  input.required=true;
  container.insertAdjacentHTML('beforeend','<hr><a class="purchase" href="https://pf.kakao.com/_xbrxjxkxj/chat" target="_blank" rel="noopener">코드 구매하기</a><p>코드가 없으신 분은 구매 부탁드립니다.</p>');
  container.hidden=false;notice.textContent='';retry.hidden=true;
  if (!studentEntryClosed(course)) input.focus();
}
openEntry().catch(()=>{notice.textContent='수업 입장을 준비하지 못했습니다. 페이지를 새로고침해 주세요.'});
