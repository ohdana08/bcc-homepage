export const FRAMEWORK_SPECS = {
  nextjs: {
    id: "nextjs",
    name: "Next.js",
    hint: {
      en: "Detected framework: Next.js. Prefer the Metadata API (export const metadata / generateMetadata in app/layout.tsx or page.tsx), app/robots.ts, app/sitemap.ts, and public/llms.txt.",
      ko: "감지된 프레임워크: Next.js. App Router의 Metadata API(app/layout.tsx·page.tsx의 metadata/generateMetadata), app/robots.ts, app/sitemap.ts, public/llms.txt 기준으로 수정해 줘.",
      ja: "検出フレームワーク: Next.js。App Router の Metadata API（app/layout.tsx / page.tsx の metadata・generateMetadata）、app/robots.ts、app/sitemap.ts、public/llms.txt を基準に修正してください。",
      es: "Framework detectado: Next.js. Usa la Metadata API (export const metadata / generateMetadata en app/layout.tsx o page.tsx), app/robots.ts, app/sitemap.ts y public/llms.txt.",
      zh: "检测到的框架：Next.js。请优先使用 Metadata API（app/layout.tsx 或 page.tsx 中的 metadata / generateMetadata）、app/robots.ts、app/sitemap.ts 和 public/llms.txt。",
    },
  },
  nuxt: {
    id: "nuxt",
    name: "Nuxt",
    hint: {
      en: "Detected framework: Nuxt. Prefer useSeoMeta() / useHead(), nuxt.config.ts app.head, and public/robots.txt or @nuxtjs/robots.",
      ko: "감지된 프레임워크: Nuxt. useSeoMeta() / useHead(), nuxt.config.ts의 app.head, public/robots.txt(또는 @nuxtjs/robots) 기준으로 수정해 줘.",
      ja: "検出フレームワーク: Nuxt。useSeoMeta() / useHead()、nuxt.config.ts の app.head、public/robots.txt（または @nuxtjs/robots）を基準に修正してください。",
      es: "Framework detectado: Nuxt. Usa useSeoMeta() / useHead(), app.head en nuxt.config.ts y public/robots.txt o @nuxtjs/robots.",
      zh: "检测到的框架：Nuxt。请优先使用 useSeoMeta() / useHead()、nuxt.config.ts 的 app.head，以及 public/robots.txt 或 @nuxtjs/robots。",
    },
  },
  astro: {
    id: "astro",
    name: "Astro",
    hint: {
      en: "Detected framework: Astro. Update shared <head> layout components, astro.config.* site URL, @astrojs/sitemap, and public/robots.txt or public/llms.txt.",
      ko: "감지된 프레임워크: Astro. 공용 <head> 레이아웃 컴포넌트, astro.config.*의 site 설정, @astrojs/sitemap, public/robots.txt·public/llms.txt 기준으로 수정해 줘.",
      ja: "検出フレームワーク: Astro。共通の <head> レイアウトコンポーネント、astro.config.* の site 設定、@astrojs/sitemap、public/robots.txt・public/llms.txt を基準に修正してください。",
      es: "Framework detectado: Astro. Actualiza el layout común <head>, la opción site en astro.config.*, @astrojs/sitemap y public/robots.txt o public/llms.txt.",
      zh: "检测到的框架：Astro。请更新公共 <head> 布局组件、astro.config.* 的 site 配置、@astrojs/sitemap 以及 public/robots.txt 或 public/llms.txt。",
    },
  },
  sveltekit: {
    id: "sveltekit",
    name: "SvelteKit",
    hint: {
      en: "Detected framework: SvelteKit. Update <svelte:head> in +layout.svelte / +page.svelte, src/app.html, and static/robots.txt or static/llms.txt.",
      ko: "감지된 프레임워크: SvelteKit. +layout.svelte / +page.svelte의 <svelte:head>, src/app.html, static/robots.txt·static/llms.txt 기준으로 수정해 줘.",
      ja: "検出フレームワーク: SvelteKit。+layout.svelte / +page.svelte の <svelte:head>、src/app.html、static/robots.txt・static/llms.txt を基準に修正してください。",
      es: "Framework detectado: SvelteKit. Actualiza <svelte:head> en +layout.svelte / +page.svelte, src/app.html y static/robots.txt o static/llms.txt.",
      zh: "检测到的框架：SvelteKit。请更新 +layout.svelte / +page.svelte 中的 <svelte:head>、src/app.html 以及 static/robots.txt 或 static/llms.txt。",
    },
  },
  remix: {
    id: "remix",
    name: "Remix",
    hint: {
      en: "Detected framework: Remix. Update route meta() / links() exports in app/root.tsx and route files, plus public/robots.txt.",
      ko: "감지된 프레임워크: Remix. app/root.tsx 및 라우트 파일의 meta() / links() export와 public/robots.txt 기준으로 수정해 줘.",
      ja: "検出フレームワーク: Remix。app/root.tsx やルートファイルの meta() / links() エクスポートと public/robots.txt を基準に修正してください。",
      es: "Framework detectado: Remix. Actualiza los exports meta() y links() en app/root.tsx y rutas, además de public/robots.txt.",
      zh: "检测到的框架：Remix。请更新 app/root.tsx 和路由文件中的 meta() / links() 导出以及 public/robots.txt。",
    },
  },
  gatsby: {
    id: "gatsby",
    name: "Gatsby",
    hint: {
      en: "Detected framework: Gatsby. Update the Head export in page templates, gatsby-config.*, and static/robots.txt.",
      ko: "감지된 프레임워크: Gatsby. 페이지 템플릿의 Head export, gatsby-config.*, static/robots.txt 기준으로 수정해 줘.",
      ja: "検出フレームワーク: Gatsby。ページテンプレートの Head エクスポート、gatsby-config.*、static/robots.txt を基準に修正してください。",
      es: "Framework detectado: Gatsby. Actualiza el export Head en las plantillas, gatsby-config.* y static/robots.txt.",
      zh: "检测到的框架：Gatsby。请更新页面模板中的 Head 导出、gatsby-config.* 和 static/robots.txt。",
    },
  },
  vite: {
    id: "vite",
    name: "Vite",
    hint: {
      en: "Detected framework: Vite SPA. Update index.html meta/OG/JSON-LD tags (or your router head manager) and place robots.txt / llms.txt in public/.",
      ko: "감지된 프레임워크: Vite SPA. index.html의 메타·OG·JSON-LD 태그(또는 라우터 헤드 매니저)를 수정하고 robots.txt·llms.txt는 public/에 배치해 줘.",
      ja: "検出フレームワーク: Vite SPA。index.html のメタ・OG・JSON-LD タグ（またはルーターのヘッド管理）を更新し、robots.txt・llms.txt は public/ に配置してください。",
      es: "Framework detectado: Vite SPA. Actualiza las etiquetas meta/OG/JSON-LD en index.html y coloca robots.txt / llms.txt en public/.",
      zh: "检测到的框架：Vite SPA。请更新 index.html 中的 meta/OG/JSON-LD 标签，并将 robots.txt / llms.txt 放在 public/ 目录下。",
    },
  },
  wordpress: {
    id: "wordpress",
    name: "WordPress",
    hint: {
      en: "Detected platform: WordPress. Update SEO plugin settings (Yoast / Rank Math) or theme header.php, and verify virtual/physical robots.txt.",
      ko: "감지된 플랫폼: WordPress. SEO 플러그인(Yoast·Rank Math) 설정이나 테마 header.php를 수정하고, 가상/실제 robots.txt를 확인해 줘.",
      ja: "検出プラットフォーム: WordPress。SEOプラグイン（Yoast / Rank Math）やテーマの header.php を更新し、robots.txt を確認してください。",
      es: "Plataforma detectada: WordPress. Actualiza el plugin SEO (Yoast / Rank Math) o header.php del tema y verifica robots.txt.",
      zh: "检测到的平台：WordPress。请更新 SEO 插件（Yoast / Rank Math）或主题 header.php，并检查 robots.txt。",
    },
  },
  shopify: {
    id: "shopify",
    name: "Shopify",
    hint: {
      en: "Detected platform: Shopify. Update theme.liquid meta/OG/JSON-LD snippets and templates/robots.txt.liquid.",
      ko: "감지된 플랫폼: Shopify. theme.liquid의 메타·OG·JSON-LD 스니펫과 templates/robots.txt.liquid 기준으로 수정해 줘.",
      ja: "検出プラットフォーム: Shopify。theme.liquid のメタ・OG・JSON-LD スニペットおよび templates/robots.txt.liquid を更新してください。",
      es: "Plataforma detectada: Shopify. Actualiza los snippets meta/OG/JSON-LD en theme.liquid y templates/robots.txt.liquid.",
      zh: "检测到的平台：Shopify。请更新 theme.liquid 中的 meta/OG/JSON-LD 代码片段以及 templates/robots.txt.liquid。",
    },
  },
  webflow: {
    id: "webflow",
    name: "Webflow",
    hint: {
      en: "Detected platform: Webflow. Update Page Settings (SEO & Open Graph), Project Settings > SEO robots.txt, and custom JSON-LD head code.",
      ko: "감지된 플랫폼: Webflow. Page Settings(SEO·Open Graph), Project Settings > SEO의 robots.txt, 커스텀 head JSON-LD 기준으로 수정해 줘.",
      ja: "検出プラットフォーム: Webflow。Page Settings（SEO・Open Graph）、Project Settings > SEO の robots.txt、カスタム head の JSON-LD を更新してください。",
      es: "Plataforma detectada: Webflow. Actualiza Page Settings (SEO y Open Graph), robots.txt en Project Settings > SEO y el código JSON-LD en head.",
      zh: "检测到的平台：Webflow。请更新 Page Settings（SEO 与 Open Graph）、Project Settings > SEO 中的 robots.txt 及自定义 head JSON-LD。",
    },
  },
};

export function detectFramework({ html = "", meta = {}, domHints = null } = {}) {
  const generator = String(meta.generator || domHints?.generator || "").toLowerCase();
  const src = String(html || "");

  const pick = (id) => {
    const spec = FRAMEWORK_SPECS[id];
    return spec ? { id: spec.id, name: spec.name } : null;
  };

  if (domHints?.hasNextData || /<script[^>]+id=["']__NEXT_DATA__["']|\/_next\/static\/|next-route-announcer/i.test(src) || generator.includes("next.js")) {
    return pick("nextjs");
  }
  if (domHints?.hasNuxt || /id=["']__nuxt["']|window\.__NUXT__|\/_nuxt\//i.test(src) || generator.includes("nuxt")) {
    return pick("nuxt");
  }
  if (domHints?.hasAstro || /<astro-island\b/i.test(src) || generator.includes("astro")) {
    return pick("astro");
  }
  if (domHints?.hasSvelteKit || /data-sveltekit-|\/_app\/immutable\//i.test(src)) {
    return pick("sveltekit");
  }
  if (domHints?.hasRemix || /window\.__remixContext/i.test(src)) {
    return pick("remix");
  }
  if (domHints?.hasGatsby || /id=["']___gatsby["']/i.test(src) || generator.includes("gatsby")) {
    return pick("gatsby");
  }
  if (domHints?.hasShopify || /cdn\.shopify\.com|Shopify\.theme/i.test(src)) {
    return pick("shopify");
  }
  if (domHints?.hasWebflow || /data-wf-site=/i.test(src) || generator.includes("webflow")) {
    return pick("webflow");
  }
  if (domHints?.hasWordPress || /\/wp-content\/|\/wp-includes\//i.test(src) || generator.includes("wordpress")) {
    return pick("wordpress");
  }
  if (domHints?.hasVite || /\/@vite\/client|type=["']module["'][^>]+src=["']\/src\/main\./i.test(src)) {
    return pick("vite");
  }
  return null;
}

export function frameworkPromptLine(framework, lang = "en") {
  if (!framework?.id) return null;
  const spec = FRAMEWORK_SPECS[framework.id];
  if (!spec) return null;
  return spec.hint[lang] || spec.hint.en;
}
