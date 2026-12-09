// 수업 실습실 「AI와 함께 만드는 상상 속 동물원」 서버 로직.
// 실습실 코드 20261210inhe 하나만 허용하고, 데이터는 방 전용 비공개 Supabase Storage 버킷에 저장한다.
// AI API 호출은 없다. 이미지는 멘토가 ChatGPT에서 만든 것을 등록만 한다.
import { createHash } from 'node:crypto';
import { supabaseAdmin } from './supabase.js';

// 코드 원문은 저장하지 않고 해시만 둔다.
const ROOM_HASH = '5d9ba8f0cd2333c05c57567274744f6b8d6f1bfd1cc36a183080b53d0aae5a71';
const BUCKET = 'zoo-room-' + ROOM_HASH.slice(0, 24);
// 교육생(멘토) 입장 시간: 2026-12-10 00:00 ~ 24:00 KST. 강사(관리자)는 시간과 무관하게 사용한다.
export const zooWindow = [Date.parse('2026-12-10T00:00:00+09:00'), Date.parse('2026-12-11T00:00:00+09:00')];
export const zooOpen = (now = Date.now()) => now >= zooWindow[0] && now < zooWindow[1];

// 강사가 공유한 ChatGPT 프로젝트(2026-12-09 대표 제공). 환경변수 ZOO_CHATGPT_URL이 있으면 그 값을 우선한다.
const DEFAULT_CHATGPT_URL = 'https://chatgpt.com/g/g-p-6b19400e9f68819186174f8c51d6b795-injedae-damunhwagajeong-mentoring/project';
const MOTIONS = ['walk', 'run', 'fly', 'dance'];
const MAX_ANIMALS = 40;
const MAX_IMAGE_BYTES = 1_200_000;
const ID_RE = /^[a-f0-9-]{36}$/;

export function roomOk(value) {
  const code = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!code || code.length > 30) return false;
  return createHash('sha256').update(code).digest('hex') === ROOM_HASH;
}

export function cleanName(value) {
  if (typeof value !== 'string') return null;
  const name = value.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= 20 ? name : null;
}

// data URL → {bytes, ext, type}. 형식, 크기, 실제 파일 머리글자를 모두 확인한다.
export function parseImage(value) {
  const m = typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m) return null;
  const bytes = Buffer.from(m[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return null;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp = bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  const kind = m[1] === 'jpeg' ? isJpeg && 'jpg' : m[1] === 'png' ? isPng && 'png' : isWebp && 'webp';
  if (!kind) return null;
  return { bytes, ext: kind, type: 'image/' + (kind === 'jpg' ? 'jpeg' : kind) };
}

async function privateStore(db) {
  let result = await db.storage.getBucket(BUCKET);
  if (!result.data && String(result.error?.message).includes('not found')) {
    await db.storage.createBucket(BUCKET, { public: false });
    result = await db.storage.getBucket(BUCKET);
  }
  if (result.error || result.data?.public !== false) throw Error('storage');
  return db.storage.from(BUCKET);
}

async function listMeta(store) {
  const names = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await store.list('animals', { limit: 100, offset });
    if (error) throw error;
    names.push(...data.map(row => row.name).filter(n => /^[a-f0-9-]{36}\.json$/.test(n)));
    if (data.length < 100) break;
  }
  return names;
}
async function readMeta(store, id) {
  const file = await store.download('animals/' + id + '.json');
  if (file.error) return null;
  try { return JSON.parse(await file.data.text()); } catch { return null; }
}
const imagePath = (id, kind, rev, ext) => `animals/${id}-${kind}-${rev}.${ext}`;
const isExists = e => e && (String(e.statusCode) === '409' || /already exists|duplicate/i.test(e.message || ''));

async function loadImage(store, path, ext) {
  const f = await store.download(path);
  if (f.error) throw f.error;
  return { bytes: Buffer.from(await f.data.arrayBuffer()), type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) };
}
async function saveImage(store, path, image) {
  const r = await store.upload(path, image.bytes, { contentType: image.type, upsert: true });
  if (r.error) throw r.error;
}

export async function handleZoo(req, res, deps = {}) {
  res.setHeader('Cache-Control', 'private, no-store');
  const action = String(req.query?.action || '');
  if (action === 'status') return res.json({ open: zooOpen() });
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  if (!roomOk(req.body?.room)) return res.status(403).end();
  if (action === 'join') return res.json({ ok: true, open: zooOpen() });

  try {
    const db = deps.db || supabaseAdmin();
    const token = req.headers?.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return res.status(401).end();
    const { data: { user } = {}, error } = await db.auth.getUser(token);
    if (error || !user) return res.status(401).end();
    // 멘토도 Google 로그인 계정이어야 한다. 별도 회원가입이나 AI 계정은 필요 없다.
    if (!user.email || !user.identities?.some(x => x.provider === 'google')) return res.status(403).end();

    let admin = false;
    if (user.email_confirmed_at && user.email.toLowerCase() === 'ohdana08@gmail.com') {
      const profile = await db.from('profiles').select('is_admin').eq('id', user.id).single();
      admin = profile.data?.is_admin === true;
    }
    if (action === 'role') return res.json({ admin, open: zooOpen() });
    if (!admin && !zooOpen()) return res.status(410).json({ error: 'zoo_closed', message: '오늘 수업 시간이 아니에요.' });

    const store = await privateStore(db);

    if (action === 'list') {
      const metas = (await Promise.all((await listMeta(store)).map(n => readMeta(store, n.slice(0, -5))))).filter(Boolean);
      metas.sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
      const paths = metas.flatMap(m => [imagePath(m.id, 'orig', m.rev, m.origExt), imagePath(m.id, 'char', m.rev, m.charExt)]);
      const signed = paths.length ? await store.createSignedUrls(paths, 3600) : { data: [] };
      if (signed.error) throw signed.error;
      const url = new Map((signed.data || []).map(x => [x.path, x.signedUrl]));
      const chat = process.env.ZOO_CHATGPT_URL || DEFAULT_CHATGPT_URL;
      return res.json({
        animals: metas.map(m => ({
          id: m.id, name: m.name, motion: m.motion, usedOriginal: !!m.usedOriginal, rev: m.rev,
          created: m.created, updated: m.updated, mine: m.owner === user.id,
          origUrl: url.get(imagePath(m.id, 'orig', m.rev, m.origExt)),
          charUrl: url.get(imagePath(m.id, 'char', m.rev, m.charExt)),
        })),
        admin,
        chatgptUrl: typeof chat === 'string' && /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(chat) ? chat : '',
      });
    }

    if (action === 'clear') {
      if (!admin) return res.status(403).end();
      return res.json({ ok: true, removed: await clearRoom(db, store) });
    }

    const id = req.body?.id;
    if (!ID_RE.test(id || '')) return res.status(400).end();

    if (action === 'register') {
      const name = cleanName(req.body?.name);
      const orig = parseImage(req.body?.orig);
      const char = parseImage(req.body?.char);
      if (!name || !orig || !char || !MOTIONS.includes(req.body?.motion)) return res.status(400).json({ error: 'invalid' });
      if (await readMeta(store, id)) return res.json({ ok: true, duplicate: true });
      if ((await listMeta(store)).length >= MAX_ANIMALS) return res.status(409).json({ error: 'full' });
      await saveImage(store, imagePath(id, 'orig', 1, orig.ext), orig);
      await saveImage(store, imagePath(id, 'char', 1, char.ext), char);
      const now = new Date().toISOString();
      const meta = { id, name, motion: req.body.motion, usedOriginal: req.body.usedOriginal === true, rev: 1,
        origExt: orig.ext, charExt: char.ext, owner: user.id, created: now, updated: now };
      // 메타 파일이 곧 등록 완료 표시다. 같은 id를 두 번 보내면(두 번 클릭) 여기서 한 번만 성공한다.
      const saved = await store.upload('animals/' + id + '.json', JSON.stringify(meta), { contentType: 'application/json', upsert: false });
      if (saved.error && !isExists(saved.error)) throw saved.error;
      return res.json({ ok: true, duplicate: !!saved.error });
    }

    const meta = await readMeta(store, id);
    if (!meta) return res.status(404).end();
    if (meta.owner !== user.id && !admin) return res.status(403).end();

    if (action === 'delete') {
      const files = [imagePath(id, 'orig', meta.rev, meta.origExt), imagePath(id, 'char', meta.rev, meta.charExt)];
      const r = await store.remove([...files, 'animals/' + id + '.json']);
      if (r.error) throw r.error;
      return res.json({ ok: true });
    }

    if (action === 'update') {
      const next = { ...meta };
      const old = [];
      if (req.body.name !== undefined) { const n = cleanName(req.body.name); if (!n) return res.status(400).json({ error: 'invalid' }); next.name = n; }
      if (req.body.motion !== undefined) { if (!MOTIONS.includes(req.body.motion)) return res.status(400).json({ error: 'invalid' }); next.motion = req.body.motion; }
      const orig = req.body.orig === undefined ? null : parseImage(req.body.orig);
      const char = req.body.char === undefined ? null : parseImage(req.body.char);
      if ((req.body.orig !== undefined && !orig) || (req.body.char !== undefined && !char)) return res.status(400).json({ error: 'invalid' });
      if (orig || char) {
        // 새 파일 이름(rev)으로 저장해 브라우저가 옛 그림을 계속 보여 주지 않게 한다.
        next.rev = meta.rev + 1;
        old.push(imagePath(id, 'orig', meta.rev, meta.origExt), imagePath(id, 'char', meta.rev, meta.charExt));
        const o = orig || await loadImage(store, imagePath(id, 'orig', meta.rev, meta.origExt), meta.origExt);
        const c = char || await loadImage(store, imagePath(id, 'char', meta.rev, meta.charExt), meta.charExt);
        next.origExt = orig ? orig.ext : meta.origExt;
        next.charExt = char ? char.ext : meta.charExt;
        await saveImage(store, imagePath(id, 'orig', next.rev, next.origExt), o);
        await saveImage(store, imagePath(id, 'char', next.rev, next.charExt), c);
        if (req.body.usedOriginal !== undefined) next.usedOriginal = req.body.usedOriginal === true;
      }
      next.updated = new Date().toISOString();
      const saved = await store.upload('animals/' + id + '.json', JSON.stringify(next), { contentType: 'application/json', upsert: true });
      if (saved.error) throw saved.error;
      if (old.length) await store.remove(old);
      return res.json({ ok: true });
    }
    return res.status(400).end();
  } catch {
    return res.status(503).json({ error: '처리에 실패했어요. 잠시 후 다시 시도해 주세요.' });
  }
}

// 수업 종료 후 강사가 한 번에 비운다.
export async function clearRoom(db, store) {
  const ids = (await listMeta(store)).map(n => n.slice(0, -5));
  for (const id of ids) {
    const meta = await readMeta(store, id);
    const files = meta ? [imagePath(id, 'orig', meta.rev, meta.origExt), imagePath(id, 'char', meta.rev, meta.charExt)] : [];
    await store.remove([...files, 'animals/' + id + '.json']);
  }
  return ids.length;
}
