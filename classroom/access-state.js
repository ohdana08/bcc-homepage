// Student code entry closed at the instructor's request on 2026-12-02 KST.
// Reopening requires an explicit instructor request and deployment.
export const STUDENT_ACCESS_CLOSED = true;
export const CLASSROOM_CLOSED_MESSAGE = '수업이 종료되어 교육생 입장이 닫혔습니다.';

export const abcCourses=['fm-report','first-report','agentic-practice'];
export const abcDay='20261202';
// Cardnews room 20261208card stays open for re-practice (instructor request, 2026-12-10).
// Other cardnews rooms are refused by api/goseong.js.
export function studentEntryClosed(course) {
  if (course === 'reels-skills') return koreaClassDate() !== '20261207';
  if(course==='cardnews') return false;
  if(course==='creative-promo') return koreaClassDate()!=='20261203';
  if(abcCourses.includes(course)) return koreaClassDate()!==abcDay;
  return STUDENT_ACCESS_CLOSED && !['youtube-plan', 'card-publishing', 'instagram-dm', 'homepage-prompt', 'fm-report', 'first-report', 'agentic-practice'].includes(course);
}

export function koreaClassDate(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0,10).replaceAll('-', '');
}
export function matchesClassDate(code, now = Date.now()) {
  if (typeof code !== 'string' || !/^(?:[0-9]{8}|[0-9]{6})[A-Z]$/i.test(code)) return false;
  const day = code.slice(0,-1);
  return day === koreaClassDate(now).slice(-day.length);
}
