// The standalone SEO classroom uses a code-derived key and packages its screenshots with the lesson.
export async function openSeoLesson(code, bundle) {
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
  let html = course.html;
  for (const [path, encoded] of Object.entries(course.images)) {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], {type: 'image/png'}));
    html = html.replaceAll('"'+path+'"', '"'+url+'"');
  }
  const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  location.assign(url + '#step-1');
}
