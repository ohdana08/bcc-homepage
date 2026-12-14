// hreflang 선언 수집과 언어별 URL 연결 판정. CLI·웹·확장 공용이며 Node 전용 API를 쓰지 않는다.
// 브라우저 확장은 이 파일의 사본(extension/hreflang.mjs)을 읽는다.
import { comparableUrl, webUrlOrNull } from "./link-header.mjs";

const LANGUAGES = new Set(("aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy " +
  "ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my " +
  "na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty " +
  "ug uk ur uz ve vi vo wa wo xh yi yo za zh zu").split(" "));
const REGIONS = new Set(("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ " +
  "DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM " +
  "PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW").split(" "));

let scriptNames;
function knownScript(script) {
  const code = script[0].toUpperCase() + script.slice(1).toLowerCase();
  try {
    scriptNames ??= new Intl.DisplayNames(["en"], { type: "script", fallback: "none" });
    return Boolean(scriptNames.of(code));
  } catch {
    return true; // 목록을 제공하지 않는 런타임에서는 형식만 확인한다.
  }
}

// x-default 또는 언어(ISO 639-1)[-문자(ISO 15924)][-지역(ISO 3166-1 alpha-2)]
export function validHreflang(code) {
  const value = String(code ?? "").trim().toLowerCase();
  if (value === "x-default") return true;
  const match = /^([a-z]{2})(?:-([a-z]{4}))?(?:-([a-z]{2}))?$/.exec(value);
  if (!match) return false;
  const [, language, script, region] = match;
  return LANGUAGES.has(language) && (!script || knownScript(script)) && (!region || REGIONS.has(region.toUpperCase()));
}

export function declaration(source, lang, href, extra) {
  const absolute = typeof href === "string" && /^https?:\/\//i.test(href.trim()) ? webUrlOrNull(href.trim()) : null;
  return {
    source, lang: String(lang ?? "").trim().toLowerCase(), href: href ?? "",
    url: absolute ? comparableUrl(absolute) : null, ...extra,
  };
}

// page: 선언이 적혀 있던 페이지.
export function pageDeclarations({ html = [], linkHeader = [], page = null } = {}) {
  return [
    ...html.map(({ lang, href }) => declaration("html", lang, href, { page })),
    ...linkHeader.filter((link) => link.rels.includes("alternate"))
      .flatMap((link) => link.hreflang.map((lang) => declaration("http-header", lang, link.href, { page }))),
  ];
}

export const usable = (entry) => Boolean(entry.url) && validHreflang(entry.lang);

const MAX_KEPT = 500;
// 판정에는 전체 선언을 쓰고, 보고서와 API 응답에는 앞부분과 생략 수만 남긴다.
export function keptDeclarations(declarations) {
  const omitted = declarations.length - MAX_KEPT;
  return omitted > 0 ? { declarations: declarations.slice(0, MAX_KEPT), omitted } : { declarations };
}

const unique = (values) => [...new Set(values)];
// 선언이 지나치게 많은 페이지에서 지적과 목록이 끝없이 늘지 않게 한다.
const MAX_PER_CODE = 50;

// 지역만 다른 변형(en-US, en-GB)은 같은 언어로 본다. 문자(zh-Hans, zh-Hant)는 구분한다.
const language = (code) => code.replace(/-[a-z]{2}$/, "");

// 대상 URL → 그 URL을 선언한 언어와 출처. 한 번만 순회해 만든다.
function targetsOf(declarations) {
  const targets = new Map();
  for (const entry of declarations) {
    if (!usable(entry)) continue;
    if (!targets.has(entry.url)) targets.set(entry.url, new Map());
    const languages = targets.get(entry.url);
    if (!languages.has(entry.lang)) languages.set(entry.lang, new Set());
    languages.get(entry.lang).add(entry.source);
  }
  return targets;
}

/**
 * pages: [{ url, requested, status, error, noindex, canonicals, declarations }]
 *   url은 최종 응답 URL이며 로컬 파일은 null.
 * scope: { singlePage, truncated, sitemapDeclarations: Map<url, declaration[]> }
 * 반환: 입력과 같은 순서의 지적 배열
 */
export function analyzeHreflang(pages, { singlePage = false, truncated = false, sitemapDeclarations = new Map() } = {}) {
  const byUrl = new Map();
  const byRequested = new Map();
  for (const page of pages) {
    if (page.url && !byUrl.has(page.url)) byUrl.set(page.url, page);
    if (page.requested && !byRequested.has(page.requested)) byRequested.set(page.requested, page);
  }
  const cache = new Map();
  const cached = (key, build) => {
    if (!cache.has(key)) cache.set(key, build());
    return cache.get(key);
  };
  const declaredBy = (page) => cached(page, () => targetsOf(page.declarations ?? []));
  const sitemapTargets = (url) => cached(`sitemap ${url}`, () => targetsOf(sitemapDeclarations.get(url) ?? []));
  const selfLanguages = (page) => {
    const languages = [...(declaredBy(page).get(page.url)?.keys() ?? [])];
    return languages.length > 1 ? languages.filter((lang) => lang !== "x-default") : languages;
  };
  const targetProblem = (url) => {
    const direct = byUrl.get(url);
    const moved = byRequested.get(url);
    if (moved && !moved.error && moved.url && moved.url !== url) return { page: moved, problem: "redirect", final: moved.url };
    const page = direct ?? moved;
    if (!page) return { page: null };
    if (page.error) return { page, problem: "fetch-error" };
    if (page.status !== 200) return { page, problem: "http-error", status: page.status };
    return { page };
  };

  return pages.map((page) => {
    const findings = [];
    const counts = new Map();
    const add = (code, level, item, data = {}) => {
      const count = (counts.get(code) ?? 0) + 1;
      counts.set(code, count);
      if (count <= MAX_PER_CODE) findings.push({ code, level, item, ...data });
    };
    const done = () => {
      for (const [code, count] of counts) {
        if (count > MAX_PER_CODE) findings.push({ code: "omitted", level: "INFO", item: "hreflang", of: code, count: count - MAX_PER_CODE });
      }
      return findings;
    };
    const declarations = page.declarations ?? [];
    if (page.error || !declarations.length || (page.url && page.status !== 200)) return done();

    const reported = new Set();
    for (const entry of declarations) {
      const key = `${entry.lang}\u0000${entry.href}`;
      if (reported.has(key)) continue;
      if (!validHreflang(entry.lang)) add("invalid-code", "WARN", "hreflang", { lang: entry.lang, source: entry.source, target: entry.href });
      else if (!entry.url) add("not-absolute", "WARN", "hreflang", { lang: entry.lang, source: entry.source, target: entry.href });
      else continue;
      reported.add(key);
    }
    const targets = declaredBy(page);
    const byLanguage = new Map();
    for (const [url, languages] of targets) {
      for (const [lang, sources] of languages) {
        if (!byLanguage.has(lang)) byLanguage.set(lang, []);
        byLanguage.get(lang).push({ url, sources: [...sources] });
      }
    }
    for (const [lang, matches] of byLanguage) {
      if (matches.length > 1) add("conflict", "WARN", "hreflang", { lang, targets: matches });
    }
    if (!declarations.some((entry) => entry.lang === "x-default")) add("x-default", "INFO", "hreflang x-default");
    if (!page.url) {
      add("local-file", "INFO", "hreflang unverified");
      return done();
    }
    if (page.requested && page.requested !== page.url && declarations.some((entry) => entry.source === "sitemap" && entry.page === page.requested)) {
      add("page-redirect", "WARN", "hreflang target", { target: page.requested, final: page.url });
    }
    if (!targets.has(page.url)) add("missing-self", "WARN", "hreflang self", { target: page.url });

    const languages = selfLanguages(page);
    const unverified = new Map();
    const defer = (reason, url) => {
      if (!unverified.has(reason)) unverified.set(reason, []);
      unverified.get(reason).push(url);
    };
    for (const [url, declaredLanguages] of targets) {
      if (url === page.url) continue;
      const declared = [...declaredLanguages.keys()];
      const returns = (back) => {
        const found = back.get(page.url);
        return Boolean(found) && (!languages.length || languages.some((lang) => found.has(lang)));
      };
      const { page: target, problem, final, status } = targetProblem(url);
      if (problem === "redirect") add("target-redirect", "WARN", "hreflang target", { target: url, final });
      else if (problem === "http-error") add("target-http-error", "WARN", "hreflang target", { target: url, status });
      else if (problem === "fetch-error") defer("fetch-error", url);
      else if (!target) {
        // 읽은 사이트맵에 상대 URL의 반환 선언이 있으면 선언 관계는 확인된다.
        if (!returns(sitemapTargets(url))) defer(singlePage ? "single-page" : truncated ? "limit" : "outside-sample", url);
      } else {
        if (target.noindex) add("target-noindex", "WARN", "hreflang target", { target: url });
        const canonical = (target.canonicals ?? []).filter((value) => value !== url);
        if (canonical.length) add("target-canonical", "WARN", "hreflang target", { target: url, final: canonical.slice(0, 10).join(", ") });
        const own = selfLanguages(target).filter((lang) => lang !== "x-default");
        const wanted = declared.filter((lang) => lang !== "x-default");
        const mismatch = own.length ? wanted.filter((lang) => !own.includes(lang)) : [];
        if (mismatch.length) add("target-language", "WARN", "hreflang target", { target: url, lang: mismatch.join(", "), final: own.join(", ") });
        if (!returns(declaredBy(target))) add("missing-return", "WARN", "hreflang reciprocity", { target: url, source: page.url });
      }
    }
    for (const [reason, urls] of unverified) add("unverified", "INFO", "hreflang unverified", { reason, targets: urls });

    const own = new Set(languages.map(language));
    for (const canonical of page.canonicals ?? []) {
      if (canonical === page.url) continue;
      const other = [...(targets.get(canonical)?.keys() ?? [])].filter((lang) => lang !== "x-default" && !own.has(language(lang)));
      if (own.size && other.length) add("canonical-language", "WARN", "canonical target", { target: canonical, lang: other.join(", ") });
      const { page: target, problem, final, status } = targetProblem(canonical);
      if (problem === "redirect") add("canonical-redirect", "WARN", "canonical target", { target: canonical, final });
      else if (problem === "http-error") add("canonical-http-error", "WARN", "canonical target", { target: canonical, status });
      else if (target?.noindex) add("canonical-noindex", "WARN", "canonical target", { target: canonical });
    }
    return done();
  });
}

const pick = (locale, ko, en) => (locale === "en" ? en : ko);

export function sourceName(source, locale) {
  return {
    html: "HTML <head>",
    "http-header": pick(locale, "HTTP Link 헤더", "HTTP Link header"),
    sitemap: pick(locale, "XML 사이트맵", "XML sitemap"),
  }[source];
}

const MAX_LISTED = 20;
function listed(values, locale, separator = ", ") {
  const rest = values.length - MAX_LISTED;
  return values.slice(0, MAX_LISTED).join(separator) + (rest > 0 ? pick(locale, ` 외 ${rest}개`, ` and ${rest} more`) : "");
}

export function describeHreflang(finding, locale) {
  const { code, lang, target, final, status, source } = finding;
  const reasons = () => ({
    "single-page": pick(locale, "단일 URL 점검이라 상대 페이지를 수집하지 않음", "single-URL audit; counterpart pages were not collected"),
    limit: pick(locale, "수집 한도에 도달해 상대 페이지를 점검하지 않음", "collection limit reached before the counterpart was audited"),
    "outside-sample": pick(locale, "이번 수집 범위 밖의 페이지", "outside the collected sample"),
    "fetch-error": pick(locale, "상대 페이지 수집 실패", "the counterpart could not be fetched"),
  })[finding.reason];
  switch (code) {
    case "invalid-code": return pick(locale, `잘못된 언어 코드 "${lang || "(비어 있음)"}" → ${target} (${sourceName(source, locale)}). ko, en-CA, zh-Hant, x-default 형식을 사용하세요.`,
      `Invalid language code "${lang || "(empty)"}" → ${target} (${sourceName(source, locale)}). Use forms such as ko, en-CA, zh-Hant or x-default.`);
    case "not-absolute": return pick(locale, `${lang}: 인증정보 없는 HTTP(S) 절대 URL이 필요합니다: ${target || "(비어 있음)"} (${sourceName(source, locale)})`,
      `${lang}: an absolute HTTP(S) URL without credentials is required: ${target || "(empty)"} (${sourceName(source, locale)})`);
    case "omitted": return pick(locale, `같은 유형의 hreflang 지적 ${finding.count}건을 생략했습니다 (${finding.of}).`, `${finding.count} more hreflang findings of the same kind were omitted (${finding.of}).`);
    case "conflict": {
      const list = listed(finding.targets.map(({ url, sources }) => `${url} (${sources.map((name) => sourceName(name, locale)).join(", ")})`), locale, " · ");
      return pick(locale, `${lang} 하나가 서로 다른 URL을 가리킵니다: ${list}`, `${lang} points to different URLs: ${list}`);
    }
    case "x-default": return pick(locale, "x-default 선언 없음(선택). 일치하는 언어가 없는 사용자를 위한 기본 URL이 필요하면 추가하세요.",
      "No x-default declaration (optional). Add one to name a fallback URL for unmatched languages.");
    case "local-file": return pick(locale, "로컬 파일은 배포 URL을 알 수 없어 자기 참조와 상호 참조를 확인하지 않았습니다.",
      "Self and return references are unverified because a local file has no deployment URL.");
    case "missing-self": return pick(locale, `자기 자신(${target})을 가리키는 hreflang 선언이 없습니다.`, `No hreflang declaration points back to this page (${target}).`);
    case "missing-return": return pick(locale, `${target} 페이지에 ${source}의 언어에 맞는 hreflang 반환 링크가 없습니다.`, `${target} has no hreflang return link to ${source} for the source language.`);
    case "unverified": return pick(locale, `상호 참조 미확인 (${reasons()}): ${listed(finding.targets, locale)}`, `Return references unverified (${reasons()}): ${listed(finding.targets, locale)}`);
    case "page-redirect": return pick(locale, `사이트맵이 언어 대안을 선언한 페이지 ${target}이 ${final}(으)로 리다이렉트됩니다.`, `The sitemap declares alternates on ${target}, which redirects to ${final}.`);
    case "target-redirect": return pick(locale, `대체 URL ${target}이 ${final}(으)로 리다이렉트됩니다.`, `Alternate URL ${target} redirects to ${final}.`);
    case "target-http-error": return pick(locale, `대체 URL ${target}이 HTTP ${status}를 반환합니다.`, `Alternate URL ${target} returns HTTP ${status}.`);
    case "target-noindex": return pick(locale, `대체 URL ${target}에 색인 제외 지시가 있습니다.`, `Alternate URL ${target} has an exclusion directive.`);
    case "target-canonical": return pick(locale, `대체 URL ${target}의 canonical이 다른 주소(${final})를 가리킵니다.`, `Alternate URL ${target} declares a different canonical (${final}).`);
    case "target-language": return pick(locale, `${target}을 ${lang}(으)로 선언했지만 그 페이지는 자신을 ${final}(으)로 선언합니다.`, `${target} is declared as ${lang}, but it declares itself as ${final}.`);
    case "canonical-language": return pick(locale, `canonical이 다른 언어(${lang}) 버전을 가리킵니다: ${target}`, `The canonical points to another language version (${lang}): ${target}`);
    case "canonical-redirect": return pick(locale, `canonical 대상 ${target}이 ${final}(으)로 리다이렉트됩니다.`, `Canonical target ${target} redirects to ${final}.`);
    case "canonical-http-error": return pick(locale, `canonical 대상 ${target}이 HTTP ${status}를 반환합니다.`, `Canonical target ${target} returns HTTP ${status}.`);
    case "canonical-noindex": return pick(locale, `canonical 대상 ${target}에 색인 제외 지시가 있습니다.`, `Canonical target ${target} has an exclusion directive.`);
    default: return code;
  }
}

export function summarizeDeclarations(declarations, locale) {
  const bySource = ["html", "http-header", "sitemap"]
    .map((source) => [source, declarations.filter((entry) => entry.source === source).length])
    .filter(([, count]) => count)
    .map(([source, count]) => `${sourceName(source, locale)} ${count}`).join(", ");
  const languages = listed(unique(declarations.map((entry) => entry.lang).filter(Boolean)), locale);
  return pick(locale, `선언 ${declarations.length}개 (${languages}) · 출처: ${bySource}`, `${declarations.length} declarations (${languages}) · Sources: ${bySource}`);
}
