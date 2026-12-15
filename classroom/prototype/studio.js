"use strict";
const $ = (id) => document.getElementById(id);
const fields = Object.assign({}, ...lesson.groups.map((g) => g[1]));
const key = "bcc." + lesson.stage + ".v1";
const fresh = () => ({
  stage: lesson.stage,
  schema_version: 1,
  status: "draft",
  revision: 0,
  project_id: "",
  source: null,
  values: Object.fromEntries(Object.keys(fields).map((k) => [k, ""])),
  confirmed: false,
});
let state = fresh();
const tell = (t) => ($("notice").textContent = t);
const el = (p, t, v) => {
  const n = document.createElement(t);
  if (v !== undefined) n.textContent = v;
  p.append(n);
  return n;
};
function assert(ok, text) {
  if (!ok)
    throw Error(text || "버전 또는 참조 관계를 확인할 수 없는 JSON입니다.");
}
const object = (x) => x && typeof x === "object" && !Array.isArray(x);
function header(x, stage) {
  assert(
    object(x) &&
      x.stage === stage &&
      x.schema_version === 1 &&
      typeof x.project_id === "string" &&
      x.project_id.trim() &&
      Number.isSafeInteger(x.revision) &&
      x.revision >= 0 &&
      ["draft", "complete"].includes(x.status),
    "단계·프로젝트 또는 버전이 맞지 않습니다.",
  );
}
function ideation(x) {
  header(x, "ideate");
  assert(x.status === "complete", "03에서 완료한 JSON을 선택하세요.");
  assert(
    object(x.problem) &&
      typeof x.problem.statement === "string" &&
      x.problem.statement.trim() &&
      typeof x.problem.hmw === "string" &&
      Array.isArray(x.ideas),
  );
  const i = x.ideas.find((i) => i?.id === x.selected_idea_id);
  assert(
    i &&
      [
        "title",
        "purpose",
        "audience",
        "format",
        "message",
        "included",
        "excluded",
        "materials",
        "acceptance",
      ].every((k) => typeof i[k] === "string" && i[k].trim()) &&
      Array.isArray(i.checks) &&
      i.checks.every(
        (c) =>
          object(c) &&
          typeof c.topic === "string" &&
          typeof c.status === "string",
      ),
  );
  return i;
}
function previous(x) {
  if (lesson.previous === "ideate") return ideation(x);
  return lesson.validatePrevious(x);
}
function checked(s) {
  return (
    !!s.source &&
    [...lesson.required, ...lesson.extra].every((k) => s.values[k].trim()) &&
    s.confirmed &&
    (!lesson.additionalReady || lesson.additionalReady(s))
  );
}
function restore(x) {
  header(x, lesson.stage);
  assert(
    object(x.values) &&
      Object.keys(fields).every((k) => typeof x.values[k] === "string") &&
      typeof x.confirmed === "boolean",
  );
  previous(x.source);
  assert(x.source.project_id === x.project_id);
  assert(
    x.status !== "complete" || checked(x),
    "완료 조건에 필요한 기록이 빠졌습니다.",
  );
  return x;
}
function edit() {
  state.revision++;
  state.confirmed = false;
  state.status = "draft";
  $("verified").checked = false;
  update();
}
function readable(s) {
  const src = lesson.previous === "ideate" ? s.source : s.source.source;
  const i = ideation(src);
  const p = src.problem;
  return [
    ["제작 목적", i.purpose],
    ["대상·상황", [i.audience, p.context].filter(Boolean).join(" · ")],
    ["문제와 HMW", p.statement + "\n" + p.hmw],
    ["근거 요약", p.evidence],
    ["전달물·채널", i.title + " · " + i.format],
    ["핵심 메시지·기능", i.message],
    ["포함 범위", i.included],
    ["제외 범위", i.excluded],
    ["자료", i.materials],
    ["선정 이유", i.reason],
    [
      "제작 조건",
      i.checks
        .map((c) =>
          [
            c.topic,
            c.status,
            c.status === "해당 없음" ? c.not_applicable_reason : c.basis,
            c.alternative,
          ]
            .filter(Boolean)
            .join(" · "),
        )
        .join("\n"),
    ],
    ["검수 기준", i.acceptance],
    ["성공 지표·측정 방법", [p.metric, p.method].filter(Boolean).join(" · ")],
  ];
}
function markdown() {
  if (!state.source) return "";
  const lines = [
    "# " + lesson.title,
    "프로젝트 " +
      state.project_id +
      " · " +
      lesson.prefix +
      " 개정 " +
      state.revision,
    "출처 " + lesson.previous + " 개정 " + state.source.revision,
  ];
  if (lesson.beforeBrief) lines.push(lesson.beforeBrief(state));
  if (lesson.previous === "ideate") {
    for (const [k, v] of readable(state)) lines.push("## " + k, v || "미확인");
  }
  if (lesson.previous !== "ideate")
    lines.push("## 04 제작 지시와 시제품 정보", state.source.brief);
  for (const [k, l] of Object.entries(fields))
    if (state.values[k].trim()) lines.push("## " + l, state.values[k]);
  lines.push(
    "확인되지 않은 수치·인증·성과는 사실로 작성하지 말고 확인할 항목으로 표시하세요.",
  );
  return lines.join("\n\n");
}
function download(text, name, type) {
  const a = el(document.body, "a");
  const url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.download = name;
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function update() {
  const ready =
    !!state.source && lesson.required.every((k) => state.values[k].trim());
  $("preview").textContent = markdown();
  $("copy").disabled = $("md").disabled = !ready;
  $("context").textContent = state.source
    ? "프로젝트 " +
      state.project_id +
      " · " +
      (state.status === "complete"
        ? lesson.ready
        : ready
          ? lesson.planned
          : "작성 중")
    : "이전 단계의 JSON을 선택하면 문제·제작 범위·근거가 연결됩니다.";
}
function render() {
  const p = $("form");
  p.replaceChildren();
  for (const [name, labels] of lesson.groups) {
    const f = el(p, "fieldset");
    el(f, "legend", name);
    for (const [k, label] of Object.entries(labels)) {
      const l = el(f, "label", label);
      const n = el(l, lesson.options?.[k] ? "select" : "textarea");
      if (lesson.options?.[k])
        for (const v of ["", ...lesson.options[k]])
          el(n, "option", v).value = v;
      n.id = "v-" + k;
      n.value = state.values[k];
      n.oninput = () => {
        state.values[k] = n.value;
        edit();
      };
    }
  }
  const l = el(p, "label");
  const c = el(l, "input");
  c.type = "checkbox";
  c.id = "verified";
  c.checked = state.confirmed;
  l.append(" " + lesson.confirm);
  c.onchange = () => {
    state.confirmed = c.checked;
    state.revision++;
    state.status = "draft";
    update();
  };
  const b = el(p, "button", "확인하고 단계 기록 완료");
  b.onclick = () => {
    if (!checked(state))
      return tell(
        "미완성 · 이전 단계 파일, 필수 작성 내용, 실제 확인 기록을 점검하세요.",
      );
    state.status = "complete";
    state.revision++;
    update();
    tell(lesson.ready + " · JSON으로 보관하세요.");
  };
  update();
}
function wire(id, apply) {
  $(id).onchange = async (e) => {
    try {
      const f = e.target.files[0];
      assert(f && f.size <= 8 * 1024 * 1024, "8MB 이하 JSON을 선택하세요.");
      const x = JSON.parse(await f.text());
      const next = apply(x);
      if (
        (state.source || state.revision) &&
        !confirm("현재 화면을 파일 내용으로 교체할까요?")
      )
        return;
      state = next;
      render();
      tell("불러왔습니다.");
    } catch (err) {
      tell("불러오기 실패 · " + err.message);
    } finally {
      e.target.value = "";
    }
  };
}
$("intro").textContent = lesson.intro;
const delivery = $("delivery");
const d = el(delivery, "details");
el(d, "summary", "업무지시서 미리보기");
el(d, "pre").id = "preview";
for (const [id, t] of [
  ["copy", " 복사"],
  ["md", " 다운로드 (MD)"],
])
  el(delivery, "button", lesson.title + t).id = id;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(markdown());
    tell("복사했습니다. 제작 도구 입력창에 붙여넣으세요.");
  } catch {
    tell("복사 권한을 확인하거나 MD 다운로드를 사용하세요.");
  }
};
$("md").onclick = () =>
  download(
    markdown(),
    "BCC_" + lesson.stage + "_" + state.project_id + ".md",
    "text/markdown;charset=utf-8",
  );
wire("source", (x) => {
  previous(x);
  return { ...fresh(), source: x, project_id: x.project_id };
});
wire("resume", restore);
$("save").onclick = () => {
  try {
    assert(state.source, "먼저 이전 단계 파일을 가져오세요.");
    localStorage.setItem(key, JSON.stringify(state));
    tell("이 기기에 저장했습니다.");
  } catch (e) {
    tell(e.message);
  }
};
$("json").onclick = () => {
  if (!state.source) return tell("먼저 이전 단계 파일을 가져오세요.");
  download(
    JSON.stringify(
      {
        ...state,
        brief: markdown(),
        input_revision_refs: [
          {
            stage: state.source.stage,
            project_id: state.project_id,
            revision: state.source.revision,
          },
        ],
      },
      null,
      2,
    ),
    "BCC_" +
      lesson.stage +
      "_" +
      state.status +
      "_" +
      state.project_id +
      ".json",
    "application/json",
  );
};
$("clear").onclick = () => {
  if (confirm("현재 화면과 이 단계 기기 저장본을 지울까요?")) {
    localStorage.removeItem(key);
    state = fresh();
    render();
    tell("지웠습니다.");
  }
};
try {
  const raw = localStorage.getItem(key);
  if (raw) state = restore(JSON.parse(raw));
} catch {
  tell("기기 저장본을 읽을 수 없습니다. JSON으로 복원하세요.");
}
render();
