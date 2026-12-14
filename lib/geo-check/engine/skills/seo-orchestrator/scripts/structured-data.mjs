// JSON-LD 블록별 문법·타입·필수 속성 판정. CLI·웹·확장 공용이며 의존성이 없다.
// 브라우저 확장은 이 파일의 사본(extension/structured-data.mjs)을 읽는다.

const MAX_TYPES = 50;
const MAX_BLOCKS = 200;
const BLOCK_ORDER = { FAIL: 1, WARN: 2 };

// 블록이 지나치게 많으면 문법 오류, 실패, 주의, 나머지 순으로 상세 결과를 남기고 원래 순서로 보여준다.
function listedBlocks(blocks) {
  if (blocks.length <= MAX_BLOCKS) return blocks;
  const rank = (block) => (block.state === "syntax-error" ? 0 : BLOCK_ORDER[block.level] ?? 3);
  return [...blocks].sort((a, b) => rank(a) - rank(b) || a.index - b.index).slice(0, MAX_BLOCKS).sort((a, b) => a.index - b.index);
}

// 깊게 중첩된 입력에도 중단되지 않도록 재귀 대신 스택을 쓴다. 순서는 @graph 항목, 그다음 감싼 노드다.
function flatten(root) {
  const out = [];
  const stack = [[root, false]];
  while (stack.length) {
    const [node, ready] = stack.pop();
    if (ready) out.push(node);
    else if (Array.isArray(node)) {
      for (let index = node.length - 1; index >= 0; index--) stack.push([node[index], false]);
    } else if (node && typeof node === "object") {
      if (typesOf(node).length) stack.push([node, true]);
      if (node["@graph"]) stack.push([node["@graph"], false]);
    }
  }
  return out;
}

// 참조 대상에서 검사에 쓰는 속성
const REFERENCED = ["@id", "name", "address", "position", "item"];
const isVirtual = (node) => Boolean(node) && typeof node === "object" && typesOf(node).includes("VirtualLocation");

// @id로 참조할 수 있는 노드의 속성을 문서 전체에서 모은다. @id·@type만 있는 객체는 참조이며 정의가 아니다.
function indexById(roots) {
  const merged = new Map();
  const defined = new Set();
  const stack = [...roots];
  while (stack.length) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const child of node) stack.push(child);
    } else if (node && typeof node === "object") {
      const id = node["@id"];
      if (typeof id === "string") {
        merged.set(id, Object.assign(merged.get(id) ?? {}, node));
        if (Object.keys(node).some((key) => key !== "@id" && key !== "@type")) defined.add(id);
      }
      for (const value of Object.values(node)) if (value && typeof value === "object") stack.push(value);
    }
  }
  // 대상의 타입은 참조 횟수와 관계없이 한 번만 확인한다. 온라인 장소는 타입 선언만으로 알 수 있다.
  const ids = new Map();
  for (const [id, node] of merged) {
    const virtual = isVirtual(node);
    if (virtual || defined.has(id)) ids.set(id, { node, virtual });
  }
  return ids;
}

// { "@id": ... } 형태의 참조를 대상 노드의 값으로 읽는다. 대상을 복사하지 않고 필요한 속성만 가져온다.
function resolve(value, ids) {
  const reference = value && typeof value === "object" && typeof value["@id"] === "string";
  const target = reference ? ids.get(value["@id"]) : undefined;
  if (target) {
    const node = Object.fromEntries(REFERENCED.map((key) => [key, Object.hasOwn(value, key) ? value[key] : target.node[key]]));
    return { node, value, target };
  }
  if (reference && Object.keys(value).every((key) => key === "@id" || key === "@type")) return { node: value, value, unresolved: value["@id"] };
  return { node: value, value };
}

// 같은 문자열을 여러 곳에서 참조해도 한 번만 다듬는다.
function trimmer() {
  const known = new Map();
  return (text) => {
    let result = known.get(text);
    if (result === undefined) known.set(text, result = text.trim());
    return result;
  };
}

export const typesOf = (node) => [].concat(node["@type"] || []).filter((type) => typeof type === "string" && type.trim())
  .map((type) => type.replace(/^(?:https?:\/\/schema\.org\/|schema:)/, ""));

// ISO 8601 날짜 또는 일시 전체. 시각과 UTC 오프셋은 범위 안의 값이어야 한다.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3])(?::[0-5]\d(?::[0-5]\d(?:[.,]\d+)?)?)?(?:Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)?)?$/i;

function realDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const day = value.slice(0, 10);
  const midnight = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(midnight) && new Date(midnight).toISOString().slice(0, 10) === day;
}

const isEvent = (types) => types.some((type) => /Event$/.test(type));

// requirement: required(필수) · recommended(권장) · format(값 형식) · advice(작성 지침)
// source: 그 속성을 요구한다고 확인한 문서의 엔진
function checkNode(node, ids, trim) {
  const types = typesOf(node);
  const features = [];
  const checks = [];
  const add = (feature, property, ok, requirement, source, level, code, value) =>
    checks.push({ feature, property, ok, requirement, source, level: ok ? "PASS" : level, code: ok ? "present" : code, ...(value !== undefined && { value }) });
  const reference = (feature, property, id) => add(feature, property, false, "advice", "google", "WARN", "reference", id.slice(0, 200));

  function date(value, field) {
    const property = `Event.${field}`;
    const fail = (level, code) => add("Event", property, false, "format", "google", level, code, typeof value === "string" ? value.slice(0, 200) : undefined);
    if (typeof value !== "string") return fail("FAIL", "date-type");
    if (!realDate(value)) return fail("FAIL", "date-format");
    if (/T00:00(:00)?/i.test(value)) return fail("WARN", "date-midnight");
    if (/T\d{2}/i.test(value) && !/T.*(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(value)) fail("WARN", "date-offset");
  }

  if (isEvent(types)) {
    features.push("Event");
    add("Event", "Event.name", Boolean(node.name), "required", "google", "FAIL", "missing");
    add("Event", "Event.startDate", Boolean(node.startDate), "required", "google", "FAIL", "missing");
    if (node.startDate) date(node.startDate, "startDate");
    if (node.endDate) date(node.endDate, "endDate");
    const locations = [].concat(node.location || []).map((entry) => resolve(entry, ids));
    add("Event", "Event.location", locations.length > 0, "required", "google", "FAIL", "missing");
    // 온라인 장소는 주소 검사에서 제외한다. 나머지 장소는 모두 확인한다.
    const physical = locations.filter(({ value, target }) => !(target?.virtual || isVirtual(value)));
    if (locations.length && !physical.length) add("Event", "Event.location", false, "required", "google", "FAIL", "physical-location");
    const eventName = typeof node.name === "string" ? trim(node.name) : "";
    const compared = new Map();
    const matchesEvent = (name) => {
      if (!compared.has(name)) compared.set(name, trim(name) === eventName);
      return compared.get(name);
    };
    for (const { node: place, unresolved } of physical) {
      if (unresolved) {
        reference("Event", "Event.location", unresolved);
        continue;
      }
      add("Event", "Event.location.name", Boolean(place?.name), "recommended", "google", "WARN", "venue-name");
      add("Event", "Event.location.address", Boolean(place?.address), "required", "google", "FAIL", "address");
      if (eventName && typeof place?.name === "string" && matchesEvent(place.name)) {
        add("Event", "Event.name", false, "advice", "google", "WARN", "name-is-venue");
      }
    }
    add("Event", "Event.eventStatus", Boolean(node.eventStatus), "recommended", "google", "INFO", "event-status");
    add("Event", "Event.image", Boolean(node.image), "recommended", "google", "WARN", "recommended");
  }
  if (types.includes("BreadcrumbList")) {
    features.push("BreadcrumbList");
    const items = [].concat(node.itemListElement || []);
    add("BreadcrumbList", "BreadcrumbList.itemListElement", items.length > 0, "required", "google", "FAIL", "breadcrumb-items");
    if (items.length === 1) add("BreadcrumbList", "BreadcrumbList.itemListElement", false, "required", "google", "WARN", "breadcrumb-count");
    for (const [position, entry] of items.entries()) {
      const { node: item, unresolved } = resolve(entry, ids);
      if (unresolved) {
        reference("BreadcrumbList", "BreadcrumbList.itemListElement", unresolved);
        continue;
      }
      // Google은 position·name·item을 요구한다(마지막 항목의 item은 예외). 네이버는 position이 필수가 아니다.
      add("BreadcrumbList", "BreadcrumbList.position", item?.position !== undefined && item.position !== "", "required", "google", "WARN", "missing");
      if (position < items.length - 1) add("BreadcrumbList", "BreadcrumbList.item", Boolean(item?.item), "required", "google", "WARN", "missing");
      const target = resolve(item?.item, ids);
      const name = item?.name ?? target.node?.name;
      if (!name && target.unresolved) reference("BreadcrumbList", "BreadcrumbList.name", target.unresolved);
      else add("BreadcrumbList", "BreadcrumbList.name", Boolean(name), "required", "naver", "FAIL", "breadcrumb-name");
      if (typeof name === "string" && /^(홈|home|top)$/i.test(trim(name))) {
        add("BreadcrumbList", "BreadcrumbList.name", false, "advice", "naver", "WARN", "breadcrumb-generic", trim(name));
      }
    }
  }
  if ((types.includes("Organization") || types.includes("Person")) && node.sameAs !== undefined) {
    const feature = `${types.includes("Organization") ? "Organization" : "Person"}.sameAs`;
    features.push(feature);
    for (const property of ["name", "url"]) {
      add(feature, `${feature.split(".")[0]}.${property}`, Boolean(node[property]), "required", "naver", "WARN", "channel");
    }
  }
  if (types.includes("WebSite")) {
    features.push("WebSite");
    add("WebSite", "WebSite.name", Boolean(node.name), "required", "google", "WARN", "site-name");
    add("WebSite", "WebSite.url", Boolean(node.url), "required", "google", "WARN", "missing");
  }
  return { types, features, checks };
}

// 블록 판정은 노드 수와 무관한 크기로 요약한다. 같은 속성·사유의 결과는 횟수로 합친다.
function summarize(index, nodes) {
  const checks = new Map();
  const types = new Set();
  const unsupported = new Set();
  for (const node of nodes) {
    for (const type of node.types) {
      types.add(type);
      if (!node.features.length) unsupported.add(type);
    }
    for (const check of node.checks) {
      const key = [check.property, check.code, check.requirement, check.source].join("\u0000");
      const known = checks.get(key);
      if (known) known.count++;
      else checks.set(key, { ...check, count: 1 });
    }
  }
  const list = [...checks.values()];
  const failed = list.filter((check) => !check.ok);
  const state = !nodes.length ? "no-type"
    : !nodes.some((node) => node.features.length) ? "unsupported"
      : failed.some((check) => check.requirement === "required") ? "missing-required"
        : failed.some((check) => check.level !== "INFO") ? "issues" : "checked";
  const level = state === "no-type" ? "WARN" : state === "unsupported" ? "INFO"
    : list.some((check) => check.level === "FAIL") ? "FAIL" : list.some((check) => check.level === "WARN") ? "WARN" : "PASS";
  return {
    index, state, level, nodeCount: nodes.length,
    types: [...types].slice(0, MAX_TYPES), omittedTypes: Math.max(0, types.size - MAX_TYPES),
    unsupported: [...unsupported].slice(0, MAX_TYPES), checks: list,
  };
}

// onFailure(check, node): 통과하지 못한 항목을 노드 단위로 보고할 때 사용한다.
// onBlock(block): 상세 목록에서 생략하는 블록까지 모두 받는다.
export function analyzeJsonLd(rawBlocks, onFailure, onBlock) {
  const parsed = rawBlocks.map((raw) => {
    try {
      return { value: JSON.parse(raw) };
    } catch (error) {
      return { error: String(error.message).slice(0, 120) };
    }
  });
  const ids = indexById(parsed.filter((entry) => !entry.error).map((entry) => entry.value));
  const trim = trimmer();
  let events = 0;
  const types = new Set();
  const blocks = parsed.map((entry, position) => {
    const index = position + 1;
    if (entry.error) return { index, state: "syntax-error", level: "FAIL", error: entry.error, nodeCount: 0, types: [], omittedTypes: 0, unsupported: [], checks: [] };
    const nodes = flatten(entry.value).map((node) => checkNode(node, ids, trim));
    for (const node of nodes) {
      if (isEvent(node.types)) events++;
      for (const type of node.types) types.add(type);
      if (onFailure) for (const check of node.checks) if (!check.ok) onFailure(check, node);
    }
    return summarize(index, nodes);
  });
  if (onBlock) for (const block of blocks) onBlock(block);
  const listed = listedBlocks(blocks);
  const result = { blocks: listed, types: [...types].slice(0, MAX_TYPES), events };
  if (listed.length === blocks.length) return result;
  // 건수와 점수를 생략 전과 같게 계산할 수 있도록 생략한 블록의 수준별 개수를 남긴다.
  const kept = new Set(listed);
  const omittedLevels = {};
  for (const block of blocks) if (!kept.has(block)) omittedLevels[block.level] = (omittedLevels[block.level] ?? 0) + 1;
  return { ...result, omittedBlocks: blocks.length - listed.length, omittedLevels };
}

const pick = (locale, ko, en) => (locale === "en" ? en : ko);

export function describeCheck({ code, value }, locale) {
  const messages = {
    present: ["있음", "Present"],
    missing: ["필수 속성 없음", "Required property missing"],
    recommended: ["권장 속성 없음", "Recommended property missing"],
    "venue-name": ["장소 이름 없음", "Missing venue name"],
    address: ["주소 없음(Google 필수)", "Missing address (required by Google)"],
    "physical-location": ["실제 장소 없음(Google 이벤트는 오프라인 장소 필요)", "No physical location (Google events require one)"],
    reference: [`@id 참조 대상을 찾지 못해 속성 미확인: ${value}`, `Properties unverified: the @id reference was not found: ${value}`],
    "name-is-venue": ["행사명이 장소명과 같음", "Event name matches the venue name"],
    "event-status": ["없음 → Google은 EventScheduled로 간주", "Missing. Google assumes EventScheduled"],
    "date-type": ["문자열이 아님", "Value must be a string"],
    "date-format": [`ISO-8601 아님: ${value}`, `Invalid ISO 8601 value: ${value}`],
    "date-midnight": [`자정(T00:00)으로 채운 값: ${value}. 시간을 모르면 날짜만 쓰기`, `Midnight placeholder (T00:00): ${value}. Use only the date when the time is unknown`],
    "date-offset": [`시간에 UTC 오프셋 없음: ${value} (예: +09:00)`, `Missing UTC offset: ${value} (example: +09:00)`],
    "breadcrumb-items": ["itemListElement 없음", "Missing itemListElement"],
    "breadcrumb-count": ["ListItem이 2개 미만(Google은 2개 이상 요구)", "Fewer than two ListItems (Google requires at least two)"],
    "breadcrumb-name": ["name 없음(네이버 필수)", "Missing name (required by Naver)"],
    "breadcrumb-generic": [`일반어 "${value}" — 네이버는 페이지를 설명하는 이름 권장`, `Generic name "${value}". Naver recommends a name that describes the page`],
    channel: ["네이버 연관채널은 name·url·sameAs 필수", "Naver associated channels require name, url and sameAs"],
    "site-name": ["사이트 이름 없음", "Missing site name"],
  };
  const [ko, en] = messages[code];
  return pick(locale, ko, en);
}

// 블록별 판정과 별도인 페이지 전체 지적. 모든 채널이 같은 수준과 문구를 쓴다.
export function pageFindings(analysis, blockCount, locale) {
  const findings = [];
  if (!blockCount) findings.push({ level: "INFO", item: "JSON-LD", detail: pick(locale, "없음", "Missing") });
  if (analysis.events > 1) findings.push({ level: "WARN", item: pick(locale, "Event 개수", "Event count"), detail: pick(locale, `${analysis.events}개 — Google 이벤트 환경은 한 이벤트에 집중한 상세(리프) 페이지만 지원. 목록 페이지는 ItemList 권장`, `${analysis.events} events. Google's event experience supports pages dedicated to one event. Use ItemList on listing pages`) });
  if (analysis.events) findings.push({ level: "INFO", item: pick(locale, "Event 지역", "Event regions"), detail: pick(locale, "Google 이벤트 검색 환경 제공 지역에 한국 없음(2026-11-04 확인). 네이버 Event 가이드 없음", "Google's event experience excludes South Korea (checked 2026-11-04). Naver has no Event guide") });
  return findings;
}

export function describeOmittedBlocks(count, locale) {
  return pick(locale, `블록이 많아 ${count}개의 상세 결과는 생략했습니다(실패·주의 블록을 먼저 표시)`, `Detailed results for ${count} more blocks are not listed (failing and warning blocks come first)`);
}

export function describeBlockResult(block, locale) {
  if (block.state === "syntax-error") return pick(locale, `JSON 문법 오류: ${block.error}`, `Invalid JSON syntax: ${block.error}`);
  if (block.state === "no-type") return pick(locale, "JSON 문법은 정상이지만 @type을 식별하지 못함 — 구조화 데이터 항목 없음", "Valid JSON, but no @type was identified, so there is no structured data item");
  const more = block.omittedTypes ? pick(locale, ` 외 ${block.omittedTypes}개`, ` and ${block.omittedTypes} more`) : "";
  const parts = [pick(locale, `타입: ${block.types.join(", ")}${more}`, `Types: ${block.types.join(", ")}${more}`)];
  const unique = (list) => [...new Set(list)];
  const failures = unique(block.checks.filter((check) => !check.ok).map((check) => {
    const label = { required: pick(locale, "필수", "required"), recommended: pick(locale, "권장", "recommended"), format: pick(locale, "형식", "format"), advice: pick(locale, "지침", "guidance") }[check.requirement];
    const times = check.count > 1 ? ` ×${check.count}` : "";
    return `${check.property} [${label} · ${check.source === "naver" ? pick(locale, "네이버", "Naver") : "Google"}] ${describeCheck(check, locale)}${times}`;
  }));
  parts.push(...failures);
  const checked = unique(block.checks.filter((check) => check.code !== "reference").map((check) => check.property));
  if (checked.length) {
    parts.push(pick(locale, `검사한 속성: ${checked.join(", ")}`, `Properties checked: ${checked.join(", ")}`));
    if (block.state === "checked") parts.push(pick(locale, "위 속성 범위에서만 확인 — 리치 결과 자격이나 다른 속성은 확인하지 않음", "Only these properties were checked, not rich result eligibility or other properties"));
  }
  if (block.unsupported.length) parts.push(pick(locale, `타입 확인·상세 검사 미지원: ${block.unsupported.join(", ")}`, `Type identified; detailed check not supported: ${block.unsupported.join(", ")}`));
  return parts.join(" · ");
}
