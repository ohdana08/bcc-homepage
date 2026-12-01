// Student code entry closed at the instructor's request on 2026-12-02 KST.
// Reopening requires an explicit instructor request and deployment.
export const STUDENT_ACCESS_CLOSED = true;
export const CLASSROOM_CLOSED_MESSAGE = '수업이 종료되어 교육생 입장이 닫혔습니다.';

export function studentEntryClosed(course) {
  return STUDENT_ACCESS_CLOSED && !['youtube-plan', 'card-publishing', 'instagram-dm', 'homepage-prompt', 'fm-report', 'first-report', 'agentic-practice'].includes(course);
}
