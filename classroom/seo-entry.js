import {STUDENT_ACCESS_CLOSED,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
// The standalone SEO classroom uses a code-derived key and packages its screenshots with the lesson.
export async function openSeoLesson(code, bundle) {
  if(STUDENT_ACCESS_CLOSED)throw new Error(CLASSROOM_CLOSED_MESSAGE);
  const response = await fetch(bundle);
  if (!response.ok) throw new Error('수업 자료를 불러올 수 없습니다.');
  const sealed = new Uint8Array(await response.arrayBuffer());
  const password = new TextEncoder().encode(code.toUpperCase().replace(/[\s-]/g, ''));
  const material = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    {name: 'PBKDF2', hash: 'SHA-256', salt: sealed.subarray(0, 16), iterations: 310000},
    material, {name: 'AES-GCM', length: 256}, false, ['decrypt']
  );
  const plain = await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: sealed.subarray(16, 28)}, key, sealed.subarray(28)
  );
  const course = JSON.parse(new TextDecoder().decode(plain));
  // Create image URLs in the lesson document so they survive leaving the catalog.
  const assets = JSON.stringify(course.images);
  const loader = `<script>
    const lessonImages = ${assets};
    for (const [path, encoded] of Object.entries(lessonImages)) {
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
      document.querySelectorAll('[data-lesson-image]').forEach(element => {
        if (element.dataset.lessonImage === path) {
          element.setAttribute(element.tagName === 'IMG' ? 'src' : 'href', url);
        }
      });
    }
  </script>`;
  const html = course.html.replace(/(?:src|href)="(images\/[^"]+)"/g, 'data-lesson-image="$1"')
    .replace('</body>', () => loader + '</body>');
  const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  location.assign(url + '#step-1');
}
