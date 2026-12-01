import { readLesson } from './read-lesson.js';
const panel = document.querySelector('main');
const frame = document.querySelector('iframe');
const status = panel.querySelector('p');
const resource = document.body.dataset.bundle || document.body.dataset.shorts;
const course = document.body.dataset.course || (document.body.dataset.shorts ? 'shorts' : 'reels');
let objectUrl;
let owner, version = 0;
function clear(message) {
  version++;
  frame.removeAttribute('srcdoc');
  frame.removeAttribute('src');
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  frame.hidden = true;
  panel.hidden = false;
  status.textContent = message;
}
async function load() {
  const {supabaseUrl, supabaseAnonKey} = await fetch('/api/config').then(r => r.json());
  const {createClient} = await import('https://esm.sh/@supabase/supabase-js@2.108.2');
  const client = createClient(supabaseUrl, supabaseAnonKey, {auth:{storage:window.bccBrowserSession}});
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (owner && owner !== session?.user.id)) clear('관리자 계정으로 다시 로그인해 주세요.');
  });
  const {data:{session}} = await client.auth.getSession();
  if (!session && new URLSearchParams(location.search).get('from') === 'teacher') {
    location.replace(panel.querySelector('a').href);
    return;
  }
  if (!session) return clear('아래 버튼으로 관리자 로그인하면 교안 1단계가 열립니다.');
  owner = session.user.id;
  const current = version;
  const response = await fetch('/api/claude101-suite?fn=classroom-preview' + '&course=' + encodeURIComponent(course), {cache:'no-store',headers:{Authorization:'Bearer ' + session.access_token}});
  if ([401,403].includes(response.status)) return clear('BCC 관리자만 교안을 열 수 있습니다.');
  if (!response.ok) throw new Error();
  const {key} = await response.json();
  const html = await readLesson(key, resource);
  if (current !== version) return;
  if (resource) {
    objectUrl = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
    frame.src = objectUrl + (location.hash || '#1');
  } else frame.srcdoc = html;
  frame.hidden = false;
  panel.hidden = true;
}
window.addEventListener('pagehide', () => clear('관리자 권한을 확인해 주세요.'));
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
load().catch(() => clear('교안을 열지 못했습니다. 잠시 후 새로고침해 주세요.'));
