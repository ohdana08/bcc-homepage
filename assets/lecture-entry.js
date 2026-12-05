// Store category labels and validated public Naver post references only.
(() => {
  function naverPost(value) {
    try {
      const link = new URL(value);
      if (!['blog.naver.com','m.blog.naver.com'].includes(link.hostname) || !['http:','https:'].includes(link.protocol)) return '';
      const match = /^\/([a-z0-9_-]{2,50})\/(\d{1,20})\/?$/i.exec(link.pathname);
      if (match) return match[1] + '/' + match[2];
      if (!/^\/PostView\.naver$/i.test(link.pathname)) return '';
      const id = link.searchParams.get('blogId'), number = link.searchParams.get('logNo');
      return /^[a-z0-9_-]{2,50}$/i.test(id || '') && /^\d{1,20}$/.test(number || '') ? id + '/' + number : '';
    } catch { return ''; }
  }
  window.BCCNaverPost = naverPost;
  if (location.pathname.startsWith('/admin-')) return;
  const url = new URL(location.href);
  if (url.searchParams.get('mode') === 'edit' || /(?:^|[?&#])(key|receipt)=/i.test(url.search + url.hash)) return;
  const channels = ['네이버 검색', '네이버 블로그', '네이버 기타', '카카오톡', '구글 검색', '다음 검색', '기타 외부 사이트', '출처 확인 불가', '생성형 AI 검색'];
  const pages = ['홈페이지 첫 화면', '강의 의뢰서', '교육 소개', '강의 사례', '강의 후기', '기타 공개 페이지'];
  const key = 'bcc_lecture_entry_v1';
  const page = url.pathname;
  const landing = /^\/(index\.html)?$/.test(page) ? 0 : page.startsWith('/lecture-request') ? 1 : /education|instructor|institutions|field\.html|online\.html/.test(page) ? 2 : page.startsWith('/cases/') ? 3 : page === '/reviews.html' ? 4 : 5;
  let referrer;
  try { referrer = new URL(document.referrer); } catch {}
  const host = referrer?.hostname || '';
  const from = domain => host === domain || host.endsWith('.' + domain);
  const source = (url.searchParams.get('utm_source') || '').toLowerCase();
  const medium = (url.searchParams.get('utm_medium') || '').toLowerCase();
  const internal = from('bccconsulting.kr') || host === url.hostname;
  const aiHosts = new Set(['chatgpt.com', 'chat.openai.com', 'gemini.google.com', 'perplexity.ai', 'www.perplexity.ai', 'claude.ai', 'copilot.microsoft.com']);
  let channel = 7;
  if (['kakaotalk','kakao_channel'].includes(source) || source === 'kakao' && ['messenger','kakaotalk'].includes(medium) || from('talk.kakao.com')) channel = 3;
  else if (['naver_blog','naver-blog'].includes(source) || source === 'naver' && medium === 'blog' || from('blog.naver.com')) channel = 1;
  else if (from('search.naver.com') || source === 'naver' && ['organic','search','cpc'].includes(medium)) channel = 0;
  else if (from('naver.com') || source === 'naver') channel = 2;
  // Match the actual referring host, never an AI-looking query tag or URL.
  else if (referrer?.protocol === 'https:' && aiHosts.has(host)) channel = 8;
  else if (from('google.com') || from('google.co.kr')) channel = 4;
  else if (from('search.daum.net')) channel = 5;
  else if (host && !internal) channel = 6;
  const tagged = url.searchParams.get('bcc_post') || '';
  const post = channel === 1 && /^[a-z0-9_-]{2,50}\/\d{1,20}$/i.test(tagged) ? tagged : (channel === 1 ? naverPost(document.referrer) : '');
  let code = channel + '.' + landing + (post ? ':' + post : '');
  try {
    const session = sessionStorage.getItem(key);
    const cookie = (internal || (!host && landing === 1)) && document.cookie.split('; ').find(v => v.startsWith(key + '='))?.split('=')[1];
    // AI attribution stays in this tab; a shared cookie cannot establish it.
    const previous = session || (cookie && !cookie.startsWith('8.') ? cookie : '');
    if ((internal || !host) && channel === 7 && /^[0-8]\.[0-5](?::[a-z0-9_-]{2,50}\/\d{1,20})?$/i.test(previous || '')) code = previous;
    sessionStorage.setItem(key, code);
    if (!code.startsWith('8.')) document.cookie = key + '=' + code + '; Path=/; Max-Age=1800; SameSite=Lax; Secure';
  } catch {}
  window.BCCLectureEntry = { channel: channels[Number(code[0])], landing: pages[Number(code[2])] };
  if (code.startsWith('1.') && code.includes(':')) window.BCCLectureEntry.blogPost = code.split(':')[1];
})();
