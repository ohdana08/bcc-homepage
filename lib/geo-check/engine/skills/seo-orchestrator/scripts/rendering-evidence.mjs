import { extractPageContent, parseHtml } from "./html.mjs";
import { analyzeJsonLd } from "./structured-data.mjs";

const brief = (value, limit) => typeof value === "string" ? value.trim().replace(/\s+/gu, " ").slice(0, limit) || null : null;

// Store comparison evidence instead of retaining HTML or body text from an audit.
export function renderingEvidence(html, { parsed = parseHtml(html), structuredData = analyzeJsonLd(parsed.jsonLd), bodyComplete = true } = {}) {
  const description = parsed.metaTags.find(tag => tag.name?.trim().toLowerCase() === "description" && typeof tag.content === "string");
  return {
    title: brief(parsed.title, 240),
    description: brief(description?.content, 400),
    jsonLdBlocks: parsed.jsonLd.length,
    jsonLdTypes: structuredData.types.slice(0, 40).map(type => type.slice(0, 120)),
    bodyChars: extractPageContent(html).text.length,
    bodyComplete,
  };
}

export function compareRenderingEvidence(server, rendered) {
  const before = server ?? null;
  const after = rendered ?? null;
  if (!before?.bodyComplete || !after?.bodyComplete) {
    const reason = !before ? "static-evidence-unavailable" : !after ? "rendered-evidence-unavailable" : "incomplete-html";
    return { status: "unverified", reason, before, after, findings: [] };
  }
  const findings = [];
  for (const field of ["title", "description"]) {
    if (!before[field] && after[field]) findings.push({ field, code: "client-only" });
    else if (before[field] && !after[field]) findings.push({ field, code: "removed-on-render" });
    else if (before[field] !== after[field]) findings.push({ field, code: "changed-on-render" });
  }
  if (!before.jsonLdBlocks && after.jsonLdBlocks) findings.push({ field: "json-ld", code: "client-only" });
  else if (before.jsonLdBlocks && !after.jsonLdBlocks) findings.push({ field: "json-ld", code: "removed-on-render" });
  else {
    const types = Array.from(new Set(after.jsonLdTypes.filter(type => !before.jsonLdTypes.includes(type)))).sort();
    if (types.length) findings.push({ field: "json-ld", code: "client-types-added", types });
  }
  if (!before.bodyChars && after.bodyChars) findings.push({ field: "body", code: "client-only" });
  else if (before.bodyChars && !after.bodyChars) findings.push({ field: "body", code: "removed-on-render" });
  else if (before.bodyChars < 200 && after.bodyChars >= 200 && after.bodyChars >= 2 * before.bodyChars) {
    findings.push({ field: "body", code: "client-content-growth" });
  }
  return { status: "compared", before, after, findings };
}
