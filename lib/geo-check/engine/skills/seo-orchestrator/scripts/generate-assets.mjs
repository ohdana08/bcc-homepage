import { extractPageContent, parseHtml } from "./html.mjs";
import { indexingRules, isExclusion } from "./index-status.mjs";
import { t } from "./locale.mjs";
import { CRAWLERS, decideRobotsPath, ROBOTS_BYTES, readRobots } from "./robots.mjs";
import { typesOf } from "./structured-data.mjs";

export const GENERATION_TARGETS = ["llms.txt", "llms-full.txt", "json-ld", "robots-ai"];
export const GENERATION_ROLES = ["search", "training", "grounding", "user"];
export const GENERATION_HTML_BYTES = 2 * 1024 * 1024;
const MARKDOWN_PATH = /\.(?:md|markdown)$/iu;
const GENERATION_PATH = /\.(?:html?|md|markdown)$/iu;
const HOME_PAGE = /^index\.(?:html?|md|markdown)$/iu;
const MAX_PAGES = 100;
const MAX_URL = 2048;
const MAX_FULL_BYTES = 1024 * 1024;
const MAX_INDEX_BYTES = 64 * 1024;
const currencies = new Set(Intl.supportedValuesOf("currency"));
const clean = (value, limit = 300) => typeof value === "string"
  ? value.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, limit) : "";
const encoder = new TextEncoder();
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

export function parseGenerationTargets(value) {
  const targets = typeof value === "string" ? value.split(",").map(target => target.trim()) : value;
  if (Array.isArray(targets) && targets.length === 1 && targets[0] === "all") return [...GENERATION_TARGETS];
  if (!Array.isArray(targets) || !targets.length || new Set(targets).size !== targets.length ||
      targets.some(target => !GENERATION_TARGETS.includes(target))) {
    const list = [...GENERATION_TARGETS, "all"].join(", ");
    throw new Error(t(`생성할 대상을 쉼표로 구분해 지정하세요. ${list}`, `Select distinct generation targets: ${list}.`));
  }
  return [...targets];
}

export function validateRobotsPolicy(policy) {
  if (!isObject(policy) || Object.entries(policy).some(([role, decision]) =>
    !GENERATION_ROLES.includes(role) || !["allow", "block"].includes(decision))) {
    throw new Error(t("크롤러 정책은 search, training, grounding, user 역할별로 allow 또는 block을 지정하세요.",
      "Set robotsPolicy roles search, training, grounding or user to allow or block."));
  }
  return policy;
}

function safeUrl(raw, base) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > MAX_URL) return null;
  try {
    const url = new URL(raw, base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.href.length > MAX_URL) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function existingTypes(blocks) {
  const types = new Set();
  let malformed = false;
  for (const block of blocks) {
    let node;
    try {
      node = JSON.parse(block);
    } catch {
      malformed = true;
      continue;
    }
    const pending = [node];
    while (pending.length) {
      const item = pending.pop();
      if (Array.isArray(item)) {
        for (const child of item) pending.push(child);
      } else if (isObject(item)) {
        for (const type of typesOf(item)) types.add(type);
        // A publisher or another nested entity can already define the organization.
        for (const value of Object.values(item)) if (value && typeof value === "object") pending.push(value);
      }
    }
  }
  return { types: [...types], malformed };
}

export function pageEvidenceFromHtml(html, rawUrl, {
  headersObserved = true, robotsHeaders = [], mergedHeaders = false, bodyComplete = true, parsed,
} = {}) {
  const url = safeUrl(rawUrl);
  if (!url || typeof html !== "string") throw new Error(t("HTML과 유효한 HTTP(S) 페이지 URL을 지정하세요.", "Provide HTML and a valid HTTP(S) page URL."));
  const page = parsed ?? parseHtml(html);
  const { meta } = page;
  const { text, faq } = extractPageContent(html);
  const { types, malformed } = existingTypes(page.jsonLd);
  const noindex = indexingRules(page.metaTags, robotsHeaders, { mergedHeaders }).some(({ value }) => isExclusion(value));
  return {
    url: url.href, title: clean(page.h1[0] || page.title || meta["og:title"]),
    description: clean(meta.description || meta["og:description"], 400), text,
    siteName: clean(meta["og:site_name"]), type: clean(meta["og:type"]).toLowerCase(),
    image: safeUrl(meta["og:image"], url)?.href ?? "",
    publishedAt: clean(meta["article:published_time"]),
    price: clean(meta["product:price:amount"] || meta["og:price:amount"], 24),
    currency: clean(meta["product:price:currency"] || meta["og:price:currency"], 10),
    faq, existingTypes: types, malformedJsonLd: malformed, noindex, headersObserved, bodyComplete,
  };
}

export const isGenerationPage = path => GENERATION_PATH.test(path);
export const isGenerationMarkdown = path => MARKDOWN_PATH.test(path);
export const isGenerationHome = path => HOME_PAGE.test(path);

export function generationPageUrl(parts, base) {
  const path = parts.map(encodeURIComponent);
  if (isGenerationHome(parts.at(-1))) path[path.length - 1] = "";
  return new URL(path.join("/"), base);
}

function markdownFrontmatter(lines) {
  const metadata = new Map();
  if (lines[0]?.trim() !== "---") return { metadata, start: 0 };
  const end = lines.findIndex((line, index) => index > 0 && /^(?:---|\.\.\.)\s*$/.test(line));
  if (end < 0) return { metadata, start: 0 };
  // Recognize flat scalar metadata only. YAML tags, anchors and nested objects are never interpreted.
  for (const line of lines.slice(1, Math.min(end, 100))) {
    const property = /^([a-z][\w-]{0,39}):[\t ]*(\S.{0,999})$/iu.exec(line);
    if (!property) continue;
    const name = property[1].toLowerCase();
    const value = property[2].trim();
    if (/^[&*!>|[\]{}]/u.test(value) || metadata.has(name)) continue;
    let scalar = value;
    if (/^"[^"]*"$|^'[^']*'$/u.test(value)) scalar = value.slice(1, -1);
    else scalar = value.replace(/[ \t]+#.*/u, "");
    metadata.set(name, clean(scalar, 1000));
  }
  return { metadata, start: end + 1 };
}

function markdownText(line) {
  return clean(line.slice(0, 8192)
    .replace(/!?\[([^\]\r\n]{0,300})\]\((?:[^()\r\n]|\([^()\r\n]*\)){0,2048}\)/gu, "$1")
    .replace(/<[^<>]*>/gu, " ").replace(/[*_`~]/gu, ""), 2000);
}

function rawHtmlDepth(line, name) {
  const tags = new RegExp(`<(/?)${name}(?=[\\s/>])[^<>]*>`, "giu");
  let depth = 0;
  for (const tag of line.matchAll(tags)) {
    if (tag[1]) depth--;
    else if (!tag[0].endsWith("/>")) depth++;
  }
  return depth;
}

function extractMarkdown(lines, start) {
  const faq = [];
  let title = "", summary = "", text = "", question = "", answer = "", inComment = false, fence = "", rawBlock = null;
  const finish = () => {
    if (faq.length < 20 && question && answer) faq.push({ question, answer, source: "heading" });
    question = answer = "";
  };
  for (let index = start; index < lines.length; index++) {
    let line = lines[index].slice(0, 8192);
    if (fence) {
      const marker = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = "";
      continue;
    }
    if (rawBlock) {
      rawBlock.depth += rawHtmlDepth(line, rawBlock.name);
      if (rawBlock.depth <= 0) rawBlock = null;
      continue;
    }
    // Keep code, commented-out material and raw HTML out of publication drafts.
    if (inComment) {
      const end = line.indexOf("-->");
      if (end < 0) continue;
      line = line.slice(end + 3);
      inComment = false;
    }
    const begin = line.indexOf("<!--");
    if (begin >= 0) {
      const end = line.indexOf("-->", begin + 4);
      inComment = end < 0;
      line = inComment ? line.slice(0, begin) : line.slice(0, begin) + line.slice(end + 3);
    }
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      fence = marker;
      continue;
    }
    const block = /<(script|style|template|pre|iframe|textarea|div|details|form|aside)(?:\s|>)/iu.exec(line);
    if (block) {
      const depth = rawHtmlDepth(line, block[1]);
      if (depth > 0) rawBlock = { name: block[1], depth };
      continue;
    }
    if (/^(?: {4}|\t)|<\/?[a-z!]/iu.test(line)) continue;
    const heading = /^ {0,3}(#{1,6})[\t ]+(.+?)\s*#*\s*$/u.exec(line);
    if (heading) {
      finish();
      const content = markdownText(heading[2]);
      if (heading[1].length === 1 && !title) title = content;
      if ([2, 3].includes(heading[1].length) && /[?？؟]$/u.test(content)) question = content;
      continue;
    }
    const content = markdownText(line.replace(/^ {0,3}(?:> ?|[-+*] |\d+[.)] )/, ""));
    if (!content) {
      if (answer) finish();
      continue;
    }
    if (!summary) summary = clean(content, 400);
    if (text.length < 6000) text = clean(`${text} ${content}`, 6000);
    if (question && answer.length < 2000) answer = clean(`${answer} ${content}`, 2000);
  }
  finish();
  return { title, summary, text, faq };
}

export function pageEvidenceFromMarkdown(source, rawUrl, { bodyComplete = true } = {}) {
  const url = safeUrl(rawUrl);
  if (!url || typeof source !== "string") throw new Error(t("마크다운과 유효한 HTTP(S) 페이지 URL을 지정하세요.", "Provide Markdown and a valid HTTP(S) page URL."));
  const lines = source.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u);
  const { metadata, start } = markdownFrontmatter(lines);
  const field = (...keys) => keys.map(key => metadata.get(key)).find(Boolean) ?? "";
  const canonical = safeUrl(field("permalink", "url"), url);
  const publishedUrl = canonical?.origin === url.origin ? canonical : url;
  const { title, summary, text, faq } = extractMarkdown(lines, start);
  return {
    url: publishedUrl.href, title: clean(field("title") || title),
    description: clean(field("description", "summary", "excerpt") || summary, 400), text,
    siteName: clean(field("sitename", "site-name", "site_name")), type: clean(field("type")).toLowerCase(),
    image: safeUrl(field("image"), publishedUrl)?.href ?? "",
    publishedAt: clean(field("datepublished", "date-published", "date_published", "date")),
    price: clean(field("price"), 24), currency: clean(field("currency", "pricecurrency", "price_currency"), 10),
    faq, existingTypes: [], malformedJsonLd: false,
    noindex: ["draft", "noindex"].some(key => /^true$/iu.test(field(key))) || /^false$/iu.test(field("published")) ||
      /(?:^|[\s,])(?:noindex|none)(?:[\s,]|$)/iu.test(field("robots")),
    headersObserved: false, bodyComplete,
  };
}

function markdown(value) {
  // Entities keep brackets out of the proposal's link label syntax.
  return value.replace(/[&<>\[\]]/g, char => `&#${char.codePointAt(0)};`).replace(/[\\`*_~]/g, "\\$&");
}

function pageLink(page) {
  const title = markdown(clean(page.title) || page.url.pathname);
  const description = markdown(clean(page.description, 400));
  return `- [${title}](<${page.url.href}>)${description ? `: ${description}` : ""}`;
}

function siteGroup(url) {
  const [segment] = url.pathname.split("/").filter(Boolean);
  if (!segment || url.pathname.indexOf("/", 1) < 0) return t("페이지", "Pages");
  try {
    return clean(decodeURIComponent(segment), 80) || t("페이지", "Pages");
  } catch {
    return clean(segment, 80);
  }
}

function draftMarkdown(pages, full, warn) {
  const first = pages[0];
  const title = markdown(clean(first.siteName || first.title) || first.url.hostname);
  const description = markdown(clean(first.description, 400));
  const lines = [`# ${title}`, ...(description ? ["", `> ${description}`] : [])];
  const limit = full ? MAX_FULL_BYTES : MAX_INDEX_BYTES;
  let size = encoder.encode(lines.join("\n")).length + 1;
  function append(...entries) {
    const length = encoder.encode(entries.map(line => `\n${line}`).join("")).length;
    if (size + length > limit) return false;
    lines.push(...entries);
    size += length;
    return true;
  }
  if (full) {
    for (const page of pages) {
      const heading = markdown(clean(page.title) || page.url.pathname);
      if (!append("", `## ${heading}`, "", pageLink(page), "", markdown(clean(page.text, 6000)))) {
        warn("asset-size-limit", "llms-full.txt");
        break;
      }
    }
  } else {
    const groups = new Map();
    for (const page of pages) {
      const group = siteGroup(page.url);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(page);
    }
    let count = 0;
    for (const [group, members] of groups) {
      if (append("", `## ${markdown(group)}`, "", pageLink(members[0]))) {
        count++;
        for (const page of members.slice(1)) {
          if (!append(pageLink(page))) break;
          count++;
        }
      }
    }
    if (count < pages.length) warn("asset-size-limit", "llms.txt");
  }
  return lines.join("\n") + "\n";
}

function observedDate(value) {
  if (!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/i.test(value) || !Number.isFinite(Date.parse(value))) return false;
  const day = value.slice(0, 10);
  return new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;
}

function schemaNodes(page, warn) {
  if (page.malformedJsonLd) {
    warn("existing-json-ld-invalid", "json-ld", page.url.href);
    return [];
  }
  const url = page.url.href;
  const title = clean(page.title);
  const description = clean(page.description, 400);
  const image = safeUrl(page.image)?.href;
  const siteName = clean(page.siteName);
  const existing = new Set(Array.isArray(page.existingTypes) ? page.existingTypes : []);
  const details = { ...(description && { description }), ...(image && { image }) };
  const nodes = [];

  if (page.url.pathname === "/" && !page.url.search && siteName &&
    !["Organization", "Corporation", "LocalBusiness", "OnlineStore"].some(type => existing.has(type))) {
    nodes.push({ "@type": "Organization", name: siteName, url });
  }
  if (page.url.pathname === "/" && !page.url.search && siteName && !existing.has("WebSite")) {
    nodes.push({ "@type": "WebSite", name: siteName, url, ...(description && { description }) });
  }
  if (page.type === "article" && title && !["Article", "BlogPosting", "NewsArticle"].some(type => existing.has(type))) {
    const date = clean(page.publishedAt);
    nodes.push({ "@type": "Article", headline: title, url, ...details, ...(observedDate(date) && { datePublished: date }) });
  }
  if (page.type === "product" && title && !["Product", "ProductGroup", "ProductModel"].some(type => existing.has(type))) {
    const price = clean(page.price, 24), priceCurrency = clean(page.currency, 10).toUpperCase();
    if (/^\d+(?:\.\d+)?$/.test(price) && currencies.has(priceCurrency)) {
      nodes.push({ "@type": "Product", name: title, url, ...details, offers: { "@type": "Offer", price, priceCurrency, url } });
    } else {
      warn("product-offer-unobserved", "json-ld", url);
    }
  }
  if (!existing.has("FAQPage")) {
    const faqContext = /\b(?:faqs?|frequently asked questions)\b|자주 묻는 질문/i.test(`${title} ${page.url.pathname}`);
    const seen = new Set();
    const mainEntity = (Array.isArray(page.faq) ? page.faq.slice(0, 20) : []).filter(isObject)
      .filter(row => faqContext || row.source === "heading")
      .map(({ question, answer }) => ({ question: clean(question, 300), answer: clean(answer, 2000) }))
      .filter(({ question, answer }) => {
        if (!question || !answer || seen.has(question)) return false;
        seen.add(question);
        return true;
      })
      .map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } }));
    if (mainEntity.length) nodes.push({ "@type": "FAQPage", url, mainEntity });
  }
  return nodes;
}

function writeSchemaDrafts(pages, assets, warn) {
  let number = 0;
  for (const page of pages) {
    const nodes = schemaNodes(page, warn);
    if (!nodes.length) continue;
    const schema = { "@context": "https://schema.org", ...(nodes.length === 1 ? nodes[0] : { "@graph": nodes }) };
    // The asset remains valid JSON and can also safely be pasted inside a script element.
    const content = JSON.stringify(schema, null, 2).replaceAll("<", "\\u003c") + "\n";
    assets.push({ target: "json-ld", path: `structured-data-${++number}.json`, url: page.url.href, content });
  }
  if (number === 0) warn("no-json-ld-draft", "json-ld");
}

function validRobots(source) {
  return source && (source.fetch?.state === "read" || (source.fetch?.state === "no-file" && [404, 410].includes(source.fetch.status)))
    && !source.fetch.html && !source.fetch.truncated
    && Array.isArray(source.groups) && source.groups.every(group => Array.isArray(group?.agents) && Array.isArray(group.rules));
}

function printableRules(groups, groupName) {
  return [...new Set(groups.filter(group => group.agents.includes(groupName)).flatMap(group => group.rules).flatMap(rule => {
    const { type, path } = rule ?? {};
    if (!["allow", "disallow"].includes(type) || typeof path !== "string" || (path && !path.startsWith("/")) ||
      /[\u0000-\u0020\u007f#]/.test(path)) return [];
    return [`${type === "allow" ? "Allow" : "Disallow"}:${path ? ` ${path}` : ""}`];
  }))];
}

function draftRobots(policy, source, warn) {
  if (!Object.keys(policy).length) return warn("robots-policy-required", "robots-ai");
  if (!validRobots(source)) return warn("robots-policy-unobserved", "robots-ai");
  const overrides = CRAWLERS.filter(({ role }) => Object.hasOwn(policy, role.slice(3)));
  const header = [
    t("# robots.txt 검토용 초안. 아래 에이전트의 기존 규칙과 대조 후 해당 그룹을 교체하세요.",
      "# Draft for robots.txt review. Compare and replace existing rules for the agents below."),
    t("# 다른 에이전트, 사이트맵 및 경로별 예외를 검토하세요.", "# Review other agents, sitemaps and per-path exceptions."),
    ...(Object.hasOwn(policy, "grounding") || Object.hasOwn(policy, "training") ? [t("# Google-Extended는 Gemini 그라운딩과 학습을 함께 제어합니다.",
      "# Google-Extended controls both Gemini grounding and training.")] : []),
    ...(Object.hasOwn(policy, "user") ? [t("# 사용자 요청 에이전트가 robots.txt 규칙을 적용하지 않을 수 있습니다.",
      "# Some user-request agents may disregard robots.txt.")] : []),
  ];
  const groups = source.groups.map(group => ({ agents: group.agents.filter(agent => typeof agent === "string"), rules: [] }));
  const lines = [...header, ""];
  const diff = [
    t("# robots.txt 정책 검토용 diff. 선택한 크롤러가 상속하는 기존 그룹도 표시합니다.",
      "# robots.txt review diff. The before side includes inherited groups for the selected crawlers."),
    t("# 전체 파일 패치가 아닙니다. 변경 전에 다른 에이전트, 사이트맵 및 경로 예외를 확인하세요.",
      "# Review the rest of robots.txt, including other agents, sitemaps and path exceptions before applying."),
    "--- current robots.txt", "+++ proposed AI crawler groups",
  ];
  let changed = 0;
  for (const { agent, role } of overrides) {
    const decision = policy[role.slice(3)];
    const { groupName, via } = decideRobotsPath(groups, agent, "/");
    const before = printableRules(source.groups, groupName);
    const preserved = before.filter(rule => !/^(?:Allow|Disallow):(?: \/(?:\*+\$?|)|)$/u.test(rule));
    const after = decision === "block" ? ["Disallow: /"] : ["Allow: /", ...preserved];
    lines.push(`User-agent: ${agent}`, ...after, "");
    const exact = groupName === agent.toLowerCase();
    if (exact && before.length === after.length && before.every((rule, index) => rule === after[index])) continue;
    changed++;
    diff.push("", `@@ ${agent} @@`);
    if (via) diff.push(`-User-agent: ${groupName}`, ...before.map(rule => `-${rule}`));
    diff.push(`+User-agent: ${agent}`, ...after.map(rule => `+${rule}`));
  }
  if (!changed) diff.push("", t("# 관측된 선택 크롤러 규칙과 동일합니다.", "# The observed rules match the selected crawler policies."));
  const content = lines.join("\n");
  if (encoder.encode(content).length > ROBOTS_BYTES) return warn("asset-size-limit", "robots-ai");
  const patch = diff.join("\n") + "\n";
  if (encoder.encode(patch).length > ROBOTS_BYTES) {
    warn("asset-size-limit", "robots-ai-patch.txt");
    return { content };
  }
  return { content, patch };
}

export function generateGeoAssets({ targets = "all", pages = [], robotsPolicy = {}, robots, robotsText } = {}) {
  const requested = parseGenerationTargets(targets);
  validateRobotsPolicy(robotsPolicy);
  if (!Array.isArray(pages) || pages.length > MAX_PAGES || pages.some(page => !isObject(page) || !safeUrl(page.url))) {
    throw new Error(t("HTTP(S) URL이 있는 페이지 배열을 최대 100개까지 지정하세요.", "Provide at most 100 pages, each with an HTTP(S) URL."));
  }
  if (robotsText !== undefined && (typeof robotsText !== "string" || encoder.encode(robotsText).length > ROBOTS_BYTES)) {
    throw new Error(t("robots.txt는 500 KiB 이하 문자열이어야 합니다.", "robotsText must be a string of at most 500 KiB."));
  }
  const assets = [], warnings = [];
  const warn = (code, target, url) => { warnings.push({ code, ...(target && { target }), ...(url && { url }) }); };
  const observed = [];
  const seen = new Set();
  const origin = safeUrl(pages[0]?.url)?.origin;
  for (const page of pages) {
    const url = safeUrl(page.url);
    if (url.origin !== origin) {
      warn("page-other-origin", undefined, url.href);
      continue;
    }
    if (seen.has(url.href)) continue;
    seen.add(url.href);
    if (page.noindex || page.bodyComplete === false) {
      warn(page.noindex ? "page-noindex" : "page-truncated", undefined, url.href);
      continue;
    }
    if (page.headersObserved === false) warn("page-headers-unobserved", undefined, url.href);
    observed.push({ ...page, url });
  }
  for (const target of requested) {
    if (target === "robots-ai") {
      const source = robotsText !== undefined ? readRobots({ status: 200, body: robotsText }) : robots;
      const draft = draftRobots(robotsPolicy, source, warn);
      if (draft) {
        assets.push({ target, path: "robots-ai.txt", content: draft.content });
        if (draft.patch) assets.push({ target, path: "robots-ai-patch.txt", content: draft.patch });
      }
    } else if (!observed.length) {
      warn("no-publishable-pages", target);
    } else if (target === "json-ld") {
      writeSchemaDrafts(observed, assets, warn);
    } else {
      assets.push({ target, path: target, content: draftMarkdown(observed, target === "llms-full.txt", warn) });
    }
  }
  return { assets, warnings };
}
