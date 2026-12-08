// Student code entry closed at the instructor's request on 2026-12-02 KST.
// Reopening requires an explicit instructor request and deployment.
export const STUDENT_ACCESS_CLOSED = true;
export const CLASSROOM_CLOSED_MESSAGE = '수업이 종료되어 교육생 입장이 닫혔습니다.';

export const abcCourses=['fm-report','first-report','agentic-practice'];
export const abcDay='20261202';
// Cardnews room (code 20261208card) open 2026-12-08 10:00 to 2026-12-10 23:59 KST at the instructor's request (extended).
export const cardnewsWindow=[Date.parse('2026-12-08T10:00:00+09:00'),Date.parse('2026-12-11T00:00:00+09:00')];
export function cardnewsOpen(now=Date.now()){return now>=cardnewsWindow[0]&&now<cardnewsWindow[1];}
export function studentEntryClosed(course) {
  if (course === 'reels-skills') return koreaClassDate() !== '20261207';
  if(course==='cardnews') return !cardnewsOpen();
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
