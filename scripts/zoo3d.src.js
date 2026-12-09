// 상상 속 동물원 3D 장면 (three.js). 빌드: scripts/build-zoo3d.sh → classroom/zoo3d.js (한 파일로 묶은 결과물)
// 동물은 아이 그림 그대로의 투명 이미지 판(빌보드)이고, 배경만 진짜 3D다. 이미지의 색·형태는 바꾸지 않는다.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, CanvasTexture, SRGBColorSpace, RepeatWrapping,
  HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, MeshBasicMaterial, MeshLambertMaterial,
  InstancedMesh, Object3D, CylinderGeometry, ConeGeometry, BoxGeometry, SphereGeometry, CircleGeometry,
  RingGeometry, Group, Raycaster, Vector2, Texture, LinearMipmapLinearFilter, LinearFilter, DoubleSide,
} from 'three';

const WORLD_X = 3.6;   // 이전 2.5D 좌표(wx) → 3D 가로
const WORLD_Z = 2.0;   // 이전 2.5D 좌표(wz) → 3D 깊이(앞줄이 z=0, 뒷줄은 -z)
const ANIMAL_H = 3.2;  // 동물 키. 나무·집은 이보다 훨씬 작게(강제 원근법)

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#79bf55' : '#8ccb62'; x.fillRect(0, i * 128, 512, 128); } // 잔디깎기 줄무늬: 멀어질수록 원근이 보인다
  const r = rng(7);
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,80,20,.09)'; x.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 5); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(36, 36); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function skyTexture() {
  const c = document.createElement('canvas'); c.width = 2; c.height = 512;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#5db7ee'); g.addColorStop(0.55, '#a9dcf7'); g.addColorStop(1, '#dcf3ff');
  x.fillStyle = g; x.fillRect(0, 0, 2, 512);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(20,50,10,.55)'); g.addColorStop(1, 'rgba(20,50,10,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function createZoo3D(canvas) {
  const renderer = new WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  if (!renderer.getContext()) throw new Error('webgl');
  const scene = new Scene();
  scene.background = skyTexture();
  scene.fog = new Fog(0xdcf3ff, 38, 190);
  const camera = new PerspectiveCamera(48, 1.7, 0.1, 400);

  scene.add(new HemisphereLight(0xd6eeff, 0x6f9c4c, 1.15));
  const sun = new DirectionalLight(0xfff0cf, 1.7); sun.position.set(-14, 26, 12); scene.add(sun);

  // 땅
  const ground = new Mesh(new PlaneGeometry(420, 420), new MeshLambertMaterial({map: grassTexture()}));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  // 멀리 언덕 (안개에 묻혀 깊이를 만든다)
  const hillMat = new MeshLambertMaterial({color: 0x86c06a});
  [[-110, -165, 46], [-40, -180, 58], [40, -170, 50], [115, -160, 44], [0, -215, 80], [-170, -120, 40], [170, -110, 42]].forEach(([x, z, r]) => {
    const h = new Mesh(new SphereGeometry(r, 24, 12), hillMat); h.scale.y = 0.45; h.position.set(x, -r * 0.18, z); scene.add(h);
  });

  // 작은 나무·집·울타리·풀·꽃 (모두 동물보다 훨씬 작다)
  const r = rng(20261210), dummy = new Object3D();
  const keepOut = (x, z) => Math.abs(x) < 17 && z > -15 && z < 4; // 동물이 서는 구역은 비운다
  const place = (n, make) => { const out = []; let guard = 0; while (out.length < n && guard++ < n * 40) { const p = make(); if (!keepOut(p[0], p[2])) out.push(p); } return out; };

  const trees = place(170, () => [(r() - 0.5) * 190, 0, -4 - r() * 120, 0.7 + r() * 0.7]);
  const trunks = new InstancedMesh(new CylinderGeometry(0.05, 0.08, 0.5, 6), new MeshLambertMaterial({color: 0x7a5230}), trees.length);
  const crowns = new InstancedMesh(new ConeGeometry(0.34, 0.95, 8), new MeshLambertMaterial({color: 0xffffff}), trees.length);
  const crowns2 = new InstancedMesh(new SphereGeometry(0.3, 8, 6), new MeshLambertMaterial({color: 0xffffff}), trees.length);
  const col = new Color();
  trees.forEach(([x, , z, s], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0.25 * s, z); dummy.scale.setScalar(s); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    const round = i % 3 === 0;
    dummy.position.set(x, (round ? 0.7 : 0.95) * s, z); dummy.updateMatrix();
    (round ? crowns2 : crowns).setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(0.0001); dummy.position.y = -5; dummy.updateMatrix();
    (round ? crowns : crowns2).setMatrixAt(i, dummy.matrix);
    col.setHSL(0.27 + r() * 0.07, 0.5, 0.3 + r() * 0.12);
    crowns.setColorAt(i, col); crowns2.setColorAt(i, col);
  });
  [trunks, crowns, crowns2].forEach(m => { m.frustumCulled = false; scene.add(m); });

  const houses = place(14, () => [(r() - 0.5) * 120, 0, -22 - r() * 70, 0.9 + r() * 0.5]);
  const body = new InstancedMesh(new BoxGeometry(0.9, 0.7, 0.9), new MeshLambertMaterial({color: 0xffffff}), houses.length);
  const roof = new InstancedMesh(new ConeGeometry(0.78, 0.5, 4), new MeshLambertMaterial({color: 0xffffff}), houses.length);
  houses.forEach(([x, , z, s], i) => {
    dummy.rotation.set(0, (r() - 0.5) * 0.6, 0);
    dummy.scale.setScalar(s); dummy.position.set(x, 0.35 * s, z); dummy.updateMatrix(); body.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.95 * s, z); dummy.rotation.y += Math.PI / 4; dummy.updateMatrix(); roof.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.08 + r() * 0.05, 0.5, 0.8); body.setColorAt(i, col);
    col.setHSL(0.02 + r() * 0.03, 0.6, 0.45); roof.setColorAt(i, col);
  });
  [body, roof].forEach(m => { m.frustumCulled = false; scene.add(m); });

  // 동물 구역을 두르는 아주 작은 울타리
  const fenceSpots = [];
  for (let x = -18; x <= 18; x += 1.2) fenceSpots.push([x, -15]);
  for (let z = -15; z <= 4; z += 1.2) { fenceSpots.push([-18, z]); fenceSpots.push([18, z]); }
  const posts = new InstancedMesh(new BoxGeometry(0.07, 0.45, 0.07), new MeshLambertMaterial({color: 0xb98b57}), fenceSpots.length);
  fenceSpots.forEach(([x, z], i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.position.set(x, 0.22, z); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix); });
  posts.frustumCulled = false; scene.add(posts);
  const rail = (w, d, x, z) => { const m = new Mesh(new BoxGeometry(w, 0.05, d), new MeshLambertMaterial({color: 0xc99a62})); m.position.set(x, 0.34, z); scene.add(m); };
  rail(36, 0.05, 0, -15); rail(0.05, 19, -18, -5.5); rail(0.05, 19, 18, -5.5);

  const tufts = new InstancedMesh(new ConeGeometry(0.05, 0.3, 4), new MeshLambertMaterial({color: 0xffffff}), 900);
  for (let i = 0; i < 900; i++) {
    dummy.rotation.set(0, r() * 6, 0); dummy.scale.setScalar(0.6 + r() * 1.1);
    dummy.position.set((r() - 0.5) * 70, 0.12, 6 - r() * 55); dummy.updateMatrix(); tufts.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.27 + r() * 0.05, 0.55, 0.28 + r() * 0.1); tufts.setColorAt(i, col);
  }
  tufts.frustumCulled = false; scene.add(tufts);
  const flowers = new InstancedMesh(new SphereGeometry(0.07, 6, 4), new MeshLambertMaterial({color: 0xffffff}), 260);
  const palette = [0xff7aa8, 0xffd23f, 0xffffff, 0xb28dff, 0xff8a3d];
  for (let i = 0; i < 260; i++) {
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.8 + r() * 0.8);
    dummy.position.set((r() - 0.5) * 60, 0.2, 5 - r() * 45); dummy.updateMatrix(); flowers.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]); flowers.setColorAt(i, col);
  }
  flowers.frustumCulled = false; scene.add(flowers);


  // 먼 산 (낮은 폴리, 안개에 묻힌다)
  const mtMat = new MeshLambertMaterial({color: 0x8fa9c4, flatShading: true});
  const snowMat = new MeshLambertMaterial({color: 0xffffff, flatShading: true});
  [[-150, -225, 26, 52], [-95, -240, 30, 62], [-30, -250, 34, 70], [40, -245, 30, 60], [105, -235, 28, 56], [160, -220, 26, 50], [-200, -190, 24, 44], [205, -185, 24, 46]].forEach(([x, z, rad, hh]) => {
    const m = new Mesh(new ConeGeometry(rad, hh, 5), mtMat); m.position.set(x, hh / 2 - 4, z); m.rotation.y = x; scene.add(m);
    const c = new Mesh(new ConeGeometry(rad * 0.34, hh * 0.3, 5), snowMat); c.position.set(x, hh * 0.86 - 4, z); c.rotation.y = x; scene.add(c);
  });
  // 멀리 보이는 작은 성
  const stone = new MeshLambertMaterial({color: 0xe8e2d4}), tile = new MeshLambertMaterial({color: 0x4a78c2});
  const castle = new Group();
  const keep = new Mesh(new BoxGeometry(3, 2, 2), stone); keep.position.y = 1; castle.add(keep);
  [[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]].forEach(([x, z]) => {
    const t = new Mesh(new CylinderGeometry(0.45, 0.5, 2.8, 10), stone); t.position.set(x, 1.4, z); castle.add(t);
    const r = new Mesh(new ConeGeometry(0.62, 1, 10), tile); r.position.set(x, 3.3, z); castle.add(r);
  });
  const mid = new Mesh(new ConeGeometry(0.9, 1.5, 4), tile); mid.position.y = 2.7; mid.rotation.y = Math.PI / 4; castle.add(mid);
  castle.position.set(8, 0, -78); castle.scale.setScalar(2.2); scene.add(castle);
  // 덤불과 돌길
  const bushes = new InstancedMesh(new SphereGeometry(0.4, 8, 6), new MeshLambertMaterial({color: 0xffffff}), 140);
  place(140, () => [(r() - 0.5) * 130, 0, 2 - r() * 80]).forEach(([x, , z], i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(0.8 + r() * 1.2, 0.6 + r() * 0.6, 0.8 + r() * 1.2);
    dummy.position.set(x, 0.22, z); dummy.updateMatrix(); bushes.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.27 + r() * 0.08, 0.5, 0.26 + r() * 0.1); bushes.setColorAt(i, col);
  });
  bushes.frustumCulled = false; scene.add(bushes);
  const stones = new InstancedMesh(new CylinderGeometry(0.55, 0.6, 0.06, 7), new MeshLambertMaterial({color: 0xffffff}), 170);
  for (let i = 0; i < 170; i++) {
    const z = 8 - i * 0.62, x = Math.sin(z * 0.09) * 7 + (r() - 0.5) * 1.6;
    dummy.rotation.set(0, r() * 3, 0); dummy.scale.set(0.8 + r() * 0.5, 1, 0.8 + r() * 0.5);
    dummy.position.set(x, 0.035, z); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.1, 0.25, 0.62 + r() * 0.12); stones.setColorAt(i, col);
  }
  stones.frustumCulled = false; scene.add(stones);

  // 연못
  const pond = new Mesh(new CircleGeometry(5.5, 40), new MeshBasicMaterial({color: 0x6cc4ea}));
  pond.rotation.x = -Math.PI / 2; pond.position.set(-30, 0.03, -26); scene.add(pond);
  const shore = new Mesh(new RingGeometry(5.5, 6.3, 40), new MeshBasicMaterial({color: 0xe9dcae}));
  shore.rotation.x = -Math.PI / 2; shore.position.set(-30, 0.025, -26); scene.add(shore);

  // 구름 (진짜 3D 덩어리, 천천히 흐른다)
  const cloudMat = new MeshLambertMaterial({color: 0xffffff, emissive: 0x9fb8c8, emissiveIntensity: 0.55});
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const g = new Group();
    for (let k = 0; k < 5; k++) { const s = new Mesh(new SphereGeometry(2 + r() * 2.2, 14, 10), cloudMat); s.position.set(k * 2.6 - 5, r() * 1.2, (r() - 0.5) * 2); s.scale.y = 0.62; g.add(s); }
    g.position.set((r() - 0.5) * 240, 24 + r() * 14, -55 - r() * 90); g.userData.speed = 0.5 + r() * 0.7;
    scene.add(g); clouds.push(g);
  }

  // 동물(빌보드)
  const blobTex = blobTexture();
  const objs = new Map();       // id → {key, group, mesh, shadow, tex, mask}
  const meshList = [];
  const planeGeo = new PlaneGeometry(1, 1); planeGeo.translate(0, 0.5, 0);
  const shadowGeo = new PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);

  function makeMask(img) {
    const w = 64, h = Math.max(8, Math.round(64 * img.naturalHeight / img.naturalWidth));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, w, h);
    try { return {w, h, d: x.getImageData(0, 0, w, h).data}; } catch { return null; }
  }
  function build(a, img) {
    const tex = new Texture(img); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    tex.generateMipmaps = true; tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter; tex.needsUpdate = true;
    const mat = new MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide});
    const mesh = new Mesh(planeGeo, mat);
    const asp = img.naturalWidth / img.naturalHeight;
    const w = asp >= 1 ? ANIMAL_H : ANIMAL_H * asp, h = asp >= 1 ? ANIMAL_H / asp : ANIMAL_H;
    mesh.scale.set(w, h, 1); mesh.userData.id = a.id;
    const shadow = new Mesh(shadowGeo, new MeshBasicMaterial({map: blobTex, transparent: true, depthWrite: false, fog: false}));
    shadow.renderOrder = -1;
    scene.add(shadow, mesh);
    return {key: a.id + ':' + a.rev, mesh, shadow, tex, mask: makeMask(img), w, h};
  }
  function disposeObj(o) { scene.remove(o.mesh, o.shadow); o.tex.dispose(); o.mesh.material.dispose(); o.shadow.material.dispose(); }

  function resize(w, h, pixelRatio) {
    renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  // f: {animals, place(i), getImg(a), cam, t, paused, pops(Map id→ms), now, dt}
  function render(f) {
    const alive = new Set();
    meshList.length = 0;
    f.animals.forEach((a, i) => {
      alive.add(a.id);
      let o = objs.get(a.id);
      if (o && o.key !== a.id + ':' + a.rev) { disposeObj(o); objs.delete(a.id); o = null; }
      if (!o) {
        const img = f.getImg(a);
        if (!img || !img.complete || !img.naturalWidth) return;
        o = build(a, img); objs.set(a.id, o);
      }
      const p = f.place(i), m = a.motion, dt = f.dt;
      if (!o.s) o.s = {x: p.wx * WORLD_X, z: -p.wz * WORLD_Z, tx: 0, tz: 0, pause: Math.random() * 1.5, ph: hashPhase(a.id), step: 0, spinAt: 2 + Math.random() * 3, spin: -1, vx: 0, vz: 0, rnd: rng(Math.floor(hashPhase(a.id) * 9973) + 1)};
      const s = o.s;
      s.hx = p.wx * WORLD_X; s.hz = -p.wz * WORLD_Z;
      if (!f.paused) {
        const speed = SPEED[m], dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz);
        if (s.pause > 0) { s.pause -= dt; s.vx *= 0.9; s.vz *= 0.9; }
        else if (d < 0.5 || !s.has) {
          const ang = s.rnd() * 6.283, rad = RANGE[m] * (0.35 + s.rnd() * 0.65);
          s.tx = clamp(s.hx + Math.cos(ang) * rad, -15, 15); s.tz = clamp(s.hz + Math.sin(ang) * rad * 0.7, -13, 3); s.has = true;
          s.pause = m === 'walk' ? 0.4 + s.rnd() * 1.6 : 0;
        } else { s.vx = dx / d * speed; s.vz = dz / d * speed; }
        s.x += s.vx * dt; s.z += s.vz * dt;
        // 서로 겹치지 않게 살짝 밀어낸다
        for (const [oid, q] of objs) {
          if (oid === a.id || !q.s) continue;
          const ox = s.x - q.s.x, oz = s.z - q.s.z, dd = Math.hypot(ox, oz);
          if (dd > 0.01 && dd < 2.8) { const push = (2.8 - dd) * 1.2 * dt; s.x += ox / dd * push; s.z += oz / dd * push; }
        }
        s.x = clamp(s.x, -16, 16); s.z = clamp(s.z, -14, 4);
        const moving = Math.hypot(s.vx, s.vz) > 0.2;
        s.step += dt * (m === 'walk' ? (moving ? 3.2 : 1.2) : m === 'run' ? 5.2 : m === 'fly' ? 2.4 : 5.4);
        s.moving = moving;
        if (m === 'dance') {
          s.spinAt -= dt;
          if (s.spinAt <= 0 && s.spin < 0) { s.spin = 0; }
          if (s.spin >= 0) { s.spin += dt / 0.9; if (s.spin >= 1) { s.spin = -1; s.spinAt = 3.5 + s.rnd() * 3; } }
        }
      }
      let lift = 0, rot = 0, yaw = 0;
      const sp = s.step, lean = clamp(-s.vx * 0.05, -0.22, 0.22);
      if (f.paused) { /* 정지: 제자리 */ }
      else if (m === 'walk') { lift = s.moving ? Math.abs(Math.sin(sp)) * 0.16 : 0.02 + Math.sin(f.t * 2) * 0.015; rot = lean * 0.6 + (s.moving ? Math.sin(sp) * 0.03 : 0); }
      else if (m === 'run') { lift = Math.abs(Math.sin(sp)) * 0.95; rot = lean + Math.sin(sp) * 0.04; }
      else if (m === 'fly') { lift = 1.4 + Math.sin(sp) * 0.35; rot = lean + Math.sin(sp * 2) * 0.05; }
      else { lift = Math.abs(Math.sin(sp)) * 0.55; rot = Math.sin(sp) * 0.24 + lean * 0.5; if (s.spin >= 0) { const k = s.spin, e = k * k * (3 - 2 * k); yaw = e * Math.PI * 2; lift += Math.sin(k * Math.PI) * 0.6; } }
      let pop = 1;
      const born = f.pops.get(a.id);
      if (born !== undefined) { const k = (f.now - born) / 1100; pop = k >= 1 ? 1 : k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15; if (k >= 1) f.pops.delete(a.id); }
      o.mesh.position.set(s.x, lift, s.z); o.mesh.rotation.set(0, yaw, rot); o.mesh.scale.set(o.w * pop, o.h * pop, 1);
      const sh = o.w * 0.78 * pop * (1 - Math.min(lift / 3.5, 0.35));
      o.shadow.position.set(s.x, 0.04, s.z + 0.05); o.shadow.scale.set(sh, sh * 0.55, 1);
      o.shadow.material.opacity = 1 - Math.min(lift / 2.4, 0.5);
      meshList.push(o.mesh);
    });
    for (const [id, o] of objs) if (!alive.has(id)) { disposeObj(o); objs.delete(id); }

    for (const c of clouds) { if (!f.paused) c.position.x += c.userData.speed * f.dt; if (c.position.x > 140) c.position.x = -140; }

    const cam = f.cam, dist = 9.4 / cam.zoom;
    const cx = cam.x * WORLD_X, cz = -cam.z * WORLD_Z + dist;
    camera.position.set(cx, 1.8 + dist * 0.14, cz);
    camera.lookAt(cx, 1.25, cz - 11);
    renderer.render(scene, camera);
    return meshList.length;
  }

  const ray = new Raycaster(), ndc = new Vector2();
  // 화면 좌표(CSS px 기준 rect) → 맞은 동물 id. 투명한 부분은 통과해서 뒤의 동물을 고른다.
  function pick(clientX, clientY, rect) {
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObjects(meshList, false)) {
      const o = objs.get(hit.object.userData.id);
      if (!o) continue;
      if (!o.mask || !hit.uv) return o.mesh.userData.id;
      const px = Math.min(o.mask.w - 1, Math.floor(hit.uv.x * o.mask.w)), py = Math.min(o.mask.h - 1, Math.floor((1 - hit.uv.y) * o.mask.h));
      if (o.mask.d[(py * o.mask.w + px) * 4 + 3] > 24) return o.mesh.userData.id;
    }
    return null;
  }
  // 동물의 현재 위치(카메라 이동용, 2.5D 좌표 단위)
  function where(id) { const o = objs.get(id); return o && o.s ? {wx: o.s.x / WORLD_X, wz: -o.s.z / WORLD_Z} : null; }
  function destroy() { for (const o of objs.values()) disposeObj(o); objs.clear(); renderer.dispose(); }
  return {resize, render, pick, where, destroy};
}
const SPEED = {walk: 1.3, run: 4.2, fly: 2.8, dance: 1.7};
const RANGE = {walk: 5, run: 8, fly: 9, dance: 5};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
function hashPhase(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0) / 4294967295 * 6.28; }
