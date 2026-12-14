// 색인 지시자 수집과 상단 상태 판정. CLI·웹·확장 공용이며 의존성이 없다.
// 브라우저 확장은 이 파일의 사본(extension/index-status.mjs)을 읽는다.

// A bot-scoped noindex only applies to that bot. Keep every rule and its source
// so a later "index" cannot conceal an earlier restriction (or vice versa).
const metaScopes = new Set(["robots", "googlebot", "googlebot-news", "googlebot-image", "yeti", "bingbot", "applebot", "duckduckbot", "daum"]);
const valuedRules = new Set(["max-snippet", "max-image-preview", "max-video-preview", "unavailable_after", "ai-training", "ai-grounding"]);

// 지난 unavailable_after 날짜는 제외 지시와 같다. 해석할 수 없는 값은 판정하지 않는다.
export function isExclusion(value, now = Date.now()) {
  if (/^(?:noindex|none)$/.test(value)) return true;
  // 캡처가 줄바꿈까지 받아야 긴 공백 뒤의 줄바꿈에서 되돌아가며 느려지지 않는다.
  const date = /^unavailable_after\s*:\s*([\s\S]+)$/.exec(value)?.[1];
  const time = date ? Date.parse(date.toUpperCase()) : NaN;
  return Number.isFinite(time) && time < now;
}

// 요일이 들어간 날짜(RFC 822·850)는 쉼표에서 잘리지 않게 잇는다.
function directives(text) {
  const parts = [];
  let weekday = false;
  // 직전 조각만 검사해 긴 입력에도 선형 시간으로 처리한다.
  for (const part of text.split(",")) {
    if (weekday) parts[parts.length - 1] += `,${part}`;
    else parts.push(part);
    weekday = !weekday && /unavailable_after\s*:\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*$/i.test(part);
  }
  return parts;
}

const MAX_EVIDENCE = 300;
const MAX_BLOCKS = 50;
const shortened = (text) => (text.length > MAX_EVIDENCE ? `${text.slice(0, MAX_EVIDENCE)}…` : text);

// 근거가 많으면 앞부분만 남긴다. 검색 봇별 첫 근거와 대상 범위를 구분할 수 없는 첫 근거는 항상 남긴다.
function listedBlocks(blocks) {
  if (blocks.length <= MAX_BLOCKS) return blocks;
  const essential = new Map();
  for (const block of blocks) {
    const key = Object.hasOwn(SEARCH_AGENTS, block.scope) ? `${block.scope}\u0000${Boolean(block.ambiguous)}` : block.ambiguous ? "ambiguous" : null;
    if (key && !essential.has(key)) essential.set(key, block);
  }
  const kept = new Set(essential.values());
  for (const block of blocks) {
    if (kept.size >= MAX_BLOCKS) break;
    kept.add(block);
  }
  return blocks.filter((block) => kept.has(block));
}

// mergedHeaders: Fetch API처럼 여러 X-Robots-Tag 줄이 쉼표로 합쳐진 값. 봇 접두어 뒤에 접두어 없이
// 이어지는 지시는 그 봇 전용인지 다음 줄의 공통 지시인지 구분할 수 없어 ambiguous로 표시한다.
export function indexingRules(metaTags, headerLines, { mergedHeaders = false } = {}) {
  const rules = [];
  function collect(scope, text, source, raw, ambiguous = false) {
    const value = text.trim().toLowerCase();
    if (!value) return;
    // Plain directives may also be space-separated. Arguments of valued
    // directives (for example a date) stay together.
    const values = /^[a-z][a-z_-]*(?:\s+[a-z][a-z_-]*)*$/.test(value) ? value.split(/\s+/) : [value];
    for (const directive of values) rules.push({ scope, value: directive, source, raw, ...(ambiguous && { ambiguous }) });
  }
  for (const { name, content } of metaTags) {
    const scope = name?.trim().toLowerCase();
    if (!metaScopes.has(scope) || !content) continue;
    for (const part of directives(content)) collect(scope, part, "meta", content);
  }
  for (const line of headerLines) {
    let scope = "robots";
    for (const part of directives(line)) {
      const prefix = /^\s*([\w*-]+)\s*:\s*(.*)$/.exec(part);
      if (prefix && !valuedRules.has(prefix[1].toLowerCase())) {
        scope = prefix[1].toLowerCase();
        if (scope === "*") scope = "robots";
        collect(scope, prefix[2], "X-Robots-Tag", line);
      } else {
        collect(scope, part, "X-Robots-Tag", line, mergedHeaders && scope !== "robots");
      }
    }
  }
  return rules;
}

export function normalizeIntent(intent) {
  if (intent === true) return "index";
  return intent === "index" || intent === "exclude" ? intent : "unspecified";
}

/**
 * state: blocked(모든 로봇) · partial(특정 봇) · scope-unverified(대상 구분 불가) · open(지시 없음) · unverified(확인 불가)
 * verdict: 색인 목표와 state를 합친 상단 상태
 * bodyComplete: false면 본문 일부만 읽었다. 찾은 지시는 그대로 판정하지만 "지시 없음"은 확정하지 않는다.
 */
export function indexingStatus({ rules, intent = "unspecified", headersObserved = true, httpStatus = null, bodyComplete = true, now = Date.now() }) {
  const goal = normalizeIntent(intent);
  // 같은 원문에서 온 같은 대상·종류의 지시는 근거 하나로 합친다. 지난 날짜가 여러 개여도 한 건이다.
  const seen = new Map();
  const blocks = [];
  for (const { scope, value, source, raw = value, ambiguous } of rules) {
    if (!isExclusion(value, now)) continue;
    const kinds = seen.get(raw) ?? new Set();
    // 대상 범위를 구분할 수 없는 지시는 같은 봇의 확정 지시와 따로 남긴다.
    const kind = `${scope}\u0000${source}\u0000${value.startsWith("unavailable_after") ? "unavailable_after" : value}\u0000${Boolean(ambiguous)}`;
    if (kinds.has(kind)) continue;
    seen.set(raw, kinds.add(kind));
    blocks.push({ scope: shortened(scope), directive: shortened(value), source, raw: shortened(raw), ...(ambiguous && { ambiguous }) });
  }
  const httpError = httpStatus !== null && (httpStatus < 200 || httpStatus >= 300);
  const state = blocks.some((block) => block.scope === "robots") ? "blocked"
    : blocks.some((block) => block.ambiguous) ? "scope-unverified"
      : blocks.length ? "partial"
        : httpError || !headersObserved || !bodyComplete ? "unverified" : "open";
  let verdict;
  if (state === "unverified" || state === "scope-unverified") verdict = state;
  else if (goal === "exclude") verdict = { blocked: "intended-exclusion", partial: "intended-partial", open: "intended-but-open" }[state];
  else if (state === "open") verdict = "open";
  else verdict = goal === "index" ? "unintended-block" : "confirm-block";
  const listed = listedBlocks(blocks);
  return {
    intent: goal, state, verdict, headersObserved, httpStatus, ...(!bodyComplete && { bodyComplete: false }),
    blocks: listed, ...(listed.length < blocks.length && { omitted: blocks.length - listed.length }),
  };
}

const SEARCH_AGENTS = {
  robots: ["Googlebot", "Yeti", "Daum", "Bingbot"], googlebot: ["Googlebot"], "googlebot-news": ["Googlebot"],
  yeti: ["Yeti"], daum: ["Daum"], bingbot: ["Bingbot"],
};

export const isSearchScope = scope => Object.hasOwn(SEARCH_AGENTS, scope);

// 제외를 의도한 페이지를 robots.txt가 막으면 검색로봇이 noindex를 읽지 못할 수 있다.
export function unreadableExclusions(status, decisions) {
  if (status.intent !== "exclude") return [];
  const targets = new Set(status.blocks.flatMap((block) => SEARCH_AGENTS[block.scope] ?? []));
  return [...targets].filter((agent) => decisions.some((entry) => entry.agent === agent && entry.decision === "blocked"));
}

const pick = (locale, ko, en) => (locale === "en" ? en : ko);

export function describeCrawlBlock(agents, locale) {
  return pick(locale, `robots.txt가 ${agents.join(", ")}의 크롤링을 막아 noindex를 읽지 못할 수 있습니다. 제외가 목적이면 크롤링을 허용해 지시를 읽게 하세요.`,
    `robots.txt blocks ${agents.join(", ")}, so the noindex may never be read. Allow crawling so the exclusion directive can be seen.`);
}

export function describeBlock(block, locale) {
  const where = block.source === "meta" ? pick(locale, "robots 메타", "robots meta") : pick(locale, "HTTP X-Robots-Tag 헤더", "HTTP X-Robots-Tag header");
  const target = block.scope === "robots" ? pick(locale, "모든 로봇", "all robots")
    : block.ambiguous ? pick(locale, `${block.scope} 또는 모든 로봇(구분 불가)`, `${block.scope} or all robots (cannot tell)`) : block.scope;
  return pick(locale, `${where} · 대상 ${target} · 지시값 ${block.directive} (원문: ${block.raw})`,
    `${where} · Target ${target} · Directive ${block.directive} (raw: ${block.raw})`);
}

export function describeIndexing(status, locale) {
  const titles = {
    "unintended-block": pick(locale, "색인 차단 — 색인 대상 페이지가 검색에서 제외됩니다", "Indexing blocked — a page meant for search is excluded"),
    "confirm-block": pick(locale, "색인 제외 지시 감지 — 의도한 제외인지 확인하세요", "Exclusion directive found — confirm that it is intended"),
    "intended-exclusion": pick(locale, "의도한 색인 제외 — 모든 로봇에 제외 지시가 있습니다", "Intentionally excluded — an exclusion directive applies to all robots"),
    "intended-partial": pick(locale, "제외 의도와 다름 — 일부 봇에만 제외 지시가 있어 다른 엔진은 색인할 수 있습니다", "Exclusion is incomplete — only some bots are excluded, so other engines may index the page"),
    "intended-but-open": pick(locale, "제외 의도와 다름 — noindex 지시를 찾지 못했습니다", "Intended exclusion is missing — no noindex directive was found"),
    open: pick(locale, "색인 제외 지시 없음", "No exclusion directive found"),
    "scope-unverified": pick(locale, "색인 제외 지시의 대상 범위 미확인 — 합쳐진 X-Robots-Tag 헤더라 특정 봇 전용인지 모든 로봇 대상인지 구분할 수 없습니다", "Exclusion scope is unverified — merged X-Robots-Tag headers do not show whether it applies to one bot or to all"),
    unverified: status.httpStatus !== null && (status.httpStatus < 200 || status.httpStatus >= 300)
      ? pick(locale, `색인 지시 미확인 — 페이지가 HTTP ${status.httpStatus}를 반환했습니다`, `Indexing directives unverified — the page returned HTTP ${status.httpStatus}`)
      : status.bodyComplete === false
        ? pick(locale, "색인 지시 미확인 — 페이지가 잘려 읽은 범위에서는 제외 지시를 찾지 못했습니다", "Indexing directives unverified — the page was truncated and no exclusion directive was found in the part that was read")
        : pick(locale, "색인 지시 일부 미확인 — HTTP 응답 헤더를 관측하지 않았습니다", "Indexing directives partly unverified — HTTP response headers were not observed"),
  };
  // 특정 봇에만 적용되는 지시는 대상 봇을 제목에 밝힌다.
  if (status.state === "partial") {
    const bots = [...new Set(status.blocks.map((block) => block.scope))].join(", ") + (status.omitted ? ", …" : "");
    titles["unintended-block"] = pick(locale, `일부 봇 색인 차단 (${bots}) — 해당 봇은 이 페이지를 색인에서 제외합니다`, `Indexing blocked for some bots (${bots}) — those bots exclude this page`);
    titles["confirm-block"] = pick(locale, `일부 봇 색인 제외 지시 (${bots}) — 의도한 제외인지 확인하세요`, `Exclusion directive for some bots (${bots}) — confirm that it is intended`);
  }
  const notes = [];
  if (status.crawlBlocked?.length) notes.push(describeCrawlBlock(status.crawlBlocked, locale));
  if (status.omitted) notes.push(pick(locale, `색인 제외 근거가 많아 ${status.omitted}건은 목록에서 생략했습니다.`, `${status.omitted} more exclusion directives are not listed.`));
  if (status.intent === "exclude") notes.push(pick(locale, "이 페이지는 검색 제외를 의도한 페이지로 지정했습니다.", "This page is marked as intentionally excluded from search."));
  if (!status.headersObserved) notes.push(pick(locale, "X-Robots-Tag 헤더는 미관측입니다.", "The X-Robots-Tag header was not observed."));
  if (status.bodyComplete === false) notes.push(pick(locale, "본문의 앞부분만 읽어, 읽지 않은 부분의 robots 메타는 확인하지 않았습니다.", "Only the first part of the page was read, so robots meta tags in the rest were not checked."));
  notes.push(pick(locale, "지시자 관측 결과이며 검색엔진의 실제 색인 상태는 각 콘솔에서 확인하세요.", "This reports observed directives. Check actual index status in each engine console."));
  return { title: titles[status.verdict], note: notes.join(" ") };
}
