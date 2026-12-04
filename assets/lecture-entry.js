// Keep only coarse channel and public page labels. Never persist a URL or identifier.
(() => {
  const url = new URL(location.href);
  if (url.searchParams.get('mode') === 'edit' || /(?:^|[?&#])(key|receipt)=/i.test(url.search + url.hash)) return;
  const channels = ['네이버 검색', '네이버 블로그', '네이버 기타', '카카오톡', '구글 검색', '다음 검색', '기타 외부 사이트', '출처 확인 불가'];
  const pages = ['홈페이지 첫 화면', '강의 의뢰서', '교육 소개', '강의 사례', '강의 후기', '기타 공개 페이지'];
  const key = 'bcc_lecture_entry_v1';
  const page = url.pathname;
  const landing = /^\/(index\.html)?$/.test(page) ? 0 : page.startsWith('/lecture-request') ? 1 : /education|instructor|institutions|field\.html|online\.html/.test(page) ? 2 : page.startsWith('/cases/') ? 3 : page === '/reviews.html' ? 4 : 5;
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch {}
  const from = domain => host === domain || host.endsWith('.' + domain);
  const source = (url.searchParams.get('utm_source') || '').toLowerCase();
  const medium = (url.searchParams.get('utm_medium') || '').toLowerCase();
  const internal = from('bccconsulting.kr') || host === url.hostname;
  let channel = 7;
  if (['kakaotalk','kakao_channel'].includes(source) || source === 'kakao' && ['messenger','kakaotalk'].includes(medium) || from('talk.kakao.com')) channel = 3;
  else if (['naver_blog','naver-blog'].includes(source) || source === 'naver' && medium === 'blog' || from('blog.naver.com')) channel = 1;
  else if (from('search.naver.com') || source === 'naver' && ['organic','search','cpc'].includes(medium)) channel = 0;
  else if (from('naver.com') || source === 'naver') channel = 2;
  else if (from('google.com') || from('google.co.kr')) channel = 4;
  else if (from('search.daum.net')) channel = 5;
  else if (host && !internal) channel = 6;
  let code = channel + '.' + landing;
  try {
    const previous = sessionStorage.getItem(key) || (internal && document.cookie.split('; ').find(v => v.startsWith(key + '='))?.split('=')[1]);
    if ((internal || !host) && channel === 7 && /^[0-7]\.[0-5]$/.test(previous || '')) code = previous;
    sessionStorage.setItem(key, code);
    document.cookie = key + '=' + code + '; Path=/; Max-Age=1800; SameSite=Lax; Secure';
  } catch {}
  window.BCCLectureEntry = { channel: channels[Number(code[0])], landing: pages[Number(code[2])] };
})();
