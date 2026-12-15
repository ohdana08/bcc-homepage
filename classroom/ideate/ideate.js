"use strict";
const elBy = (id) => document.getElementById(id),
  panel = elBy("panel"),
  storeKey = "bcc.ideate.v1";
const topics = ["자료", "권한", "시간", "비용", "위험", "AI 활용", "외부 연동"];
const modes = ["독립형", "AI 활용형", "외부 연동형"];
const checkRow = (topic) => ({
  topic,
  status: "미확인",
  basis: "",
  alternative: "",
  useAlternative: false,
});
const newIdea = () => ({
  id: uid(),
  title: "",
  approach: "",
  value: "",
  materials: "",
  parents: [],
  tags: [],
  journey: "",
  userTask: "",
  productionTask: "",
  checks: topics.map(checkRow),
  scores: ["", "", ""],
  reason: "",
  purpose: "",
  audience: "",
  format: "",
  message: "",
  included: "",
  excluded: "",
  input: "",
  process: "",
  output: "",
  acceptance: "",
  budget: "",
  review: "",
});
const initial = () => ({
  schema_version: 1,
  stage: "ideate",
  project_id: uid(),
  revision: 0,
  status: "draft",
  step: 0,
  source: null,
  problem_id: uid(),
  problem_revision: 0,
  problem: {
    statement: "",
    hmw: "",
    metric: "",
    context: "",
    target: "",
    method: "",
    evidence: "",
    kind: "실제 경험",
  },
  ideas: [],
  selected_idea_id: "",
});
let state = initial();
const selected = (s = state) =>
  s.ideas.find((i) => i.id === s.selected_idea_id);
const words = (o, keys) => keys.every((k) => o[k].trim());
function gaps(s) {
  const g = [],
    i = selected(s);
  if (!words(s.problem, ["statement", "hmw", "metric", "method", "evidence"]))
    g.push("문제문·HMW·근거·성공 지표·측정 방법");
  if (s.ideas.filter((i) => words(i, ["title", "approach"])).length < 2)
    g.push("제목과 해결 방식이 있는 후보 두 개 이상");
  if (!i) return [...g, "아이디어 선택"];
  const required = {
    title: "아이디어 이름",
    approach: "해결 방식",
    value: "기대 가치",
    reason: "선정 이유",
    journey: "사용 흐름",
    userTask: "사용자 역할",
    productionTask: "제작물 역할",
    purpose: "목적",
    audience: "대상",
    format: "형식·채널",
    message: "핵심 메시지·기능",
    included: "포함 범위",
    excluded: "제외 범위",
    materials: "자료",
    input: "입력",
    process: "처리·구성",
    output: "결과",
    acceptance: "검수 조건",
  };
  for (const [k, l] of Object.entries(required)) if (!i[k].trim()) g.push(l);
  if (!i.tags.length) g.push("제작 유형");
  for (const c of applicable(i)) {
    if (c.status === "해당 없음") {
      if (!c.not_applicable_reason?.trim()) g.push(c.topic + " 해당 없음 이유");
      if (["AI 활용", "외부 연동"].includes(c.topic))
        g.push(c.topic + " 유형 선택 해제 또는 조건 재검토");
      continue;
    }
    if (c.status !== "미확인" && !c.basis.trim())
      g.push(c.topic + " 확인 근거");
    if (c.status !== "확인" && !c.alternative.trim())
      g.push(c.topic + " 대안·확인 계획");
    if (
      c.status !== "확인" &&
      (c.status === "막힘" || ["AI 활용", "외부 연동"].includes(c.topic)) &&
      !c.useAlternative
    )
      g.push(c.topic + " 대안 사용 선택");
  }
  if (!s.source && ["미래 관심", "가설"].includes(s.problem.kind))
    g.push("가설을 뒷받침하는 실제 관찰·자료");
  return g;
}
function applicable(i) {
  return i.checks.filter(
    (c) =>
      (c.topic !== "AI 활용" && c.topic !== "외부 연동") ||
      (c.topic === "AI 활용" && i.tags.includes("AI 활용형")) ||
      (c.topic === "외부 연동" && i.tags.includes("외부 연동형")),
  );
}
function sourceFrom(x) {
  readDefine(x);
  requireData(
    x.status === "complete",
    "02 초안입니다. 02에서 근거와 성공 조건을 확인하고 완료한 뒤 내려받거나 직접 시작하세요.",
  );
  const c = x.problem_candidates.find((c) => c.id === x.selected_problem_id);
  return {
    schema_version: x.schema_version,
    project_id: x.project_id,
    revision: x.revision,
    stage: x.stage,
    status: x.status,
    step: x.step,
    input_revision_refs: x.input_revision_refs.map((r) => ({
      stage: r.stage,
      project_id: r.project_id,
      status: r.status,
      revision: Number.isInteger(r.revision) ? r.revision : null,
    })),
    selected_problem_id: c.id,
    problem_candidates: [
      Object.fromEntries(Object.keys(candidate()).map((k) => [k, c[k]])),
    ],
    evidence: x.evidence
      .filter((e) => c.refs.includes(e.id))
      .map((e) =>
        Object.fromEntries(Object.keys(evidence()).map((k) => [k, e[k]])),
      ),
  };
}
function validate(s) {
  shape(s, initial());
  requireData(
    s.schema_version === 1 &&
      s.stage === "ideate" &&
      s.project_id.trim() &&
      s.problem_id.trim() &&
      Number.isSafeInteger(s.revision) &&
      s.revision >= 0 &&
      Number.isSafeInteger(s.problem_revision) &&
      s.problem_revision >= 0 &&
      Number.isInteger(s.step) &&
      s.step >= 0 &&
      s.step < 6 &&
      ["draft", "complete"].includes(s.status),
  );
  shape(s.problem, initial().problem);
  requireData(
    s.source
      ? s.problem.kind === "02 근거별 구분"
      : kinds.includes(s.problem.kind),
  );
  if (s.source !== null) {
    const x = sourceFrom(s.source);
    requireData(
      x.project_id === s.project_id &&
        x.revision === s.problem_revision &&
        x.selected_problem_id === s.problem_id,
    );
  }
  unique(s.ideas);
  const previous = new Set();
  for (const i of s.ideas) {
    shape(i, newIdea());
    requireData(
      strings(i.parents) &&
        new Set(i.parents).size === i.parents.length &&
        i.parents.every((id) => previous.has(id)) &&
        strings(i.tags) &&
        i.tags.every((t) => modes.includes(t)) &&
        i.scores.length === 3 &&
        i.scores.every((v) => ["", "1", "2", "3", "4", "5"].includes(v)) &&
        i.checks.length === topics.length,
    );
    previous.add(i.id);
    for (const [j, c] of i.checks.entries()) {
      shape(c, checkRow(""));
      requireData(
        c.topic === topics[j] &&
          (c.not_applicable_reason === undefined ||
            typeof c.not_applicable_reason === "string") &&
          ["확인", "미확인", "막힘", "해당 없음"].includes(c.status),
      );
    }
  }
  requireData(!s.selected_idea_id || !!selected(s));
  requireData(
    s.status !== "complete" || !gaps(s).length,
    "완료본의 필수 내용이 빠졌습니다.",
  );
  return s;
}
const notice = (t) => (elBy("notice").textContent = t);
function touch() {
  state.status = "draft";
  state.revision++;
  progress();
  notice("작성 중 · 필요한 시점에 저장하세요.");
}
function elem(p, tag, text) {
  const n = document.createElement(tag);
  p.append(n);
  if (text !== undefined) n.textContent = text;
  return n;
}
function box(t) {
  const f = elem(panel, "fieldset");
  elem(f, "legend", t);
  return f;
}
function button(p, t, fn) {
  const b = elem(p, "button", t);
  b.onclick = fn;
  return b;
}
function field(p, o, k, l, options, fn) {
  const lab = elem(p, "label", l),
    n = elem(lab, options ? "select" : "input");
  n.setAttribute("aria-label", l);
  if (options)
    for (const v of options) elem(n, "option", v || "미평가").value = v;
  n.value = o[k] ?? "";
  n.oninput = () => {
    touch();
    o[k] = n.value;
    if (fn) fn();
  };
  return n;
}
function fields(p, o, labels) {
  for (const [k, l] of Object.entries(labels)) field(p, o, k, l);
}
function checkbox(p, l, on, fn) {
  const lab = elem(p, "label"),
    n = elem(lab, "input");
  n.type = "checkbox";
  n.checked = on;
  lab.append(" " + l);
  n.onchange = () => {
    touch();
    fn(n.checked);
    render();
  };
}
function fileHandler(n, apply) {
  n.onchange = async () => {
    try {
      const f = n.files[0];
      requireData(
        f && f.size <= 8 * 1024 * 1024,
        "8MB 이하의 JSON을 선택하세요.",
      );
      let x;
      try {
        x = JSON.parse(await f.text());
      } catch {
        throw Error("JSON을 읽을 수 없습니다.");
      }
      apply(x);
    } catch (e) {
      notice("불러오기 실패 · " + e.message);
    } finally {
      n.value = "";
    }
  };
}
function replaceWith(next) {
  if (
    (state.revision || state.ideas.length || state.source) &&
    !confirm(
      "현재 화면을 파일 내용으로 교체할까요? 필요한 초안은 먼저 내려받으세요. 기기 저장본은 저장 버튼을 누를 때까지 유지됩니다.",
    )
  )
    return;
  state = next;
  render();
  notice("파일을 불러왔습니다.");
}
function problem() {
  const f = box("문제 정의에서 이어오기");
  const l = elem(f, "label", "02 완료 JSON 불러오기"),
    n = elem(l, "input");
  n.type = "file";
  n.accept = ".json,application/json";
  fileHandler(n, (x) => {
    const src = sourceFrom(x),
      c = src.problem_candidates[0],
      next = initial();
    Object.assign(next, {
      source: src,
      project_id: x.project_id,
      problem_id: c.id,
      problem_revision: x.revision,
    });
    Object.assign(next.problem, {
      kind: "02 근거별 구분",
      statement: c.statement,
      hmw: c.hmw,
      target: c.target,
      context: c.context,
      metric: c.metric,
      method: c.method,
      evidence: src.evidence.map((e) => e.kind + " · " + e.text).join("\n"),
    });
    replaceWith(next);
  });
  if (state.source) {
    const src = state.source,
      c = src.problem_candidates[0];
    elem(f, "p", "02 개정 " + src.revision + " · 문제 ID " + c.id);
    const d = elem(f, "details");
    elem(d, "summary", "02 원문·출처·실제 경험과 가설 보기");
    for (const e of src.evidence) {
      elem(
        d,
        "p",
        [e.kind, e.confirmed ? "확인" : "미확인", e.source_id || e.id].join(
          " · ",
        ),
      );
      elem(d, "p", e.text);
      if (e.source_text && e.source_text !== e.text) {
        const original = elem(d, "details");
        elem(original, "summary", "수정 전 출처 원문");
        elem(original, "p", e.source_text);
      }
    }
    for (const [k, l] of Object.entries({
      statement: "원 문제문",
      hmw: "원 HMW",
      cause_status: "원인 상태",
      cause: "원인",
      impact_status: "영향 근거",
      impact: "영향",
      workaround: "현재 대응",
      need: "필요",
      metric: "지표",
      unit: "단위",
      baseline: "기준값",
      baseline_source: "기준값 출처",
      baseline_period: "측정 기간",
      plan: "기준값 관찰 계획",
      goal: "목표",
      method: "측정 방법",
    }))
      elem(d, "p", l + " · " + (c[k] || "미기입"));
  }
  const b = box("이번 실습에서 다룰 문제");
  elem(
    b,
    "p",
    state.source
      ? "아래는 03 작업용 사본입니다. 02 원문은 별도로 보존합니다."
      : "파일 없이 시작하려면 직접 작성하세요.",
  );
  fields(b, state.problem, {
    statement: "문제문",
    hmw: "어떻게 하면 좋을까요? (HMW)",
    target: "문제의 대상",
    context: "사용 상황",
    metric: "성공 지표",
    method: "측정 방법",
    evidence: "근거와 출처 요약",
  });
  if (!state.source) field(b, state.problem, "kind", "근거 유형", kinds);
}
function ideas() {
  elem(
    panel,
    "p",
    "같은 문제를 서로 다른 방법으로 풀어보세요. 아래 예시는 직접 고쳐 쓰는 출발점입니다.",
  );
  for (const t of [
    "안내물로 설명하기",
    "홈페이지에서 찾게 하기",
    "교육자료로 연습하기",
    "업무 순서 바꾸기",
    "직접 작성",
  ])
    button(panel, t, () => {
      touch();
      state.ideas.push({ ...newIdea(), title: t === "직접 작성" ? "" : t });
      render();
    });
  for (const i of state.ideas) {
    const f = box(i.title || "새 아이디어");
    fields(f, i, {
      title: "아이디어 이름",
      approach: "어떤 방식으로 해결하나요?",
      value: "기대하는 변화 (가설)",
      materials: "필요한 자료",
    });
  }
}
function journeys() {
  const f = box("여러 아이디어를 새 안으로 조합");
  const ids = new Set();
  for (const i of state.ideas) {
    const l = elem(f, "label"),
      n = elem(l, "input");
    n.type = "checkbox";
    l.append(" " + i.title);
    n.onchange = () => (n.checked ? ids.add(i.id) : ids.delete(i.id));
  }
  button(f, "선택한 아이디어 조합", () => {
    if (ids.size < 2) return notice("조합할 원본을 두 개 이상 고르세요.");
    touch();
    state.ideas.push({
      ...newIdea(),
      title: [...ids]
        .map((id) => state.ideas.find((i) => i.id === id).title)
        .join(" + "),
      parents: [...ids],
    });
    render();
  });
  for (const i of state.ideas) {
    const b = box(i.title);
    fields(b, i, {
      approach: "해결 방식 또는 조합할 요소",
      value: "기대하는 변화 (가설)",
      journey: "사용 흐름 (처음부터 결과 활용까지 순서대로)",
      userTask: "사람이 할 일",
      productionTask: "제작물 또는 도구가 맡을 일",
    });
  }
}
function feasibility() {
  elem(
    panel,
    "p",
    "검토할 필요가 없는 항목은 ‘해당 없음’을 직접 고르고 이유를 적으세요. 확인은 근거가 있을 때만 선택하세요. 외부 서비스의 권한·가격·가능 여부를 모르면 미확인으로 두고 대안을 적으세요.",
  );
  for (const i of state.ideas) {
    const f = box(i.title);
    for (const t of modes)
      checkbox(
        f,
        t,
        i.tags.includes(t),
        (on) => (i.tags = on ? [...i.tags, t] : i.tags.filter((x) => x !== t)),
      );
    field(f, i, "budget", "예산과 비용 산출 가정 (미정 가능)");
    for (const c of applicable(i)) {
      const d = elem(f, "details");
      elem(d, "summary", c.topic + " · " + c.status);
      field(
        d,
        c,
        "status",
        c.topic + " 상태",
        ["미확인", "확인", "막힘", "해당 없음"],
        () => {
          update();
        },
      );
      const exemption = elem(d, "div");
      field(exemption, c, "not_applicable_reason", "해당 없음 이유");
      const checks = elem(d, "div");
      field(checks, c, "basis", "확인 근거 또는 막힌 이유");
      field(checks, c, "alternative", "대안 또는 확인 계획");
      const l = elem(checks, "label"),
        n = elem(l, "input");
      n.type = "checkbox";
      function update() {
        d.firstChild.textContent = c.topic + " · " + c.status;
        exemption.hidden = c.status !== "해당 없음";
        checks.hidden = !exemption.hidden;
      }
      update();
      n.checked = c.useAlternative;
      l.append(" 이번 제작에는 대안을 사용");
      n.onchange = () => {
        touch();
        c.useAlternative = n.checked;
      };
    }
  }
}
function compare() {
  elem(
    panel,
    "p",
    "점수는 교육용 자기평정입니다. 점수와 별도로 남은 제약을 읽고 직접 선택하세요.",
  );
  for (const i of state.ideas) {
    const f = box(i.title);
    elem(f, "p", i.approach + " · 기대 가치(가설) " + i.value);
    for (const c of applicable(i))
      elem(
        f,
        "p",
        c.topic +
          " · " +
          c.status +
          " · " +
          (c.status === "해당 없음"
            ? c.not_applicable_reason || "해당 없음 이유 미기입"
            : (c.basis || "근거 미기입") +
              " · 대안 " +
              (c.alternative || "미기입")),
      );
    ["문제 개선 효과", "사용 편의", "실습 가능성"].forEach((l, j) =>
      field(f, i.scores, j, l, ["", "1", "2", "3", "4", "5"]),
    );
    field(f, i, "reason", "이 방식을 선택할 이유");
    button(
      f,
      i.id === state.selected_idea_id ? "선택됨" : "이 아이디어 선택",
      () => {
        touch();
        state.selected_idea_id = i.id;
        render();
      },
    );
  }
}
function brief() {
  const i = selected();
  if (!i) {
    elem(panel, "p", "이전 화면에서 제작할 아이디어를 선택하세요.");
    return;
  }
  const f = box(i.title);
  elem(f, "p", "선정 이유 · " + i.reason);
  fields(f, i, {
    purpose: "제작 목적",
    audience: "주요 대상",
    format: "형식·채널",
    message: "핵심 메시지 또는 기능",
    included: "이번 제작에 포함할 범위",
    excluded: "이번에 제외할 범위",
    materials: "필요한 자료",
    input: "시작할 때 필요한 입력·소재",
    process: "처리 규칙 또는 콘텐츠 구성",
    output: "전달할 결과",
    acceptance: "제작물 검수 조건",
    review: "남은 가설과 확인 담당·방법",
  });
  elem(
    f,
    "p",
    "02 성공 지표 · " + state.problem.metric + " / " + state.problem.method,
  );
}
const screens = [problem, ideas, journeys, feasibility, compare, brief],
  titles = [
    "문제와 근거 확인",
    "해결 아이디어 펼치기",
    "아이디어 조합과 사용 흐름",
    "제작 조건과 대안",
    "후보 비교와 선택",
    "업무지시서에 담을 제작 범위",
  ];
function progress() {
  elBy("progress").textContent =
    state.step +
    1 +
    " / 6 · " +
    (state.status === "complete" ? "완료" : "초안");
}
function render() {
  progress();
  elBy("heading").textContent = titles[state.step];
  panel.replaceChildren();
  screens[state.step]();
  elBy("back").disabled = !state.step;
  elBy("forward").textContent = state.step === 5 ? "검토하고 완료" : "다음";
}
function move(n) {
  state.step += n;
  render();
  notice("");
  elBy("heading").focus();
}
elBy("back").onclick = () => move(-1);
elBy("forward").onclick = () => {
  if (state.step === 0 && !words(state.problem, ["statement", "hmw"]))
    return notice("문제문과 HMW를 작성하세요.");
  if (
    state.step === 1 &&
    state.ideas.filter((i) => words(i, ["title", "approach"])).length < 2
  )
    return notice(
      "비교할 서로 다른 후보 두 개의 제목과 해결 방식을 적어주세요.",
    );
  if (state.step === 4 && !selected())
    return notice("직접 아이디어 하나를 선택하세요.");
  if (state.step < 5) return move(1);
  const g = gaps(state);
  if (g.length) return notice("아직 초안 · " + g.join(", "));
  if (state.status !== "complete") state.revision++;
  state.status = "complete";
  render();
  notice("검토 완료 · 저장하거나 JSON을 내려받으세요.");
};
elBy("save").onclick = () => {
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
    notice("현재 실습을 기기에 저장했습니다.");
  } catch {
    notice("저장에 실패했습니다. JSON으로 보관하세요.");
  }
};
elBy("clear").onclick = () => {
  if (!confirm("이 브라우저의 03 저장본과 현재 화면을 지울까요?")) return;
  try {
    localStorage.removeItem(storeKey);
    state = initial();
    render();
    notice("03 실습을 지웠습니다.");
  } catch {
    notice("기기 저장본을 지울 수 없습니다.");
  }
};
fileHandler(elBy("resume"), (x) => replaceWith(validate(x)));
elBy("export").onclick = () => {
  const i = selected(),
    data = {
      ...state,
      input_revision_refs: state.source
        ? [
            {
              stage: "define",
              project_id: state.project_id,
              revision: state.problem_revision,
              problem_id: state.problem_id,
            },
          ]
        : [],
      unresolved: [
        ...gaps(state),
        ...(i
          ? applicable(i)
              .filter((c) => ["막힘", "미확인"].includes(c.status))
              .map((c) => c.topic + " · " + c.status)
          : []),
      ],
    };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = elem(document.body, "a");
  a.href = url;
  a.download = "BCC_ideate_" + state.status + "_" + state.project_id + ".json";
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
try {
  const raw = localStorage.getItem(storeKey);
  if (raw) state = validate(JSON.parse(raw));
} catch {
  notice("03 저장본이 손상됐습니다. 보관한 파일로 복원하세요.");
}
render();
