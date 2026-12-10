// 수업 실습실 「AI와 함께 만드는 상상 속 동물원」 화면 로직.
// AI 호출 없음. 서버 저장은 /api/claude101-suite?fn=zoo (lib/zoo-api.js).
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {slowAverage, SLOW_LIMIT} from './zoo-perf.js';

const $ = id => document.getElementById(id);
const API = '/api/claude101-suite?fn=zoo&action=';
const TOTAL = 15;
const MOTIONS = {walk: ['🚶', '걷기'], run: ['🏃', '뛰기'], fly: ['🕊️', '날기'], dance: ['💃', '춤추기']};
const MAX_BYTES = 1_100_000;

let db = null, session = null, isAdmin = false;
let animals = [], chatgptUrl = '';
let entered = false;
let known = null; // 이미 본 동물 id (새 동물 등장 효과용)
const popAt = new Map();

/* ---------- 측정(GA4) ---------- */
// 고정된 값(역할·움직임 종류·실패 사유)만 보낸다. 동물 이름, 이미지, 이메일, 수업 코드는 보내지 않는다.
function track(name, params) {
  try { if (typeof gtag === 'function') gtag('event', name, {role: isAdmin ? 'instructor' : 'mentor', ...params}); } catch {}
}

/* ---------- 공통 ---------- */
function show(name) {
  for (const id of ['gate', 'home', 'register', 'listView']) $(id).classList.toggle('hidden', id !== name);
  $('zoo').classList.remove('show');
  zooOn = false;
  window.scrollTo(0, 0);
  if (name === 'register') startRegister();
  if (name === 'listView') renderList();
}
let toastTimer;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
}
function banner(msg) { const b = $('banner'); b.textContent = msg || ''; b.classList.toggle('show', !!msg); }

async function call(action, body = {}) {
  const headers = {'Content-Type': 'application/json'};
  if (session) headers.Authorization = 'Bearer ' + session.access_token;
  try {
    const r = await fetch(API + action, {method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store'});
    let data = null; try { data = await r.json(); } catch {}
    return {ok: r.ok, status: r.status, data};
  } catch { return {ok: false, status: 0, data: null}; }
}

/* ---------- 시작·로그인 ---------- */
async function boot() {
  const config = await fetch('/api/config').then(r => r.json());
  db = createClient(config.supabaseUrl, config.supabaseAnonKey, {auth: {flowType: 'pkce', storage: window.bccBrowserSession, detectSessionInUrl: false}});
  const code = new URLSearchParams(location.search).get('code');
  if (code) {
    sessionStorage.removeItem('bcc-classroom-return');
    history.replaceState(null, '', location.pathname);
    const {error} = await db.auth.exchangeCodeForSession(code);
    if (error) gateMsg('로그인을 다시 시도해 주세요.', true);
  }
  ({data: {session}} = await db.auth.getSession());
  await route();
}
function gateMsg(text, needLogin) {
  show('gate');
  $('gateMsg').textContent = text;
  $('loginBtn').classList.toggle('hidden', !needLogin);
}
async function route() {
  if (!session) return gateMsg('Google 계정으로 로그인해 주세요.', true);
  const role = await call('role');
  if (role.status === 401) { session = null; return gateMsg('로그인이 끝났어요. 다시 로그인해 주세요.', true); }
  if (!role.ok) return gateMsg('Google 로그인 계정만 사용할 수 있어요.', true);
  isAdmin = role.data.admin === true;
  if (!isAdmin && !role.data.open) return gateMsg('오늘 수업 시간이 아니에요. 수업 날짜에 다시 들어와 주세요.', false);
  $('who').textContent = (session.user.email || '') + (isAdmin ? ' (강사)' : '');
  $('adminBox').classList.toggle('hidden', !isAdmin);
  await refresh(true);
  if (!entered) { entered = true; track('zoo_enter'); }
  show('home');
  startPolling();
}
$('loginBtn').addEventListener('click', async () => {
  sessionStorage.setItem('bcc-classroom-return', '/classroom/zoo.html');
  const {error} = await db.auth.signInWithOAuth({provider: 'google', options: {redirectTo: location.origin + '/admin.html', queryParams: {prompt: 'select_account'}}});
  if (error) gateMsg('로그인을 시작하지 못했어요. 잠시 후 다시 눌러 주세요.', true);
});

/* ---------- 공동 목록(폴링) ---------- */
let pollTimer = null, failCount = 0;
function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(() => { if (!document.hidden) refresh(false); }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });
}
async function refresh(first) {
  const r = await call('list');
  if (!r.ok) {
    failCount++;
    if (r.status === 401) { session = null; clearInterval(pollTimer); return gateMsg('로그인이 끝났어요. 다시 로그인해 주세요.', true); }
    if (r.status === 410) { clearInterval(pollTimer); return gateMsg('오늘 수업 시간이 아니에요.', false); }
    if (failCount >= 2) banner('연결이 불안정해요. 지금 화면은 그대로 두고 다시 연결하고 있어요…');
    return;
  }
  failCount = 0; banner('');
  const next = r.data.animals;
  chatgptUrl = r.data.chatgptUrl || '';
  if (known === null) known = new Set(next.map(a => a.id));
  else for (const a of next) if (!known.has(a.id)) { known.add(a.id); popAt.set(a.id, performance.now()); if (zooOn) toast('🎉 새 동물이 왔어요: ' + a.name); }
  const sig = x => x.map(a => a.id + a.rev + a.name + a.motion).join('|');
  const changed = sig(next) !== sig(animals);
  animals = next;
  if (changed || first) onAnimalsChanged();
}
function onAnimalsChanged() {
  $('homeCount').textContent = animals.length;
  $('zCount').textContent = animals.length + (animals.length > TOTAL ? '마리' : '/' + TOTAL + '마리');
  $('empty').style.display = animals.length ? 'none' : 'block';
  const link = $('chatLink');
  if (chatgptUrl) link.innerHTML = '<a target="_blank" rel="noopener" href="' + chatgptUrl.replace(/"/g, '') + '">공유 ChatGPT 프로젝트</a>';
  else link.textContent = '강사가 공유한 ChatGPT 프로젝트';
  buildChips();
  if (!$('listView').classList.contains('hidden')) renderList();
  if (zooOn) clampCam();
}

/* ---------- 이미지 처리 ---------- */
const bytesOf = url => Math.floor(url.length * 0.75);
function drawFit(src, maxSide, bg) {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s)); c.height = Math.max(1, Math.round(src.height * s));
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
// 업로드용으로 다시 인코딩한다. 이 과정에서 촬영 위치 같은 메타데이터가 사라진다.
function encode(src, kind) {
  if (kind === 'orig') {
    let side = 1280, q = 0.86, url;
    do { url = drawFit(src, side, '#fff').toDataURL('image/jpeg', q); q -= 0.08; if (q < 0.5) { side *= 0.85; q = 0.8; } } while (bytesOf(url) > MAX_BYTES && side > 320);
    return url;
  }
  let side = 900, url;
  do { url = drawFit(src, side).toDataURL('image/png'); side *= 0.85; } while (bytesOf(url) > MAX_BYTES && side > 200);
  return url;
}
function fileToCanvas(file) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const c = drawFit(img, 2400); URL.revokeObjectURL(u); resolve(c); };
    img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('이미지를 열 수 없어요.')); };
    img.src = u;
  });
}
function isOpaque(canvas) {
  const s = drawFit(canvas, 300), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return false;
  return true;
}
// 가장자리와 이어진 흰색 계열만 투명하게 한다(그림 안쪽의 흰색은 지키기 위해).
function removeWhiteBackground(canvas, tol) {
  const c = drawFit(canvas, 900), w = c.width, h = c.height, ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, w, h), d = img.data, seen = new Uint8Array(w * h), stack = [];
  const white = p => d[p * 4] >= 255 - tol && d[p * 4 + 1] >= 255 - tol && d[p * 4 + 2] >= 255 - tol;
  const push = p => { if (!seen[p] && white(p)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p / w) | 0;
    d[p * 4 + 3] = 0;
    if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ---------- 동물 등록 ---------- */
let reg = null;
function newReg(edit) {
  return {id: edit ? edit.id : crypto.randomUUID(), edit: edit || null, orig: null, char: null, beforeBg: null, busy: false, name: edit ? edit.name : '', motion: edit ? edit.motion : '', useOrig: !!(edit && edit.usedOriginal)};
}
function startRegister(edit) {
  if (edit !== undefined || !reg || reg.sent) reg = newReg(edit || null);
  $('regTitle').textContent = reg.edit ? '동물 수정하기' : '동물 등록하기';
  $('aname').value = reg.name;
  $('useOrig').checked = reg.useOrig;
  $('confirm').checked = false;
  $('sendMsg').textContent = ''; $('sendMsg').className = '';
  $('alphaWarn').classList.add('hidden');
  buildMotions();
  paintSlots();
  validate();
}
function buildMotions() {
  const box = $('motions'); box.innerHTML = '';
  for (const [key, [icon, label]] of Object.entries(MOTIONS)) {
    const l = document.createElement('label');
    l.innerHTML = '<input type="radio" name="motion" value="' + key + '"><b>' + icon + '</b>' + label;
    l.querySelector('input').checked = reg.motion === key;
    l.querySelector('input').addEventListener('change', () => { reg.motion = key; validate(); });
    box.append(l);
  }
}
function paintSlots() {
  const origUrl = reg.orig ? reg.orig.url : reg.edit ? reg.edit.origUrl : '';
  const charUrl = reg.useOrig ? origUrl : reg.char ? reg.char.url : reg.edit ? reg.edit.charUrl : '';
  for (const [img, url, cmp] of [['pvOrig', origUrl, 'cmpOrig'], ['pvChar', charUrl, 'cmpChar']]) {
    $(img).src = url || ''; $(img).classList.toggle('hidden', !url);
    $(cmp).src = url || '';
  }
  document.querySelector('[data-crop=orig]').classList.toggle('hidden', !reg.orig);
  document.querySelector('[data-crop=char]').classList.toggle('hidden', !reg.char || reg.useOrig);
  $('pickChar').disabled = reg.useOrig; $('fileChar').disabled = reg.useOrig;
  const warn = !!(reg.char && !reg.useOrig && reg.char.opaque);
  $('alphaWarn').classList.toggle('hidden', !warn);
  $('bgUndo').classList.toggle('hidden', !reg.beforeBg);
}
function validate() {
  const hasOrig = !!(reg.orig || (reg.edit && reg.edit.origUrl));
  const hasChar = reg.useOrig ? hasOrig : !!(reg.char || (reg.edit && reg.edit.charUrl && !reg.edit.usedOriginal));
  const ok = hasOrig && hasChar && reg.name.trim().length > 0 && reg.motion && $('confirm').checked && !reg.busy;
  $('sendBtn').disabled = !ok;
}
$('aname').addEventListener('input', e => { reg.name = e.target.value; validate(); });
$('confirm').addEventListener('change', validate);
$('useOrig').addEventListener('change', e => { reg.useOrig = e.target.checked; paintSlots(); validate(); });
for (const b of document.querySelectorAll('[data-pick]')) b.addEventListener('click', () => $(b.dataset.pick === 'orig' ? 'fileOrig' : 'fileChar').click());
for (const [id, which] of [['fileOrig', 'orig'], ['fileChar', 'char']]) {
  $(id).addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { setSlot(which, await fileToCanvas(f)); } catch (err) { $('sendMsg').textContent = err.message; $('sendMsg').className = 'err'; }
  });
}
function setSlot(which, canvas) {
  const url = encode(canvas, which);
  reg[which] = {src: canvas, url, opaque: which === 'char' ? isOpaque(canvas) : false};
  if (which === 'char') reg.beforeBg = null;
  paintSlots(); validate();
}
$('bgRemove').addEventListener('click', () => {
  if (!reg.char) return;
  if (!reg.beforeBg) reg.beforeBg = reg.char;
  const c = removeWhiteBackground(reg.beforeBg.src, +$('tol').value);
  reg.char = {src: c, url: encode(c, 'char'), opaque: false};
  paintSlots(); validate();
});
$('bgUndo').addEventListener('click', () => { if (reg.beforeBg) { reg.char = reg.beforeBg; reg.beforeBg = null; paintSlots(); validate(); } });
$('regBack').addEventListener('click', () => show('home'));

$('sendBtn').addEventListener('click', async () => {
  if (reg.busy) return;
  reg.busy = true; validate();
  const msg = $('sendMsg'); msg.className = ''; msg.textContent = '보내는 중이에요… 잠시만 기다려 주세요.';
  if (!navigator.onLine) { reg.busy = false; validate(); msg.className = 'err'; msg.textContent = '인터넷 연결이 끊겼어요. 연결을 확인하고 다시 눌러 주세요. (같은 동물이 두 번 등록되지 않아요)'; return; }
  const origUrl = reg.orig ? reg.orig.url : null;
  const charUrl = reg.useOrig ? (origUrl || null) : reg.char ? reg.char.url : null;
  let r;
  if (!reg.edit) {
    r = await call('register', {id: reg.id, name: reg.name, motion: reg.motion, orig: origUrl, char: charUrl, usedOriginal: reg.useOrig});
  } else {
    const body = {id: reg.id, name: reg.name, motion: reg.motion};
    if (origUrl) body.orig = origUrl;
    if (charUrl || reg.useOrig !== !!reg.edit.usedOriginal) {
      // 캐릭터를 바꾸거나 “원본 사용”을 켜고 끌 때는 캐릭터 이미지를 함께 보낸다.
      const useUrl = reg.useOrig ? (origUrl || (reg.edit.origUrl ? await urlToDataUrl(reg.edit.origUrl) : null)) : charUrl;
      if (useUrl) { body.char = useUrl; body.usedOriginal = reg.useOrig; }
    }
    r = await call('update', body);
  }
  reg.busy = false;
  if (r.ok) {
    track('zoo_register_success', {motion: reg.motion, used_original: reg.useOrig ? 1 : 0, mode: reg.edit ? 'edit' : 'new'});
    reg.sent = true; validate();
    msg.className = 'ok';
    msg.innerHTML = '🎉 동물원에 도착했어요! ';
    const more = document.createElement('button'); more.className = 'alt'; more.textContent = reg.edit ? '목록으로' : '하나 더 등록하기';
    more.addEventListener('click', () => reg.edit ? show('listView') : startRegister(null));
    const go = document.createElement('button'); go.textContent = '동물원 보러 가기'; go.style.marginLeft = '.5rem';
    go.addEventListener('click', openZoo);
    msg.append(more, go);
    refresh(false);
    return;
  }
  validate();
  track('zoo_register_fail', {reason: ({0: 'network', 400: 'invalid', 401: 'auth', 403: 'forbidden', 409: 'full', 410: 'closed'})[r.status] || 'server', mode: reg.edit ? 'edit' : 'new'});
  msg.className = 'err';
  msg.textContent = r.status === 0 ? '인터넷 연결이 불안정해요. 연결을 확인하고 다시 눌러 주세요. (같은 동물이 두 번 등록되지 않아요)'
    : r.status === 400 ? '그림이나 이름을 다시 확인해 주세요. (이미지는 사진·PNG·WebP, 이름은 20자까지)'
    : r.status === 401 ? '로그인이 끝났어요. 이 화면을 새로고침해 다시 로그인해 주세요.'
    : r.status === 403 ? '이 동물은 수정할 권한이 없어요.'
    : r.status === 409 ? '동물원이 가득 찼어요. 강사 선생님께 알려 주세요.'
    : r.status === 410 ? '오늘 수업 시간이 아니에요.'
    : '저장하지 못했어요. 잠시 후 “동물원으로 보내기”를 다시 눌러 주세요.';
});
async function urlToDataUrl(url) {
  const blob = await (await fetch(url)).blob();
  return await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob); });
}

/* ---------- 자르기 ---------- */
let cropFor = null, cropScale = 1, cropRect = null, cropDrag = null;
function openCrop(which) {
  const s = reg[which]; if (!s) return;
  cropFor = which; cropRect = null; $('cropMsg').textContent = '';
  const cv = $('cropCv');
  cropScale = Math.min((innerWidth - 40) / s.src.width, (innerHeight - 190) / s.src.height, 1);
  cv.width = Math.round(s.src.width * cropScale); cv.height = Math.round(s.src.height * cropScale);
  paintCrop(); $('cropModal').classList.add('show');
}
function paintCrop() {
  const cv = $('cropCv'), x = cv.getContext('2d'), s = reg[cropFor].src;
  x.clearRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#f0f0f0'; x.fillRect(0, 0, cv.width, cv.height);
  x.drawImage(s, 0, 0, cv.width, cv.height);
  if (cropRect) {
    const {x: a, y: b, w, h} = cropRect;
    x.fillStyle = 'rgba(0,0,0,.45)';
    x.fillRect(0, 0, cv.width, b); x.fillRect(0, b + h, cv.width, cv.height - b - h); x.fillRect(0, b, a, h); x.fillRect(a + w, b, cv.width - a - w, h);
    x.strokeStyle = '#e08a00'; x.lineWidth = 3; x.strokeRect(a, b, w, h);
  }
}
const cropPos = e => { const r = $('cropCv').getBoundingClientRect(); return [Math.min(Math.max((e.clientX - r.left) * $('cropCv').width / r.width, 0), $('cropCv').width), Math.min(Math.max((e.clientY - r.top) * $('cropCv').height / r.height, 0), $('cropCv').height)]; };
$('cropCv').addEventListener('pointerdown', e => { $('cropCv').setPointerCapture(e.pointerId); cropDrag = cropPos(e); });
$('cropCv').addEventListener('pointermove', e => {
  if (!cropDrag) return;
  const [x, y] = cropPos(e);
  cropRect = {x: Math.min(x, cropDrag[0]), y: Math.min(y, cropDrag[1]), w: Math.abs(x - cropDrag[0]), h: Math.abs(y - cropDrag[1])};
  paintCrop();
});
$('cropCv').addEventListener('pointerup', () => { cropDrag = null; });
$('cropCancel').addEventListener('click', () => $('cropModal').classList.remove('show'));
$('cropOk').addEventListener('click', () => {
  if (!cropRect || cropRect.w < 12 || cropRect.h < 12) { $('cropMsg').textContent = '사각형을 조금 더 크게 그려 주세요.'; return; }
  const s = reg[cropFor].src, k = 1 / cropScale;
  const c = document.createElement('canvas');
  c.width = Math.round(cropRect.w * k); c.height = Math.round(cropRect.h * k);
  c.getContext('2d').drawImage(s, cropRect.x * k, cropRect.y * k, c.width, c.height, 0, 0, c.width, c.height);
  $('cropModal').classList.remove('show');
  setSlot(cropFor, c);
});
for (const b of document.querySelectorAll('[data-crop]')) b.addEventListener('click', () => openCrop(b.dataset.crop));

/* ---------- 목록 ---------- */
function renderList() {
  const box = $('listBox'); box.innerHTML = '';
  $('listCount').textContent = '(' + animals.length + '마리)';
  if (!animals.length) { box.innerHTML = '<div class="card">아직 등록된 동물이 없어요.</div>'; return; }
  for (const a of animals) {
    const d = document.createElement('div'); d.className = 'item';
    const pair = document.createElement('div'); pair.className = 'pair';
    for (const [url, alpha, cap] of [[a.origUrl, '', '원본'], [a.charUrl, 'alpha', a.usedOriginal ? '원본 임시 사용' : '캐릭터']]) {
      const f = document.createElement('figure'), i = document.createElement('img'), c = document.createElement('figcaption');
      i.src = url || ''; i.alt = cap; if (alpha) i.className = alpha; c.textContent = cap; f.append(i, c); pair.append(f);
    }
    const h = document.createElement('h3'); h.textContent = MOTIONS[a.motion][0] + ' ' + a.name;
    d.append(pair, h);
    if (a.mine || isAdmin) {
      const bt = document.createElement('div'); bt.className = 'btns';
      const ed = document.createElement('button'); ed.className = 'alt'; ed.textContent = '수정';
      ed.addEventListener('click', () => { show('register'); startRegister(a); });
      const del = document.createElement('button'); del.className = 'warn'; del.textContent = '삭제';
      del.addEventListener('click', async () => {
        if (del.dataset.ask !== '1') { del.dataset.ask = '1'; del.textContent = '정말 삭제'; setTimeout(() => { del.dataset.ask = ''; del.textContent = '삭제'; }, 4000); return; }
        del.disabled = true;
        const r = await call('delete', {id: a.id});
        if (r.ok) { toast('삭제했어요.'); await refresh(false); } else { del.disabled = false; toast('삭제하지 못했어요.'); }
      });
      bt.append(ed, del); d.append(bt);
    }
    box.append(d);
  }
}
$('listBack').addEventListener('click', () => show('home'));
$('goList').addEventListener('click', e => { e.preventDefault(); show('listView'); });
$('goRegister').addEventListener('click', () => { reg = null; show('register'); });
$('goZoo').addEventListener('click', openZoo);
$('clearBtn').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (b.dataset.ask !== '1') { b.dataset.ask = '1'; b.textContent = '정말 모두 삭제할까요? 한 번 더 누르면 삭제돼요'; setTimeout(() => { b.dataset.ask = ''; b.textContent = '수업 종료 후 전체 정리'; }, 5000); return; }
  b.disabled = true;
  const r = await call('clear');
  b.disabled = false; b.dataset.ask = ''; b.textContent = '수업 종료 후 전체 정리';
  toast(r.ok ? r.data.removed + '마리를 정리했어요.' : '정리하지 못했어요.');
  known = new Set(); await refresh(false);
});

/* ---------- 거인 동물원 ---------- */
let zooOn = false, simple = false, paused = false, pausedAt = 0, pauseShift = 0;
const cam = {x: 0, z: 0, zoom: 1}, home = {x: 0, z: 0, zoom: 1};
let tween = null, prevCam = null, hits = [], lastFrame = 0, slow = 0;
const imgs = new Map();
const cv = $('cv'), ctx = cv.getContext('2d'), cv3 = $('cv3');
let g3 = null, use3d = false, g3tried = false, corsBlocked = false, noneSince = 0;
// 진짜 3D 장면(zoo3d.js)을 불러온다. WebGL이 안 되거나 실패하면 기존 2D 화면을 그대로 쓴다.
async function ensure3d() {
  if (g3tried) return;
  g3tried = true;
  try { g3 = (await import('./zoo3d.js')).createZoo3D(cv3); use3d = !simple; } catch { g3 = null; use3d = false; }
  applyCanvas(); resize();
}
function applyCanvas() { cv.style.display = use3d ? 'none' : 'block'; cv3.style.display = use3d ? 'block' : 'none'; }
const hash = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0) / 4294967295; };

// 등록 순서대로 앞줄부터 5마리씩, 한 줄 걸러 반 칸씩 어긋나게 놓아 서로 가리는 것을 줄인다.
function place(i) {
  const row = Math.floor(i / 5), inRow = Math.min(5, animals.length - row * 5), col = i % 5;
  return {wx: col - (inRow - 1) / 2 + (row % 2 ? 0.25 : -0.25), wz: row * 2.1};
}
function bounds() {
  const rows = Math.max(1, Math.ceil(animals.length / 5));
  return {minX: -3, maxX: 3, minZ: -0.4, maxZ: (rows - 1) * 2.1 + 0.4};
}
function clampCam() {
  const b = bounds();
  cam.x = Math.min(Math.max(cam.x, b.minX), b.maxX);
  cam.z = Math.min(Math.max(cam.z, b.minZ), b.maxZ);
  cam.zoom = Math.min(Math.max(cam.zoom, 0.4), 2.4);
}
const loaded = i => !!(i && i.complete && i.naturalWidth > 0);
// 3D는 다른 주소(Supabase)의 이미지를 쓰려면 CORS 허가가 필요하다. 안 되면 허가 없이 다시 받아 2D 화면에서 쓴다.
function getImgs(a) {
  const key = a.id + ':' + a.rev;
  let e = imgs.get(key);
  if (e && e.failedAt && performance.now() - e.failedAt > 3000) { imgs.delete(key); e = null; } // 일시 오류는 3초 뒤 다시 시도
  if (!e) {
    e = {char: new Image(), orig: new Image(), plain: null, cors: true, failedAt: 0};
    e.char.crossOrigin = 'anonymous';
    e.char.onerror = () => { e.cors = false; if (!e.plain) { e.plain = new Image(); e.plain.onerror = () => { e.failedAt = performance.now(); }; e.plain.src = a.charUrl; } };
    e.orig.onerror = () => { e.failedAt = performance.now(); };
    e.char.src = a.charUrl; e.orig.src = a.origUrl;
    imgs.set(key, e);
  }
  return e;
}
const charOf = e => loaded(e.char) ? e.char : loaded(e.plain) ? e.plain : null;
function buildChips() {
  const box = $('chips'); box.innerHTML = '';
  for (const a of animals) {
    const b = document.createElement('button'); b.type = 'button';
    const i = document.createElement('img'); i.src = a.charUrl || ''; i.alt = '';
    b.append(i, document.createTextNode(a.name));
    b.addEventListener('click', () => discover(a.id));
    box.append(b);
  }
  box.style.display = animals.length ? 'flex' : 'none';
}
function openZoo() {
  for (const id of ['gate', 'home', 'register', 'listView']) $(id).classList.add('hidden');
  $('zoo').classList.add('show'); zooOn = true;
  onAnimalsChanged(); resize(); resetCam(false); ensure3d();
  requestAnimationFrame(frame);
}
function resetCam(animate) {
  if (animate) tweenTo(home.x, home.z, home.zoom, 600); else Object.assign(cam, home);
}
function tweenTo(x, z, zoom, ms, done) { tween = {from: {...cam}, to: {x, z, zoom}, t0: performance.now(), ms, done}; }
function resize() {
  const dpr = simple ? 1 : Math.min(devicePixelRatio || 1, 2), r = (use3d ? cv3 : cv).getBoundingClientRect();
  if (use3d) { g3.resize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), dpr); return; }
  cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
}
addEventListener('resize', () => { if (zooOn) resize(); });

function project(wx, wz, W, H) {
  const r = wz - cam.z, p = 1 / (1 + 0.26 * Math.max(r, -1.5));
  const S = H * 0.44 * cam.zoom * p;
  return {p, S, x: W / 2 + (wx - cam.x) * H * 0.58 * cam.zoom * p, gy: H * 0.36 + H * 0.54 * p};
}
function frame(now) {
  if (!zooOn) return;
  requestAnimationFrame(frame);
  const dt = now - lastFrame;
  if (simple && dt < 33) return;
  if (!simple && lastFrame) { slow = slowAverage(slow, dt); if (slow > SLOW_LIMIT && now > 4000) setSimple(true, true); }
  lastFrame = now;
  if (tween) {
    const k = Math.min(1, (now - tween.t0) / tween.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    for (const f of ['x', 'z', 'zoom']) cam[f] = tween.from[f] + (tween.to[f] - tween.from[f]) * e;
    if (k >= 1) { const d = tween.done; tween = null; if (d) d(); }
  }
  if (use3d) {
    const built = g3.render({animals, place, getImg: a => { const e = getImgs(a); if (e.cors === false) corsBlocked = true; return loaded(e.char) ? e.char : null; }, cam, t: ((paused ? pausedAt : now) - pauseShift) / 1000, paused, pops: popAt, now: performance.now(), dt: Math.min(dt, 100) / 1000});
    if (corsBlocked) { corsBlocked = false; setSimple(true, 'cors'); return; }
    // 동물이 있는데 6초가 지나도 3D에 하나도 못 그리면 2D로 바꾼다(그림이 안 보이는 일이 없게)
    if (animals.length && built === 0) { if (!noneSince) noneSince = now; else if (now - noneSince > 6000 && animals.some(a => loaded(getImgs(a).char) || getImgs(a).cors === false)) { noneSince = 0; setSimple(true, 'empty'); } } else noneSince = 0;
    return;
  }
  draw(now);
}
function draw(now) {
  const W = cv.width, H = cv.height, t = ((paused ? pausedAt : now) - pauseShift) / 1000;
  const horizon = H * 0.36;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#8fd3f4'); sky.addColorStop(1, '#e3f6ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);
  const grass = ctx.createLinearGradient(0, horizon, 0, H);
  grass.addColorStop(0, '#9bd176'); grass.addColorStop(1, '#5fa84a');
  ctx.fillStyle = grass; ctx.fillRect(0, horizon, W, H - horizon);
  if (!simple) drawScenery(W, H, horizon, t);

  const list = animals.map((a, i) => ({a, ...place(i)})).sort((u, v) => v.wz - u.wz);
  hits = [];
  for (const o of list) {
    const img = charOf(getImgs(o.a));
    if (!img) continue;
    const ph = hash(o.a.id) * 6.28, pr = project(o.wx, o.wz, W, H);
    if (pr.p <= 0.12) continue;
    let dx = 0, lift = 0, rot = 0;
    const S = pr.S, m = o.a.motion;
    if (m === 'walk') { dx = Math.sin(t * 0.45 + ph) * 0.35; lift = Math.abs(Math.sin(t * 3.2 + ph)) * 0.03 * S; }
    else if (m === 'run') { dx = Math.sin(t * 0.7 + ph) * 0.45; lift = Math.abs(Math.sin(t * 2.6 + ph)) * 0.14 * S; }
    else if (m === 'fly') { dx = Math.sin(t * 0.35 + ph) * 0.5; lift = 0.28 * S + Math.sin(t * 1.4 + ph) * 0.05 * S; }
    else { rot = Math.sin(t * 4 + ph) * 0.12; lift = Math.abs(Math.sin(t * 4 + ph)) * 0.02 * S; }
    if (paused) { dx = lift = rot = 0; }
    const pp = project(o.wx + dx, o.wz, W, H);
    const scale = img.naturalWidth / img.naturalHeight, w = scale >= 1 ? S : S * scale, h = scale >= 1 ? S / scale : S;
    let pop = 1;
    const born = popAt.get(o.a.id);
    if (born !== undefined) { const k = (performance.now() - born) / 1100; if (k >= 1) popAt.delete(o.a.id); else pop = k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15; }
    if (!simple) {
      ctx.fillStyle = 'rgba(30,60,20,' + (0.28 * (1 - Math.min(lift / S, 0.4))) + ')';
      ctx.beginPath(); ctx.ellipse(pp.x, pp.gy, w * 0.36 * pop, S * 0.05 * pop, 0, 0, 6.29); ctx.fill();
    }
    ctx.save();
    ctx.translate(pp.x, pp.gy - lift); ctx.rotate(rot); ctx.scale(pop, pop);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
    hits.push({id: o.a.id, x: pp.x - w / 2, y: pp.gy - lift - h, w, h, z: o.wz});
  }
  hits.reverse();
}
// 나무와 건물은 동물보다 훨씬 작게(강제 원근법). 배경은 보조 요소다.
function drawScenery(W, H, horizon, t) {
  const u = H * 0.5 * cam.zoom;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let k = 0; k < 6; k++) {
    const x = ((k * 0.55 * W + t * 6 * (1 + k % 2) - cam.x * 18) % (W * 1.4)) - W * 0.2, y = horizon * (0.2 + (k % 3) * 0.2);
    ctx.beginPath(); ctx.ellipse(x, y, H * 0.07, H * 0.022, 0, 0, 6.29); ctx.ellipse(x + H * 0.05, y - H * 0.012, H * 0.05, H * 0.02, 0, 0, 6.29); ctx.fill();
  }
  for (let k = -14; k <= 14; k++) {
    const x = W / 2 + (k * 0.62 - cam.x * 0.55) * u * 0.45, base = horizon + H * 0.012 + ((k * 7) % 3) * H * 0.006;
    if (x < -60 || x > W + 60) continue;
    if (k % 4 === 0) {
      ctx.fillStyle = '#e9c9a0'; ctx.fillRect(x - H * 0.03, base - H * 0.055, H * 0.06, H * 0.055);
      ctx.fillStyle = '#c0583d'; ctx.beginPath(); ctx.moveTo(x - H * 0.036, base - H * 0.055); ctx.lineTo(x, base - H * 0.095); ctx.lineTo(x + H * 0.036, base - H * 0.055); ctx.fill();
    } else {
      ctx.fillStyle = '#7a5230'; ctx.fillRect(x - H * 0.004, base - H * 0.03, H * 0.008, H * 0.03);
      ctx.fillStyle = k % 3 ? '#3f8f3a' : '#4aa443'; ctx.beginPath(); ctx.arc(x, base - H * 0.045, H * 0.027, 0, 6.29); ctx.fill();
    }
  }
}

/* 조작 */
let press = null;
for (const el of [cv, cv3]) {
el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); press = {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false}; });
el.addEventListener('pointermove', e => {
  const r = el.getBoundingClientRect();
  if (!press) { el.style.cursor = hitAt(e, r) ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (Math.abs(e.clientX - press.sx) + Math.abs(e.clientY - press.sy) > 8) { press.moved = true; el.classList.add('drag'); }
  if (press.moved) {
    tween = null;
    cam.x -= dx * (use3d ? 2.32 : 1.72) / (r.height * cam.zoom); cam.z -= dy / (r.height * 0.3);
    clampCam();
  }
  press.x = e.clientX; press.y = e.clientY;
});
el.addEventListener('pointerup', e => {
  const wasClick = press && !press.moved; press = null; el.classList.remove('drag');
  if (wasClick) { const id = hitAt(e, el.getBoundingClientRect()); if (id) discover(id); }
});
el.addEventListener('wheel', e => { e.preventDefault(); cam.zoom *= e.deltaY < 0 ? 1.1 : 0.9; clampCam(); }, {passive: false});
}
function hitAt(e, r) {
  if (use3d) return g3.pick(e.clientX, e.clientY, r);
  const k = cv.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
  for (const h of hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h.id;
  return null;
}
const nudge = (dx, dz, dzoom) => () => { tween = null; cam.x += dx; cam.z += dz; cam.zoom *= dzoom; clampCam(); };
$('zLeft').onclick = nudge(-0.6, 0, 1); $('zRight').onclick = nudge(0.6, 0, 1);
$('zUp').onclick = nudge(0, 0.6, 1); $('zDown').onclick = nudge(0, -0.6, 1);
$('zIn').onclick = nudge(0, 0, 1.2); $('zOut').onclick = nudge(0, 0, 1 / 1.2);
$('zHome').onclick = () => resetCam(true);
// 전체 보기: 뒤로 물러나 동물원 전체를 한눈에
$('zAll').onclick = () => { const b = bounds(); tweenTo(0, Math.min(b.maxZ, 4.6), use3d ? 0.4 : 0.6, 700); };
addEventListener('keydown', e => {
  if (!zooOn || $('disc').classList.contains('show')) return;
  const k = {ArrowLeft: 'zLeft', ArrowRight: 'zRight', ArrowUp: 'zUp', ArrowDown: 'zDown', '+': 'zIn', '=': 'zIn', '-': 'zOut'}[e.key];
  if (k) { e.preventDefault(); $(k).click(); }
});
$('zPause').onclick = () => {
  paused = !paused; $('zPause').textContent = paused ? '▶' : '⏸';
  if (paused) pausedAt = performance.now(); else pauseShift += performance.now() - pausedAt;
};
function setSimple(on, auto) {
  simple = on; use3d = !on && !!g3; applyCanvas();
  $('zSimple').style.outline = on ? '3px solid #e08a00' : ''; resize();
  if (auto === 'cors' || auto === 'empty') banner('3D 화면이 이 컴퓨터에서 동물을 못 그려서 간단한 화면으로 바꿨어요.');
  else if (auto) banner('동물원이 느려서 단순 모드로 바꿨어요. (🪶 버튼으로 끌 수 있어요)');
}
$('zSimple').onclick = () => { slow = 0; setSimple(!simple, false); };
$('zFull').onclick = () => { const el = $('zoo'); if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); };
$('zBack').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); show('home'); };

/* 화면 4: 동물 발견 */
function discover(id) {
  const i = animals.findIndex(a => a.id === id); if (i < 0) return;
  const a = animals[i], p = (use3d && g3.where(a.id)) || place(i);
  track('zoo_discover', {motion: a.motion, used_original: a.usedOriginal ? 1 : 0});
  prevCam = {...cam};
  tweenTo(p.wx, Math.max(p.wz - 0.15, bounds().minZ), 1.5, 650, () => showDiscover(a));
}
function showDiscover(a) {
  $('dName').textContent = a.name;
  $('dOrig').src = a.origUrl || ''; $('dChar').src = a.charUrl || '';
  $('dCap').textContent = a.usedOriginal ? '원본 그림 (임시 캐릭터)' : 'AI 캐릭터';
  const panel = $('disc').querySelector('.panel');
  for (let k = 0; k < 24; k++) {
    const s = document.createElement('span'); s.className = 'confetti'; s.textContent = ['🎉', '✨', '⭐', '🎈'][k % 4];
    s.style.left = Math.random() * 100 + '%'; s.style.animationDelay = Math.random() * 0.8 + 's';
    panel.append(s); setTimeout(() => s.remove(), 3800);
  }
  $('disc').classList.add('show');
  $('dBack').focus();
}
$('dBack').onclick = () => {
  $('disc').classList.remove('show');
  if (prevCam) { tweenTo(prevCam.x, prevCam.z, prevCam.zoom, 600); prevCam = null; }
};

boot().catch(() => gateMsg('화면을 불러오지 못했어요. 새로고침해 주세요.', false));
