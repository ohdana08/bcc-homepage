"use strict";
const lesson = {
  stage: "test",
  previous: "prototype",
  prefix: "05",
  title: "뮤즈용 업무지시서",
  intro:
    "2교시에는 04의 업무지시서와 테스트 계획을 검토해 3교시 뮤즈 입력창에 복사하거나 MD로 옮기세요. 샘플을 만든 뒤 다시 돌아와 관찰·수정 내용을 반영할 수 있습니다. 계획만 있을 때는 결과를 미검증으로 표시합니다.",
  groups: [
    [
      "테스트 계획",
      {
        scope: "점검할 제작물·범위와 사용 환경",
        task: "사용자가 해볼 과제",
        criterion: "성공 조건과 측정 방법",
        comparison: "기존 방식과 비교할 조건 또는 비교 한계",
      },
    ],
    [
      "실행 후 관찰",
      {
        consent: "기록 조건",
        outcome: "과제 결과",
        observation: "관찰한 행동·오류·도움 요청 (식별정보 제외)",
        metric: "측정 결과·단위 또는 측정하지 못한 이유",
        feedback: "사용자가 한 말과 관찰자 해석을 구분해 기록",
        judgment: "검수 판정",
      },
    ],
    [
      "뮤즈 제작·개선 지시",
      {
        deliverable: "뮤즈에서 만들 결과물과 형식·분량",
        change: "반영할 수정 또는 유지할 내용과 이유",
        priority: "우선순위",
        revisit: "다시 살펴볼 단계",
        retest: "수정 후 다시 확인할 과제와 수용 기준",
      },
    ],
  ],
  options: {
    consent: [
      "본인 점검 · 개인정보 기록 없음",
      "동의한 동료 · 비식별 관찰",
      "기록 동의 없음",
    ],
    outcome: ["완료", "부분 완료", "실패", "미실행"],
    judgment: ["통과", "미통과", "검증 불가", "재시험 필요"],
    priority: ["핵심 과제 차단", "목표 달성에 영향", "후속 개선"],
    revisit: ["1 공감", "2 문제 정의", "3 아이디어", "4 시제품", "5 재시험"],
  },
  required: ["scope", "task", "criterion", "comparison", "deliverable"],
  extra: [
    "consent",
    "outcome",
    "observation",
    "metric",
    "judgment",
    "change",
    "retest",
  ],
  confirm:
    "등록한 시제품으로 과제를 실제로 시도했고 관찰 내용과 개선 지시를 검토했습니다.",
  ready: "테스트 기록 완료",
  planned: "계획 준비 · 실제 결과 미확정",
  additionalReady: (s) =>
    s.source.status === "complete" &&
    s.source.confirmed &&
    s.values.outcome !== "미실행" &&
    s.values.consent !== "기록 동의 없음",
  validatePrevious(x) {
    header(x, "prototype");
    ideation(x.source);
    assert(
      x.project_id === x.source.project_id &&
        object(x.values) &&
        typeof x.brief === "string" &&
        x.brief.trim() &&
        typeof x.confirmed === "boolean",
    );
    for (const k of [
      "goal",
      "route",
      "environment",
      "flow",
      "layout",
      "rules",
      "data",
      "accept",
      "task",
    ])
      assert(
        typeof x.values[k] === "string" && x.values[k].trim(),
        "04의 시제품 설계와 검수 기준을 먼저 작성하세요.",
      );
    if (x.status === "complete")
      assert(
        x.confirmed &&
          ["artifact", "version", "instructions", "limits"].every(
            (k) => typeof x.values[k] === "string" && x.values[k].trim(),
          ),
        "시제품 등록이 불완전합니다.",
      );
  },
  beforeBrief(s) {
    return [
      "## 뮤즈 제작 요청",
      s.values.deliverable || "제작 형식 확인 필요",
      s.status === "complete"
        ? "사용자가 확인한 테스트 기록을 반영하세요."
        : "테스트 계획·검토 초안입니다. 효과와 성과는 미검증으로 표시하세요.",
      "KETI 바이어용 자료는 엔지니어·구매팀·발주처가 판단할 스펙, 적용 조건, 확인된 출처를 중심으로 구성하세요. 다른 주제는 선택한 제작 목적과 대상에 맞추세요.",
    ].join("\n");
  },
};
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("geo-entry"),
    out = document.getElementById("geo-result");
  form.onsubmit = (e) => {
    e.preventDefault();
    out.replaceChildren();
    const name = document.getElementById("geo-name").value.trim();
    if (!name) return;
    if (
      /^https?:\/\//i.test(name) ||
      /^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(name)
    ) {
      try {
        const url = new URL(name.includes("://") ? name : "https://" + name);
        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password ||
          url.search ||
          url.hash
        )
          throw Error();
        location.assign(
          "/geo-check/#class-url=" + encodeURIComponent(url.href),
        );
      } catch {
        out.textContent =
          "검색 조건·인증정보가 없는 공개 HTTPS 주소를 입력하세요.";
      }
      return;
    }
    const h = document.createElement("h3");
    h.textContent = name + " 점검표";
    out.append(h);
    for (const t of [
      "회사·제품의 공식 페이지와 정확한 명칭이 일치한다",
      "엔지니어가 적용 공정·장비와 스펙 단위를 확인할 수 있다",
      "구매팀이 인증의 발급처·유효 범위·원문 출처를 대조할 수 있다",
      "발주처가 적용 조건·제한과 문의 창구를 확인할 수 있다",
      "AI 답변이 인용한 페이지와 공식 자료의 날짜·수치를 대조했다",
    ]) {
      const l = document.createElement("label"),
        n = document.createElement("input");
      n.type = "checkbox";
      l.append(n, " " + t);
      out.append(l);
    }
    const p = document.createElement("p");
    p.textContent =
      "직접 확인하는 점검표입니다. 회사명만으로 검색 노출이나 인증 여부를 판정하지 않습니다.";
    out.append(p);
  };
});
