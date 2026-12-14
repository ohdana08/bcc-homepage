import { canonicalDeclarations, checkCanonical, parseHtml } from "../skills/seo-orchestrator/scripts/html.mjs";
import { auditHelpMap, findingHelpKey } from "../skills/seo-orchestrator/scripts/audit-help.mjs";
import { CI_SEVERITIES, applyCiSeverity, checkCiRules, ciGateSarif, ciPageFindings, evaluateCiGate, scoreCiPages, validateCiRules, validateMinScore } from "../skills/seo-orchestrator/scripts/ci-gate.mjs";
import { generateGeoAssets, pageEvidenceFromHtml } from "../skills/seo-orchestrator/scripts/generate-assets.mjs";
import { analyzeHreflang, describeHreflang, keptDeclarations, pageDeclarations, sourceName, summarizeDeclarations } from "../skills/seo-orchestrator/scripts/hreflang.mjs";
import { describeBlock, describeCrawlBlock, describeIndexing, indexingRules, indexingStatus, isExclusion, unreadableExclusions } from "../skills/seo-orchestrator/scripts/index-status.mjs";
import { comparableUrl, parseLinkHeader } from "../skills/seo-orchestrator/scripts/link-header.mjs";
import { llmsContentFinding, llmsHttpFinding } from "../skills/seo-orchestrator/scripts/llms-status.mjs";
import { currentLocale, t, withLocale } from "../skills/seo-orchestrator/scripts/locale.mjs";
import { describePageAccess, pageAccessIssue } from "../skills/seo-orchestrator/scripts/page-access.mjs";
import {
  blockedCrawlers, CRAWLERS, CRAWLER_SCOPE_NOTES, describePrivateAccess, describeRobotsFetch, describeRobotsHandling, evaluateRobots, readRobots, robotsEngine, robotsPathFor, ROBOTS_BYTES,
} from "../skills/seo-orchestrator/scripts/robots.mjs";
import { analyzeJsonLd, describeBlockResult, describeOmittedBlocks, pageFindings } from "../skills/seo-orchestrator/scripts/structured-data.mjs";
import { renderingEvidence } from "../skills/seo-orchestrator/scripts/rendering-evidence.mjs";
import { extractSocialPreview } from "../skills/seo-orchestrator/scripts/social-preview.mjs";
import { detectFramework } from "../skills/seo-orchestrator/scripts/framework-detect.mjs";

const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_TEXT_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 8000;
const USER_AGENT = "SearchVisibilityBot/1.1 (+https://github.com/shaul1991/search-visibility)";

// 상한에서 잘린 본문 끝에 붙이는 표식. 표식이 섞인 요소는 닫히기 전에 잘린 것이다.
const CUT_MARK = "\uE000sv-cut\uE000";
// 선언이 없다는 이유로 만든 hreflang 지적. 일부만 읽은 페이지에서는 확정할 수 없다.
const HREFLANG_ABSENCE = new Set(["missing-self", "x-default"]);

function isPrivateIpv4(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(rawHost) {
  const host = rawHost.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host.includes(":")) return false;
  if (host === "::" || host === "::1") return true;
  if (host.startsWith("fc") || host.startsWith("fd")) return true;
  if (host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb")) return true;
  if (host.startsWith("::ffff:")) {
    const mapped = host.slice(7);
    if (isPrivateIpv4(mapped)) return true;
  }
  return false;
}

export function validatePublicUrl(input) {
  let raw = String(input || "").trim();
  if (!raw) throw new Error("URL is required");
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid URL format");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http and https URLs are supported");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Credentials in URL are not allowed");
  }
  // "localhost."처럼 끝에 점을 붙인 이름도 같은 호스트다.
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    !host.includes(".") ||
    isPrivateIpv4(host) ||
    isPrivateIpv6(host)
  ) {
    throw new Error("Private, local, or non-public hosts are blocked");
  }
  parsed.hash = "";
  return parsed;
}

async function readTextLimited(response, maxBytes) {
  if (!response.body) return { text: "", bytes: 0, truncated: false };
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  let truncated = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        const keep = value.byteLength - (total - maxBytes);
        if (keep > 0) chunks.push(value.subarray(0, keep));
        total = maxBytes;
        truncated = true;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(combined);
  return { text, bytes: total, truncated };
}

async function fetchSafe(urlString, { maxBytes = MAX_HTML_BYTES, fetchImpl = fetch, skipErrorBody = false, shouldReadBody,
  keepUnreadableBody = false } = {}) {
  let current = validatePublicUrl(urlString);
  const chain = [];
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    // 제한 시간은 응답 헤더뿐 아니라 본문을 읽는 동안에도 적용한다.
    try {
      const res = await fetchImpl(current.href, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain,text/markdown;q=0.9,*/*;q=0.8",
        },
      });
      chain.push({ url: current.href, status: res.status });
      // Location이 없는 3xx는 CLI처럼 그 응답을 결과로 돌려준다.
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (location) {
        if (hop === MAX_REDIRECTS) {
          throw new Error(`Too many redirects (>${MAX_REDIRECTS})`);
        }
        const next = new URL(location, current);
        current = validatePublicUrl(next.href);
        continue;
      }
      const headers = {};
      for (const [k, v] of res.headers.entries()) headers[k.toLowerCase()] = v;
      const metadata = { url: current.href, status: res.status, headers, chain };
      if ((skipErrorBody && pageAccessIssue({ httpStatus: res.status, cfMitigated: headers["cf-mitigated"] })) ||
        shouldReadBody?.(metadata) === false) {
        res.body?.cancel().catch(() => {});
        return { ...metadata, body: "", bytes: 0, truncated: false };
      }
      try {
        const { text, bytes, truncated } = await readTextLimited(res, maxBytes);
        return { ...metadata, body: text, bytes, truncated };
      } catch (error) {
        if (!keepUnreadableBody) throw error;
        return { ...metadata, reason: "body-unavailable" };
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Redirect ended without response");
}

async function fetchRobots(origin, fetchImpl, pageAccess) {
  const url = `${origin}/robots.txt`;
  try {
    // 공용 상한보다 조금 더 읽어, 잘린 마지막 줄을 버리는 처리를 공용 모듈에 맡긴다.
    const res = await fetchSafe(url, { maxBytes: ROBOTS_BYTES + 1024, fetchImpl, skipErrorBody: true });
    return readRobots({ url, status: res.status, body: res.body, contentType: res.headers["content-type"] || "",
      truncated: res.truncated, pageAccess, cfMitigated: res.headers["cf-mitigated"] });
  } catch (error) {
    const timeout = error?.name === "AbortError" || error?.name === "TimeoutError";
    return readRobots({ url, error: String(error?.message || error).slice(0, 120), errorKind: timeout ? "timeout" : "network" });
  }
}

function inspectLlms(path, response) {
  const file = { path, status: response?.status ?? null, redirected: (response?.chain.length ?? 0) > 1 };
  const locale = currentLocale();
  const contentType = response?.headers["content-type"]?.toLowerCase() ?? "";
  const finding = llmsHttpFinding(file, locale) ?? llmsContentFinding({ ...file, contentType, body: response.body,
    cfMitigated: response.headers["cf-mitigated"], reason: response.reason }, locale);
  if (finding) return { ...file, present: false, level: finding.level, detail: finding.detail, ...(finding.reason && { reason: finding.reason }) };
  const hasHeading = /^#\s+\S+/m.test(response.body);
  const linkCount = (response.body.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || []).length;
  return {
    ...file,
    present: true,
    bytes: response.bytes,
    contentType: contentType || "text/plain",
    hasHeading,
    linkCount,
    level: hasHeading ? "PASS" : "WARN",
    detail: hasHeading
      ? t(
          `HTTP ${file.status} · ${response.bytes} B · Markdown 제목 확인 · 링크 ${linkCount}개`,
          `HTTP ${file.status} · ${response.bytes} B · Markdown heading found · ${linkCount} links`
        )
      : t(
          `HTTP ${file.status} · ${response.bytes} B · 최상위 # 제목이 없습니다`,
          `HTTP ${file.status} · ${response.bytes} B · Missing top-level # heading`
        ),
  };
}

// 잘린 본문에서는 닫히지 않은 채 끝난 제목·<h1>·JSON-LD를 읽지 않은 것으로 본다.
function parsePage(body, truncated) {
  if (!truncated) return { page: parseHtml(body), cutJsonLd: false };
  const page = parseHtml(body + CUT_MARK);
  const whole = (text) => !text?.includes(CUT_MARK);
  const jsonLd = page.jsonLd.filter(whole);
  return {
    page: { ...page, title: whole(page.title) ? page.title : null, h1: page.h1.filter(whole), jsonLd },
    cutJsonLd: jsonLd.length < page.jsonLd.length,
  };
}

function reportRobots(robots, evaluated, robotsPath, locale, pushItem, { privatePage, pageAccess }) {
  const handling = [...new Set(["Googlebot", "Yeti", "Bingbot"].map((agent) => describeRobotsHandling(robots, robotsEngine(agent), locale)))].filter(Boolean).join(" · ");
  const state = robots.fetch.state;
  const inspected = t(`검사 경로 ${robotsPath}`, `Inspected path ${robotsPath}`);
  if (state === "read") {
    const detail = `${describeRobotsFetch(robots, locale)} · ${t(`규칙 그룹 ${robots.groups.length}개`, `${robots.groups.length} rule groups`)} · ${inspected}`;
    pushItem("crawlers", robots.fetch.html ? "WARN" : "PASS", "robots.txt",
      robots.fetch.html ? `${detail} · ${t("HTML로 응답함. text/plain 권장", "Returned HTML. Use text/plain")}` : detail);
    if (robots.sitemaps.length > 0) {
      pushItem("crawlers", "PASS", "Sitemap", robots.sitemaps.join(", "));
    } else {
      pushItem("crawlers", "WARN", "Sitemap", t("robots.txt에 Sitemap 선언이 없습니다", "No Sitemap directive in robots.txt"));
    }
  } else if (state === "no-file") {
    pushItem("crawlers", "INFO", "robots.txt", `${describeRobotsFetch(robots, locale)} · ${inspected} · ${handling}`);
  } else {
    pushItem("crawlers", state === "server-error" ? "FAIL" : "WARN", "robots.txt",
      `${describeRobotsFetch(robots, locale)} · ${inspected} · ${t("봇의 허용·차단 여부 미확인. 이전 캐시와 실제 봇의 접근은 미관측", "Bot access is unverified. Cached copies and actual bot access were not observed")} · ${handling}`);
  }

  const botAccess = (roles, label, allowedText) => {
    const blocked = blockedCrawlers(evaluated, roles, { privatePage });
    if (blocked.level) {
      return [blocked.level, label, t(`차단된 봇: ${blocked.agents.join(", ")} (${inspected})`, `Blocked bots: ${blocked.agents.join(", ")} (${inspected})`)];
    }
    if (blocked.privateAgents.length) return ["INFO", label, `${describePrivateAccess(blocked.privateAgents, locale)} (${inspected})`];
    if (evaluated.some((b) => roles.includes(b.role) && b.decision === "unknown")) {
      return ["INFO", label, t("미확인 — robots.txt 규칙을 읽지 못해 허용 여부를 판정하지 않았습니다", "Unverified — robots.txt rules were not read, so access was not judged")];
    }
    if (pageAccess) return ["INFO", label, t("robots.txt에서 차단 규칙을 찾지 못했습니다. 봇의 실제 접근 여부는 미확인입니다", "No robots.txt blocking rule was found. Actual bot access is unverified")];
    return ["PASS", label, state === "no-file" ? `${allowedText} · ${t("robots.txt가 없어 제한 규칙 없음", "No restriction rules because robots.txt is missing")} (HTTP ${robots.fetch.status})` : allowedText];
  };
  pushItem("crawlers", ...botAccess(["search", "ai-search", "ai-user", "ai-grounding"], t("검색·AI 검색 크롤러", "Search & AI search crawlers"),
    t("점검한 검색·AI 검색·AI 사용자 요청·AI 그라운딩 봇이 모두 허용되어 있습니다", "Checked search, AI search, AI user-request and AI grounding bots are allowed")));
  return botAccess;
}

export async function runWebAudit(inputUrl, { lang = "ko", intent = "index", failOn, minScore, severity, sarif, generation, fetchImpl = fetch } = {}) {
  const locale = lang === "en" ? "en" : "ko";
  const goal = intent === "exclude" ? "exclude" : "index";
  return withLocale(locale, async () => {
    const selectedRules = failOn === undefined ? [] : validateCiRules(failOn);
    if (severity !== undefined) {
      if (!CI_SEVERITIES.includes(severity)) throw new Error(t("잘못된 심각도입니다.", "Invalid CI severity."));
      minScore ??= 80;
    }
    if (minScore !== undefined) validateMinScore(minScore);
    if (sarif && !selectedRules.length && minScore === undefined) throw new Error(t("SARIF에는 CI 게이트가 필요합니다.", "SARIF requires a CI gate."));
    const startUrl = validatePublicUrl(inputUrl);
    const pageRes = await fetchSafe(startUrl.href, { maxBytes: MAX_HTML_BYTES, fetchImpl, skipErrorBody: true });
    const finalUrl = new URL(pageRes.url);
    const origin = finalUrl.origin;
    const pageAccess = pageAccessIssue({ httpStatus: pageRes.status, cfMitigated: pageRes.headers["cf-mitigated"],
      emptyBody: !pageRes.body.trim() });

    const fetchLlms = path => fetchSafe(`${origin}${path}`, {
      maxBytes: MAX_TEXT_BYTES, fetchImpl, skipErrorBody: true, keepUnreadableBody: true,
      shouldReadBody: ({ status, headers }) => !llmsContentFinding({ status, contentType: headers["content-type"] }, locale),
    }).catch(() => null);
    const [robots, llmsRes, llmsFullRes] = await Promise.all([
      fetchRobots(origin, fetchImpl, pageAccess),
      fetchLlms("/llms.txt"),
      fetchLlms("/llms-full.txt"),
    ]);

    const items = [];
    const pushItem = (category, level, label, detail) => {
      const item = { category, level, label, detail };
      items.push({ ...item, checkId: findingHelpKey(item) });
    };
    const llms = [inspectLlms("/llms.txt", llmsRes), inspectLlms("/llms-full.txt", llmsFullRes)];
    const pushLlmsFindings = () => {
      for (const entry of llms) pushItem("llms", entry.level, entry.path, entry.detail);
    };
    const robotsPath = robotsPathFor(finalUrl.href);
    const evaluated = CRAWLERS.map((bot) => ({
      agent: bot.agent,
      role: bot.role,
      level: bot.level,
      label: locale === "ko" ? bot.ko : bot.en,
      ...(bot.labels && { labels: bot.labels }),
      ...evaluateRobots(robots, bot.agent, robotsPath),
    }));

    const truncated = pageRes.truncated;
    const cutDetail = t("미확인(페이지 잘림): 읽은 범위에서는 찾지 못했습니다", "Unverified, page truncated: not found in the part that was read");
    // 없다는 것이 근거인 결과. 잘린 페이지에서는 읽지 않은 부분에 있을 수 있어 판정하지 않는다.
    const pushAbsent = (category, level, label, detail) => pushItem(category, truncated ? "INFO" : level, label, truncated ? cutDetail : detail);
    // 값이 있으면 PASS, 없으면 지정한 수준으로 보고한다.
    const pushTag = (category, label, value, level, detail) => (value ? pushItem(category, "PASS", label, value) : pushAbsent(category, level, label, detail));

    // 1. Access & Redirects
    if (!pageAccess) {
      pushItem("access", "PASS", t("HTTP 상태 코드", "HTTP status"), `HTTP ${pageRes.status}`);
    } else {
      const level = pageRes.status >= 300 && pageRes.status < 400 ? "WARN" : "FAIL";
      pushItem("access", level, t("HTTP 상태 코드", "HTTP status"), describePageAccess(pageAccess, locale));
    }

    if (finalUrl.protocol === "https:") {
      pushItem("access", "PASS", "HTTPS", t("HTTPS로 정상 제공됩니다", "Served over HTTPS"));
    } else {
      pushItem("access", "WARN", "HTTPS", t("HTTP로 제공됩니다. HTTPS 적용을 권장합니다", "Served over HTTP; HTTPS is recommended"));
    }

    const hops = Math.max(0, pageRes.chain.length - 1);
    if (hops === 0 && pageRes.status >= 300 && pageRes.status < 400) {
      pushItem("access", "INFO", t("리다이렉트", "Redirects"), t(`HTTP ${pageRes.status} 응답에 Location 헤더가 없어 이동할 주소를 확인하지 못했습니다`, `HTTP ${pageRes.status} has no Location header, so no redirect target was found`));
    } else if (hops === 0) {
      pushItem("access", "PASS", t("리다이렉트", "Redirects"), t("리다이렉트 없음", "No redirects"));
    } else if (hops === 1) {
      pushItem("access", "INFO", t("리다이렉트", "Redirects"), t(`1회 리다이렉트 → ${finalUrl.href}`, `1 redirect → ${finalUrl.href}`));
    } else {
      pushItem("access", "WARN", t("리다이렉트", "Redirects"), t(`${hops}홉 리다이렉트 체인 감지 → ${finalUrl.href}`, `${hops}-hop redirect chain → ${finalUrl.href}`));
    }

    function finishAudit({ indexing, canonical, hreflang, structuredData, preview, framework, rendering, draftPage }) {
      const counts = { PASS: 0, WARN: 0, FAIL: 0, INFO: 0 };
      for (const item of items) counts[item.level]++;
      // 목록에서 생략한 JSON-LD 블록과 색인 지시도 건수와 점수에 포함한다.
      for (const [level, count] of Object.entries(structuredData?.omittedLevels ?? {})) counts[level] += count;
      if (indexing.omitted) counts[goal === "exclude" ? "INFO" : "FAIL"] += indexing.omitted;
      const total = counts.PASS + counts.WARN + counts.FAIL;
      const score = pageAccess ? null : Math.round(((counts.PASS + counts.WARN * 0.5) / total) * 100);
      const ciRules = checkCiRules({ indexing, canonical, crawlers: evaluated, bodyComplete: !truncated, pageAccess });
      const ciPages = [{ target: finalUrl.href, ciRules }];
      const ciScore = scoreCiPages(ciPages);
      let ciGate = selectedRules.length || minScore !== undefined
        ? evaluateCiGate(selectedRules, ciPages, { minScore, score: ciScore }) : undefined;
      if (severity) ciGate = applyCiSeverity(ciGate, ciPageFindings({ finalUrl: finalUrl.href, items }), severity);
      const drafts = generation && generateGeoAssets({ ...generation, robots, pages: draftPage ? [draftPage] : [] });
      const indexingText = pageAccess ? { title: describePageAccess(pageAccess, locale), notes: [] } : describeIndexing(indexing, locale);
      return {
        locale,
        checkedAt: new Date().toISOString(),
        inputUrl: startUrl.href,
        finalUrl: finalUrl.href,
        host: finalUrl.host,
        status: pageRes.status,
        ...(pageAccess && { pageAccess }),
        truncated,
        counts,
        score,
        items,
        checkHelp: auditHelpMap([...items, ...[
          "checklist-score", "http-status", "ci-score", "ci-gate", "ci-severity", "pass", "warn", "fail", "info", "unverified",
          ...Object.keys(ciRules), ...new Set(evaluated.map(bot => `crawler-${bot.role}`)),
        ].map(checkId => ({ checkId }))], locale),
        ciRules,
        ciScore,
        ...(rendering && { renderingEvidence: rendering }),
        ...(ciGate && { ciGate }),
        ...(sarif && { sarif: ciGateSarif(ciGate) }),
        ...(drafts && { generation: drafts }),
        indexing: { ...indexing, ...indexingText, evidence: [...indexing.blocks.map((block) => describeBlock(block, locale)), ...(indexing.omitted ? [`… +${indexing.omitted}`] : [])] },
        robots: { path: robotsPath, fetch: robots.fetch, sitemaps: robots.sitemaps, scopeNote: CRAWLER_SCOPE_NOTES[locale] },
        crawlerMatrix: evaluated.filter((b) => b.decision !== "unknown"),
        crawlerUnverified: evaluated.filter((b) => b.decision === "unknown"),
        canonical,
        hreflang,
        structuredData,
        llms,
        preview,
        ...(framework && { framework }),
      };
    }

    if (pageAccess) {
      reportRobots(robots, evaluated, robotsPath, locale, pushItem, { pageAccess });
      pushLlmsFindings();
      return finishAudit({
        indexing: indexingStatus({ rules: [], intent: goal, httpStatus: pageRes.status, headersObserved: false, bodyComplete: false }),
        canonical: { html: [], header: [] },
        hreflang: { ...keptDeclarations([]), findings: [], sourcesRead: [], sitemapRead: false },
        structuredData: null,
        preview: null,
      });
    }

    if (truncated) {
      const limit = MAX_HTML_BYTES / 1024 / 1024;
      pushItem("access", "WARN", t("페이지 크기 한도", "Page size limit"), t(
        `HTML이 점검 한도 ${limit} MiB를 넘어 앞부분만 읽었습니다. 읽은 범위에서 찾지 못한 항목은 미확인으로 표시합니다`,
        `The HTML exceeds the ${limit} MiB audit limit, so only the first part was read. Items not found in that part are reported as unverified`));
    }

    // Parse HTML
    const { page, cutJsonLd } = parsePage(pageRes.body || "", truncated);

    // 2. Indexing & Core SEO
    if (page.title && page.title.trim()) {
      const len = page.title.trim().length;
      const lvl = len >= 10 && len <= 70 ? "PASS" : "WARN";
      pushItem("indexing", lvl, t("페이지 제목 (<title>)", "Page title (<title>)"), `${page.title.trim()} (${len}${t("자", " chars")})`);
    } else {
      pushAbsent("indexing", "FAIL", t("페이지 제목 (<title>)", "Page title (<title>)"), t("<title> 태그가 비어 있습니다", "Missing <title> tag"));
    }

    const desc = page.meta.description?.trim();
    if (desc) {
      pushItem("indexing", "PASS", t("메타 설명 (description)", "Meta description"), `${desc.slice(0, 120)}${desc.length > 120 ? "…" : ""} (${desc.length}${t("자", " chars")})`);
    } else {
      pushAbsent("indexing", "WARN", t("메타 설명 (description)", "Meta description"), t("meta description이 없습니다", "Missing meta description"));
    }

    if (page.h1.length === 1 && page.h1[0]) {
      pushItem("indexing", "PASS", "<h1>", page.h1[0].slice(0, 100));
    } else if (page.h1.length === 0) {
      pushAbsent("indexing", "WARN", "<h1>", t("<h1> 제목이 없습니다", "No <h1> heading found"));
    } else {
      pushItem("indexing", "INFO", "<h1>", t(`<h1>이 ${page.h1.length}개 있습니다`, `${page.h1.length} <h1> headings found`));
    }

    // Fetch API는 반복된 헤더를 쉼표로 합친다. 판정 근거에 원문을 함께 남긴다.
    const xRobots = pageRes.headers["x-robots-tag"] ? [pageRes.headers["x-robots-tag"]] : [];
    const rules = indexingRules(page.metaTags, xRobots, { mergedHeaders: true });
    const indexing = indexingStatus({ rules, intent: goal, headersObserved: true, httpStatus: pageRes.status, bodyComplete: !truncated });
    const crawlBlocked = unreadableExclusions(indexing, evaluated);
    if (crawlBlocked.length) indexing.crawlBlocked = crawlBlocked;
    const indexingText = describeIndexing(indexing, locale);
    const directiveLabel = t("색인 지시자", "Indexing directive");
    for (const block of indexing.blocks) {
      pushItem("indexing", goal === "exclude" ? "INFO" : "FAIL", directiveLabel, describeBlock(block, locale));
    }
    if (indexing.verdict === "open") {
      pushItem("indexing", "PASS", t("색인 허용 (robots / X-Robots-Tag)", "Indexability (robots / X-Robots-Tag)"), t("noindex 차단 지시자 없음", "No noindex directive blocking search engines"));
    } else if (indexing.verdict === "intended-exclusion") {
      if (!crawlBlocked.length) pushItem("indexing", "PASS", t("색인 제외 의도", "Exclusion intent"), indexingText.title);
    } else if (indexing.verdict === "intended-partial" || indexing.verdict === "intended-but-open") {
      pushItem("indexing", "WARN", t("색인 제외 의도", "Exclusion intent"), indexingText.title);
    } else if (indexing.verdict === "unverified") {
      pushItem("indexing", "INFO", directiveLabel, indexingText.title);
    } else if (indexing.verdict === "scope-unverified") {
      pushItem("indexing", "WARN", directiveLabel, indexingText.title);
    }
    if (crawlBlocked.length) pushItem("indexing", "WARN", t("색인 제외 의도", "Exclusion intent"), describeCrawlBlock(crawlBlocked, locale));
    for (const rule of rules) {
      if (!isExclusion(rule.value)) pushItem("indexing", "INFO", directiveLabel, `${rule.source} · ${rule.scope}: ${rule.value}`);
    }

    const linkHeader = parseLinkHeader(pageRes.headers.link, finalUrl.href);
    const canonical = canonicalDeclarations(page, finalUrl.href, linkHeader);
    const canonFindings = [];
    checkCanonical(page, (level, _channel, _item, detail) => canonFindings.push({ level, detail }), finalUrl.href, linkHeader);
    const canonProblems = canonFindings.filter((f) => f.level === "FAIL" || f.level === "WARN");
    if (truncated && !page.canonicalLinks.length && !canonical.header.length) {
      pushItem("indexing", "INFO", "Canonical", cutDetail);
    } else if (canonProblems.length) {
      pushItem("indexing", canonProblems.some((f) => f.level === "FAIL") ? "FAIL" : "WARN", "Canonical", canonProblems.map((f) => f.detail).join(" · "));
    } else {
      const sources = [...canonical.html.map((c) => [c.url, "HTML <head>"]), ...canonical.header.map((c) => [c.url, sourceName("http-header", locale)])];
      pushItem("indexing", "PASS", "Canonical", sources.map(([url, source]) => `${url} (${source})`).join(" · "));
    }

    const pageUrl = comparableUrl(finalUrl.href);
    const declarations = pageDeclarations({ html: page.alternates, linkHeader, page: pageUrl });
    const [hreflangFindings] = analyzeHreflang([{
      url: pageUrl, requested: comparableUrl(startUrl.href), status: pageRes.status, declarations,
      noindex: indexing.blocks.some((b) => b.scope === "robots" || b.scope === "googlebot"),
      canonicals: [...new Set([...canonical.html, ...canonical.header].map((c) => c.url && comparableUrl(c.url)).filter(Boolean))],
    }], { singlePage: true });
    const hreflangScope = t("확인 범위: 이 URL 응답의 HTML <head>와 HTTP Link 헤더. 사이트맵과 상대 페이지는 확인하지 않음",
      "Scope: the HTML <head> and HTTP Link header of this response. Sitemaps and counterpart pages were not checked");
    const judgedHreflang = truncated ? hreflangFindings.filter((f) => !HREFLANG_ABSENCE.has(f.code)) : hreflangFindings;
    if (!declarations.length) {
      const none = truncated ? cutDetail : t("이 응답의 HTML <head>와 HTTP Link 헤더에서 선언을 찾지 못했습니다", "No declarations found in this response's HTML <head> or HTTP Link header");
      pushItem("indexing", "INFO", "hreflang", `${none} · ${hreflangScope}`);
    } else {
      const clean = !truncated && pageRes.status === 200 && !judgedHreflang.some((f) => f.level !== "INFO");
      pushItem("indexing", clean ? "PASS" : "INFO", "hreflang", `${summarizeDeclarations(declarations, locale)} · ${hreflangScope}`);
      if (truncated && hreflangFindings.some((f) => f.code === "missing-self")) pushItem("indexing", "INFO", "hreflang self", cutDetail);
      for (const finding of judgedHreflang) pushItem("indexing", finding.level, finding.item, describeHreflang(finding, locale));
    }

    const privatePage = goal !== "index" && indexing.blocks.some((block) => block.scope === "robots");
    const botAccess = reportRobots(robots, evaluated, robotsPath, locale, pushItem, { privatePage });
    pushLlmsFindings();

    // 5. Social & Messenger Preview (Telegram, Discord, Threads, X, Slack, Kakao, LinkedIn)
    const ogTitle = page.meta["og:title"]?.trim();
    const ogDesc = page.meta["og:description"]?.trim();
    const ogImage = page.meta["og:image"]?.trim();
    const ogUrl = page.meta["og:url"]?.trim();
    const twCard = page.meta["twitter:card"]?.trim();
    const twTitle = page.meta["twitter:title"]?.trim();
    const twDesc = page.meta["twitter:description"]?.trim();
    const twImage = page.meta["twitter:image"]?.trim();
    const themeColor = page.meta["theme-color"]?.trim();

    pushTag("social", "og:title", ogTitle, "WARN", t("og:title 누락 (텔레그램·디스코드·Threads·카톡 공유 시 제목 깨짐 가능)", "Missing og:title (affects Telegram, Discord, Threads, Slack previews)"));
    pushTag("social", "og:description", ogDesc?.slice(0, 120), "WARN", t("og:description 누락", "Missing og:description"));
    if (!ogImage) {
      pushAbsent("social", "WARN", "og:image", t("og:image 누락 (텔레그램·디스코드·X·카톡 썸네일 미표시)", "Missing og:image (no thumbnail on Telegram, Discord, X, Slack)"));
    } else if (!/^https:\/\//i.test(ogImage)) {
      pushItem("social", "WARN", "og:image", t(`절대 HTTPS URL 권장 (${ogImage}) — 텔레그램·디스코드·X는 상대 경로나 HTTP 이미지에서 깨질 수 있습니다`, `Use an absolute HTTPS URL (${ogImage}) — Telegram, Discord, and X may fail to render relative or HTTP images`));
    } else {
      pushItem("social", "PASS", "og:image", ogImage);
    }
    pushTag("social", "og:url", ogUrl, "INFO", t("og:url 미설정 (공유 시 canonical/최종 URL 사용)", "og:url not set (falls back to final URL)"));
    pushTag("social", "twitter:card", twCard, "WARN", t("twitter:card 미설정 (X·Discord 큰 이미지 카드는 summary_large_image 권장)", "twitter:card not set (use summary_large_image for large X/Discord cards)"));
    pushTag("social", "twitter:title", twTitle, ogTitle ? "INFO" : "WARN", ogTitle ? t("미설정 (og:title로 대체됨)", "Not set (falls back to og:title)") : t("twitter:title 및 og:title 모두 누락", "Missing both twitter:title and og:title"));
    pushTag("social", "twitter:image", twImage, ogImage ? "INFO" : "WARN", ogImage ? t("미설정 (og:image로 대체됨)", "Not set (falls back to og:image)") : t("twitter:image 및 og:image 모두 누락", "Missing both twitter:image and og:image"));
    if (twDesc) {
      pushItem("social", "PASS", "twitter:description", twDesc.slice(0, 120));
    }
    pushTag("social", "theme-color", themeColor, "INFO", t("theme-color 미설정 (Discord 임베드 좌측 색상·모바일 브라우저 테마)", "theme-color not set (controls Discord embed accent color)"));
    pushItem("social", ...botAccess(["social"], t("SNS·메신저 크롤러", "Social & messenger crawlers"),
      t("텔레그램·디스코드·Threads·X·Slack·LinkedIn 미리보기 봇 허용", "Telegram, Discord, Threads, X, Slack, and LinkedIn preview bots allowed")));

    // 6. Structured Data (JSON-LD)
    const structuredData = analyzeJsonLd(page.jsonLd);
    for (const block of structuredData.blocks) {
      pushItem("structuredData", block.level, `JSON-LD #${block.index}`, describeBlockResult(block, locale));
    }
    if (structuredData.omittedBlocks) pushItem("structuredData", "INFO", "JSON-LD", describeOmittedBlocks(structuredData.omittedBlocks, locale));
    if (cutJsonLd) pushItem("structuredData", "INFO", "JSON-LD", t("점검 한도에서 잘린 마지막 JSON-LD 블록은 판정하지 않았습니다", "The last JSON-LD block was cut off at the audit limit and was not judged"));
    // 블록이 하나도 없을 때의 지적은 "없음"이므로 잘린 페이지에서는 미확인이다.
    const pushPageFinding = page.jsonLd.length ? pushItem : pushAbsent;
    for (const finding of pageFindings(structuredData, page.jsonLd.length, locale)) {
      pushPageFinding("structuredData", finding.level, finding.item, finding.detail);
    }

    // 7. Browser, Apple & Search Verification (<head>)
    const htmlSource = pageRes.body || "";
    const viewport = page.meta.viewport?.trim();
    pushTag("platform", "viewport", viewport, "WARN", t("meta viewport 누락 (Google 모바일 친화성 필수)", "Missing meta viewport (required for Google mobile-friendliness)"));

    const hasFavicon = page.icons.length > 0 || /<link[^>]+rel=["'][^"']*\bicon\b[^"']*["']/i.test(htmlSource);
    pushTag("platform", "favicon", hasFavicon && (page.icons[0] || t("파비콘 선언 확인", "Favicon declared")), "WARN", t("link rel=\"icon\" 누락 (Google 검색 결과 및 브라우저 탭 아이콘)", "Missing link rel=\"icon\" (used in Google Search & browser tabs)"));

    const appleIconMatch = htmlSource.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]*>/i);
    const appleHref = appleIconMatch?.[0]?.match(/href=["']([^"']+)["']/i)?.[1];
    pushTag("platform", "apple-touch-icon", appleIconMatch && (appleHref || t("Apple 터치 아이콘 선언 확인", "Apple touch icon declared")), "INFO", t("미설정 (Safari · iOS 홈 화면 아이콘 권장)", "Not set (recommended for Safari & iOS Home Screen)"));

    const manifestMatch = htmlSource.match(/<link[^>]+rel=["'][^"']*\bmanifest\b[^"']*["'][^>]*>/i);
    const manifestHref = manifestMatch?.[0]?.match(/href=["']([^"']+)["']/i)?.[1];
    pushTag("platform", "Web Manifest", manifestMatch && (manifestHref || t("manifest 선언 확인", "Web app manifest declared")), "INFO", t("link rel=\"manifest\" 미설정 (PWA 선택)", "No link rel=\"manifest\" (optional for PWA)"));

    const verifications = [
      page.meta["google-site-verification"] ? "Google" : null,
      page.meta["naver-site-verification"] ? "Naver" : null,
      page.meta["msvalidate.01"] ? "Bing" : null,
      page.meta["baidu-site-verification"] ? "Baidu" : null,
      page.meta["yandex-verification"] ? "Yandex" : null,
    ].filter(Boolean);
    pushTag(
      "platform",
      t("검색엔진 소유 확인 메타", "Site Verification Meta"),
      verifications.length > 0 && t(`감지됨: ${verifications.join(", ")}`, `Detected: ${verifications.join(", ")}`),
      "INFO",
      t("meta 소유 확인 태그 없음 (DNS TXT 또는 HTML 파일 인증 시 정상)", "No meta verification tags (fine if verified via DNS TXT or file)")
    );

    return finishAudit({
      indexing,
      canonical,
      hreflang: {
        ...keptDeclarations(declarations),
        findings: judgedHreflang.map((finding) => (finding.code === "unverified" ? { ...finding, targets: finding.targets.slice(0, 50), total: finding.targets.length } : finding)),
        sourcesRead: ["html", "http-header"], sitemapRead: false,
      },
      structuredData,
      preview: extractSocialPreview({
        url: finalUrl.href,
        title: page.title || "",
        meta: page.meta,
        favicon: page.icons?.[0] || "",
      }),
      framework: detectFramework({ html: htmlSource, meta: page.meta }),
      rendering: renderingEvidence(htmlSource, { parsed: page, structuredData, bodyComplete: !truncated }),
      draftPage: generation ? pageEvidenceFromHtml(pageRes.body, finalUrl.href, {
        robotsHeaders: xRobots, mergedHeaders: true, bodyComplete: !truncated, parsed: page,
      }) : undefined,
    });
  });
}
