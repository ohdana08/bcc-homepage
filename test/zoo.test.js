import test from 'node:test';
import assert from 'node:assert/strict';
import {handleZoo, roomOk, cleanName, parseImage, zooOpen} from '../lib/zoo-api.js';

const ROOM = '20261210inhe';
const PNG = Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]), Buffer.from('synthetic')]);
const JPG = Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]), Buffer.from('synthetic')]);
const png = 'data:image/png;base64,' + PNG.toString('base64');
const jpg = 'data:image/jpeg;base64,' + JPG.toString('base64');
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

function fakeDb(users, admins = []) {
  const files = new Map();
  const store = {
    async upload(path, body, opts) {
      if (files.has(path) && !opts.upsert) return {error: {statusCode: '409', message: 'already exists'}};
      files.set(path, Buffer.isBuffer(body) ? body : Buffer.from(body)); return {error: null};
    },
    async download(path) { return files.has(path) ? {data: {text: async () => files.get(path).toString(), arrayBuffer: async () => files.get(path)}, error: null} : {data: null, error: {message: 'nf'}}; },
    async list(folder, {limit = 100, offset = 0}) {
      const rows = [...files.keys()].filter(k => k.startsWith(folder + '/')).map(k => ({name: k.slice(folder.length + 1)}));
      return {data: rows.slice(offset, offset + limit), error: null};
    },
    async remove(paths) { for (const p of paths) files.delete(p); return {error: null}; },
    async createSignedUrls(paths) { return {data: paths.map(path => ({path, signedUrl: 'https://signed.test/' + path})), error: null}; },
  };
  return {
    files,
    auth: {getUser: async token => users[token] ? {data: {user: users[token]}, error: null} : {data: {user: null}, error: {message: 'bad'}}},
    from: () => ({select: () => ({eq: (_c, id) => ({single: async () => ({data: {is_admin: admins.includes(id)}})})})}),
    storage: {getBucket: async () => ({data: {public: false}, error: null}), createBucket: async () => ({}), from: () => store},
  };
}
const google = (id, email) => ({id, email, email_confirmed_at: '2026-01-01', identities: [{provider: 'google'}]});
function call(action, body, token, db, method = 'POST') {
  return new Promise(resolve => {
    const res = {headers: {}, code: 200, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, end() { resolve({code: this.code}); }, json(b) { resolve({code: this.code, body: b}); }};
    handleZoo({method, query: {action}, body, headers: token ? {authorization: 'Bearer ' + token} : {}}, res, {db});
  });
}
const OPEN = Date.parse('2026-12-10T12:00:00+09:00');
async function withClock(now, fn) {
  const real = Date.now; Date.now = () => now;
  try { return await fn(); } finally { Date.now = real; }
}
const base = () => ({room: ROOM, id: uuid(1), name: '번개사자', motion: 'run', orig: jpg, char: png});

test('room code and helpers', () => {
  assert.ok(roomOk(ROOM) && roomOk(' 20261210INHE ') && !roomOk('20261210inh') && !roomOk('20261208card') && !roomOk(5));
  assert.equal(cleanName('  <b>사자</b>  '), 'b사자/b');
  assert.equal(cleanName(''), null); assert.equal(cleanName('가'.repeat(21)), null);
  assert.ok(parseImage(png) && parseImage(jpg));
  assert.equal(parseImage('data:image/png;base64,' + JPG.toString('base64')), null); // 확장자 위조
  assert.equal(parseImage('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(parseImage('data:image/png;base64,' + Buffer.concat([PNG, Buffer.alloc(1_300_000)]).toString('base64')), null); // 너무 큼
});
test('window is 2026-12-10 KST only', () => {
  for (const [t, v] of [['2026-12-09T23:59:59+09:00', false], ['2026-12-10T00:00:00+09:00', true], ['2026-12-10T23:59:59+09:00', true], ['2026-12-11T00:00:00+09:00', false]]) assert.equal(zooOpen(Date.parse(t)), v, t);
});
test('wrong room, no token, bad token, non-google are rejected', async () => {
  const db = fakeDb({a: google(uuid(9), 'a@x.com'), p: {id: 'p', email: 'p@x.com', identities: [{provider: 'email'}]}});
  assert.equal((await call('join', {room: 'nope'}, null, db)).code, 403);
  assert.equal((await call('join', {room: ROOM}, null, db)).code, 200);
  assert.equal((await call('list', {room: 'nope'}, 'a', db)).code, 403);
  assert.equal((await call('list', {room: ROOM}, null, db)).code, 401);
  assert.equal((await call('list', {room: ROOM}, 'zzz', db)).code, 401);
  await withClock(OPEN, async () => assert.equal((await call('list', {room: ROOM}, 'p', db)).code, 403));
  assert.equal((await call('list', {room: ROOM}, 'a', db, 'GET')).code, 405);
});
test('closed outside the class day for mentors, open for instructor', async () => {
  const admin = google(uuid(8), 'ohdana08@gmail.com');
  const db = fakeDb({m: google(uuid(2), 'm@x.com'), i: admin}, [admin.id]);
  await withClock(Date.parse('2026-12-09T21:00:00+09:00'), async () => {
    const r = await call('list', {room: ROOM}, 'm', db); assert.equal(r.code, 410);
    assert.equal((await call('list', {room: ROOM}, 'i', db)).code, 200);
    assert.deepEqual((await call('role', {room: ROOM}, 'i', db)).body, {admin: true, open: false});
  });
});
test('register, double click, list, signed urls, no email leak', async () => {
  const db = fakeDb({m: google(uuid(2), 'mentor@x.com')});
  await withClock(OPEN, async () => {
    const first = await call('register', base(), 'm', db); assert.deepEqual(first.body, {ok: true, duplicate: false});
    const again = await call('register', base(), 'm', db); assert.deepEqual(again.body, {ok: true, duplicate: true});
    const list = await call('list', {room: ROOM}, 'm', db);
    assert.equal(list.body.animals.length, 1);
    const a = list.body.animals[0];
    assert.deepEqual([a.name, a.motion, a.mine, a.usedOriginal], ['번개사자', 'run', true, false]);
    assert.match(a.charUrl, /^https:\/\/signed\.test\/animals\/.*-char-1\.png$/); assert.match(a.origUrl, /-orig-1\.jpg$/);
    assert.ok(!JSON.stringify(list.body).includes('mentor@x.com') && !JSON.stringify(list.body).includes(uuid(2)));
    // 저장된 이미지는 올린 그대로(형태·색 변형 없음)
    assert.ok(db.files.get(`animals/${uuid(1)}-char-1.png`).equals(PNG));
  });
});
test('validation: bad fields never create a record', async () => {
  const db = fakeDb({m: google(uuid(2), 'm@x.com')});
  await withClock(OPEN, async () => {
    for (const patch of [{name: ''}, {motion: 'swim'}, {orig: 'data:text/html;base64,AAAA'}, {char: undefined}, {id: 'not-a-uuid'}]) {
      const r = await call('register', {...base(), ...patch}, 'm', db); assert.equal(r.code, 400, JSON.stringify(patch));
    }
    assert.equal((await call('list', {room: ROOM}, 'm', db)).body.animals.length, 0);
  });
});
test('permissions: owner edits, others and other rooms cannot; instructor can', async () => {
  const admin = google(uuid(8), 'ohdana08@gmail.com');
  const db = fakeDb({m1: google(uuid(2), 'a@x.com'), m2: google(uuid(3), 'b@x.com'), i: admin, fake: google(uuid(7), 'ohdana08@gmail.com')}, [admin.id]);
  await withClock(OPEN, async () => {
    await call('register', base(), 'm1', db);
    assert.equal((await call('update', {room: ROOM, id: uuid(1), name: '해킹'}, 'm2', db)).code, 403);
    assert.equal((await call('delete', {room: ROOM, id: uuid(1)}, 'm2', db)).code, 403);
    // 같은 이메일이어도 profiles.is_admin 이 아니면 강사가 아니다
    assert.equal((await call('delete', {room: ROOM, id: uuid(1)}, 'fake', db)).code, 403);
    assert.equal((await call('clear', {room: ROOM}, 'm1', db)).code, 403);
    assert.equal((await call('update', {room: ROOM, id: uuid(1), name: '새이름', motion: 'fly'}, 'm1', db)).code, 200);
    assert.equal((await call('list', {room: ROOM}, 'm2', db)).body.animals[0].name, '새이름');
    assert.equal((await call('list', {room: ROOM}, 'm2', db)).body.animals[0].mine, false);
    assert.equal((await call('update', {room: ROOM, id: uuid(1), name: '강사수정'}, 'i', db)).code, 200);
    assert.equal((await call('update', {room: ROOM, id: uuid(99), name: 'x'}, 'i', db)).code, 404);
  });
});
test('image replace uses a new revision and removes old files; delete and clear remove everything', async () => {
  const admin = google(uuid(8), 'ohdana08@gmail.com');
  const db = fakeDb({m: google(uuid(2), 'a@x.com'), i: admin}, [admin.id]);
  await withClock(OPEN, async () => {
    await call('register', {...base(), usedOriginal: true}, 'm', db);
    assert.equal((await call('update', {room: ROOM, id: uuid(1), char: png, usedOriginal: false}, 'm', db)).code, 200);
    const a = (await call('list', {room: ROOM}, 'm', db)).body.animals[0];
    assert.equal(a.rev, 2); assert.equal(a.usedOriginal, false); assert.match(a.charUrl, /-char-2\.png$/);
    assert.ok(!db.files.has(`animals/${uuid(1)}-char-1.png`) && db.files.has(`animals/${uuid(1)}-orig-2.jpg`));
    assert.equal((await call('delete', {room: ROOM, id: uuid(1)}, 'm', db)).code, 200);
    assert.equal(db.files.size, 0);
    await call('register', base(), 'm', db); await call('register', {...base(), id: uuid(2)}, 'm', db);
    assert.equal((await call('clear', {room: ROOM}, 'i', db)).body.removed, 2);
    assert.equal(db.files.size, 0);
  });
});
test('15 animals across 3 mentors: no loss and no duplicates', async () => {
  const db = fakeDb({a: google(uuid(2), 'a@x.com'), b: google(uuid(3), 'b@x.com'), c: google(uuid(4), 'c@x.com')});
  await withClock(OPEN, async () => {
    await Promise.all(Array.from({length: 15}, (_, i) => call('register', {...base(), id: uuid(100 + i), name: '동물' + i}, ['a', 'b', 'c'][i % 3], db)));
    await Promise.all(Array.from({length: 15}, (_, i) => call('register', {...base(), id: uuid(100 + i), name: '동물' + i}, ['a', 'b', 'c'][i % 3], db))); // 모두 재전송
    const list = (await call('list', {room: ROOM}, 'a', db)).body.animals;
    assert.equal(list.length, 15); assert.equal(new Set(list.map(x => x.id)).size, 15);
    assert.equal(list.filter(x => x.mine).length, 5);
  });
});
