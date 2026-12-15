"use strict";
const lesson = {
  stage: "prototype",
  previous: "ideate",
  prefix: "04",
  title: "시제품 제작 업무지시서 초안",
  intro:
    "03에서 선택한 제작물을 먼저 작게 설계하세요. 종이 시안·문서 샘플·웹 모형도 가능합니다. 제작 전에는 업무지시서 초안까지, 제작 후에는 동료가 시험할 시제품 정보를 등록합니다.",
  groups: [
    [
      "제작 범위",
      {
        goal: "시제품으로 확인할 한 가지 목표",
        route: "제작 방식 (문서·스케치·화면 모형·독립 실행 등)",
        environment: "사용 환경·시간·예산과 제약",
      },
    ],
    [
      "사용 순서와 제작 규칙",
      {
        flow: "누가 어떤 순서로 읽거나 조작하나요?",
        layout: "페이지·면·화면별 구성과 이동 순서",
        rules: "필수 요소별 입력·처리·출력과 예외 대응",
        data: "사용 자료·출처·보관 위치·권한 또는 해당 없음 이유",
      },
    ],
    [
      "바이어용 자료를 만들 때",
      {
        buyer: "바이어 공정·장비 문제 (해당할 때)",
        criteria: "엔지니어·구매팀·발주처가 각각 확인할 조건",
        specs: "확인한 스펙·적용 조건·인증과 공개 근거, 미확인 사항",
      },
    ],
    [
      "검수와 테스트 준비",
      {
        accept: "핵심 요소별 행동·기대 결과와 검수 기준",
        task: "동료에게 해보게 할 과제와 성공 기준",
      },
    ],
    [
      "제작 후 시제품 등록",
      {
        artifact: "실제 파일명·스케치 위치 또는 공개 URL",
        version: "시제품 버전",
        instructions: "열어서 확인하는 방법",
        limits: "모의 요소·알려진 제한 또는 해당 없음 이유",
      },
    ],
  ],
  required: [
    "goal",
    "route",
    "environment",
    "flow",
    "layout",
    "rules",
    "data",
    "accept",
    "task",
  ],
  extra: ["artifact", "version", "instructions", "limits"],
  confirm:
    "등록한 시제품을 직접 열고 테스트 과제를 시도할 수 있음을 확인했습니다.",
  ready: "시제품 등록 완료",
  planned: "업무지시서 초안 준비",
};
