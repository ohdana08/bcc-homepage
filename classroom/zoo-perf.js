// 동물원이 "느린 컴퓨터"인지 판단하는 평균 프레임 시간(ms).
export const SLOW_LIMIT = 48;
// 0.5초 넘게 끊긴 프레임은 창 전환·일시 멈춤이므로 평균에 넣지 않는다.
export const slowAverage = (prev, dt) => dt > 500 ? prev : prev * 0.95 + dt * 0.05;
