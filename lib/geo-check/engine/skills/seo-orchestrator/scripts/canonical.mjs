// canonical 선언 판정. CLI·웹·확장 공용이며 Node 전용 API를 쓰지 않는다.
// 브라우저 확장은 이 파일의 사본(extension/canonical.mjs)을 읽는다.
import { normalizeEscapes } from "./link-header.mjs";

const MAX_LISTED = 10;
const MAX_DECLARATIONS = 50;

export function httpUrl(value, base) {
  try {
    const url = new URL(value, base || undefined);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

// 로컬 파일은 배포 호스트와 디렉터리를 모릅니다. 확정되는 URL 부분만 비교합니다.
function canonicalTargetsCanAgree(values, scheme) {
  const fullUrls = new Set();
  const rootedPaths = new Set();
  const searches = new Set();
  const hashes = new Set();
  let longestSuffix = "";
  for (const value of values) {
    const ref = value.replace(/[\t\n\r]/g, "").replaceAll("\\", "/");
    const url = new URL(value, `${scheme}://example.invalid/`);
    const hasAuthority = /^(?:https?:)?\/\//i.test(ref);
    if (hasAuthority) fullUrls.add(url.href);
    hashes.add(url.hash);
    if (!ref.startsWith("#")) searches.add(url.search);
    if (/^[?#]/.test(ref)) continue; // 배포 페이지의 경로를 그대로 상속합니다.
    if (hasAuthority || ref.startsWith("/")) rootedPaths.add(url.pathname);
    // 상대 경로가 ../를 포함해도 루트에서 해석한 끝부분은 항상 동일합니다.
    const suffix = url.pathname;
    if (!longestSuffix.endsWith(suffix)) {
      if (!suffix.endsWith(longestSuffix)) return false;
      longestSuffix = suffix;
    }
  }
  const [rootedPath] = rootedPaths;
  return fullUrls.size <= 1 && rootedPaths.size <= 1 && searches.size <= 1 && hashes.size <= 1
    && (!rootedPath || rootedPath.endsWith(longestSuffix));
}

const canonicalBase = (baseHref, pageUrl) => (baseHref ? httpUrl(baseHref, pageUrl) || pageUrl : pageUrl);

// 퍼센트 인코딩 표기만 다른 URL은 하나로 모은다.
function distinct(urls) {
  const known = new Map();
  for (const url of urls) {
    const key = normalizeEscapes(url);
    if (!known.has(key)) known.set(key, url);
  }
  return [...known.values()];
}

// 같은 HTTP 응답에서 읽은 canonical 선언을 출처별로 보존한다. 선언이 지나치게 많으면 앞부분만 남긴다.
export function canonicalDeclarations(page, pageUrl, linkHeader = []) {
  const base = canonicalBase(page.baseHref, pageUrl);
  // 같은 선언의 반복은 하나로 합친 뒤 상한을 적용한다.
  const unique = (links) => [...new Map(links.map((link) => [link.href, link])).values()];
  const html = unique((page.canonicalLinks ?? []).filter((link) => link.inHead));
  const header = unique(linkHeader.filter((link) => link.rels.includes("canonical")));
  const omitted = Math.max(0, html.length - MAX_DECLARATIONS) + Math.max(0, header.length - MAX_DECLARATIONS);
  return {
    html: html.slice(0, MAX_DECLARATIONS).map(({ href }) => ({ href: href ?? "", url: href?.trim() ? httpUrl(href.trim(), base) : null })),
    header: header.slice(0, MAX_DECLARATIONS).map(({ href, url }) => ({ href, url })),
    ...(omitted && { omitted }),
  };
}

// links: [{ href, inHead }] — 한 개의 유효한 대상을 확인했을 때만 target을 돌려준다.
export function evaluateCanonical({ links = [], baseHref = null, pageUrl = null, linkHeader = [] }) {
  const findings = [];
  const counts = new Map();
  const add = (level, code, data = {}) => {
    const count = (counts.get(code) ?? 0) + 1;
    counts.set(code, count);
    if (count <= MAX_LISTED) findings.push({ level, code, ...data });
  };
  const done = (target = null) => {
    for (const [code, count] of counts) {
      if (count > MAX_LISTED) findings.push({ level: "INFO", code: "omitted", value: code, count: count - MAX_LISTED });
    }
    return { findings, target };
  };
  const headLinks = links.filter((link) => link.inHead);
  const header = linkHeader.filter((link) => link.rels.includes("canonical"));
  for (const { href, url } of header.slice(0, MAX_DECLARATIONS)) {
    if (!url) add("FAIL", "header-invalid", { value: href });
  }
  const headerTargets = distinct(header.map((link) => link.url).filter(Boolean));
  if (headerTargets.length > 1) add("FAIL", "header-conflict", { values: headerTargets });
  if (links.length > headLinks.length) add("FAIL", "outside-head");
  const elsewhere = (target) => {
    if (pageUrl && target && normalizeEscapes(target) !== normalizeEscapes(httpUrl(pageUrl) ?? "")) add("INFO", "elsewhere", { value: target });
    return done(target ?? null);
  };
  if (!headLinks.length) {
    if (headerTargets.length === 1) {
      add("INFO", "header-declared", { value: headerTargets[0] });
      return elsewhere(headerTargets[0]);
    }
    if (!links.length && !header.length) add("WARN", "missing");
    return done();
  }

  const base = canonicalBase(baseHref, pageUrl);
  const targets = new Map();
  const unresolved = new Set();
  const problems = new Set();
  for (const { href } of headLinks) {
    const value = href?.trim();
    // 같은 값의 선언은 한 번만 판정한다.
    if (problems.has(value ?? "")) continue;
    problems.add(value ?? "");
    if (!value) {
      add("FAIL", "empty");
      continue;
    }
    const relative = !/^[a-z][a-z\d+.\-]*:/i.test(value);
    const url = httpUrl(value, base);
    if (relative && !base && httpUrl(value, "https://example.invalid/")) {
      add("WARN", "relative-nobase", { value });
      unresolved.add(value);
    } else if (!url) {
      add("FAIL", "invalid", { value });
    } else {
      if (relative) add("WARN", "relative", { value, url });
      const key = normalizeEscapes(url);
      if (!targets.has(key)) targets.set(key, url);
    }
  }
  const declarations = [...targets.values(), ...unresolved];
  if (declarations.length > 1 && !["https", "http"].some((scheme) => canonicalTargetsCanAgree(declarations, scheme))) {
    add("FAIL", "conflict", { values: declarations });
    return done();
  }
  if (headLinks.length > 1) add("WARN", targets.size + unresolved.size === 1 ? "duplicate" : "multiple");
  if (unresolved.size) return done();
  const [target] = targets.values();
  if (headerTargets.length && target) {
    if (headerTargets.length > 1 || normalizeEscapes(headerTargets[0]) !== normalizeEscapes(target)) {
      add("FAIL", "header-differs", { value: target, values: headerTargets });
      return done();
    }
    add("INFO", "header-agrees");
  }
  return elsewhere(target);
}

export function describeCanonical({ code, value, url, count, values = [] }, locale) {
  const pick = (ko, en) => (locale === "en" ? en : ko);
  const listed = values.slice(0, MAX_LISTED).join(", ") +
    (values.length > MAX_LISTED ? pick(` 외 ${values.length - MAX_LISTED}개`, ` and ${values.length - MAX_LISTED} more`) : "");
  switch (code) {
    case "header-invalid": return `${pick("HTTP Link 헤더의 canonical이 잘못된 HTTP(S) URL", "Invalid HTTP(S) canonical URL in the HTTP Link header")}: ${value}`;
    case "header-conflict": return `${pick("HTTP Link 헤더에 서로 다른 canonical", "Conflicting canonical URLs in the HTTP Link header")}: ${listed}`;
    case "outside-head": return pick("<head> 밖의 canonical 선언은 무시됨", "Canonical declarations outside <head> are ignored");
    case "header-declared": return `${pick("HTTP Link 헤더로 선언", "Declared in the HTTP Link header")}: ${value}`;
    case "omitted": return pick(`같은 유형의 canonical 지적 ${count}건 생략 (${value})`, `${count} more canonical findings of the same kind omitted (${value})`);
    case "missing": return pick("없음", "Missing");
    case "empty": return pick("href가 없거나 비어 있음", "Missing or empty href");
    case "relative-nobase": return pick(`상대 경로: ${value} (기준 URL이 없어 최종 주소 미확인)`, `Relative path: ${value} (no base URL to resolve it)`);
    case "invalid": return pick(`잘못된 HTTP(S) URL: ${value}`, `Invalid HTTP(S) URL: ${value}`);
    case "relative": return `${pick("상대 경로", "Relative path")}: ${value} → ${url}`;
    case "conflict": return `${pick("서로 다른 대표 URL 선언", "Conflicting canonical URLs")}: ${listed}`;
    case "duplicate": return pick("canonical 중복 선언 — 한 태그만 유지 권장", "Duplicate canonical declarations. Keep one tag");
    case "multiple": return pick("canonical 선언이 여러 개 — 대상 URL 확인 필요", "Multiple canonical declarations. Check the target URLs");
    case "header-differs": return `${pick("HTML과 HTTP Link 헤더의 canonical이 다름", "HTML and HTTP Link header canonicals differ")}: HTML ${value} · Link ${listed}`;
    case "header-agrees": return pick("HTML과 HTTP Link 헤더의 canonical이 일치", "HTML and HTTP Link header canonicals agree");
    case "elsewhere": return `${pick("다른 URL을 가리킴", "Points to another URL")}: ${value}`;
    default: return code;
  }
}
