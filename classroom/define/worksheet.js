"use strict";
const $ = (id) => document.getElementById(id),
  panel = $("panel"),
  key = "bcc.define.v1";
const titles = [
  "어떤 경험에서 시작할까요?",
  "근거를 묶어 문제 후보 만들기",
  "원인과 영향을 구분하기",
  "이번에 다룰 문제 고르기",
  "문제 정의문과 HMW 작성하기",
  "성공 조건과 근거 검토하기",
];
let s = fresh();
const msg = (t) => ($("message").textContent = t);
function edit() {
  s.status = "draft";
  s.revision++;
  $("progress").textContent = s.step + 1 + " / 6 · 작성 중";
  msg("수정 중 · 필요한 시점에 저장하세요.");
}
function el(tag, parent, text) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  parent.append(n);
  return n;
}
function box(title) {
  const f = el("fieldset", panel);
  el("legend", f, title);
  return f;
}
function btn(p, t, fn) {
  const b = el("button", p, t);
  b.onclick = fn;
  return b;
}
function field(p, o, k, l, options, change) {
  const lab = el("label", p, l);
  const n = el(options ? "select" : "input", lab);
  n.setAttribute("aria-label", l);
  if (options)
    for (const v of options) {
      const opt = el("option", n, Array.isArray(v) ? v[1] : v);
      opt.value = Array.isArray(v) ? v[0] : v;
    }
  const hints = { cause: ["정보가 여러 곳에 흩어져 있다", "판단 기준이 명확하지 않다", "서로 다른 형식을 대조해야 한다"], impact: ["같은 일을 다시 처리했다", "확인 시간이 길어졌다", "마감을 놓쳤다"], metric: ["재확인 횟수", "완료까지 걸린 시간", "누락 건수", "행사 대상을 설명한 사람 수", "신청 조건을 찾은 사람 수"], unit: ["회", "분", "건", "명", "%"] };
  if (!options && hints[k]) {
    const choices = el("datalist", p);
    choices.id = uid();
    n.setAttribute("list", choices.id);
    for (const hint of hints[k]) el("option", choices).value = hint;
  }
  n.value = o[k];
  n.oninput = () => {
    edit();
    o[k] = n.value;
    if (change) change();
  };
  return n;
}
function check(p, l, on, fn) {
  const lab = el("label", p);
  const n = el("input", lab);
  n.type = "checkbox";
  n.checked = on;
  lab.append(" " + l);
  n.onchange = () => {
    edit();
    fn(n.checked);
    render();
  };
}
function selected() {
  return s.problem_candidates.find((c) => c.id === s.selected_problem_id);
}
function addCandidate(title = "") {
  edit();
  s.problem_candidates.push({ ...candidate(), title });
  render();
}
async function parse(file) {
  requireData(
    file && file.size <= 8 * 1024 * 1024,
    "8MB 이하의 JSON을 선택하세요.",
  );
  try {
    return JSON.parse(await file.text());
  } catch {
    throw Error("JSON을 읽을 수 없습니다. 원본 파일을 다시 선택하세요.");
  }
}
function importer(n, apply) {
  n.onchange = async () => {
    try {
      const data = await parse(n.files[0]);
      apply(data);
    } catch (e) {
      msg("불러오기 실패 · " + e.message);
    } finally {
      n.value = "";
    }
  };
}
function sources() {
  const f = box("시작 자료");
  const lab = el("label", f, "1단계 공감 JSON 추가");
  const n = el("input", lab);
  n.type = "file";
  n.accept = ".json,application/json";
  importer(n, (x) => {
    const rows = readEmpathy(x);
    requireData(
      !s.input_revision_refs.length || x.project_id === s.project_id,
      "다른 프로젝트입니다. 현재 작업을 내려받은 뒤 새 실습에서 시작하세요.",
    );
    const added = rows.filter(
      (r) =>
        !s.evidence.some(
          (e) =>
            e.source_id === r.source_id &&
            e.source_text === r.source_text &&
            e.kind === r.kind &&
            e.source_status === r.source_status &&
            e.source_confirmed === r.source_confirmed,
        ),
    );
    requireData(
      added.length,
      "이미 반영한 경험입니다. 기존 입력을 유지했습니다.",
    );
    edit();
    s.project_id = x.project_id;
    s.input_revision_refs.push({
      stage: x.stage,
      project_id: x.project_id,
      status: x.status,
      revision: Number.isSafeInteger(x.revision) ? x.revision : null,
    });
    s.evidence.push(...added);
    render();
    msg(
      (x.status === "draft" ? "1단계 미완성 자료입니다. " : "") +
        added.length +
        "개를 추가했습니다. 원문과 누락된 맥락을 검토하고 직접 확인하세요. 이전 기록은 유지했습니다.",
    );
  });
  btn(f, "파일 없이 근거 직접 추가", () => {
    edit();
    s.evidence.push(evidence());
    render();
  });
  for (const e of s.evidence) {
    const b = box(
      e.kind +
        " · " +
        (e.source_id
          ? "1단계 " +
            (e.source_status === "complete" ? "완료" : "초안") +
            " · " +
            (e.source_confirmed ? "원문 확인됨" : "원문 미확인")
          : "직접 입력"),
    );
    if (e.source_id) {
      const d = el("details", b);
      el("summary", d, "공감 원문 보기");
      el("p", d, e.source_text).style.whiteSpace = "pre-wrap";
      el("p", b, "출처 경험 ID " + e.source_id);
    }
    const reset = () => {
      for (const c of s.problem_candidates.filter((c) => c.refs.includes(e.id)))
        c.confirmed = false;
      e.confirmed = false;
      const c = b.querySelector("[type=checkbox]");
      if (c) c.checked = false;
    };
    if (!e.source_id) field(b, e, "kind", "근거 유형", kinds, reset);
    field(b, e, "text", "확인한 상황·행동 또는 관찰 내용", null, reset);
    check(b, "내용과 출처를 확인했어요", e.confirmed, (on) => {
      e.confirmed = on && !!e.text.trim();
    });
  }
}
function candidates() {
  el(
    "p",
    panel,
    "같은 문제로 보이는 경험을 한 후보에 연결하세요. 따로 살펴볼 경험은 새 후보에 연결할 수 있습니다.",
  );
  btn(panel, "빈 후보 추가", () => addCandidate());
  for (const t of ["정보가 흩어짐", "반복 확인", "기준이 불명확함", "대상이 내용을 이해하기 어려움"])
    btn(panel, t + " 후보 추가", () => addCandidate(t));
  for (const c of s.problem_candidates) {
    const f = box(c.title || "새 후보");
    field(f, c, "title", "문제 후보 표현", null, () => {
      c.confirmed = false;
      f.lastElementChild.querySelector("input").checked = false;
    });
    for (const e of s.evidence)
      check(
        f,
        e.kind + " · " + (e.text || "작성 중"),
        c.refs.includes(e.id),
        (on) => {
          c.refs = on ? [...c.refs, e.id] : c.refs.filter((id) => id !== e.id);
          c.confirmed = false;
        },
      );
    check(
      f,
      "이 표현과 연결 근거를 확인했어요",
      c.confirmed,
      (on) => (c.confirmed = on && !!c.title.trim() && !!c.refs.length),
    );
  }
}
function analysisScreen() {
  for (const c of s.problem_candidates) {
    const f = box(c.title || "제목 없는 후보");
    el("p", f, "연결 근거 " + c.refs.length + "건");
    for (const e of s.evidence.filter(e => c.refs.includes(e.id))) {
      const detail = el("details", f);
      el("summary", detail, e.kind + " · 연결한 근거 보기");
      el("p", detail, e.text);
    }
    field(f, c, "workaround", "현재 어떻게 처리하나요?");
    field(f, c, "cause", "어디에서 왜 막히나요?");
    field(f, c, "cause_status", "원인의 근거 수준", ["가설", "근거로 확인"]);
    field(f, c, "impact", "그 결과 어떤 영향이 있었나요?");
    field(f, c, "impact_status", "영향의 근거 수준", [
      "본인 추정",
      "관찰·측정",
    ]);
    field(f, c, "validation", "확인할 가설과 관찰·인터뷰 계획");
  }
}
const scales = {
  impact_score: ["영향", "작은 번거로움", "목표 달성에 큰 영향"],
  frequency_score: ["발생성", "드물게 발생", "일상적으로 반복"],
  will_score: ["해결 의지", "우선순위 낮음", "직접 개선할 의지 큼"],
};
function priorities() {
  el(
    "p",
    panel,
    "점수는 교육용 자기평정입니다. 드물지만 영향이 큰 문제도 직접 선택할 수 있습니다.",
  );
  for (const c of s.problem_candidates) {
    const f = box(c.title || "제목 없는 후보");
    const total = el("p", f);
    const update = () => {
      const vals = Object.keys(scales).map((k) => Number(c[k]));
      total.textContent = vals.every(Boolean)
        ? "자기평정 합계 " + vals.reduce((a, b) => a + b, 0) + " / 15"
        : "미평가 항목 있음";
    };
    for (const [k, [l, low, high]] of Object.entries(scales))
      field(
        f,
        c,
        k,
        l,
        [
          ["", "미평가"],
          ["1", "1 · " + low],
          "2",
          "3",
          "4",
          ["5", "5 · " + high],
        ],
        update,
      );
    update();
    field(f, c, "reason", "이 후보를 선택할 근거");
    btn(
      f,
      s.selected_problem_id === c.id ? "선택됨" : "핵심 문제로 선택",
      () => {
        edit();
        s.selected_problem_id = c.id;
        render();
      },
    );
  }
}
function definition() {
  const c = selected();
  if (!c) return;
  const f = box(c.title);
  field(f, c, "target", "누구의 문제인가요?");
  field(f, c, "context", "어떤 상황인가요?");
  field(f, c, "need", "사용자가 원하는 변화");
  el(
    "p",
    f,
    "대상은 구체적 상황에서 장애물을 겪어 영향이 생긴다. 따라서 어떤 필요를 충족해야 하는지 적어보세요.",
  );
  field(f, c, "statement", "문제 정의문");
  el(
    "p",
    f,
    "어떤 결과물을 만들지는 열어 두고, 누구에게 어떤 변화가 필요할지 질문하세요. 가상 예시 · 홍보라면 “처음 보는 사람이 자신에게 맞는 행사인지 어떻게 알아볼 수 있을까?”, 홈페이지라면 “처음 방문한 사람이 신청 조건을 어떻게 찾을 수 있을까?”",
  );
  field(f, c, "hmw", "어떻게 하면 … 할 수 있을까? (HMW)");
}
function metrics() {
  const c = selected();
  if (!c) return;
  const f = box("성공 조건 · " + c.title);
  el(
    "p",
    f,
    "가상 예시 · 홍보는 안내를 읽고 행사 대상을 정확히 설명한 사람 수, 홈페이지는 도움 없이 신청 조건을 찾은 사람 수, 업무 개선은 재확인 횟수를 살펴볼 수 있어요. 내 문제에 맞는 지표와 관찰 방법을 적으세요.",
  );
  for (const [k, l] of Object.entries({
    metric: "성공 지표",
    unit: "단위",
    baseline: "실측 기준값 (측정한 경우)",
    baseline_source: "기준값 출처",
    baseline_period: "측정 기간",
    plan: "기준값이 없을 때 관찰 계획",
    goal: "목표값 (미정이면 비워두기)",
    method: "어떻게 측정할까요?",
  }))
    field(f, c, k, l);
  const b = box("제출 전 검토");
  el("p", b, "선택한 문제 · " + c.statement);
  el("p", b, "HMW · " + c.hmw);
  el("p", b, "원인 (" + c.cause_status + ") · " + c.cause);
  el("p", b, "영향 (" + c.impact_status + ") · " + c.impact);
  for (const e of s.evidence.filter((e) => c.refs.includes(e.id)))
    el(
      "p",
      b,
      e.kind + " · " + (e.confirmed ? "확인" : "미확인") + " · " + e.text,
    );
  el(
    "p",
    b,
    "보관할 다른 후보 · " +
      (s.problem_candidates
        .filter((p) => p !== c)
        .map((p) => p.title)
        .join(", ") || "없음"),
  );
}
function render() {
  panel.replaceChildren();
  $("heading").textContent = titles[s.step];
  $("progress").textContent =
    s.step + 1 + " / 6 · " + (s.status === "complete" ? "완료" : "작성 중");
  [sources, candidates, analysisScreen, priorities, definition, metrics][
    s.step
  ]();
  $("back").disabled = s.step === 0;
  $("forward").textContent = s.step === 5 ? "확인하고 완료" : "다음";
}
function go(step) {
  s.step = step;
  msg("");
  render();
  $("heading").focus();
}
$("back").onclick = () => go(s.step - 1);
$("forward").onclick = () => {
  const gate = [
    s.evidence.some((e) => e.text.trim()),
    s.problem_candidates.some((c) => c.title.trim()),
    true,
    !!selected(),
    true,
  ][s.step];
  if (s.step === 5) {
    const needs = missing(s);
    if (needs.length) {
      msg("아직 미완성 · " + needs.join(", "));
      return;
    }
    if (s.status !== "complete") s.revision++;
    s.status = "complete";
    render();
    msg("확인 완료 · 기기에 저장하거나 JSON을 내려받으세요.");
    return;
  }
  if (!gate) {
    msg(
      [
        "근거를 직접 적거나 공감 JSON을 추가하세요.",
        "제목이 있는 후보를 추가하세요.",
        "",
        "핵심 문제 하나를 선택하세요.",
      ][s.step],
    );
    return;
  }
  go(s.step + 1);
};
$("save").onclick = () => {
  try {
    localStorage.setItem(key, JSON.stringify(s));
    msg("현재 단계와 내용을 이 브라우저에 저장했습니다.");
  } catch {
    msg("저장 공간에 쓸 수 없습니다. JSON으로 보관하세요.");
  }
};
$("clear").onclick = () => {
  if (
    confirm("지금 작성 중인 2단계와 이 브라우저의 2단계 저장본을 지울까요?")
  ) {
    try {
      localStorage.removeItem(key);
      s = fresh();
      go(0);
      msg("2단계 실습을 지웠습니다.");
    } catch {
      msg("기기 저장본을 지우지 못했습니다.");
    }
  }
};
importer($("resume"), (x) => {
  const data = readDefine(x);
  if (
    (s.revision || s.evidence.length || s.problem_candidates.length) &&
    !confirm(
      "현재 화면을 파일 내용으로 교체할까요? 기기 저장본은 저장을 누를 때까지 유지됩니다.",
    )
  )
    return;
  s = data;
  render();
  msg(
    (s.status === "complete" ? "완료본" : "미완성 초안") + "을 불러왔습니다.",
  );
});
$("download").onclick = () => {
  const c = selected();
  const out = {
    ...s,
    unresolved: [
      ...missing(s),
      ...(c && !c.goal.trim() ? ["목표값 미정"] : []),
      ...(c && c.cause.trim() && c.cause_status === "가설" ? ["원인 가설 검증 필요"] : []),
    ],
    brief: c
      ? {
          target_user: c.target,
          usage_context: c.context,
          problem_statement: c.statement,
          hmw: c.hmw,
          current_workaround: c.workaround,
          user_needs: c.need,
          evidence_refs: c.refs,
          success_metric: c.metric,
          measurement_method: c.method,
        }
      : null,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }),
  );
  const a = el("a", document.body);
  a.href = url;
  a.download = "BCC_define_" + s.status + "_" + s.project_id + ".json";
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    s = readDefine(JSON.parse(raw));
    msg((s.status === "complete" ? "완료본" : "초안") + "을 복원했습니다.");
  }
} catch {
  msg("기기 저장본을 읽을 수 없습니다. JSON 파일로 복원하세요.");
}
render();
