import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { updatedPages } from '../scripts/sync-public-reviews.mjs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('reviews.html');
const gallery = html.split('<!-- PUBLIC REVIEWS START -->')[1].split('<!-- PUBLIC REVIEWS END -->')[0];
const assets = [...gallery.matchAll(/<a class="photo" href="([^"]+)"><img src="\1" loading="lazy" decoding="async" alt="[^"]+">/g)].map(m => m[1]);

test('public gallery is in sync with the approved selection without running browser scripts', () => {
  for (const [file, expected] of Object.entries(updatedPages())) {
    assert.ok(read(file) === expected, 'Regenerate ' + file + ' with node scripts/sync-public-reviews.mjs');
  }
  const ids = [...gallery.matchAll(/class="center-card" href="#([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, Number(html.match(/id="centerCount">(\d+)/)[1]));
  assert.equal(assets.length, Number(html.match(/id="imageCount">(\d+)/)[1]));
  assert.ok(ids.length >= 18 && assets.length >= 205);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(gallery.includes('id="' + id + '"'));
  assert.ok(read('ai-instructor/index.html').includes('<strong>' + assets.length + '</strong><span>공개 후기 이미지(장)</span>'));
  assert.doesNotMatch(html, /reviews-data\.js|kakao-lecture-reviews\.js|src="reviews-selection\.js"/);
});
test('each public review links to a different existing image from the selected directory', () => {
  const hashes = new Set();
  for (const src of assets) {
    assert.match(src, /^assets\/reviews-public-final\//);
    const data = readFileSync(new URL('../' + src, import.meta.url));
    assert.ok(data.length > 0);
    hashes.add(createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(hashes.size, assets.length);
});
test('participants and public class results have traceable sources', () => {
  const startup = read('cases/busan-startup-20260306.html');
  const hospital = read('cases/hospital-admin-ai-education.html');
  const hug = read('cases/hug-antigravity-netlify-20260828.html');
  const src = startup.match(/href="(\/assets\/reviews-public-final\/[^"]+)"/)[1];
  assert.ok(assets.map(decodeURIComponent).includes(decodeURIComponent(src.slice(1))));
  assert.ok(html.includes('href="' + src + '"'));
  assert.ok(html.includes(startup.match(/<p>(“ai로 사업계획서[^<]+)<\/p>/)[1]));
  const hospitalQuote = '/assets/cases/hospital-admin-ai-education/review-05.png';
  assert.ok(hospital.includes('src="' + hospitalQuote + '"'));
  assert.ok(html.includes('<blockquote cite="' + hospitalQuote + '">“동영상 PPT 만들기 업무에 너무 도움될것 같습니다.”</blockquote>'));
  assert.ok(html.includes('href="' + hospitalQuote + '">직원 교육 후기 원문</a>'));
  assert.ok(hug.includes('공개 웹사이트 2개') && html.includes('웹사이트 2개'));
  for (const file of ['busan-startup-20260306','hospital-admin-ai-education','hug-antigravity-netlify-20260828']) {
    assert.ok(html.includes('href="/cases/' + file + '.html'));
  }
});
