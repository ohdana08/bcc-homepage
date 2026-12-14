export const PAGE_ACCESS_COPY = {
  en: {
    scoreUnavailable: "Score unavailable",
    "page-http-error": "The page content could not be verified",
    "page-access-challenge": "An access challenge prevented the page audit",
    "page-content-unavailable": "No page content was available to audit",
    robotsDenied: "Access restriction left robots.txt rules unverified",
    retry: "Check why the audit could not read the page, then audit it again before making content changes.",
  },
  ko: {
    scoreUnavailable: "점수 미산정",
    "page-http-error": "페이지 콘텐츠를 확인할 수 없습니다",
    "page-access-challenge": "접근 확인 화면이 표시되어 페이지를 점검할 수 없습니다",
    "page-content-unavailable": "점검할 수 있는 페이지 콘텐츠가 없습니다",
    robotsDenied: "접근 제한으로 robots.txt 규칙 미확인",
    retry: "콘텐츠를 수정하기 전에 점검 요청이 페이지를 읽지 못한 원인을 확인하고 다시 점검해 줘.",
  },
  ja: {
    scoreUnavailable: "スコア未算出",
    "page-http-error": "ページの内容を確認できませんでした",
    "page-access-challenge": "アクセス確認画面が表示され、ページを診断できませんでした",
    "page-content-unavailable": "診断できるページの内容がありませんでした",
    robotsDenied: "アクセス制限により robots.txt のルールは未確認",
    retry: "内容を修正する前に、ページを取得できなかった原因を確認して再診断してください。",
  },
  es: {
    scoreUnavailable: "Puntuación sin calcular",
    "page-http-error": "No se pudo verificar el contenido de la página",
    "page-access-challenge": "Una comprobación de acceso impidió auditar la página",
    "page-content-unavailable": "No había contenido de la página para auditar",
    robotsDenied: "La restricción de acceso impidió verificar las reglas de robots.txt",
    retry: "Comprueba por qué la auditoría no pudo leer la página y vuelve a auditarla antes de modificar el contenido.",
  },
  zh: {
    scoreUnavailable: "未计算评分",
    "page-http-error": "无法验证网页内容",
    "page-access-challenge": "访问验证页面阻止了网页审查",
    "page-content-unavailable": "没有可审查的网页内容",
    robotsDenied: "访问受限，无法验证 robots.txt 规则",
    retry: "请先确认审查工具无法读取网页的原因，重新审查后再修改内容。",
  },
};

export function pageAccessIssue({ httpStatus = null, cfMitigated, challengeDom, emptyBody } = {}) {
  if (httpStatus != null && (httpStatus < 200 || httpStatus >= 300)) {
    return { reason: "page-http-error", httpStatus };
  }
  if (challengeDom || String(cfMitigated ?? "").trim().toLowerCase() === "challenge") {
    return { reason: "page-access-challenge", httpStatus };
  }
  if (emptyBody || httpStatus === 204 || httpStatus === 205) {
    return { reason: "page-content-unavailable", httpStatus };
  }
  return null;
}

export function describePageAccess(issue, lang) {
  const copy = PAGE_ACCESS_COPY[lang] ?? PAGE_ACCESS_COPY.en;
  const http = issue.httpStatus != null ? `HTTP ${issue.httpStatus} · ` : "";
  return http + (copy[issue.reason] ?? copy["page-http-error"]);
}

export function pageAccessPrompt(url, issue, lang, verifyCmd) {
  const copy = PAGE_ACCESS_COPY[lang] ?? PAGE_ACCESS_COPY.en;
  return [url, describePageAccess(issue, lang), "", copy.retry, verifyCmd].join("\n");
}

// Pages and the extension may see responses from a Worker running an older release.
export function normalizePageAccessReport(report, lang = report.locale) {
  const issue = pageAccessIssue({ httpStatus: report.status ?? report.indexing?.httpStatus });
  if (report.pageAccess || !issue) return report;

  const robotsFetch = report.robots?.fetch;
  const robotsDenied = robotsFetch?.status === 401 || robotsFetch?.status === 403;
  const items = (report.items ?? []).filter(({ category }) => category === "access" || category === "llms" ||
    (category === "crawlers" && !robotsDenied));
  if (robotsDenied) {
    const copy = PAGE_ACCESS_COPY[lang] ?? PAGE_ACCESS_COPY.en;
    items.push({ category: "crawlers", level: "WARN", label: "robots.txt", detail: `HTTP ${robotsFetch.status} · ${copy.robotsDenied}` });
  }
  const counts = { PASS: 0, WARN: 0, FAIL: 0, INFO: 0 };
  for (const item of items) counts[item.level]++;
  const ruleNames = Object.keys(report.ciRules ?? {});
  return {
    ...report,
    status: issue.httpStatus,
    pageAccess: issue,
    score: null,
    counts,
    items,
    ciRules: Object.fromEntries(ruleNames.map(rule => [rule, {
      status: "unverified", reason: issue.reason, values: [String(issue.httpStatus)],
    }])),
    ciScore: report.ciScore && { ...report.ciScore, value: null, observed: 0, unavailable: ruleNames.length },
    indexing: { intent: report.indexing?.intent, state: "unverified", verdict: "unverified", httpStatus: issue.httpStatus, blocks: [] },
    canonical: { html: [], header: [] },
    hreflang: null,
    structuredData: null,
    renderingEvidence: undefined,
    generation: undefined,
    preview: null,
    ...(robotsDenied && {
      robots: { ...report.robots, fetch: { ...robotsFetch, state: "access-denied" }, sitemaps: [] },
      crawlerUnverified: [...(report.crawlerUnverified ?? []), ...(report.crawlerMatrix ?? [])].map(bot => ({
        ...bot, allowed: null, decision: "unknown", basis: "unread", via: null, group: null, rule: null,
      })),
      crawlerMatrix: [],
    }),
  };
}
