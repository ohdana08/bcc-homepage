// Run node scripts/sync-public-reviews.mjs after changing the public selection.
// Never read the unfiltered archive or enumerate uploads to build the public page.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const file = name => new URL('../' + name, import.meta.url);
const read = name => readFileSync(file(name), 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const selected = JSON.parse(read('reviews-selection.js').trim().replace(/^window\.REVIEWS_DATA\s*=\s*/, '').replace(/;$/, ''));
function mail(id, center, title, prefix, count, extension = 'png') {
  const images = Array.from({length: count}, (_, i) => ({
    src: 'assets/reviews-public-final/' + prefix + String(i + 1).padStart(2, '0') + '.' + extension
  }));
  return {id, center, imageCount: count, schedules: [{title, images}], email: true};
}
const goseongPromotion = mail('goseong-promotion', '고성군 도시재생지원센터 · AI 홍보 콘텐츠 제작', '2026.12.03 · 이메일 본문 이미지 (중복 제외)', 'goseong-ai-dec03/email-', 9);
const goseongSharing = mail('goseong-sharing', goseongPromotion.center, '2026.12.17 · AI 로컬 콘텐츠 크리에이터 성과공유 이메일 후기', 'goseong-ai-dec17/review-', 11, 'jpg');
goseongPromotion.schedules.unshift(...goseongSharing.schedules);
goseongPromotion.imageCount += goseongSharing.imageCount;
const groups = [
  goseongPromotion,
  mail('ai-content-creator', 'AI콘텐츠크리에이터 기획안수업', '이메일 후기', 'goseong-ai/review-', 8),
  ...selected.map(row => ({...row, id: 'group-' + row.center.replace(/[^가-힣a-zA-Z0-9]+/g, '-').replace(/-$/, '')}))
];
assert.equal(new Set(groups.map(g => g.id)).size, groups.length);
const paths = new Set();
const cards = [], panels = [];
for (const {id, center, schedules, imageCount, email} of groups) {
  const title = escape(center);
  assert.equal(imageCount, schedules.flatMap(s => s.images).length, center);
  cards.push('      <a class="center-card" href="#' + id + '"><strong>' + title + '</strong><span>' + schedules.length + '개 강의 · 후기 이미지 ' + imageCount + '장</span></a>');
  panels.push('      <section tabindex="-1" class="review-set' + (email ? ' email-gallery' : '') + '" id="' + id + '">',
    '        <div class="gallery-head"><h2>' + title + '</h2><span>후기 이미지 ' + imageCount + '장</span></div>');
  if (id === 'goseong-promotion') panels.push('        <p class="goseong-review-note">고성 지역 홍보 콘텐츠 교육의 공개 후기 이미지 모음입니다. 발표자료와 홍보영상에서 실제 제작물과 과정을 함께 확인할 수 있습니다. 이미지 수는 공개 파일 수이며 참여 인원이나 만족도 응답 수를 뜻하지 않습니다. <a href="/portfolio/promotional-presentations/#goseong-course">고성 교육의 제작 과정과 결과물 보기 →</a></p>');
  for (const {title: course, images} of schedules) {
    panels.push('        <article class="schedule"><h3>' + escape(course) + ' <small>(' + images.length + '장)</small></h3><div class="schedule-grid">');
    images.forEach(({src}, i) => {
      const name = decodeURIComponent(src);
      assert.match(name, /^assets\/reviews-public-final\/[^?#]+\.(?:jpg|jpeg|png|webp)$/i);
      assert(!name.split('/').includes('..') && !paths.has(name), name);
      paths.add(name);
      const url = escape(src);
      const alt = title + ' ' + escape(course) + (id === 'goseong-promotion' && course.endsWith('후기') ? ' 이미지 ' : ' 후기 ') + (i+1);
      panels.push('          <a class="photo" href="' + url + '"><img src="' + url + '" loading="lazy" decoding="async" alt="' + alt + '"></a>');
    });
    panels.push('        </div></article>');
  }
  panels.push('        <a class="profile-link" href="#reviews">후기 목록으로 돌아가기 ↑</a>', '      </section>');
}
function replaceRequired(html, regex, value) {
  assert(regex.test(html), 'Missing marker ' + regex);
  return html.replace(regex, () => value);
}
export function updatedPages() {
  let html = read('reviews.html');
  const newline = html.includes('\r\n') ? '\r\n' : '\n';
  const listing = [
    '    <!-- PUBLIC REVIEWS START -->',
    '    <section class="centers" id="centers" aria-label="후기 목록">', ...cards,
    '    </section>',
    '    <p id="no-results" class="empty" role="status" hidden>검색 결과가 없습니다.</p>',
    '    <div class="gallery" id="gallery">', ...panels, '    </div>',
    '    <!-- PUBLIC REVIEWS END -->'
  ].join(newline);
  html = replaceRequired(html, /    <!-- PUBLIC REVIEWS START -->[\s\S]*?<!-- PUBLIC REVIEWS END -->/, listing);
  const count = (id, n) => {
    html = replaceRequired(html, new RegExp('<strong id="' + id + '">[0-9]+</strong>'), '<strong id="' + id + '">' + n + '</strong>');
  };
  count('centerCount', groups.length);
  count('imageCount', paths.size);
  const instructor = replaceRequired(read('ai-instructor/index.html'), /<strong>\d+<\/strong><span>공개 후기 이미지\(장\)<\/span>/, '<strong>' + paths.size + '</strong><span>공개 후기 이미지(장)</span>');
  const automationPath = 'ai-automation-education/index.html';
  let automation = replaceRequired(read(automationPath), /전체 과정 후기 이미지 \d+장 보기/, '전체 과정 후기 이미지 ' + paths.size + '장 보기');
  automation = replaceRequired(automation, /data-count="\d+">\d+<\/span>장<\/strong><span>전체 과정 공개 후기 이미지/, 'data-count="' + paths.size + '">' + paths.size + '</span>장</strong><span>전체 과정 공개 후기 이미지');
  return {'reviews.html': html, 'ai-instructor/index.html': instructor, [automationPath]: automation};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [name, result] of Object.entries(updatedPages())) {
    if (read(name) !== result) writeFileSync(file(name), result);
  }
}
