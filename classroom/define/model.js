"use strict";
const uid = () => crypto.randomUUID();
const evidence = () => ({
  id: uid(),
  source_id: "",
  source_text: "",
  source_status: "",
  source_confirmed: false,
  kind: "실제 경험",
  text: "",
  confirmed: false,
});
const candidate = () => ({
  id: uid(),
  title: "",
  refs: [],
  confirmed: false,
  cause: "",
  cause_status: "가설",
  impact: "",
  impact_status: "본인 추정",
  workaround: "",
  impact_score: "",
  frequency_score: "",
  will_score: "",
  reason: "",
  target: "",
  context: "",
  need: "",
  statement: "",
  hmw: "",
  metric: "",
  unit: "",
  baseline: "",
  baseline_source: "",
  baseline_period: "",
  plan: "",
  goal: "",
  method: "",
  validation: "",
});
const fresh = () => ({
  schema_version: 1,
  stage: "define",
  project_id: uid(),
  revision: 0,
  status: "draft",
  step: 0,
  input_revision_refs: [],
  evidence: [],
  problem_candidates: [],
  selected_problem_id: "",
});
const kinds = ["실제 경험", "미래 관심", "가설", "관찰·인터뷰", "제공 자료"];
const missing = (s) => {
  const c = s.problem_candidates.find((c) => c.id === s.selected_problem_id);
  if (!c) return ["우선순위 화면에서 핵심 문제 선택"];
  const items = [];
  if (!c.confirmed) items.push("문제 후보 표현 확인");
  if (
    !s.evidence.some(
      (e) =>
        c.refs.includes(e.id) &&
        e.confirmed &&
        e.text.trim() &&
        !["미래 관심", "가설"].includes(e.kind),
    )
  )
    items.push("선택한 문제에 확인된 실제 경험·관찰·자료 연결");
  for (const [k, l] of Object.entries({
    title: "후보 제목",
    impact: "영향",
    workaround: "현재 대응",
    reason: "선정 근거",
    target: "대상",
    context: "상황",
    need: "필요",
    statement: "문제문",
    hmw: "HMW",
    metric: "성공 지표",
    unit: "측정 단위",
    method: "측정 방법",
  }))
    if (!c[k].trim()) items.push(l);
  if (c.baseline.trim()) {
    if (!c.baseline_source.trim() || !c.baseline_period.trim())
      items.push("측정 기준값의 출처와 기간");
  } else if (!c.plan.trim()) items.push("기준값 관찰 계획");
  return items;
};
const requireData = (ok, msg) => {
  if (!ok) throw Error(msg || "파일 형식이나 기록 연결이 올바르지 않습니다.");
};
const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const strings = (x) =>
  Array.isArray(x) && x.every((v) => typeof v === "string");
function unique(rows) {
  requireData(
    Array.isArray(rows) &&
      rows.every((r) => obj(r) && typeof r.id === "string" && r.id.trim()) &&
      new Set(rows.map((r) => r.id)).size === rows.length,
  );
}
function shape(x, sample) {
  requireData(obj(x));
  for (const [k, v] of Object.entries(sample))
    requireData(
      Array.isArray(v) ? Array.isArray(x[k]) : typeof x[k] === typeof v,
    );
}
function readDefine(x) {
  shape(x, fresh());
  requireData(
    x.schema_version === 1 &&
      x.stage === "define" &&
      x.project_id.trim() &&
      Number.isSafeInteger(x.step) &&
      x.step >= 0 &&
      x.step < 6 &&
      Number.isSafeInteger(x.revision) &&
      x.revision >= 0 &&
      ["draft", "complete"].includes(x.status),
  );
  unique(x.evidence);
  unique(x.problem_candidates);
  for (const ref of x.input_revision_refs)
    requireData(
      obj(ref) &&
        ref.stage === "empathize" &&
        typeof ref.project_id === "string" &&
        ref.project_id === x.project_id &&
        ["draft", "complete"].includes(ref.status),
    );
  for (const e of x.evidence) {
    shape(e, evidence());
    requireData(kinds.includes(e.kind));
  }
  for (const c of x.problem_candidates) {
    shape(c, candidate());
    requireData(
      strings(c.refs) &&
        new Set(c.refs).size === c.refs.length &&
        c.refs.every((id) => x.evidence.some((e) => e.id === id)) &&
        ["가설", "근거로 확인"].includes(c.cause_status) &&
        ["본인 추정", "관찰·측정"].includes(c.impact_status) &&
        [c.impact_score, c.frequency_score, c.will_score].every((v) =>
          ["", "1", "2", "3", "4", "5"].includes(v),
        ),
    );
  }
  requireData(
    !x.selected_problem_id ||
      x.problem_candidates.some((c) => c.id === x.selected_problem_id),
  );
  requireData(
    x.status !== "complete" || !missing(x).length,
    "완료로 표시됐지만 필요한 근거나 성공 조건이 빠졌습니다.",
  );
  return x;
}
function readEmpathy(x) {
  requireData(
    obj(x) &&
      x.stage === "empathize" &&
      x.schema_version === 1 &&
      typeof x.project_id === "string" &&
      x.project_id.trim() &&
      ["draft", "complete"].includes(x.status),
    "1단계 공감 실습에서 내려받은 JSON을 골라주세요.",
  );
  requireData(
    strings(x.roles) && strings(x.activities) && Array.isArray(x.experiences),
  );
  unique(x.actions);
  for (const a of x.actions)
    requireData(typeof a.name === "string" && x.activities.includes(a.area));
  const seen = new Set();
  const rows = x.experiences.map((r) => {
    requireData(
      obj(r) &&
        typeof r.experience_id === "string" &&
        r.experience_id.trim() &&
        !seen.has(r.experience_id) &&
        ["actual", "interest"].includes(r.experience_kind) &&
        typeof r.user_confirmed === "boolean",
    );
    seen.add(r.experience_id);
    const a = x.actions.find((a) => a.id === r.activity_id);
    requireData(a, "경험에 연결된 1단계 행동이 없습니다.");
    const parts = [x.roles.join(" · "), a.area + " / " + a.name];
    for (const [k, l] of Object.entries({
      scene: "장면",
      situation: "상황",
      behavior: "행동",
      frequency: "빈도",
      current_method: "현재 대응",
      impact: "영향",
      emotion: "감정",
      thought: "생각",
      need: "욕구",
    })) {
      requireData(r[k] === undefined || typeof r[k] === "string");
      if (r[k]?.trim()) parts.push(l + " — " + r[k]);
    }
    const essential =
      r.experience_kind === "actual"
        ? ["situation", "behavior", "current_method", "impact", "need"]
        : ["situation", "need"];
    const absent = essential.filter((k) => !r[k]?.trim());
    if (absent.length)
      parts.push("1단계 필수 맥락 일부 미기입 · 직접 보완 필요");
    const text = parts.join("\n");
    return {
      ...evidence(),
      source_id: r.experience_id,
      source_text: text,
      text: absent.length ? "" : text,
      source_status: x.status,
      source_confirmed: r.user_confirmed,
      kind: r.experience_kind === "actual" ? "실제 경험" : "미래 관심",
    };
  });
  requireData(
    rows.length,
    "공감 파일에 선택된 경험이 없습니다. 1단계를 보완하거나 근거를 직접 추가하세요.",
  );
  return rows;
}
