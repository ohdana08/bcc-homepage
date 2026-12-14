import { REPORT_CHECK_HELP } from "./audit-help-report-copy.mjs";
import { TECHNICAL_CHECK_HELP } from "./audit-help-technical-copy.mjs";
import { CRAWLERS } from "./robots.mjs";

export const AUDIT_CHECK_HELP = { ...TECHNICAL_CHECK_HELP, ...REPORT_CHECK_HELP };

export const AUDIT_HELP_COPY = {
  en: { label: "Usage and interpretation", source: "Reference" },
  ko: { label: "사용처와 사용 방법", source: "참고 문서" },
  ja: { label: "利用先と使われ方", source: "参考資料" },
  es: { label: "Uso e interpretación", source: "Referencia" },
  zh: { label: "使用方与使用方式", source: "参考文档" },
};

// Saved audits and older Workers carry a display label but no check ID.
const aliases = {
  access: ["Page content", "페이지 본문", "Scope", "범위", "Localhost / Dev", "Score unavailable", "점수 미산정", "スコア未算出", "Puntuación sin calcular", "未计算评分"],
  "http-status": ["HTTP status", "HTTP 상태", "HTTP 상태 코드", "HTTP status & headers", "HTTP 상태·응답 헤더"],
  https: ["HTTPS"],
  redirects: ["Redirect", "Redirects", "Temporary redirect", "리다이렉트", "임시 리다이렉트(302/307)"],
  "page-size": ["Page size limit", "페이지 크기 한도"],
  compression: ["Compression", "압축"],
  "meta-refresh": ["meta refresh"],
  title: ["<title>", "Page title (<title>)", "페이지 제목 (<title>)", "<title> repetition", "<title> 반복"],
  "meta-description": ["meta description", "description", "Meta description (description)", "메타 설명 (description)"],
  h1: ["<h1>"],
  "html-language": ["<html lang>"],
  indexing: ["Indexing directive", "Indexing exclusion", "색인 지시자", "Indexability (robots / X-Robots-Tag)", "색인 허용 (robots / X-Robots-Tag)", "색인 제외 의도", "Exclusion intent", "robots meta", "X-Robots-Tag", "noindex/none/unavailable_after", "Private access", "비공개 상태"],
  nosnippet: ["nosnippet"],
  "naver-ai": ["nosourceinfo"],
  "bing-ai": ["AI settings", "AI 설정", "ai-grounding", "noarchive/nocache"],
  canonical: ["canonical", "canonical declaration"],
  hreflang: ["hreflang"],
  "robots-txt": ["robots.txt"],
  "crawler-ai-search": ["Search & AI search crawlers", "검색·AI 검색 크롤러"],
  "crawler-social": ["Social & messenger crawlers", "SNS·메신저 크롤러"],
  sitemap: ["Sitemap", "robots.txt Sitemap"],
  "llms-txt": ["/llms.txt"],
  "llms-full-txt": ["/llms-full.txt"],
  "link-check": ["<a href>", "Fragment links", "fragment 링크", "javascript: links", "javascript: 링크"],
  "rendering-evidence": ["Server-rendered HTML body", "서버 HTML 본문"],
  "json-ld": ["JSON-LD"],
  "event-count": ["Event count", "Event 개수"],
  "event-regions": ["Event regions", "Event 지역"],
  "og:title": ["og:title"],
  "og:image": ["og:image", "og:image 응답", "og:image response", "og:image file size", "og:image 용량", "og:image dimensions", "og:image 크기", "og:image aspect ratio", "og:image 비율"],
  "og:url": ["og:url"],
  "og:type": ["og:type"],
  "og:site_name": ["og:site_name"],
  "og:description": ["og:description"],
  "og-position": ["Open Graph position", "og 위치"],
  "twitter:card": ["twitter:card"],
  "twitter:title": ["twitter:title"],
  "twitter:description": ["twitter:description"],
  "twitter:image": ["twitter:image"],
  "theme-color": ["theme-color"],
  viewport: ["viewport"],
  favicon: ["favicon", "파비콘"],
  "apple-touch-icon": ["apple-touch-icon"],
  "apple-app-title": ["apple-mobile-web-app-title"],
  manifest: ["Web Manifest"],
  "site-verification": ["Site Verification Meta", "검색엔진 소유 확인 메타", "Ownership verification", "소유 확인"],
};

export const FINDING_HELP_ALIASES = Object.fromEntries(Object.entries(aliases).flatMap(([key, labels]) =>
  labels.map(label => [label.toLowerCase(), key])).concat(CRAWLERS.map(({ agent, role }) => [
    "robots.txt " + agent.toLowerCase(), "crawler-" + role,
  ])));

export function findingHelpKey(finding) {
  if (Object.hasOwn(AUDIT_CHECK_HELP, finding?.checkId)) return finding.checkId;
  const label = String(finding?.item ?? finding?.label ?? "").trim().toLowerCase();
  if (label === "ownership verification" || label === "소유 확인") {
    if (finding.channel === "Google") return "google-site-verification";
    if (finding.channel === "Naver" || finding.channel === "네이버") return "naver-site-verification";
    if (finding.channel === "Bing") return "msvalidate.01";
    if (finding.channel === "Baidu") return "baidu-site-verification";
    if (finding.channel === "Yandex") return "yandex-verification";
  }
  if (Object.hasOwn(FINDING_HELP_ALIASES, label)) return FINDING_HELP_ALIASES[label];
  if (Object.hasOwn(AUDIT_CHECK_HELP, label)) return label;
  if (label.startsWith("hreflang")) return "hreflang";
  if (label.startsWith("json-ld") || finding?.skill === "structured-data" || finding?.category === "structuredData") return "json-ld";
  if (label.startsWith("robots.txt ")) return "robots-txt";
  if (label.startsWith("canonical")) return "canonical";
  if (label.startsWith("og:image")) return "og:image";
  if (finding?.category === "indexing") return "indexing";
  if (finding?.category === "crawlers") return "robots-txt";
  if (finding?.category === "access") return "access";
  return "general";
}

export function auditHelp(key, lang = "en") {
  const help = Object.hasOwn(AUDIT_CHECK_HELP, key) ? AUDIT_CHECK_HELP[key] : AUDIT_CHECK_HELP.general;
  return {
    text: Object.hasOwn(AUDIT_HELP_COPY, lang) ? help[lang] : help.en,
    ...(help.source && { source: help.source }),
  };
}

export function auditHelpMap(findings, lang = "en") {
  return Object.fromEntries([...new Set(findings.map(findingHelpKey))].map(key => [key, auditHelp(key, lang)]));
}

// The web checklist embeds this function and its data into the served HTML.
export function renderAuditHelp(key, lang, escapeHtml, label) {
  const copy = Object.hasOwn(AUDIT_HELP_COPY, lang) ? AUDIT_HELP_COPY[lang] : AUDIT_HELP_COPY.en;
  const { text, source } = auditHelp(key, lang);
  const accessibleLabel = label ? copy.label + " · " + label : copy.label;
  return `<details class="audit-help" data-check-help="${escapeHtml(key)}"><summary aria-label="${escapeHtml(accessibleLabel)}" title="${escapeHtml(text)}">?</summary><div class="audit-help-body"><p>${escapeHtml(text)}</p>${source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.source)}</a>` : ""}</div></details>`;
}
