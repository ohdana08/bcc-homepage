const panel = document.querySelector('main');
const frame = document.querySelector('iframe');
const status = panel.querySelector('p');
let owner, version = 0;
function clear(message) {
  version++;
  frame.removeAttribute('srcdoc');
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
  if (!session) return clear('BCC 관리자 로그인 후 이 페이지를 다시 열어 주세요.');
  owner = session.user.id;
  const current = version;
  const response = await fetch('/api/claude101-suite?fn=classroom-preview', {cache:'no-store',headers:{Authorization:'Bearer ' + session.access_token}});
  if ([401,403].includes(response.status)) return clear('BCC 관리자만 교안을 열 수 있습니다.');
  if (!response.ok) throw new Error();
  const {key} = await response.json();
  const raw = Uint8Array.from(key.match(/../g), pair => parseInt(pair,16));
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const lesson = await fetch('./reels-v1.bin');
  if (!lesson.ok) throw new Error();
  const sealed = new Uint8Array(await lesson.arrayBuffer());
  const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.subarray(0,12)},aes,sealed.subarray(12));
  const html = new TextDecoder().decode(bytes);
  if (current !== version) return;
  frame.srcdoc = html;
  frame.hidden = false;
  panel.hidden = true;
}
window.addEventListener('pagehide', () => clear('관리자 권한을 확인해 주세요.'));
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
load().catch(() => clear('교안을 열지 못했습니다. 잠시 후 새로고침해 주세요.'));
