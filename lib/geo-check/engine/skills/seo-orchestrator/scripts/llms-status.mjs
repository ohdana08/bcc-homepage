export const LLMS_STATUS_COPY = {
  en: {
    missing: "Optional file not published",
    forbidden: "Access denied. File existence unverified",
    unverified: "File existence unverified",
    fetchFailed: "Could not fetch. File existence unverified",
    challenge: "Access challenge. File existence unverified",
    htmlResponse: "Response returned HTML instead of a Markdown file",
    htmlFragment: "Found an HTML fragment. Check the Markdown file format",
    fixHtml: "Check the static-file routing and SPA fallback. Serve each published file as Markdown or return HTTP 404 at its unpublished path.",
    checkAccess: "Check the HTTP response and any access restrictions before deciding whether to add these files.",
    addOptional: "Optional: list key pages in /llms.txt for tools that read it. Google Search does not use this file.",
  },
  ko: {
    missing: "선택 파일 미게시",
    forbidden: "접근 거부 · 파일 존재 여부 확인 불가",
    unverified: "파일 존재 여부 확인 불가",
    fetchFailed: "요청 실패 · 파일 존재 여부 확인 불가",
    challenge: "접근 확인 응답 · 파일 존재 여부 확인 불가",
    htmlResponse: "Markdown 파일 경로에서 HTML을 반환했습니다",
    htmlFragment: "HTML 조각이 확인되었습니다. Markdown 파일 형식을 확인하세요",
    fixHtml: "정적 파일 라우팅과 SPA 폴백을 확인해 줘. 게시할 파일은 Markdown으로 응답하고, 미게시 경로는 HTTP 404를 반환하도록 구성해 줘.",
    checkAccess: "파일 추가를 판단하기 전에 HTTP 응답과 접근 제한 원인을 확인해 줘.",
    addOptional: "선택 사항: /llms.txt를 읽는 도구를 위해 핵심 페이지 목록을 제공할 수 있어. Google 검색은 이 파일을 사용하지 않아.",
  },
  ja: {
    missing: "任意ファイルは未公開",
    forbidden: "アクセス拒否。ファイルの有無は未確認",
    unverified: "ファイルの有無は未確認",
    fetchFailed: "取得に失敗。ファイルの有無は未確認",
    challenge: "アクセス確認画面。ファイルの有無は未確認",
    htmlResponse: "Markdown ファイルに代わって HTML が返されました",
    htmlFragment: "HTML の断片を検出しました。Markdown ファイルの形式を確認してください",
    fixHtml: "静的ファイルのルーティングと SPA フォールバックを確認してください。公開するファイルは Markdown で配信し、未公開のパスは HTTP 404 を返してください。",
    checkAccess: "ファイルを追加するか判断する前に、HTTP レスポンスとアクセス制限を確認してください。",
    addOptional: "任意: /llms.txt に対応するツール向けに主要ページを列挙できます。Google 検索はこのファイルを使用しません。",
  },
  es: {
    missing: "Archivo opcional sin publicar",
    forbidden: "Acceso denegado. No se pudo verificar si existe el archivo",
    unverified: "No se pudo verificar si existe el archivo",
    fetchFailed: "Error al acceder. No se pudo verificar si existe el archivo",
    challenge: "Verificación de acceso. No se pudo confirmar si existe el archivo",
    htmlResponse: "La ruta del archivo Markdown devolvió HTML",
    htmlFragment: "Se detectó un fragmento HTML. Comprueba el formato Markdown del archivo",
    fixHtml: "Comprueba el enrutamiento de archivos estáticos y la ruta de respaldo de la SPA. Sirve los archivos publicados en Markdown y devuelve HTTP 404 para las rutas sin publicar.",
    checkAccess: "Revisa la respuesta HTTP y las restricciones de acceso antes de decidir si se deben añadir estos archivos.",
    addOptional: "Opcional: enumera las páginas clave en /llms.txt para las herramientas que lo leen. La Búsqueda de Google no utiliza este archivo.",
  },
  zh: {
    missing: "可选文件未发布",
    forbidden: "访问被拒绝，无法确认文件是否存在",
    unverified: "无法确认文件是否存在",
    fetchFailed: "请求失败，无法确认文件是否存在",
    challenge: "返回访问验证，无法确认文件是否存在",
    htmlResponse: "Markdown 文件路径返回了 HTML",
    htmlFragment: "检测到 HTML 片段，请检查 Markdown 文件格式",
    fixHtml: "请检查静态文件路由和 SPA 回退。已发布的文件应返回 Markdown，未发布的路径应返回 HTTP 404。",
    checkAccess: "请先检查 HTTP 响应和访问限制，再决定是否添加这些文件。",
    addOptional: "可选：在 /llms.txt 中列出主要页面，供支持该文件的工具使用。Google 搜索不使用此文件。",
  },
};

export function llmsHttpFinding({ status, redirected }, lang) {
  if (status >= 200 && status < 300) return null;
  const copy = LLMS_STATUS_COPY[lang] ?? LLMS_STATUS_COPY.en;
  if (!status) return { missing: false, level: "INFO", detail: copy.fetchFailed };
  // A redirected 404 or 410 can indicate a broken destination.
  const missing = (status === 404 || status === 410) && !redirected;
  const message = missing ? copy.missing : status === 403 ? copy.forbidden : copy.unverified;
  return { missing, level: missing ? "INFO" : "WARN", detail: `HTTP ${status} · ${message}` };
}

export function llmsContentFinding({ status, contentType = "", body = "", cfMitigated, errorKind, reason }, lang) {
  if (status < 200 || status >= 300 || !status) return null;
  const copy = LLMS_STATUS_COPY[lang] ?? LLMS_STATUS_COPY.en;
  if (reason === "access-challenge" || String(cfMitigated ?? "").trim().toLowerCase() === "challenge") {
    return { reason: "access-challenge", level: "WARN", detail: `HTTP ${status} · ${copy.challenge}` };
  }
  const mime = String(contentType).split(";")[0].trim().toLowerCase();
  const start = String(body).replace(/^\s*(?:(?:<!--[\s\S]*?-->|<\?xml\b[^?]*\?>)\s*)*/i, "");
  const html = reason === "html-response" || mime === "text/html" || mime === "application/xhtml+xml" ||
    /^(?:<!doctype\s+html\b|<(?:html|head|body)\b)/i.test(start);
  if (html) return { reason: "html-response", level: status === 200 ? "FAIL" : "WARN", detail: `HTTP ${status} · ${copy.htmlResponse}` };
  if (errorKind || reason === "body-unavailable") {
    return { reason: "body-unavailable", level: "WARN", detail: `HTTP ${status} · ${copy.fetchFailed}` };
  }
  if (reason === "html-fragment" || /^<(?:title|div|main|h1)\b/i.test(start)) {
    return { reason: "html-fragment", level: "WARN", detail: `HTTP ${status} · ${copy.htmlFragment}` };
  }
  return null;
}

export function localizeLlmsItems(items, files, lang) {
  return items.map(item => {
    if (item.category !== "llms") return item;
    const file = files.find(entry => entry.path === item.label);
    const finding = file && (llmsHttpFinding(file, lang) ?? llmsContentFinding(file, lang));
    return finding ? { ...item, detail: finding.detail } : item;
  });
}

export function llmsPromptLines(files, lang) {
  const copy = LLMS_STATUS_COPY[lang] ?? LLMS_STATUS_COPY.en;
  const unavailable = files.filter(file => !file.present);
  const html = unavailable.filter(file => file.reason === "html-response");
  const unverified = unavailable.filter(file => file.reason !== "html-response" && !llmsHttpFinding(file, lang)?.missing);
  const hint = (rows, guidance) => `- ${guidance} ${rows.map(({ path, status }) => status ? `${path} (HTTP ${status})` : path).join(", ")}`;
  const lines = [];
  if (html.length) lines.push(hint(html, copy.fixHtml));
  if (unverified.length) lines.push(hint(unverified, copy.checkAccess));
  if (!lines.length && unavailable.length === 2) lines.push(`- ${copy.addOptional}`);
  return lines;
}
