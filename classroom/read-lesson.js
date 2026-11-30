export async function readLesson(key, file = './reels-v5.bin') {
  const raw = Uint8Array.from(key.match(/../g), pair => parseInt(pair,16));
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const lesson = await fetch(file);
  if (!lesson.ok) throw new Error();
  const sealed = new Uint8Array(await lesson.arrayBuffer());
  const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.subarray(0,12)},aes,sealed.subarray(12));
  const html = new TextDecoder().decode(bytes);
  // Non-video courses must not load setup guides protected by a separate login.
  const videoCourse = ['./reels-v5.bin', './shorts-lesson-v1.bin', './student-shorts-lesson-v1.bin'].includes(file);
  if (!videoCourse) return html;
  const { addAssignment, toolNotes, toolControls } = await import('./video-tools.js');
  if (file === './shorts-lesson-v1.bin' || file === './student-shorts-lesson-v1.bin') {
    const start = html.indexOf('const pages=[[');
    const first = html.indexOf('["대본 두 문장을 두 장면으로 만들기"', start);
    if (start < 0 || first < 0) throw new Error('숏츠 교안 시작 단계를 찾지 못했습니다.');
    const end = html.indexOf(';\nconst $=', first);
    if (end < 0) throw new Error('숏츠 교안의 끝을 찾지 못했습니다.');
    const pages = JSON.parse('[' + html.slice(first, end));
    for (const page of pages) {
      const notes = toolNotes(page[0], 'shorts');
      if (!notes) continue;
      const card = document.createElement('template');
      card.innerHTML = page[3];
      addAssignment(page[0], card.content);
      page[3] = card.innerHTML;
      page[2] += notes;
    }
    const practice = html.slice(0, start) + 'const pages=' +
      JSON.stringify(pages).replaceAll('<', '\\u003c') + html.slice(end);
    return practice.replace('</body>', () => toolControls + '</body>').replace(/<a[^<>]*>강사 편집기 열기 ↗<\/a>/g, '')
      .replace(' 아래 버튼은 강사가 이 맥에서 직접 만든 편집기를 엽니다.', '');
  }
  if (file !== './reels-v5.bin') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const steps = Array.from(doc.querySelectorAll('.step'));
  const links = Array.from(doc.querySelectorAll('#toc a'));
  const first = steps.findIndex(step => step.querySelector('h2')?.textContent.trim() === '하고 싶은 것만 말하기');
  if (first < 0 || steps.length !== links.length) throw new Error('릴스 교안의 목차를 확인해 주세요.');
  steps.forEach((step, index) => {
    const link = links[index];
    if (index < first) {
      step.remove();
      (link.closest('li') || link).remove();
      return;
    }
    const title = step.querySelector('h2').textContent.trim();
    addAssignment(title, step);
    step.querySelector('.body').insertAdjacentHTML('beforeend', toolNotes(title, 'reels'));
    const number = index - first + 1;
    step.id = 's' + number;
    step.setAttribute('aria-label', number + '단계');
    link.setAttribute('href', '#' + step.id);
    link.dataset.i = String(number);
    link.querySelector('.tn').textContent = String(number);
  });
  return '<!doctype html>' + doc.documentElement.outerHTML.replace('</body>', () => toolControls + '</body>');
}
