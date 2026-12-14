// robots.txt 판정 — CLI·웹·확장이 같은 입력에 같은 결과를 내도록 공용 모듈로 작성한다.
// 브라우저 확장은 이 파일의 사본(extension/robots.mjs)을 읽는다. 수정하면 `npm run sync:extension`.

import { pageAccessIssue } from "./page-access.mjs";

// 모든 채널이 점검하는 크롤러. level은 차단했을 때의 지적 수준이며 INFO는 문제로 세지 않는다.
const crawler = (agent, role, level, skill, ko, en, note = "", labels) => ({ agent, role, level, skill, ko, en, note, ...(labels && { labels }) });
export const CRAWLERS = [
  crawler("Googlebot", "search", "FAIL", "google-search", "Google 검색", "Google Search", "Brave Search·Applebot·Yahoo! JAPAN 웹 검색도 Googlebot 규칙에 영향받음"),
  crawler("Yeti", "search", "FAIL", "naver-search", "네이버 검색", "Naver Search"),
  crawler("Daum", "search", "FAIL", "daum-search", "다음 검색", "Daum Search"),
  crawler("Bingbot", "search", "FAIL", "other-search-engines", "Bing 검색", "Bing Search", "DuckDuckGo 일반 결과도 대부분 Bing 기반"),
  crawler("Applebot", "search", "WARN", "other-search-engines", "Apple 검색", "Apple Search", "Safari·Spotlight·Siri"),
  crawler("DuckDuckBot", "search", "WARN", "other-search-engines", "DuckDuckGo 검색", "DuckDuckGo Search"),
  crawler("Baiduspider", "search", "WARN", "other-search-engines", "바이두 검색", "Baidu Search", "중국 바이두 검색(Baiduspider)",
    { ja: "Baidu 検索", es: "Búsqueda de Baidu", zh: "百度搜索" }),
  crawler("360Spider", "search", "WARN", "other-search-engines", "360 검색", "360 Search", "중국 360 검색(360Spider)",
    { ja: "360 検索", es: "Búsqueda 360", zh: "360 搜索" }),
  crawler("YisouSpider", "search", "WARN", "other-search-engines", "선마 검색", "Shenma Search", "중국 선마 모바일 검색(YisouSpider)",
    { ja: "Shenma 検索", es: "Búsqueda de Shenma", zh: "神马搜索" }),
  crawler("YandexBot", "search", "WARN", "other-search-engines", "Yandex 검색", "Yandex Search", "Yandex 검색(동유럽·CIS)",
    { ja: "Yandex 検索", es: "Búsqueda de Yandex", zh: "Yandex 搜索" }),
  crawler("Qwantbot", "search", "WARN", "other-search-engines", "Qwant 검색", "Qwant Search", "유럽 Qwant 프라이버시 검색",
    { ja: "Qwant 検索", es: "Búsqueda de Qwant", zh: "Qwant 搜索" }),
  crawler("OAI-SearchBot", "ai-search", "WARN", "ai-crawlers", "ChatGPT 검색", "ChatGPT Search", "ChatGPT 검색 답변에서 빠짐"),
  crawler("ChatGPT-User", "ai-user", "WARN", "ai-crawlers", "ChatGPT 사용자 요청", "ChatGPT User Requests", "ChatGPT 사용자 요청 열람 불가"),
  crawler("Claude-SearchBot", "ai-search", "WARN", "ai-crawlers", "Claude 검색", "Claude Search", "Claude 검색 품질용 색인에서 빠짐"),
  crawler("Claude-User", "ai-user", "WARN", "ai-crawlers", "Claude 사용자 요청", "Claude User Requests", "Claude 사용자 요청 열람 불가"),
  crawler("PerplexityBot", "ai-search", "WARN", "ai-crawlers", "Perplexity 검색", "Perplexity Search", "Perplexity 검색에서 빠짐"),
  crawler("Perplexity-User", "ai-user", "WARN", "ai-crawlers", "Perplexity 사용자 요청", "Perplexity User Requests", "Perplexity 사용자 요청(대체로 robots 무시)"),
  crawler("Kimi-SearchBot", "ai-search", "WARN", "ai-crawlers", "Kimi 검색", "Kimi Search", "Kimi 검색 결과에서 빠짐",
    { ja: "Kimi 検索", es: "Búsqueda de Kimi", zh: "Kimi 搜索" }),
  crawler("Kimi-User", "ai-user", "WARN", "ai-crawlers", "Kimi 사용자 요청", "Kimi User Requests", "사용자 요청에는 robots.txt 규칙이 직접 적용되지 않을 수 있음",
    { ja: "Kimi ユーザーリクエスト", es: "Solicitudes de usuarios de Kimi", zh: "Kimi 用户请求" }),
  crawler("meta-webindexer", "ai-search", "WARN", "ai-crawlers", "Meta AI 검색", "Meta AI Search", "Meta AI 검색 인용에서 빠짐"),
  crawler("MistralAI-Index", "ai-search", "WARN", "ai-crawlers", "Mistral 검색", "Mistral Search", "Mistral 검색에서 빠짐"),
  crawler("MistralAI-User", "ai-user", "WARN", "ai-crawlers", "Mistral 사용자 요청", "Mistral User Requests", "Mistral 사용자 요청 열람 불가"),
  crawler("Google-Extended", "ai-grounding", "WARN", "ai-crawlers", "Gemini 그라운딩·학습", "Gemini Grounding/Training", "Gemini 앱·Vertex AI의 Google 검색 그라운딩에서 빠짐(Google 검색 자체엔 영향 없음)"),
  crawler("GPTBot", "ai-training", "INFO", "ai-crawlers", "OpenAI 학습", "OpenAI Training", "OpenAI 학습 제외"),
  crawler("ClaudeBot", "ai-training", "INFO", "ai-crawlers", "Anthropic 학습", "Anthropic Training", "Anthropic 학습 제외"),
  crawler("KimiBot", "ai-training", "INFO", "ai-crawlers", "Kimi 학습", "Kimi Training", "Kimi 모델 학습 제외",
    { ja: "Kimi モデルの学習", es: "Entrenamiento de Kimi", zh: "Kimi 模型训练" }),
  crawler("Applebot-Extended", "ai-training", "INFO", "ai-crawlers", "Apple 학습", "Apple Training", "Apple 생성형 모델 학습 제외"),
  crawler("meta-externalagent", "ai-training", "INFO", "ai-crawlers", "Meta 학습", "Meta Training", "Meta 학습 제외"),
  crawler("MistralAI-Training", "ai-training", "INFO", "ai-crawlers", "Mistral 학습", "Mistral Training", "Mistral 학습 제외"),
  crawler("__usage_ai-training", "ai-training", "INFO", "ai-crawlers", "Microsoft AI 학습", "Microsoft AI Training", "Microsoft AI 학습 제외(2027-02-01부터 반영)"),
  crawler("TelegramBot", "social", "WARN", "social-preview", "텔레그램 미리보기", "Telegram Preview", "Telegram 링크 미리보기"),
  crawler("Discordbot", "social", "WARN", "social-preview", "디스코드 임베드", "Discord Embed", "Discord 임베드 미리보기"),
  crawler("facebookexternalhit", "social", "FAIL", "social-preview", "Threads · Meta 공유", "Threads / Meta Share", "Meta 링크 미리보기(카카오톡 kakaotalk-scrap도 facebookexternalhit/1.1 기반)"),
  crawler("Twitterbot", "social", "FAIL", "social-preview", "X (Twitter) 카드", "X / Twitter Card", "X 카드"),
  crawler("Slackbot-LinkExpanding", "social", "WARN", "social-preview", "Slack 링크 미리보기", "Slack Unfurl", "Slack 링크 미리보기"),
  crawler("LinkedInBot", "social", "WARN", "social-preview", "LinkedIn 공유", "LinkedIn Share", "LinkedIn 공유 미리보기"),
  crawler("Linespider", "social", "WARN", "social-preview", "LINE 미리보기", "LINE Preview", "LINE 링크 미리보기·검색(일본·대만·태국)",
    { ja: "LINE プレビュー", es: "Vista previa de LINE", zh: "LINE 链接预览" }),
  crawler("HatenaBookmark", "social", "WARN", "social-preview", "Hatena Bookmark", "Hatena Bookmark", "일본 Hatena Bookmark·블로그 카드 미리보기",
    { ja: "はてなブックマーク", es: "Hatena Bookmark", zh: "Hatena 书签" }),
  crawler("WhatsApp", "social", "WARN", "social-preview", "WhatsApp 미리보기", "WhatsApp Preview", "WhatsApp 링크 미리보기",
    { ja: "WhatsApp プレビュー", es: "Vista previa de WhatsApp", zh: "WhatsApp 链接预览" }),
  crawler("Bluesky Cardyb", "social", "WARN", "social-preview", "Bluesky 카드", "Bluesky Card", "Bluesky 링크 카드 미리보기",
    { ja: "Bluesky カード", es: "Tarjeta de Bluesky", zh: "Bluesky 链接卡片" }),
];

export const CRAWLER_SCOPE_NOTES = {
  en: "Kimi-User fetches pages on request, so robots.txt rules may not apply directly. DeepSeek does not document its crawler name or robots.txt behavior, so this audit cannot assess its access.",
  ko: "Kimi-User는 사용자 요청으로 페이지를 가져오므로 robots.txt 규칙이 직접 적용되지 않을 수 있습니다. DeepSeek은 크롤러 이름과 robots.txt 처리 방식을 공개하지 않아 접근 여부를 판정할 수 없습니다.",
  ja: "Kimi-User はユーザーの依頼でページを取得するため、robots.txt の規則が直接適用されない場合があります。DeepSeek はクローラー名と robots.txt の扱いを公開していないため、アクセスの可否を判定できません。",
  es: "Kimi-User obtiene páginas a petición del usuario, por lo que las reglas de robots.txt podrían no aplicarse directamente. DeepSeek no documenta el nombre de su rastreador ni cómo trata robots.txt, por lo que esta auditoría no puede determinar su acceso.",
  zh: "Kimi-User 根据用户请求获取网页，因此 robots.txt 规则可能不直接适用。DeepSeek 未公开爬虫名称或 robots.txt 处理方式，无法据此判断其访问权限。",
};

// 지정한 용도의 봇 중 차단된 봇과 그 지적 수준. INFO 봇(학습용)은 문제로 세지 않는다.
// privatePage: 색인 대상으로 지정하지 않은 noindex 페이지. User-agent: * 차단은 지적하지 않고 공개 의도 확인 대상으로 따로 돌려준다.
export function blockedCrawlers(evaluated, roles, { privatePage = false } = {}) {
  const blocked = evaluated.filter((bot) => roles.includes(bot.role) && bot.level !== "INFO" && bot.decision === "blocked");
  const counted = privatePage ? blocked.filter((bot) => bot.via !== "*") : blocked;
  return {
    agents: counted.map((bot) => bot.agent), level: counted.some((bot) => bot.level === "FAIL") ? "FAIL" : counted.length ? "WARN" : null,
    privateAgents: blocked.filter((bot) => !counted.includes(bot)).map((bot) => bot.agent),
  };
}

export function describePrivateAccess(agents, locale) {
  return pick(locale, `User-agent: * 규칙으로 차단: ${agents.join(", ")}. 페이지에도 noindex가 있어 공개 의도 확인 필요`,
    `Blocked by the User-agent: * rules: ${agents.join(", ")}. The page also declares noindex. Confirm whether it should be public`);
}

// Google 문서: robots.txt는 500KiB까지 읽고 그 뒤의 내용은 무시한다. 모든 채널이 같은 범위를 판정한다.
export const ROBOTS_BYTES = 500 * 1024;

function limitRobots(text) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= ROBOTS_BYTES) return { text, truncated: false };
  const head = new TextDecoder().decode(bytes.subarray(0, ROBOTS_BYTES));
  // 상한에 걸려 잘린 마지막 줄은 규칙으로 읽지 않는다.
  return { text: head.slice(0, Math.max(head.lastIndexOf("\n"), head.lastIndexOf("\r")) + 1), truncated: true };
}

// "googlebot/1.2", "googlebot*" 같은 표기는 제품 토큰만 비교한다.
// 외부 파일의 긴 줄에도 선형 시간으로 처리하도록 문자열 연산을 쓴다.
function agentToken(value) {
  const token = value.toLowerCase();
  const slash = token.indexOf("/", 1);
  if (slash > 0) return token.slice(0, slash);
  let end = token.length;
  while (end > 1 && token[end - 1] === "*") end--;
  return token.slice(0, end);
}

export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let current = null;
  for (const raw of String(text ?? "").split(/\r\n|\r|\n/)) {
    const comment = raw.indexOf("#");
    const match = (comment < 0 ? raw : raw.slice(0, comment)).trim().match(/^([a-zA-Z-]+)\s*:(.*)$/s);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(agentToken(value));
    } else if ((key === "allow" || key === "disallow") && current) current.rules.push({ type: key, path: value });
    else if (key === "sitemap" && value) sitemaps.push(value);
  }
  return { groups, sitemaps };
}

// RFC 9309: 비 ASCII는 UTF-8 퍼센트 인코딩으로, 인코딩된 비예약 ASCII는 원래 문자로 비교한다.
// %2F 같은 예약 문자는 /와 다르며, 유니코드 경로의 대소문자도 보존한다.
export function normalizeRobotsPath(path) {
  return path.replace(/%[\da-f]{2}|[^\x21-\x7e]/giu, (part) => {
    if (!part.startsWith("%")) return encodeURIComponent(part);
    const char = String.fromCharCode(parseInt(part.slice(1), 16));
    return /[a-zA-Z0-9._~-]/.test(char) ? char : part.toUpperCase();
  });
}

// 규칙은 경로와 쿼리에 적용한다. 프래그먼트는 요청에 포함되지 않는다.
export function robotsPathFor(url) {
  const parsed = new URL(url);
  return parsed.pathname + parsed.search;
}

// 앞에서부터 일치시키고, * 사이의 리터럴은 순서대로 찾는다. 마지막 $는 쿼리를 포함한 URL 끝을 뜻한다.
function matchesRobotsPath(pattern, path) {
  const exact = pattern.endsWith("$");
  const pieces = (exact ? pattern.slice(0, -1) : pattern).split("*");
  const first = pieces.shift();
  if (!path.startsWith(first)) return false;
  if (!pieces.length) return !exact || path.length === first.length;

  const last = exact ? pieces.pop() : "";
  if (!path.endsWith(last)) return false;
  let cursor = first.length;
  for (const piece of pieces) {
    const found = path.indexOf(piece, cursor);
    if (found < 0) return false;
    cursor = found + piece.length;
  }
  return cursor <= path.length - last.length;
}

function matchingGroupName(groups, agent) {
  let best = "";
  for (const group of groups) {
    for (const name of group.agents) {
      if (name !== "*" && name.length > best.length && agent.startsWith(name)) best = name;
    }
  }
  return best;
}

// path는 normalizeRobotsPath를 거친 값이다.
export function decideRobotsPath(groups, agent, path) {
  const name = agent.toLowerCase();
  let groupName = matchingGroupName(groups, name);
  let via = "own";
  if (!groupName && name === "applebot") {
    groupName = matchingGroupName(groups, "googlebot");
    via = "fallback";
  }
  if (!groupName) {
    groupName = "*";
    via = groups.some((g) => g.agents.includes("*")) ? "*" : null;
  }
  let rule = null;
  let bestLength = -1;
  for (const group of groups) {
    if (!group.agents.includes(groupName)) continue;
    for (const candidate of group.rules) {
      if (!candidate.path || !candidate.path.startsWith("/")) continue;
      const pattern = normalizeRobotsPath(candidate.path);
      if (!matchesRobotsPath(pattern, path)) continue;
      const length = pattern.replace(/%[\da-f]{2}/gi, "_").length;
      if (length > bestLength || (length === bestLength && candidate.type === "allow")) {
        bestLength = length;
        rule = candidate;
      }
    }
  }
  return { blocked: rule?.type === "disallow", via, groupName, rule };
}

// read: 2xx 규칙을 읽음 · no-file: 429를 제외한 4xx
// 나머지는 규칙을 읽지 못한 상태다. 이때 봇의 허용 여부는 판정하지 않는다.
export function robotsFetchState({ status = null, errorKind = null } = {}) {
  if (errorKind === "timeout") return "timeout";
  if (errorKind || !status) return "network-error";
  if (status >= 200 && status < 300) return "read";
  if (status === 429) return "rate-limited";
  if (status >= 400 && status < 500) return "no-file";
  if (status >= 500) return "server-error";
  return "redirect";
}

export function readRobots({ url = null, status = null, body = "", contentType = "", error = null, errorKind = null, truncated = false, pageAccess, cfMitigated } = {}) {
  const accessDenied = (pageAccess && (status === 401 || status === 403)) ||
    pageAccessIssue({ cfMitigated });
  const state = accessDenied ? "access-denied" : robotsFetchState({ status, errorKind });
  const limited = state === "read" ? limitRobots(String(body ?? "")) : { text: "", truncated: false };
  const parsed = state === "read" ? parseRobots(limited.text) : { groups: [], sitemaps: [] };
  return {
    fetch: {
      url, status: status || null, state, error: error || null,
      html: state === "read" && /text\/html/i.test(contentType),
      ...(state === "read" && (truncated || limited.truncated) && { truncated: true }),
    },
    ...parsed,
  };
}

// 조회 실패 처리 방식은 문서를 확인한 엔진에만 적용한다. 그 밖의 봇은 RFC 9309를 근거로 표시한다.
const DOCUMENTED_ENGINES = new Map([["googlebot", "google"], ["google-extended", "google"], ["yeti", "naver"]]);

export function robotsEngine(agent) {
  return DOCUMENTED_ENGINES.get(agent.toLowerCase()) ?? "rfc9309";
}

export function evaluateRobots(source, agent, path) {
  const state = source.fetch.state;
  if (state === "read") {
    const { blocked, via, groupName, rule } = decideRobotsPath(source.groups, agent, normalizeRobotsPath(path));
    return {
      decision: blocked ? "blocked" : "allowed", allowed: !blocked,
      basis: rule ? "rule" : "no-matching-rule", via, group: via ? groupName : null,
      rule: rule ? { type: rule.type, path: rule.path } : null, reference: null,
    };
  }
  const missing = state === "no-file";
  return {
    decision: missing ? "allowed" : "unknown", allowed: missing ? true : null,
    basis: missing ? "no-file" : "unread", via: null, group: null, rule: null, reference: robotsEngine(agent),
  };
}

const pick = (locale, ko, en) => (locale === "en" ? en : ko);

export function describeRobotsFetch({ fetch }, locale) {
  const { state, status, error } = fetch;
  const http = status ? `HTTP ${status}` : "";
  switch (state) {
    case "read": return pick(locale, `${http} · 규칙을 읽음`, `${http} · Rules read`) +
      (fetch.truncated ? pick(locale, " · 500KiB를 넘는 부분은 읽지 않음(Google 문서의 상한, 다른 엔진의 상한은 미확인)", " · Content beyond 500 KiB was not read (Google's documented limit; other engines' limits were not verified)") : "");
    case "no-file": return pick(locale, `${http} · robots.txt 파일 없음`, `${http} · No robots.txt file`);
    case "access-denied": return pick(locale, `${http} · 접근 제한으로 robots.txt 규칙 미확인`, `${http} · Access restriction left robots.txt rules unverified`);
    case "rate-limited": return pick(locale, `${http} · 요청량 제한으로 규칙을 읽지 못함`, `${http} · Rate limited; rules were not read`);
    case "server-error": return pick(locale, `${http} · 서버 오류로 규칙을 읽지 못함`, `${http} · Server error; rules were not read`);
    case "timeout": return pick(locale, "응답 시간 초과로 규칙을 읽지 못함", "Timed out; rules were not read");
    case "redirect": return pick(locale, `${http} · 리다이렉트를 끝까지 따라가지 못해 규칙을 읽지 못함`, `${http} · Redirect not resolved; rules were not read`);
    default: return pick(locale, `네트워크 오류로 규칙을 읽지 못함${error ? ` (${error})` : ""}`, `Network error; rules were not read${error ? ` (${error})` : ""}`);
  }
}

// 문서화된 처리 방식(2026-12-01 확인, REFERENCES.md). 이번 점검에서 실제 봇의 접근이나 이전에 저장한 사본은 관측하지 않는다.
export function describeRobotsHandling({ fetch }, engine, locale) {
  const { state, status } = fetch;
  if (state === "read") return "";
  if (state === "access-denied") return pick(locale, "실제 크롤러의 접근 여부는 별도 확인이 필요합니다", "Actual crawler access requires separate verification");
  if (state === "no-file") {
    if (engine === "google") return pick(locale, "Google 문서: 429를 제외한 4xx는 크롤링 제한 규칙이 없는 것으로 처리", "Google documentation: 4xx responses other than 429 are treated as no crawl restrictions");
    if (engine === "naver") return pick(locale, "네이버 문서: 4xx는 모두 허용", "Naver documentation: 4xx allows all crawling");
    return pick(locale, "RFC 9309: 파일을 이용할 수 없으면(4xx) 크롤러가 접근할 수 있음. 이 봇의 개별 문서는 확인하지 않음", "RFC 9309: crawlers may access resources when the file is unavailable (4xx). Bot-specific documentation was not verified");
  }
  const unreachable = ["server-error", "timeout", "network-error"].includes(state);
  if (engine === "google" && (unreachable || state === "rate-limited")) {
    return pick(locale, "Google 문서: 429·5xx·네트워크 오류·타임아웃은 서버 오류로 처리. 처음 12시간은 크롤링을 멈추고 재시도하며, 이후 30일까지 마지막 정상 사본을 사용(사본이 없으면 제한 없음으로 간주)",
      "Google documentation: 429, 5xx, network errors and timeouts are server errors. Crawling pauses for the first 12 hours, then the last good copy is used for up to 30 days (no restrictions are assumed without a copy)");
  }
  if (engine === "naver" && state === "server-error") {
    return pick(locale, "네이버 문서: 5xx는 모두 허용하지 않음(이전에 정상 수집한 규칙이 있으면 일시 사용 가능)", "Naver documentation: 5xx disallows all crawling (previously fetched rules may be used temporarily)");
  }
  if (engine === "rfc9309" && unreachable) {
    return pick(locale, "그 밖의 봇: 개별 문서 미확인. 표준(RFC 9309)은 서버·네트워크 오류를 전체 차단으로 간주", "Other bots: bot-specific documentation not verified. RFC 9309 assumes a full disallow on server or network errors");
  }
  const name = { google: "Google", naver: pick(locale, "네이버", "Naver") }[engine] ?? pick(locale, "그 밖의 봇", "Other bots");
  return pick(locale, `${name}: ${status ? `HTTP ${status}` : "이 오류"} 처리 방식을 따로 설명한 문서를 확인하지 못함`, `${name}: no verified documentation specific to ${status ? `HTTP ${status}` : "this error"}`);
}

export function describeRobotsDecision(result, locale) {
  const verdict = result.decision === "blocked" ? pick(locale, "차단", "Blocked")
    : result.decision === "allowed" ? pick(locale, "허용", "Allowed") : pick(locale, "미확인", "Unverified");
  if (result.basis === "rule") return `${verdict} (User-agent: ${result.group}, ${result.rule.type}: ${result.rule.path})`;
  if (result.basis === "no-matching-rule") return `${verdict} (${pick(locale, "일치하는 규칙 없음", "No matching rule")}${result.group ? `, User-agent: ${result.group}` : ""})`;
  return verdict;
}
