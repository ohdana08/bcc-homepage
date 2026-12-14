// HTTP Link 헤더(RFC 8288) 해석. CLI와 웹이 canonical·hreflang 판정에 같은 결과를 사용한다.
// 브라우저 확장은 hreflang 모듈의 의존 파일로 사본을 읽는다.

// RFC 3986: 퍼센트 인코딩의 16진수 대소문자와 비예약 문자의 인코딩 여부는 같은 URL이다.
export function normalizeEscapes(href) {
  return href.replace(/%[\da-f]{2}/gi, (escape) => {
    const char = String.fromCharCode(parseInt(escape.slice(1), 16));
    return /[A-Za-z0-9._~-]/.test(char) ? char : escape.toUpperCase();
  });
}

// 비교용 URL: 프래그먼트를 제외하고 퍼센트 인코딩 표기를 맞춘다.
export function comparableUrl(href) {
  const url = new URL(href);
  url.hash = "";
  return normalizeEscapes(url.href);
}

export function webUrlOrNull(value, base) {
  try {
    const url = new URL(value, base || undefined);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function parseLine(line, out) {
  let i = 0;
  const space = () => { while (/\s/.test(line[i] ?? "")) i++; };
  const until = (stop) => { const start = i; while (i < line.length && !stop.test(line[i])) i++; return line.slice(start, i); };
  function quoted() {
    let value = "";
    for (i++; i < line.length && line[i] !== '"'; i++) {
      if (line[i] === "\\" && i + 1 < line.length) i++;
      value += line[i];
    }
    i++;
    return value;
  }
  while (i < line.length) {
    space();
    if (line[i] !== "<") {
      until(/[,<]/);
      if (line[i] === ",") i++;
      continue;
    }
    const end = line.indexOf(">", i + 1);
    if (end < 0) return;
    const href = line.slice(i + 1, end).trim();
    i = end + 1;
    const params = [];
    while (i < line.length) {
      space();
      if (line[i] === ",") { i++; break; }
      if (line[i] !== ";") { until(/[;,]/); continue; }
      i++;
      space();
      const name = until(/[=;,]/).trim().toLowerCase();
      let value = "";
      if (line[i] === "=") {
        i++;
        space();
        value = line[i] === '"' ? quoted() : until(/[;,]/).trim();
      }
      if (name) params.push([name, value]);
    }
    out.push({ href, params });
  }
}

// HTTP 헤더는 latin1로 읽힌다. UTF-8 바이트가 그대로 온 값은 복원해 HTML 선언과 비교한다.
function utf8Line(line) {
  if (!/[\x80-\xff]/.test(line) || /[^\x00-\xff]/.test(line)) return line;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(line, (char) => char.charCodeAt(0)));
  } catch {
    return line;
  }
}

export function parseLinkHeader(values, baseUrl) {
  const raw = [];
  for (const line of [values].flat()) if (typeof line === "string") parseLine(utf8Line(line), raw);
  // anchor가 있으면 다른 자원에 대한 관계이므로 이 페이지의 선언으로 보지 않는다.
  return raw.filter(({ params }) => !params.some(([name]) => name === "anchor")).map(({ href, params }) => ({
    href,
    url: webUrlOrNull(href, baseUrl),
    rels: (params.find(([name]) => name === "rel")?.[1] ?? "").toLowerCase().split(/\s+/).filter(Boolean),
    hreflang: params.filter(([name]) => name === "hreflang").map(([, value]) => value.trim()).filter(Boolean),
  }));
}
