export const SOCIAL_PREVIEW_PLATFORMS = ["x", "linkedin", "slack", "discord", "kakao"];

export const SOCIAL_PREVIEW_COPY = {
  en: {
    title: "Social Card Preview",
    note: "Simulated layout from current Open Graph, Twitter Card, and theme-color tags.",
    noImage: "No og:image / twitter:image",
    noDesc: "No description tag found",
    platforms: { x: "X", linkedin: "LinkedIn", slack: "Slack", discord: "Discord", kakao: "KakaoTalk" },
  },
  ko: {
    title: "소셜 카드 미리보기",
    note: "현재 페이지의 Open Graph·Twitter Card·theme-color 태그를 바탕으로 시뮬레이션한 화면입니다.",
    noImage: "og:image / twitter:image 없음",
    noDesc: "설명 메타 태그가 없습니다",
    platforms: { x: "X", linkedin: "LinkedIn", slack: "Slack", discord: "Discord", kakao: "카카오톡" },
  },
  ja: {
    title: "SNSカードプレビュー",
    note: "現在の Open Graph・Twitter Card・theme-color タグから再現した表示イメージです。",
    noImage: "og:image / twitter:image なし",
    noDesc: "説明メタタグがありません",
    platforms: { x: "X", linkedin: "LinkedIn", slack: "Slack", discord: "Discord", kakao: "KakaoTalk" },
  },
  es: {
    title: "Vista previa de tarjeta social",
    note: "Simulación generada a partir de las etiquetas Open Graph, Twitter Card y theme-color actuales.",
    noImage: "Sin og:image / twitter:image",
    noDesc: "No se encontró etiqueta de descripción",
    platforms: { x: "X", linkedin: "LinkedIn", slack: "Slack", discord: "Discord", kakao: "KakaoTalk" },
  },
  zh: {
    title: "社交分享卡片预览",
    note: "根据当前页面的 Open Graph、Twitter Card 和 theme-color 标签模拟的展示效果。",
    noImage: "未设置 og:image / twitter:image",
    noDesc: "未检测到描述标签",
    platforms: { x: "X", linkedin: "LinkedIn", slack: "Slack", discord: "Discord", kakao: "KakaoTalk" },
  },
};

export function extractSocialPreview({ url, title = "", meta = {}, favicon = "" } = {}) {
  let host = "";
  let baseUrl = null;
  try {
    const parsed = new URL(url);
    host = parsed.host;
    baseUrl = parsed.href;
  } catch {
    host = "";
  }

  const safeHttpUrl = (raw) => {
    const value = String(raw || "").trim();
    if (!value) return null;
    try {
      const resolved = baseUrl ? new URL(value, baseUrl) : new URL(value);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return null;
      return resolved.href;
    } catch {
      return null;
    }
  };

  const rawTheme = String(meta["theme-color"] || "").trim();
  const themeColor = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(rawTheme) ? rawTheme : null;
  const clean = (v, max = 200) => String(v || "").trim().replace(/\s+/gu, " ").slice(0, max);

  const ogTitle = clean(meta["og:title"], 160);
  const pageTitle = clean(title, 160);
  const ogDesc = clean(meta["og:description"], 260);
  const metaDesc = clean(meta.description, 260);
  const ogImage = safeHttpUrl(meta["og:image"]);
  const twImage = safeHttpUrl(meta["twitter:image"]);
  const twCard = clean(meta["twitter:card"], 40).toLowerCase();

  return {
    url: baseUrl || String(url || ""),
    host,
    siteName: clean(meta["og:site_name"], 80) || host,
    title: ogTitle || pageTitle || host,
    description: ogDesc || metaDesc || "",
    image: ogImage,
    twitterCard: twCard === "summary_large_image" ? "summary_large_image" : "summary",
    twitterTitle: clean(meta["twitter:title"], 160) || ogTitle || pageTitle || host,
    twitterDescription: clean(meta["twitter:description"], 260) || ogDesc || metaDesc || "",
    twitterImage: twImage || ogImage,
    themeColor,
    favicon: safeHttpUrl(favicon),
  };
}

export function renderSocialPreview(preview, lang, esc, activePlatform = "x") {
  if (!preview || !preview.url) return "";
  const copy = SOCIAL_PREVIEW_COPY[lang] || SOCIAL_PREVIEW_COPY.en;
  const platform = SOCIAL_PREVIEW_PLATFORMS.includes(activePlatform) ? activePlatform : "x";
  const safeImg = (src) => (src && /^https?:\/\//i.test(src) ? src : null);
  const accent = preview.themeColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(preview.themeColor) ? preview.themeColor : "#1b3a2d";

  const tabs = SOCIAL_PREVIEW_PLATFORMS.map((id) => {
    const active = id === platform;
    return `<button type="button" role="tab" aria-selected="${active ? "true" : "false"}" class="sp-tab${active ? " active" : ""}" data-preview-platform="${id}">${esc(copy.platforms[id])}</button>`;
  }).join("");

  const imgBox = (src, cls) => (src
    ? `<div class="${cls}"><img src="${esc(src)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></div>`
    : `<div class="${cls} sp-empty">${esc(copy.noImage)}</div>`);

  const titleText = platform === "x" ? (preview.twitterTitle || preview.title || preview.host) : (preview.title || preview.host);
  const descText = platform === "x"
    ? (preview.twitterDescription || preview.description || copy.noDesc)
    : (preview.description || copy.noDesc);
  const cardImg = platform === "x" ? safeImg(preview.twitterImage || preview.image) : safeImg(preview.image);
  const site = preview.siteName || preview.host;

  let cardHtml = "";
  if (platform === "x") {
    if (preview.twitterCard === "summary_large_image") {
      cardHtml = `<div class="sp-card sp-x-large">${imgBox(cardImg, "sp-media-wide")}<div class="sp-body"><div class="sp-domain">${esc(preview.host)}</div><div class="sp-title">${esc(titleText)}</div><div class="sp-desc">${esc(descText)}</div></div></div>`;
    } else {
      cardHtml = `<div class="sp-card sp-x-compact">${imgBox(cardImg, "sp-media-square")}<div class="sp-body"><div class="sp-domain">${esc(preview.host)}</div><div class="sp-title">${esc(titleText)}</div><div class="sp-desc">${esc(descText)}</div></div></div>`;
    }
  } else if (platform === "linkedin") {
    cardHtml = `<div class="sp-card sp-linkedin">${imgBox(cardImg, "sp-media-wide")}<div class="sp-body"><div class="sp-title">${esc(titleText)}</div><div class="sp-domain">${esc(preview.host)}</div></div></div>`;
  } else if (platform === "slack") {
    cardHtml = `<div class="sp-card sp-slack"><div class="sp-slack-bar"></div><div class="sp-body"><div class="sp-domain">${esc(site)}</div><div class="sp-title">${esc(titleText)}</div><div class="sp-desc">${esc(descText)}</div>${cardImg ? `<div class="sp-media-slack"><img src="${esc(cardImg)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></div>` : `<div class="sp-empty-inline">${esc(copy.noImage)}</div>`}</div></div>`;
  } else if (platform === "discord") {
    cardHtml = `<div class="sp-card sp-discord" style="border-left-color:${esc(accent)}"><div class="sp-body"><div class="sp-domain">${esc(site)}</div><div class="sp-title">${esc(titleText)}</div><div class="sp-desc">${esc(descText)}</div>${cardImg ? `<div class="sp-media-discord"><img src="${esc(cardImg)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></div>` : `<div class="sp-empty-inline">${esc(copy.noImage)}</div>`}</div></div>`;
  } else {
    cardHtml = `<div class="sp-card sp-kakao">${imgBox(cardImg, "sp-media-wide")}<div class="sp-body"><div class="sp-title">${esc(titleText)}</div><div class="sp-desc">${esc(descText)}</div><div class="sp-domain">${esc(preview.host)}</div></div></div>`;
  }

  return `<section class="card sp-section" id="social-preview-section"><div class="section-head"><span>${esc(copy.title)}</span></div><div class="scope-note">${esc(copy.note)}</div><div class="sp-tabs" role="tablist">${tabs}</div><div class="sp-stage">${cardHtml}</div></section>`;
}
