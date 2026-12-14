import { CRAWLERS } from "./robots.mjs";
import { isSearchScope } from "./index-status.mjs";
import { t } from "./locale.mjs";
import { pageAccessIssue } from "./page-access.mjs";

export const CI_RULES = ["noindex", "missing-canonical", "blocked-ai-bots"];
export const CRAWL_SCORE_RULESET = "ci-crawl-rules-v2";
export const CI_SEVERITIES = ["error", "warning"];
const searchBots = new Set(CRAWLERS.filter(({ role }) => role === "ai-search").map(({ agent }) => agent));

export function validateCiRules(rules) {
  if (!Array.isArray(rules) || !rules.length || rules.some(rule => !CI_RULES.includes(rule)) ||
      new Set(rules).size !== rules.length) {
    const supported = CI_RULES.join(", ");
    throw new Error(t(`failOn에는 다음 규칙 ID를 중복 없이 하나 이상 지정하세요. ${supported}`,
      `failOn requires one or more distinct supported rule IDs. Supported rules: ${supported}`));
  }
  return [...rules];
}

export function validateMinScore(value) {
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new Error(t("최소 점수는 0~100 정수여야 합니다.", "Minimum score must be an integer from 0 to 100."));
  }
  return value;
}

export function scoreCiPages(pages, { incomplete = false } = {}) {
  let passed = 0, observed = 0, unavailable = 0;
  for (const { ciRules } of pages) {
    for (const rule of CI_RULES) {
      const status = ciRules?.[rule]?.status;
      if (status === "pass") passed++;
      if (status === "pass" || status === "fail") observed++;
      else if (status !== "skipped") unavailable++;
    }
  }
  const value = observed && !unavailable && !incomplete ? Math.round(100 * passed / observed) : null;
  const local = pages.some(page => page.ciScope === "local-html");
  return { value, ruleset: local ? "ci-local-rules-v1" : "ci-rules-v1", observed, unavailable };
}

const check = (status, reason, values = []) => ({ status, reason, values });

export function checkNoindex(indexing) {
  if (!indexing) return check("unverified", "indexing-evidence-missing");
  if (indexing.intent === "exclude") return check("skipped", "intentionally-excluded");
  if (indexing.intent !== "index") return check("unverified", "indexing-intent-unspecified");
  const blocks = indexing.blocks.filter(({ directive }) => ["noindex", "none"].includes(directive));
  const confirmed = blocks.filter(({ scope, ambiguous }) => !ambiguous && isSearchScope(scope));
  if (confirmed.length) {
    const scopes = [...new Set(confirmed.map(({ scope }) => scope))].sort();
    return check("fail", "indexing-directive", scopes);
  }
  if (blocks.some(({ ambiguous }) => ambiguous) || indexing.omitted || !indexing.headersObserved || indexing.bodyComplete === false) {
    return check("unverified", "indexing-evidence-incomplete");
  }
  return check("pass", "no-indexing-directive");
}

function checkCanonical(indexing, canonical, bodyComplete) {
  if (canonical?.html?.length || canonical?.header?.length) return check("pass", "canonical-declared");
  if (!canonical || !indexing?.headersObserved || !bodyComplete || indexing.bodyComplete === false) {
    return check("unverified", "canonical-evidence-incomplete");
  }
  return check("fail", "canonical-absent");
}

function checkSearchBots(crawlers) {
  const bots = (crawlers ?? []).filter(({ agent }) => searchBots.has(agent));
  const blocked = bots.filter(({ decision }) => decision === "blocked").map(({ agent }) => agent).sort();
  if (blocked.length) return check("fail", "crawler-blocked", blocked);
  if (bots.filter(({ decision }) => decision === "allowed").length !== searchBots.size) {
    return check("unverified", "robots-unverified");
  }
  return check("pass", "no-crawler-block");
}

export function checkCiRules({ indexing, canonical, crawlers, bodyComplete = true, pageAccess }) {
  const issue = pageAccess ?? pageAccessIssue({ httpStatus: indexing?.httpStatus });
  if (issue) {
    const values = issue.httpStatus == null ? [] : [String(issue.httpStatus)];
    return Object.fromEntries(CI_RULES.map(rule => [rule, check("unverified", issue.reason, values)]));
  }
  return {
    noindex: checkNoindex(indexing),
    "missing-canonical": checkCanonical(indexing, canonical, bodyComplete),
    "blocked-ai-bots": checkSearchBots(crawlers),
  };
}

// The checklist uses this function in its standalone browser script.
export function evaluateCiGate(rules, pages, { incomplete = false, auditError = false, minScore, score } = {}) {
  const checks = pages.flatMap(({ target, ciRules }) => rules.map(rule => {
    const evidence = ciRules?.[rule] ?? { status: "unverified", reason: "rule-unobserved", values: [] };
    // The file-only score excludes server rules. An explicit gate must still
    // report that it could not observe the server-side evidence.
    const status = evidence.reason === "local-html-only" ? "unverified" : evidence.status;
    return { rule, target, ...evidence, status };
  }));
  const failed = checks.some(({ status }) => status === "fail");
  const unresolved = checks.some(({ status }) => status === "unverified");
  const scoreStatus = minScore === undefined ? null : score?.value == null ? "unverified" : score.value < minScore ? "fail" : "pass";
  const reason = auditError ? "audit-error" : !pages.length ? "no-pages" : incomplete ? "audit-incomplete" :
    scoreStatus === "fail" ? "below-min-score" : scoreStatus === "unverified" ? "score-unverified" : null;
  const status = auditError ? "unverified" : failed || scoreStatus === "fail" ? "fail" : reason || unresolved ? "unverified" : "pass";
  return { status, rules, checks, ...(reason && { reason }), ...(scoreStatus && { minScore, score, scoreStatus }) };
}

function siteCoverage(site) {
  const { pages, crawl } = site;
  return {
    incomplete: site.truncated || crawl?.truncated,
    auditError: Boolean(site.discoveryErrors?.length || pages.some(page => page.error) || crawl?.errors?.length),
  };
}

// Full audits retain their evidence when a redirect or the crawl visits the same final URL.
export function siteCiPages(site) {
  const audited = site.pages.map(page => ({ ...page, target: page.finalUrl ?? page.target }));
  if (!site.crawl) return audited;
  const byTarget = new Map(audited.map(page => [page.target, page]));
  for (const { url, checks } of site.crawl.readiness ?? []) {
    if (!byTarget.has(url)) byTarget.set(url, { target: url, ciRules: checks, ciScope: "crawl-readiness" });
  }
  return [...byTarget.values()];
}

function siteScore(site, pages, { incomplete, auditError }) {
  const score = scoreCiPages(pages, { incomplete: incomplete || auditError });
  if (site.crawl) score.ruleset = CRAWL_SCORE_RULESET;
  return score;
}

export function scoreCiSite(site) {
  return siteScore(site, siteCiPages(site), siteCoverage(site));
}

export function evaluateSiteCiGate(rules, site, minScore) {
  const pages = siteCiPages(site);
  const coverage = siteCoverage(site);
  return evaluateCiGate(rules, pages, {
    ...coverage, minScore, score: minScore === undefined ? undefined : siteScore(site, pages, coverage),
  });
}

export function applyCiSeverity(gate, findings, severity, auditError = false) {
  const matches = findings.filter(({ level }) => level === "FAIL" || (severity === "warning" && level === "WARN"));
  const status = auditError ? "unverified" : matches.length ? "fail" : gate.status;
  return { ...gate, status, severity, findings: matches };
}

// Also serialized by the live checklist.
export function ciPageFindings(page) {
  const target = page.finalUrl ?? page.target ?? page.url;
  return (page.results ?? page.items ?? []).map(({ level, item, label, detail, checkId }) => ({
    target, level, item: item ?? label, detail, ...(checkId && { checkId }),
  }));
}

// A rule gate fails any selected violation. Severity gates keep the checklist levels:
// missing canonical and AI crawler blocks can be warnings even when the selected rule fails.
export function ciSiteFindings(site) {
  return siteCiPages(site).flatMap(page => {
    if (page.ciScope !== "crawl-readiness") return ciPageFindings(page);
    return CI_RULES.filter(rule => page.ciRules[rule]?.status === "fail").map(rule => {
      const { reason, values } = page.ciRules[rule];
      const fail = rule === "noindex" || (rule === "blocked-ai-bots" &&
        CRAWLERS.some(bot => bot.level === "FAIL" && values.includes(bot.agent)));
      return { target: page.target, item: rule, checkId: rule, detail: [reason, ...values].join(" · "), level: fail ? "FAIL" : "WARN" };
    });
  });
}

export function ciGateSarif(gate) {
  const results = gate.checks.filter(check => check.status === "fail").map(({ rule, target, reason, values }) => ({
    ruleId: rule, level: "error",
    message: { text: [reason, ...values].join(" · ") },
    properties: { target },
  }));
  if (gate.scoreStatus === "fail") {
    results.push({ ruleId: "min-score", level: "error", message: { text: `${gate.score.value} < ${gate.minScore}` } });
  }
  for (const { target, item, detail, level } of gate.findings ?? []) {
    results.push({ ruleId: "severity-" + gate.severity, level: level === "WARN" ? "warning" : "error",
      message: { text: [item, detail].filter(Boolean).join(" · ") }, properties: { target } });
  }
  const ids = [...new Set([...gate.rules, ...(gate.minScore === undefined ? [] : ["min-score"]),
    ...(gate.severity ? ["severity-" + gate.severity] : [])])];
  return {
    version: "2.1.0", $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [{ tool: { driver: { name: "Search Visibility", rules: ids.map(id => ({ id })) } }, results,
      invocations: [{ executionSuccessful: gate.status !== "unverified" }], properties: { gate } }],
  };
}
