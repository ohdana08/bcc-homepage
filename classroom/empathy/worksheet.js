"use strict";
const $ = (id) => document.getElementById(id);
const roles = {
  학생: [
    "학교급|중학생 고등학생 대학생 대학원생",
    "전공|미정 인문 공학 예술 복수전공",
    "과제 제출,팀 프로젝트,통학,수강신청,동아리",
  ],
  직장인: [
    "직무|영업 마케팅 인사 회계 교육 연구개발",
    "담당 업무|기획 제작 고객응대 보고",
    "회의 준비,자료 수집,보고서 작성,성과 분석",
  ],
  "사업자·자영업자": [
    "사업 단계|초기 운영 안정 전환",
    "업종|서비스 소매 제조 외식",
    "신규 거래처 찾기,단골 관리,환불 대응,재고 확인,세금 신고",
  ],
  프리랜서: [
    "수주 방식|개인 플랫폼 에이전시 장기외주 혼합",
    "전문 분야|디자인 개발 영상 교육 번역",
    "의뢰 검색,견적 작성,납품 확인,수정 요청,대금 정산",
  ],
  예비창업자: [
    "준비 상태|탐색중 관심분야있음 아이템있음 준비중",
    "관심 업종|미정 서비스 소매 제조",
    "아이템 탐색,고객 조사,지원사업 검색,판매 준비",
  ],
  구직자: [
    "구직 유형|첫취업 이직 경력복귀 직업전환",
    "희망 직종|미정 기획 개발 디자인 서비스",
    "공고 검색,이력서 수정,포트폴리오 준비,면접 연습",
  ],
  "일반 생활자": [
    "생활 영역|가사 건강 소비 관계 여가",
    "",
    "가사 분담,건강 관리,소비 기록,관계와 여가",
  ],
};
const common = ["가사 분담", "건강 관리", "소비 기록", "관계와 여가"];
const titles = [
  "지금 어떤 역할로 생활하고 계세요?",
  "최근 어떤 활동이 있었나요?",
  "활동 속 작은 행동을 골라보세요",
  "어떤 장면이 떠오르나요?",
  "경험과 바라는 점을 들려주세요",
  "공감 지도를 확인하세요",
];
const key = "bcc.empathy.v1";
const fresh = () => ({
  project_id: crypto.randomUUID(),
  schema_version: 1,
  stage: "empathize",
  step: 0,
  status: "draft",
  roles: [],
  other: "",
  conditions: {},
  custom: [],
  activities: [],
  actions: [],
  experiences: [],
  suggestion: "",
});
let s = fresh(),
  more = false;
function node(tag, text, parent) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}
function group(parent, title) {
  const box = node("fieldset", undefined, parent);
  node("legend", title, box);
  return box;
}
function markDraft() {
  s.status = "draft";
  $("notice").textContent = "수정한 내용은 저장 버튼으로 보관하세요.";
}
function check(parent, title, on, change) {
  const lab = node("label", undefined, parent),
    el = node("input", undefined, lab);
  el.type = "checkbox";
  el.checked = on;
  lab.append(" " + title);
  el.onchange = () => {
    markDraft();
    change(el.checked);
    render();
  };
}
function field(parent, title, value, change, options = []) {
  const lab = node("label", title, parent),
    el = node("input", undefined, lab);
  el.setAttribute("aria-label", title);
  el.value = value || "";
  if (options.length) {
    const list = node("datalist", undefined, lab);
    list.id = crypto.randomUUID();
    el.setAttribute("list", list.id);
    for (const option of options) node("option", option, list).value = option;
  }
  el.oninput = () => {
    markDraft();
    change(el.value);
    controls();
  };
  return el;
}
function button(parent, title, fn) {
  const b = node("button", title, parent);
  b.onclick = fn;
  return b;
}
function toggle(arr, item, on) {
  if (on) arr.push(item);
  else arr.splice(arr.indexOf(item), 1);
}
const tailored = {
  공학: "설계 검토",
  예술: "작품 준비",
  마케팅: "콘텐츠 게시",
  영업: "잠재 고객 조사",
  회계: "증빙 정리",
  외식: "식자재 발주",
  제조: "생산 일정 확인",
  영상: "편집본 전달",
  개발: "요구사항 확인",
  이직: "경력기술서 작성",
  건강: "진료 일정 확인",
};
function contextAreas() {
  return Object.entries(s.conditions)
    .filter(([key]) => s.roles.includes(key.split("/")[0]))
    .map(([, value]) =>
      Object.hasOwn(tailored, value) ? tailored[value] : null,
    )
    .filter(Boolean);
}
function areaSources(area) {
  const result = s.roles.filter(
    (r) =>
      roles[r][2].split(",").includes(area) ||
      Object.entries(s.conditions).some(
        ([k, v]) =>
          k.startsWith(r + "/") &&
          Object.hasOwn(tailored, v) &&
          tailored[v] === area,
      ),
  );
  if (common.includes(area)) result.push("공통 개인 생활");
  if (s.custom.includes(area)) result.push("직접 추가");
  return result;
}
function choices() {
  return [
    ...new Set([
      ...s.roles.flatMap((r) => roles[r][2].split(",")),
      ...contextAreas(),
      ...common,
      ...s.custom,
    ]),
  ];
}
const activeAreas = () => s.activities.filter((a) => choices().includes(a));
const activeActions = () =>
  s.actions.filter(
    (a) => a.selected !== false && activeAreas().includes(a.area),
  );
const records = () =>
  s.experiences.filter(
    (e) =>
      e.selected !== false &&
      activeActions().some((a) => a.id === e.activity_id),
  );
const labels = {
  situation: "언제·어디서 생긴 일인가요?",
  behavior: "그때 실제로 무엇을 했나요?",
  frequency: "얼마나 자주 있었나요?",
  current_method: "지금은 어떻게 처리하나요?",
  impact: "시간·노력 등에 어떤 영향이 있었나요?",
  thought: "어떤 생각이 들었나요?",
  emotion: "어떤 기분이었나요?",
  need: "무엇이 달라지면 좋을까요?",
};
function fields(e) {
  return e.experience_kind === "interest"
    ? ["situation", "need"]
    : Object.keys(labels);
}
function valid(step = s.step) {
  return [
    s.roles.length || s.other.trim(),
    activeAreas().length,
    activeActions().length,
    records().length,
    records().length &&
      records().every((e) =>
        (e.experience_kind === "interest"
          ? ["situation", "need"]
          : ["situation", "behavior", "current_method", "impact", "need"]
        ).every((k) => e[k]?.trim()),
      ),
    true,
  ][step];
}
function controls() {
  $("back").disabled = !s.step;
  $("forward").disabled = !valid() || (s.status === "complete" && s.step === 5);
}
function render() {
  const p = $("panel");
  p.replaceChildren();
  $("heading").textContent = titles[s.step];
  $("progress").textContent = s.step + 1 + " / 6";
  $("forward").textContent = s.step === 5 ? "확인하고 완료" : "다음";
  if (s.step === 0) {
    for (const r of Object.keys(roles))
      check(p, r, s.roles.includes(r), (on) => toggle(s.roles, r, on));
    field(p, "기타 역할 (직접 입력)", s.other, (v) => (s.other = v));
  }
  if (s.step === 1) {
    for (const r of s.roles) {
      const box = group(p, r);
      for (const spec of roles[r].slice(0, 2).filter(Boolean)) {
        const [name, opts] = spec.split("|");
        const k = r + "/" + name;
        field(
          box,
          name,
          s.conditions[k],
          (v) => (s.conditions[k] = v),
          opts.split(" "),
        );
      }
    }
    button(p, "조건에 맞는 활동 펼치기", () => {
      more = true;
      render();
    });
    const box = group(p, "업무와 개인 생활 · 복수 선택");
    const all = choices();
    for (const a of all.filter(
      (a, i) =>
        more ||
        i < 4 ||
        common.includes(a) ||
        contextAreas().includes(a) ||
        s.activities.includes(a),
    ))
      check(box, a, s.activities.includes(a), (on) =>
        toggle(s.activities, a, on),
      );
    button(box, "다른 활동 더 보기", () => {
      more = true;
      render();
    });
    const custom = field(box, "세부 활동 직접 추가", "", () => {});
    button(box, "활동 추가", () => {
      const a = custom.value.trim();
      if (a) {
        if (!s.custom.includes(a)) s.custom.push(a);
        if (!s.activities.includes(a)) s.activities.push(a);
        markDraft();
        render();
      }
    });
  }
  if (s.step === 2)
    for (const area of activeAreas()) {
      const box = group(p, area);
      node("p", areaSources(area).join(" · "), box);
      const names = new Set([
        ...Object.keys(Object.hasOwn(examples, area) ? examples[area] : {}),
        ...s.actions.filter((a) => a.area === area).map((a) => a.name),
      ]);
      if (!Object.hasOwn(examples, area))
        node(
          "p",
          "예를 들어 예약이라면 빈 시간 찾기, 결제라면 금액 대조하기처럼 실제 한 행동을 적어주세요.",
          box,
        );
      const selectAction = (name, on) => {
        const action = s.actions.find(
          (a) => a.area === area && a.name === name,
        );
        if (action) action.selected = on;
        else
          s.actions.push({
            id: JSON.stringify([area, name]),
            area,
            name,
            selected: on,
          });
      };
      for (const name of names) {
        const action = s.actions.find(
          (a) => a.area === area && a.name === name,
        );
        check(box, name, !!action && action.selected !== false, (on) =>
          selectAction(name, on),
        );
      }
      const own = field(box, "내가 한 다른 행동", "", () => {});
      button(box, "행동 추가", () => {
        if (own.value.trim()) {
          selectAction(own.value.trim(), true);
          markDraft();
          render();
        }
      });
    }
  if (s.step === 3)
    for (const a of activeActions()) {
      const box = group(p, a.area + " · " + a.name);
      const sceneExample = Object.hasOwn(examples, a.area)
        ? examples[a.area][a.name]
        : null;
      const scenes = new Map();
      if (typeof sceneExample === "string") scenes.set(sceneExample, "actual");
      scenes.set(a.name + " 중 겪은 다른 장면이 있다", "actual");
      scenes.set(a.name + " 과정을 새로 시도하거나 개선하고 싶다", "interest");
      for (const e of s.experiences.filter((e) => e.activity_id === a.id))
        scenes.set(e.scene, e.experience_kind);
      node(
        "p",
        "내 경험과 맞는 장면만 고르세요. 다른 활동으로 돌아가거나 앞으로의 관심만 표시할 수 있어요.",
        box,
      );
      for (const [scene, kind] of scenes) {
        const e = s.experiences.find(
          (e) => e.activity_id === a.id && e.scene === scene,
        );
        check(
          box,
          (kind === "actual" ? "실제 경험" : "미래 관심") + " · " + scene,
          !!e && e.selected !== false,
          (on) => {
            if (e) e.selected = on;
            else if (on)
              s.experiences.push({
                experience_id: crypto.randomUUID(),
                activity_id: a.id,
                scene,
                experience_kind: kind,
                evidence_type: "self_report",
              });
          },
        );
      }
    }
  if (s.step === 4 || s.step === 5) {
    for (const e of records()) {
      const a = activeActions().find((a) => a.id === e.activity_id);
      const box = group(p, a.area + " · " + a.name);
      node(
        "p",
        (e.experience_kind === "interest" ? "미래 관심" : "실제 경험") +
          " · " +
          e.scene,
        box,
      );
      for (const k of fields(e)) {
        const label =
          k === "situation" && e.experience_kind === "interest"
            ? "앞으로 어떤 상황에서 시도하고 싶나요?"
            : labels[k];
        if (s.step === 4)
          field(
            box,
            label,
            e[k],
            (v) => (e[k] = v),
            {
              frequency: ["한 번", "매일", "매주"],
              emotion: ["부담", "만족", "특별한 감정 없음"],
              current_method: ["메모", "앱으로 기록", "도움 요청"],
            }[k],
          );
        else node("p", label + " " + (e[k] || "미기입"), box);
      }
    }
    if (s.step === 5) {
      p.prepend(
        Object.assign(document.createElement("p"), {
          textContent:
            [...s.roles, s.other].filter(Boolean).join(" · ") +
            " / " +
            activeAreas().join(" · "),
        }),
      );
      field(
        p,
        "추가하고 싶은 분류 (개인 기록용)",
        s.suggestion,
        (v) => (s.suggestion = v),
      );
      if (s.status === "complete")
        node("p", "검토 완료 · 결과 파일을 내려받으세요.", p);
    }
  }
  controls();
}
function move(delta) {
  s.step += delta;
  render();
  $("heading").focus();
}
$("back").onclick = () => move(-1);
$("forward").onclick = () => {
  if (!valid()) return;
  if (s.step < 5) move(1);
  else {
    s.status = "complete";
    render();
    $("notice").textContent =
      "공감 지도를 확인했습니다. JSON으로 내려받거나 이 기기에 저장하세요.";
  }
};
$("save").onclick = () => {
  try {
    localStorage.setItem(key, JSON.stringify(s));
    $("notice").textContent = "이 브라우저에 저장했습니다.";
  } catch {
    $("notice").textContent =
      "기기 저장에 실패했습니다. JSON 파일로 보관하세요.";
  }
};
$("clear").onclick = () => {
  if (
    confirm(
      "이 브라우저에 저장한 사본을 지울까요? 현재 화면의 내용은 유지됩니다.",
    )
  ) {
    localStorage.removeItem(key);
    $("notice").textContent = "기기 저장본을 지웠습니다.";
  }
};
$("file").onclick = () => {
  const data = {
    project_id: s.project_id,
    schema_version: 1,
    stage: s.stage,
    status: s.status,
    roles: [...s.roles, s.other].filter(Boolean),
    conditions: Object.fromEntries(
      Object.entries(s.conditions).filter(([k]) =>
        s.roles.includes(k.split("/")[0]),
      ),
    ),
    activities: activeAreas(),
    activity_sources: activeAreas().map((area) => ({
      area,
      sources: areaSources(area),
    })),
    actions: activeActions(),
    experiences: records().map((e) => ({
      ...e,
      user_confirmed: s.status === "complete",
    })),
    classification_suggestion: s.suggestion,
    resume_version: 1,
    resume: s,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "BCC_공감지도_" + s.status + "_" + s.project_id + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
// Read legacy result-only downloads and the full, reversible worksheet snapshot.
function readWorksheet(data, local = false) {
  const fail = () => {
    throw Error("지원하지 않는 형식이거나 항목 연결이 손상된 파일입니다.");
  };
  const dict = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const str = (x) => typeof x === "string";
  const list = (x) =>
    Array.isArray(x) &&
    x.every((v) => str(v) && v.trim()) &&
    new Set(x).size === x.length;
  const checkHeader = (x) =>
    dict(x) &&
    x.stage === "empathize" &&
    x.schema_version === 1 &&
    str(x.project_id) &&
    x.project_id.trim() &&
    ["complete", "draft"].includes(x.status);
  if (!checkHeader(data)) fail();
  let state = data,
    legacy = false;
  if (!local && ("resume" in data || "resume_version" in data)) {
    state = data.resume;
    if (
      data.resume_version !== 1 ||
      !checkHeader(state) ||
      state.project_id !== data.project_id ||
      state.status !== data.status
    )
      fail();
  } else if (!local) {
    if (!list(data.roles) || !list(data.activities)) fail();
    const known = data.roles.filter((r) => Object.hasOwn(roles, r));
    state = {
      ...data,
      step: data.status === "complete" ? 5 : 0,
      roles: known,
      other: data.roles.filter((r) => !known.includes(r)).join(" · "),
      custom: data.activities.filter(
        (area) =>
          !common.includes(area) &&
          !known.some((r) => roles[r][2].split(",").includes(area)) &&
          !Object.values(tailored).includes(area),
      ),
      suggestion: data.classification_suggestion ?? "",
    };
    legacy = true;
  }
  if (
    !list(state.roles) ||
    !state.roles.every((r) => Object.hasOwn(roles, r)) ||
    !str(state.other) ||
    !str(state.suggestion) ||
    !list(state.activities) ||
    !list(state.custom) ||
    !dict(state.conditions) ||
    !Object.entries(state.conditions).every(
      ([k, v]) =>
        str(v) &&
        Object.keys(roles).some((r) =>
          roles[r]
            .slice(0, 2)
            .some((spec) => spec && k === r + "/" + spec.split("|")[0]),
        ),
    ) ||
    !Number.isInteger(state.step) ||
    state.step < 0 ||
    state.step > 5 ||
    !Array.isArray(state.actions) ||
    !Array.isArray(state.experiences)
  )
    fail();
  const ids = new Set(),
    expIds = new Set(),
    scenesSeen = new Set();
  const selectedOk = (x) =>
    x.selected === undefined || typeof x.selected === "boolean";
  for (const a of state.actions) {
    if (
      !dict(a) ||
      !str(a.name) ||
      !a.name.trim() ||
      !str(a.area) ||
      !a.area.trim() ||
      a.id !== JSON.stringify([a.area, a.name]) ||
      ids.has(a.id) ||
      !selectedOk(a)
    )
      fail();
    ids.add(a.id);
  }
  for (const e of state.experiences) {
    if (
      !dict(e) ||
      !str(e.experience_id) ||
      !e.experience_id.trim() ||
      expIds.has(e.experience_id) ||
      !str(e.scene) ||
      !e.scene.trim() ||
      !["actual", "interest"].includes(e.experience_kind) ||
      e.evidence_type !== "self_report" ||
      !selectedOk(e) ||
      !Object.keys(labels).every((k) => e[k] === undefined || str(e[k]))
    )
      fail();
    if (!ids.has(e.activity_id)) {
      // Earlier local drafts removed unticked actions while retaining their experience.
      if (!local) fail();
      const pair = JSON.parse(e.activity_id);
      if (
        !list(pair) ||
        pair.length !== 2 ||
        JSON.stringify(pair) !== e.activity_id
      )
        fail();
      state.actions.push({
        area: pair[0],
        name: pair[1],
        id: e.activity_id,
        selected: false,
      });
      ids.add(e.activity_id);
    }
    const sceneKey = JSON.stringify([e.activity_id, e.scene]);
    if (scenesSeen.has(sceneKey)) fail();
    scenesSeen.add(sceneKey);
    expIds.add(e.experience_id);
  }
  const original = s;
  try {
    s = state;
    const missing = [0, 1, 2, 3, 4].find((step) => !valid(step));
    if (state.status === "complete" && missing !== undefined) fail();
    if (legacy && state.status === "draft") state.step = missing ?? 5;
    if (missing !== undefined && state.step > missing) state.step = missing;
  } finally {
    s = original;
  }
  return state;
}
$("import").onchange = async (event) => {
  const input = event.target,
    file = input.files[0];
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024)
      throw Error("8MB 이하의 공감 실습 JSON을 선택하세요.");
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw Error("JSON을 읽을 수 없습니다. 내려받은 원본 파일을 선택하세요.");
    }
    const candidate = readWorksheet(data);
    if (
      (s.roles.length ||
        s.other ||
        s.step ||
        s.activities.length ||
        s.experiences.length) &&
      !confirm(
        "현재 화면을 불러온 실습으로 바꿀까요? 기기 저장본은 저장 버튼을 누를 때까지 유지됩니다.",
      )
    )
      return;
    s = candidate;
    more = true;
    render();
    $("notice").textContent =
      "실습을 불러왔습니다. 이 브라우저에 보관하려면 저장을 누르세요.";
  } catch (err) {
    $("notice").textContent = "불러오기 실패 · " + err.message;
  } finally {
    input.value = "";
  }
};
try {
  const raw = localStorage.getItem(key);
  if (raw) s = readWorksheet(JSON.parse(raw), true);
} catch {
  $("notice").textContent =
    "기기 저장본을 읽을 수 없습니다. 보관한 JSON으로 복원하세요.";
}
render();
