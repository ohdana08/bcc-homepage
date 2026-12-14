// All text describes the consumer, the signal it reads, and the decision or display it informs.
const entry = (en, ko, ja, es, zh, source) => ({ en, ko, ja, es, zh, ...(source && { source }) });
const google = "https://developers.google.com/search/docs/";
const xCards = "https://web.archive.org/web/20260204074639/https://developer.x.com/en/docs/x-for-websites/cards/overview/summary-card-with-large-image";
const og = "https://ogp.me/";

export const TECHNICAL_CHECK_HELP = {
  general: entry(
    "Site maintainers use this audit finding to see what was observed and decide whether to investigate it.",
    "사이트 운영자는 이 점검 항목에서 관측된 근거를 보고 추가 확인이 필요한지 판단합니다.",
    "サイト運営者がこの診断結果で観測結果を確認し、追加調査の要否を判断します。",
    "Quienes mantienen el sitio revisan la evidencia de esta auditoría para decidir si hace falta investigar.",
    "网站维护者查看这项审查的观测证据，判断是否需要进一步排查。"
  ),
  access: entry(
    "This audit checks whether it obtained the target itself. A blocked, empty, or unverified response leaves content checks and the score unavailable.",
    "이 도구는 점검 요청이 실제 페이지를 받았는지 확인합니다. 차단되거나 빈 응답이 돌아오면 콘텐츠와 점수는 미확인입니다.",
    "このツールは診断対象のページを取得できたか確認します。遮断や空の応答では内容とスコアは未確認です。",
    "La auditoría comprueba si obtuvo la página solicitada. Una respuesta bloqueada, vacía o sin verificar deja el contenido y la puntuación sin confirmar.",
    "审查工具检查是否取得目标网页。遇到拦截、空响应或无法确认的响应时，内容和评分均为未验证。"
  ),
  "http-status": entry(
    "Browsers and crawlers read the HTTP response status to distinguish a successful fetch, redirect, or error. The status here belongs to the audit request.",
    "브라우저와 크롤러는 HTTP 응답 코드를 읽어 요청 성공, 이동, 오류를 구분합니다. 이 값은 점검 요청에서 받은 코드입니다.",
    "ブラウザーとクローラーは HTTP ステータスで取得成功、転送、エラーを判別します。ここでは診断リクエストの応答を示します。",
    "Los navegadores y rastreadores leen el estado HTTP para distinguir éxito, redirección y errores. Aquí se muestra la respuesta a la auditoría.",
    "浏览器和爬虫读取 HTTP 状态码来区分成功、重定向和错误。此处显示审查请求收到的状态。",
    google + "crawling-indexing/http-network-errors"
  ),
  https: entry(
    "Browsers and crawlers use HTTPS to encrypt traffic and verify the server's identity. This check reports the final URL scheme.",
    "브라우저와 크롤러는 HTTPS로 통신을 암호화하고 서버 신원을 확인합니다. 이 항목은 최종 URL의 프로토콜을 보여 줍니다.",
    "ブラウザーとクローラーは HTTPS で通信を暗号化し、サーバーを認証します。最終 URL の方式を表示します。",
    "Los navegadores y rastreadores usan HTTPS para cifrar el tráfico y verificar al servidor. El control muestra el esquema de la URL final.",
    "浏览器和爬虫通过 HTTPS 加密通信并验证服务器身份。此项显示最终网址的协议。",
    "https://www.rfc-editor.org/rfc/rfc9110.html#name-https-uri-scheme"
  ),
  redirects: entry(
    "Browsers and crawlers follow HTTP redirects to the destination. Search engines can use permanent redirects as a signal when choosing the destination URL.",
    "브라우저와 크롤러는 HTTP 리다이렉트를 따라 최종 주소에 도착합니다. 검색엔진은 영구 리다이렉트를 대표 주소 선택 신호로 활용할 수 있습니다.",
    "ブラウザーとクローラーは HTTP リダイレクト先に移動します。検索エンジンは恒久転送を代表 URL のシグナルとして利用できます。",
    "Los navegadores y rastreadores siguen las redirecciones HTTP. Un buscador puede usar una redirección permanente al elegir la URL de destino.",
    "浏览器和爬虫跟随 HTTP 重定向。搜索引擎可参考永久重定向来选择目标网址。",
    google + "crawling-indexing/301-redirects"
  ),
  "meta-refresh": entry(
    "Browsers can navigate using a refresh directive in the HTML head. Search crawlers may interpret that navigation differently from an HTTP redirect.",
    "브라우저는 HTML head의 refresh 지시로 페이지를 이동할 수 있습니다. 검색 크롤러는 HTTP 리다이렉트와 다르게 처리할 수 있습니다.",
    "ブラウザーは HTML head の refresh 指示で移動できます。検索クローラーは HTTP 転送と異なる扱いをする場合があります。",
    "Los navegadores pueden navegar según la instrucción refresh del HTML. Un buscador puede tratarla de forma distinta a una redirección HTTP.",
    "浏览器可按 HTML 头部的 refresh 指令跳转。搜索爬虫对它的处理可能不同于 HTTP 重定向。",
    google + "crawling-indexing/301-redirects"
  ),
  "page-size": entry(
    "The web audit limits how much HTML it reads. When a response is truncated, findings that depend on missing evidence remain unverified.",
    "웹 점검은 읽는 HTML 크기를 제한합니다. 응답이 잘리면 태그를 찾지 못했다는 판정은 미확인입니다.",
    "ウェブ診断は取得する HTML の量を制限します。途中で切れた場合、タグの不在を根拠にする判定は未確認です。",
    "La auditoría web limita cuánto HTML lee. Si la respuesta se trunca, los controles basados en evidencia ausente quedan sin verificar.",
    "网页审查限制读取的 HTML 大小。响应截断后，基于未发现信息的结论会标为未验证。"
  ),
  compression: entry(
    "Browsers and crawlers use Content-Encoding to decompress HTML from the server. This audit records the encoding of the observed response.",
    "브라우저와 크롤러는 Content-Encoding을 읽고 서버의 압축 HTML을 풉니다. 점검은 해당 응답의 인코딩을 기록합니다.",
    "ブラウザーとクローラーは Content-Encoding を読み、圧縮された HTML を展開します。",
    "Los navegadores y rastreadores usan Content-Encoding para descomprimir el HTML recibido.",
    "浏览器和爬虫读取 Content-Encoding 来解压服务器返回的 HTML。",
    "https://www.rfc-editor.org/rfc/rfc9110.html#name-content-encoding"
  ),
  title: entry(
    "Browsers use the HTML title in tabs. Google and other search engines can use it and visible headings when generating a search-result title.",
    "브라우저는 HTML 제목을 탭에 표시합니다. Google 등 검색엔진은 이 제목과 화면 제목을 검색결과 제목 생성에 참고할 수 있습니다.",
    "ブラウザーは HTML のタイトルをタブに表示します。検索エンジンは検索結果のタイトルを作る際に見出しと共に参照できます。",
    "Los navegadores muestran el título HTML en la pestaña. Los buscadores pueden usarlo junto con los encabezados al generar el título de un resultado.",
    "浏览器在标签页显示 HTML 标题。搜索引擎可参考它和页面主标题生成搜索结果标题。",
    google + "appearance/title-link"
  ),
  "meta-description": entry(
    "Search engines can use the HTML meta description as a search-result snippet. The snippet may vary by query.",
    "검색엔진은 HTML 메타 설명을 검색결과 요약 후보로 삼습니다. 실제 요약은 검색어에 따라 달라질 수 있습니다.",
    "検索エンジンは HTML のメタ説明を検索結果のスニペット候補として使います。表示内容は検索語によって変わります。",
    "Los buscadores pueden usar la metadescripción HTML como fragmento del resultado. El texto puede variar según la consulta.",
    "搜索引擎可将 HTML 元描述作为结果摘要的候选，实际摘要会随查询变化。",
    google + "appearance/snippet"
  ),
  h1: entry(
    "Readers and assistive technologies use the visible main heading to navigate the page. Google may also use prominent headings when generating title links.",
    "독자와 보조기술은 화면의 주요 제목으로 페이지 구조를 파악합니다. Google은 검색결과 제목을 만들 때 눈에 띄는 제목을 참고할 수 있습니다.",
    "読者や支援技術は主見出しでページの構造を把握します。Google も検索結果のタイトル生成に主要な見出しを参照できます。",
    "Los lectores y las tecnologías de asistencia se orientan con el encabezado principal. Google también puede usarlo al generar títulos de resultados.",
    "读者和辅助技术通过主标题理解网页结构。Google 也可参考显著的标题生成结果标题。",
    google + "appearance/title-link"
  ),
  "html-language": entry(
    "Browsers and assistive technologies use the HTML lang attribute to choose language-specific rendering and pronunciation.",
    "브라우저와 보조기술은 HTML lang 속성으로 언어별 표시와 발음 방식을 정합니다.",
    "ブラウザーと支援技術は HTML の lang 属性を使って表示や読み上げ言語を選びます。",
    "Los navegadores y las tecnologías de asistencia usan el atributo lang de HTML para elegir la presentación y la pronunciación.",
    "浏览器和辅助技术使用 HTML lang 属性来选择语言相关的显示和朗读方式。",
    "https://www.w3.org/International/questions/qa-html-language-declarations"
  ),
  indexing: entry(
    "Supporting search crawlers read robots meta tags and X-Robots-Tag response headers to apply directives such as noindex. They need access to read the directives.",
    "검색 크롤러는 robots 메타 태그와 X-Robots-Tag 헤더에서 noindex 같은 지시를 읽습니다. 응답을 받아야 지시를 확인할 수 있습니다.",
    "対応する検索クローラーは robots メタタグや X-Robots-Tag ヘッダーで noindex などを読み取ります。指示の確認にはアクセスが必要です。",
    "Los rastreadores compatibles leen la etiqueta robots y la cabecera X-Robots-Tag para aplicar directivas como noindex. Deben poder acceder a la respuesta.",
    "支持这些指令的搜索爬虫读取 robots 元标签和 X-Robots-Tag 响应头来执行 noindex 等指令，前提是能抓取响应。",
    google + "crawling-indexing/robots-meta-tag"
  ),
  nosnippet: entry(
    "Google reads nosnippet from supported robots meta tags or response headers to suppress the text snippet and limit direct use of page content in its search AI features.",
    "Google은 robots 메타 태그나 응답 헤더의 nosnippet을 읽어 검색 요약을 숨기고 검색 AI 기능에서 페이지 본문을 직접 사용하는 범위를 제한합니다.",
    "Google は robots メタタグや応答ヘッダーの nosnippet を読み、検索スニペットの表示と検索 AI 機能での本文利用を制限します。",
    "Google lee nosnippet en las etiquetas robots o cabeceras para ocultar el fragmento y limitar el uso directo del contenido en sus funciones de IA de búsqueda.",
    "Google 从 robots 元标签或响应头读取 nosnippet，以隐藏搜索摘要并限制搜索 AI 功能对正文的直接使用。",
    google + "crawling-indexing/robots-meta-tag"
  ),
  "naver-ai": entry(
    "Naver reads the nosourceinfo directive when deciding whether to show an AI-generated source description.",
    "네이버는 AI 출처 설명을 표시할지 판단할 때 nosourceinfo 지시를 읽습니다.",
    "Naver は AI による出典説明を表示するか判断する際に nosourceinfo 指示を参照します。",
    "Naver consulta la directiva nosourceinfo al decidir si muestra una descripción de la fuente generada por IA.",
    "Naver 读取 nosourceinfo 指令来判断是否显示 AI 生成的来源说明。"
  ),
  "bing-ai": entry(
    "Bing reads supported crawler directives to interpret a site's preferences for AI training or grounding. The effect depends on the specific directive and policy.",
    "Bing은 지원하는 크롤러 지시에서 AI 학습·답변 근거 사용에 대한 사이트의 설정을 읽습니다. 적용 방식은 지시와 정책에 따라 달라집니다.",
    "Bing は対応する指示から AI 学習や回答の根拠に関するサイトの設定を読みます。適用方法は指示とポリシーによって異なります。",
    "Bing interpreta las directivas compatibles para aplicar las preferencias de entrenamiento de IA y fundamentación del sitio.",
    "Bing 读取受支持的爬虫指令，了解网站对 AI 训练及答案依据的偏好。具体效果取决于指令和政策。"
  ),
  canonical: entry(
    "Search engines read rel=canonical in the HTML head or HTTP Link header as a preferred URL signal for duplicate pages.",
    "검색엔진은 HTML head나 HTTP Link 헤더의 rel=canonical을 읽어 중복 페이지의 대표 주소를 고르는 데 참고합니다.",
    "検索エンジンは HTML head または HTTP Link ヘッダーの rel=canonical を重複ページの代表 URL を選ぶシグナルに使います。",
    "Los buscadores usan rel=canonical del HTML o de la cabecera HTTP Link como señal de la URL preferida entre páginas duplicadas.",
    "搜索引擎可读取 HTML 头部或 HTTP Link 头中的 rel=canonical，作为选择重复页面代表网址的信号。",
    google + "crawling-indexing/consolidate-duplicate-urls"
  ),
  hreflang: entry(
    "Google reads hreflang in HTML, HTTP Link headers, or XML sitemaps to associate language and region versions. Self and reciprocal references help connect the versions.",
    "Google은 HTML, HTTP Link 헤더, XML 사이트맵의 hreflang으로 언어·지역별 페이지를 연결합니다. 자기 참조와 상호 참조로 버전의 관계를 확인합니다.",
    "Google は HTML、HTTP Link ヘッダー、XML サイトマップの hreflang で言語・地域別ページを関連付けます。自分自身と相互の参照も使います。",
    "Google lee hreflang en HTML, cabeceras Link o sitemaps XML para asociar variantes de idioma y región. Usa referencias propias y recíprocas.",
    "Google 读取 HTML、HTTP Link 头或 XML 站点地图中的 hreflang，将语言和地区版本关联起来。自引用和相互链接帮助确认关系。",
    google + "specialty/international/localized-versions"
  ),
  "robots-txt": entry(
    "Crawlers that follow the Robots Exclusion Protocol read /robots.txt at the origin to decide which paths to fetch. The audit reports the rules it could observe.",
    "robots 규약을 따르는 크롤러는 사이트 루트의 /robots.txt로 수집할 경로를 결정합니다. 점검은 읽을 수 있었던 규칙을 표시합니다.",
    "robots 規約に従うクローラーはオリジンの /robots.txt から取得するパスを判断します。診断は観測できたルールを表示します。",
    "Los rastreadores que siguen el protocolo de exclusión leen /robots.txt en el origen para decidir qué rutas rastrear. La auditoría muestra las reglas que pudo observar.",
    "遵守机器人排除协议的爬虫读取站点根目录的 /robots.txt 来决定抓取路径。审查展示实际读取到的规则。",
    "https://www.rfc-editor.org/rfc/rfc9309.html"
  ),
  sitemap: entry(
    "Search crawlers can use XML sitemap URLs declared in robots.txt or submitted in a webmaster console to discover pages for crawling.",
    "검색 크롤러는 robots.txt 또는 웹마스터 도구에 등록된 XML 사이트맵으로 수집할 페이지를 발견할 수 있습니다.",
    "検索クローラーは robots.txt や管理ツールに登録された XML サイトマップからクロール対象を発見できます。",
    "Los rastreadores usan sitemaps XML declarados en robots.txt o enviados por una consola de webmasters para descubrir páginas.",
    "搜索爬虫可通过 robots.txt 声明或站长平台提交的 XML 站点地图发现待抓取页面。",
    google + "crawling-indexing/sitemaps/overview"
  ),
  "llms-txt": entry(
    "Compatible tools can read the optional /llms.txt Markdown index to discover important page links and context.",
    "지원하는 도구는 선택 파일인 /llms.txt 마크다운 인덱스를 읽어 주요 페이지 링크와 맥락을 찾을 수 있습니다.",
    "対応するツールは任意の /llms.txt Markdown インデックスから主要ページのリンクと説明を見つけられます。",
    "Las herramientas compatibles pueden leer el índice Markdown opcional /llms.txt para encontrar enlaces y contexto de páginas clave.",
    "兼容工具可以读取可选的 /llms.txt Markdown 索引，发现关键页面链接和上下文。",
    "https://llmstxt.org/"
  ),
  "llms-full-txt": entry(
    "Compatible tools can fetch an optional /llms-full.txt Markdown bundle where a publisher collects more complete documentation in one response.",
    "지원하는 도구는 운영자가 긴 문서 내용을 하나로 묶어 둔 선택 파일 /llms-full.txt를 읽을 수 있습니다.",
    "対応するツールは、詳細なドキュメントをまとめた任意の /llms-full.txt Markdown ファイルを取得できます。",
    "Las herramientas compatibles pueden acceder a /llms-full.txt, un archivo Markdown opcional que reúne documentación más completa.",
    "兼容工具可读取可选的 /llms-full.txt，即发布者将更完整文档汇集在一个响应中的 Markdown 文件。",
    "https://www.mintlify.com/docs/ai/llmstxt#llms-full-txt"
  ),
  "link-check": entry(
    "Browsers and search crawlers follow navigable HTML links. This audit uses href targets and crawl responses to check discovery and broken destinations.",
    "브라우저와 검색 크롤러는 탐색 가능한 HTML 링크를 따라갑니다. 점검은 href 대상과 응답으로 URL 발견과 깨진 링크를 확인합니다.",
    "ブラウザーと検索クローラーは移動可能な HTML リンクをたどります。診断は href と取得結果でページの発見やリンク切れを確認します。",
    "Los navegadores y rastreadores siguen enlaces HTML navegables. La auditoría comprueba el descubrimiento y los destinos rotos con href y las respuestas.",
    "浏览器和搜索爬虫跟随可导航的 HTML 链接。审查依据 href 和抓取响应检查页面发现及失效链接。",
    google + "crawling-indexing/links-crawlable"
  ),
  "json-ld": entry(
    "Search engines can read JSON-LD in HTML to understand entities and check eligibility for supported rich results. The finding describes observed syntax or feature requirements.",
    "검색엔진은 HTML의 JSON-LD로 페이지의 개체를 이해하고 지원하는 리치 결과의 자격을 확인할 수 있습니다. 이 항목은 문법이나 기능별 조건을 점검합니다.",
    "検索エンジンは HTML の JSON-LD で対象を理解し、対応するリッチリザルトの要件を確認できます。診断は構文や機能別要件を確認します。",
    "Los buscadores pueden leer JSON-LD en el HTML para entender entidades y evaluar la elegibilidad para resultados enriquecidos compatibles.",
    "搜索引擎可读取 HTML 中的 JSON-LD 来理解实体并检查富媒体结果资格。该项检查语法或功能要求。",
    google + "appearance/structured-data/intro-structured-data"
  ),
  "event-count": entry(
    "Google's event experience uses structured data on a page focused on one event. The audit counts Event objects on the reviewed page.",
    "Google 이벤트 기능은 단일 이벤트 상세 페이지의 구조화 데이터를 사용합니다. 점검은 페이지에서 Event 개체 수를 셉니다.",
    "Google のイベント機能は単一イベントの詳細ページにある構造化データを使います。診断はページの Event の数を数えます。",
    "La experiencia de eventos de Google usa datos estructurados en una página dedicada a un evento. La auditoría cuenta los objetos Event de la página.",
    "Google 事件功能使用单个事件详情页的结构化数据。审查统计页面上的 Event 对象。",
    google + "appearance/structured-data/event"
  ),
  "event-regions": entry(
    "Google publishes where its event experience is available. Site operators use that coverage when evaluating Event markup.",
    "Google은 이벤트 검색 기능의 제공 지역을 공개합니다. 운영자는 Event 마크업의 사용 가능 범위를 판단할 때 확인합니다.",
    "Google はイベント機能の提供地域を公開しています。サイト運営者は Event マークアップを評価する際に確認します。",
    "Google publica dónde está disponible su experiencia de eventos. Los operadores consultan esa cobertura al evaluar el marcado Event.",
    "Google 公布事件功能的适用地区。网站运营者据此评估 Event 标记的适用范围。",
    google + "appearance/structured-data/event"
  ),
  "crawler-search": entry(
    "Search indexing crawlers fetch pages for their search engines. The audit evaluates the matching robots.txt rule for this agent and URL.",
    "검색 크롤러는 검색엔진 색인에 사용할 페이지를 수집합니다. 점검은 이 에이전트와 URL에 맞는 robots.txt 규칙을 평가합니다.",
    "検索クローラーは検索エンジンのインデックス用にページを取得します。診断はこのエージェントと URL の robots.txt 規則を確認します。",
    "Los rastreadores de búsqueda obtienen páginas para el índice. La auditoría revisa la regla robots.txt que coincide con este agente y URL.",
    "搜索爬虫为搜索索引抓取网页。审查评估此爬虫与网址匹配的 robots.txt 规则。"
  ),
  "crawler-ai-search": entry(
    "AI search crawlers collect pages for search and retrieval in their own answer services. The audit checks their documented robots.txt access at this URL.",
    "AI 검색 크롤러는 각 서비스의 검색과 답변 자료 검색에 쓸 페이지를 수집합니다. 점검은 이 URL에 적용되는 robots.txt 규칙을 확인합니다.",
    "AI 検索クローラーは回答サービスの検索・取得用にページを収集します。診断はこの URL の robots.txt 規則を確認します。",
    "Los rastreadores de búsqueda con IA recopilan páginas para la búsqueda y recuperación de sus servicios de respuestas. La auditoría evalúa robots.txt en esta URL.",
    "AI 搜索爬虫为各自的答案服务收集搜索和检索资料。审查检查此网址的 robots.txt 访问规则。"
  ),
  "crawler-ai-user": entry(
    "An assistant can use this fetcher for a user's individual request. The provider determines how robots.txt applies to that type of fetch.",
    "AI 도구는 사용자 요청에 따라 이 에이전트로 페이지를 가져올 수 있습니다. robots.txt 적용 방식은 제공자 정책에 따릅니다.",
    "アシスタントはユーザーの個別リクエストでこの取得処理を使えます。robots.txt の適用は提供元のポリシーによります。",
    "Un asistente puede usar este agente para una petición individual de un usuario. El proveedor define cómo aplica robots.txt a esa petición.",
    "助手可使用此代理获取用户请求查看的页面。robots.txt 如何适用于这类请求由服务提供商决定。"
  ),
  "crawler-ai-grounding": entry(
    "An AI provider can use material from this source to ground answers in its service. The audit reports the published control or robots.txt rule it can observe.",
    "AI 제공자는 이 경로의 자료를 답변의 근거로 사용할 수 있습니다. 점검은 관측 가능한 공개 제어 또는 robots.txt 규칙을 표시합니다.",
    "AI 提供元はこの情報源を回答の根拠として使えます。診断は観測できる公開設定や robots.txt 規則を表示します。",
    "El proveedor de IA puede usar este material para fundamentar respuestas. La auditoría muestra el control publicado o la regla robots.txt observable.",
    "AI 提供商可使用此来源作为服务中答案的依据。审查展示可观测的公开控制项或 robots.txt 规则。"
  ),
  "crawler-ai-training": entry(
    "This provider uses the published agent or policy token for model-training collection or preferences. The audit reports the visible robots.txt policy.",
    "제공자는 공개 에이전트 또는 정책 토큰을 모델 학습용 수집이나 설정에 사용합니다. 점검은 읽을 수 있었던 robots.txt 정책을 표시합니다.",
    "提供元は公開エージェントやポリシートークンをモデル学習用の収集や設定に使います。診断は取得した robots.txt 規則を表示します。",
    "El proveedor utiliza este agente o token de política para recopilar datos de entrenamiento o aplicar preferencias. La auditoría muestra robots.txt.",
    "提供商用公开的爬虫或策略标记来收集训练数据或应用偏好。审查展示可读的 robots.txt 策略。"
  ),
  "crawler-social": entry(
    "Social and messaging services use preview crawlers to fetch shared links and read titles, descriptions, and images for cards.",
    "소셜·메신저 서비스는 공유 URL을 조회해 제목·설명·이미지를 읽고 링크 카드를 만듭니다.",
    "SNS やメッセージサービスは共有 URL を取得し、タイトル・説明・画像からプレビューカードを作ります。",
    "Las redes sociales y servicios de mensajería rastrean enlaces compartidos y leen títulos, descripciones e imágenes para generar tarjetas.",
    "社交和消息服务抓取共享链接，读取标题、描述和图片来生成预览卡片。",
    og
  ),
  "og:title": entry("Preview services use og:title for a shared link's headline. Google can also use it as a source for title links.", "미리보기 서비스는 og:title을 링크 카드 제목에 사용합니다. Google도 검색결과 제목의 후보로 참고할 수 있습니다.", "共有サービスは og:title をカードの見出しに使います。Google も検索結果タイトルの候補にできます。", "Las vistas previas usan og:title como título de tarjeta. Google también puede usarlo como fuente para el título de resultados.", "预览服务将 og:title 用作卡片标题。Google 也可参考它生成搜索结果标题。", google + "appearance/title-link"),
  "og:description": entry("Sharing services can display og:description as the short text below a link card's title.", "공유 서비스는 og:description을 링크 카드 제목 아래의 요약으로 표시할 수 있습니다.", "共有サービスは og:description をカード見出し下の要約として表示できます。", "Los servicios de compartición pueden mostrar og:description como texto breve debajo del título de la tarjeta.", "共享服务可将 og:description 显示为卡片标题下的简短说明。", og),
  "og:image": entry("Sharing services fetch the image URL in og:image for a link preview. They can check its response, format, dimensions, and size.", "공유 서비스는 og:image URL에서 미리보기 이미지를 가져옵니다. 응답, 형식, 크기, 용량 조건을 적용할 수 있습니다.", "共有サービスは og:image の URL を取得してカード画像を表示します。応答、形式、寸法、容量が確認されます。", "Los servicios de compartición descargan la URL de og:image para la imagen de la vista previa y pueden comprobar respuesta, formato, dimensiones y peso.", "共享服务抓取 og:image 中的图片网址作为预览图，可检查响应、格式、尺寸与大小。", og),
  "og:url": entry("Open Graph consumers use og:url as the identifier for a shared object and may associate preview data with that URL.", "Open Graph를 읽는 서비스는 og:url을 공유 개체의 식별 주소로 사용하고 미리보기를 해당 URL에 연결할 수 있습니다.", "Open Graph を利用するサービスは og:url を共有対象の識別 URL として扱います。", "Los consumidores de Open Graph usan og:url como identificador del objeto compartido y pueden asociar la vista previa con esa URL.", "Open Graph 使用方把 og:url 作为共享对象的标识，可将预览关联到该网址。", og),
  "og:type": entry("Open Graph consumers read og:type to identify the kind of shared object, such as a website or an article.", "Open Graph를 읽는 서비스는 og:type으로 공유 대상이 웹사이트인지 기사인지 등 콘텐츠 유형을 파악합니다.", "Open Graph を利用するサービスは og:type からウェブサイトや記事などの種類を判別します。", "Los consumidores de Open Graph leen og:type para identificar si el objeto compartido es un sitio, un artículo u otro tipo.", "Open Graph 使用方读取 og:type 来区分网站、文章等共享对象类型。", og),
  "og:site_name": entry("Sharing services may display og:site_name as a site label. Google can also use it as a signal for its site name in search.", "공유 서비스는 og:site_name을 사이트 이름으로 표시할 수 있습니다. Google도 검색의 사이트 이름 신호로 참고할 수 있습니다.", "共有サービスは og:site_name をサイト名として表示できます。Google も検索表示のサイト名のシグナルにできます。", "Los servicios de compartición pueden mostrar og:site_name como etiqueta del sitio. Google puede usarlo como señal del nombre del sitio en búsquedas.", "共享服务可将 og:site_name 显示为网站名。Google 也可参考它来确定搜索结果中的网站名。", google + "appearance/site-names"),
  "og-position": entry("Link preview crawlers look for Open Graph metadata in the HTML head. The audit reports how far into the response it found an Open Graph tag.", "미리보기 크롤러는 HTML head에서 Open Graph 메타데이터를 읽습니다. 점검은 응답의 어느 위치에서 태그를 찾았는지 알려 줍니다.", "プレビュー用クローラーは HTML head から Open Graph メタデータを読み取ります。診断は応答内のタグの位置を報告します。", "Los rastreadores de vistas previas buscan metadatos Open Graph en el head del HTML. La auditoría informa en qué punto de la respuesta encontró la etiqueta.", "预览爬虫在 HTML 头部查找 Open Graph 元数据。审查报告在响应中的何处发现了标签。", og),
  "twitter:card": entry("X uses twitter:card as a link-preview type hint, such as a summary or large-image card.", "X는 twitter:card를 요약 또는 큰 이미지 등 링크 미리보기 유형을 정하는 데 참고합니다.", "X は twitter:card を共有リンクの表示形式の指定として読みます。", "X lee twitter:card como indicación del tipo de vista previa, por ejemplo un resumen o una tarjeta con imagen grande.", "X 将 twitter:card 用作链接预览类型提示，如摘要卡片或大图卡片。", xCards),
  "twitter:title": entry("X can read twitter:title for the headline of a shared link card.", "X는 twitter:title을 공유 링크 카드의 제목으로 사용할 수 있습니다.", "X は twitter:title を共有リンクのカード見出しに使用できます。", "X puede leer twitter:title como titular de la tarjeta del enlace compartido.", "X 可使用 twitter:title 作为共享链接卡片的标题。", xCards),
  "twitter:description": entry("X can use twitter:description as summary text for supported link preview layouts.", "X는 지원하는 링크 미리보기 화면에서 twitter:description을 요약으로 표시할 수 있습니다.", "X は対応するリンクカードの概要に twitter:description を使用できます。", "X puede mostrar twitter:description como resumen en los diseños de vista previa compatibles.", "X 可在受支持的链接预览版式中显示 twitter:description 作为摘要。", xCards),
  "twitter:image": entry("X can fetch twitter:image to display an image in a shared-link card.", "X는 공유 링크 카드에 표시할 이미지를 twitter:image URL에서 가져올 수 있습니다.", "X は共有リンクカードの画像を twitter:image の URL から取得できます。", "X puede descargar twitter:image para mostrar una imagen en la tarjeta del enlace compartido.", "X 可抓取 twitter:image 中的图片以显示在共享链接卡片中。", xCards),
  "theme-color": entry("Supporting browsers use the theme-color hint for browser interface colors, such as the address bar or tabs.", "지원 브라우저는 theme-color로 주소 표시줄이나 탭 같은 화면 요소의 색을 정할 수 있습니다.", "対応ブラウザーは theme-color をアドレスバーやタブなどの色の指定に使えます。", "Los navegadores compatibles usan theme-color como sugerencia para colorear la interfaz, como la barra de direcciones.", "支持的浏览器可参考 theme-color 设置地址栏或标签页等界面的颜色。", "https://html.spec.whatwg.org/multipage/semantics.html#meta-theme-color"),
  viewport: entry("Mobile browsers read the viewport meta tag to set layout width and initial zoom. That supports a legible responsive view.", "모바일 브라우저는 viewport 메타 태그로 레이아웃 너비와 초기 확대 비율을 결정합니다. 반응형 페이지의 읽기 쉬운 표시를 돕습니다.", "モバイルブラウザーは viewport メタタグでレイアウトの幅と初期倍率を決めます。", "Los navegadores móviles leen viewport para fijar el ancho de diseño y el zoom inicial de una página adaptable.", "移动浏览器读取 viewport 元标签来设置布局宽度和初始缩放，让响应式网页易读。", "https://web.dev/articles/responsive-web-design-basics#set-the-viewport"),
  favicon: entry("Browsers use the favicon for tabs or bookmarks. Google can show an eligible favicon alongside a site's search result.", "브라우저는 탭·북마크에 파비콘을 사용합니다. Google은 조건을 충족한 파비콘을 검색결과 옆에 표시할 수 있습니다.", "ブラウザーはタブやブックマークにファビコンを使います。Google は要件を満たすものを検索結果に表示できます。", "Los navegadores usan el favicon en pestañas y marcadores. Google puede mostrar un favicon admitido junto a un resultado.", "浏览器在标签页和书签中显示网站图标。Google 可在搜索结果旁显示符合条件的图标。", google + "appearance/favicon-in-search"),
  "apple-touch-icon": entry("Safari on iOS can use apple-touch-icon to represent a saved website on the Home Screen.", "iOS Safari는 홈 화면에 저장한 웹사이트의 아이콘으로 apple-touch-icon을 사용할 수 있습니다.", "iOS の Safari はホーム画面に追加したサイトのアイコンに apple-touch-icon を使えます。", "Safari en iOS puede usar apple-touch-icon para el icono de un sitio guardado en la pantalla de inicio.", "iOS Safari 可将 apple-touch-icon 用作保存到主屏幕的网站图标。", "https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html"),
  "apple-app-title": entry("Safari can use apple-mobile-web-app-title as the name of a website added to the Home Screen.", "Safari는 홈 화면에 추가한 웹사이트 이름에 apple-mobile-web-app-title을 사용할 수 있습니다.", "Safari はホーム画面に追加したサイト名に apple-mobile-web-app-title を使えます。", "Safari puede usar apple-mobile-web-app-title como nombre del sitio añadido a la pantalla de inicio.", "Safari 可将 apple-mobile-web-app-title 用作添加到主屏幕的网站名称。", "https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html"),
  manifest: entry("Supporting browsers read a Web App Manifest for installation metadata such as app name, icons, start URL, and display mode.", "지원 브라우저는 웹 앱을 설치할 때 매니페스트의 이름, 아이콘, 시작 URL, 표시 모드를 읽습니다.", "対応ブラウザーはウェブアプリのインストールにマニフェストの名前、アイコン、開始 URL、表示モードを使います。", "Los navegadores compatibles leen el manifiesto para instalar la aplicación con su nombre, iconos, URL inicial y modo de pantalla.", "支持的浏览器在安装网页应用时读取清单中的名称、图标、起始网址和显示模式。", "https://www.w3.org/TR/appmanifest/"),
  "site-verification": entry("Google Search Console, Naver Search Advisor, Bing Webmaster Tools, Baidu, and Yandex use their respective verification tags as one way to check site control.", "Google Search Console·네이버 서치어드바이저·Bing·Baidu·Yandex 웹마스터 도구는 각자의 메타 태그를 사이트 소유 확인 수단 중 하나로 사용합니다.", "Google・Naver・Bing・Baidu・Yandex など各検索エンジンの管理ツールは専用メタタグをサイト所有の確認方法の一つとして使います。", "Search Console, Naver Search Advisor, Bing, Baidu y Yandex usan sus etiquetas específicas como uno de los métodos para comprobar el control del sitio.", "Google Search Console、Naver、Bing、百度和 Yandex 的站长工具可通过各自的元标签验证网站控制权。", "https://support.google.com/webmasters/answer/9008080"),
  "google-site-verification": entry("Google Search Console can read google-site-verification in the page head as a proof of site control.", "Google Search Console은 사이트 소유 확인 방법으로 페이지 head의 google-site-verification 태그를 읽을 수 있습니다.", "Google Search Console はページの head にある google-site-verification をサイト所有の確認に使えます。", "Google Search Console puede leer google-site-verification en el head para comprobar el control del sitio.", "Google Search Console 可读取页面头部的 google-site-verification 来验证网站控制权。", "https://support.google.com/webmasters/answer/9008080"),
  "naver-site-verification": entry("Naver Search Advisor can read naver-site-verification in the page head to verify site ownership.", "네이버 서치어드바이저는 사이트 소유 확인을 위해 페이지 head의 naver-site-verification을 읽을 수 있습니다.", "Naver Search Advisor はページの head にある naver-site-verification をサイト所有の確認に使えます。", "Naver Search Advisor puede leer naver-site-verification en el head para verificar la propiedad.", "Naver Search Advisor 可读取网页头部的 naver-site-verification 来验证网站所有权。", "https://searchadvisor.naver.com/guide/faq-start-register"),
  "msvalidate.01": entry("Bing Webmaster Tools can read msvalidate.01 in the page head as a proof of site control.", "Bing 웹마스터 도구는 사이트 소유 확인 방법으로 페이지 head의 msvalidate.01을 읽을 수 있습니다.", "Bing Webmaster Tools はページの head にある msvalidate.01 をサイト所有の確認に使えます。", "Bing Webmaster Tools puede leer msvalidate.01 en el head para comprobar el control del sitio.", "Bing 站长工具可通过页面头部的 msvalidate.01 验证网站控制权。"),
  "baidu-site-verification": entry("Baidu Search Resource Platform can read baidu-site-verification in the page head to verify site ownership.", "바이두 검색 리소스 플랫폼은 사이트 소유 확인을 위해 페이지 head의 baidu-site-verification 태그를 읽을 수 있습니다.", "Baidu 検索リソースプラットフォームはページの head にある baidu-site-verification をサイト所有の確認に使えます。", "La plataforma de recursos de búsqueda de Baidu puede leer baidu-site-verification en el head para verificar la propiedad.", "百度搜索资源平台可读取页面头部的 baidu-site-verification 标签来验证网站所有权。"),
  "yandex-verification": entry("Yandex Webmaster can read yandex-verification in the page head to verify site ownership.", "Yandex 웹마스터는 사이트 소유 확인을 위해 페이지 head의 yandex-verification 태그를 읽을 수 있습니다.", "Yandex Webmaster はページの head にある yandex-verification をサイト所有の確認に使えます。", "Yandex Webmaster puede leer yandex-verification en el head para verificar la propiedad del sitio.", "Yandex 站长工具可读取页面头部的 yandex-verification 标签来验证网站所有权。", "https://yandex.com/support/webmaster/"),
  "checklist-score": entry("This audit awards PASS one point, WARN half a point, and FAIL zero. It divides the points by the number of graded findings and scales to 100. INFO is outside the calculation.", "이 도구는 PASS 1점, WARN 0.5점, FAIL 0점을 부여한 뒤 평가 항목 수로 나눠 100점으로 표시합니다. INFO는 계산에서 제외합니다.", "この診断は PASS を 1、WARN を 0.5、FAIL を 0 とし、評価項目数で割って 100 点に換算します。INFO は集計対象外です。", "La auditoría asigna 1 a PASS, 0,5 a WARN y 0 a FAIL. Divide por los controles puntuados y escala a 100. INFO queda fuera del cálculo.", "审查将 PASS 计为 1 分、WARN 为 0.5 分、FAIL 为 0 分，再除以参与评分的项目数并换算为百分制。INFO 不参与。"),
  "ci-score": entry("The deployment audit computes the pass percentage of the shared noindex, canonical, and AI search crawler rules. Missing evidence leaves the score unverified.", "배포 점검은 noindex, canonical, AI 검색 크롤러 공통 규칙의 통과율을 계산합니다. 필요한 근거가 없으면 점수는 미확인입니다.", "デプロイ診断は noindex、canonical、AI 検索クローラーの共通規則の合格率を計算します。必要な根拠がなければ未確認です。", "La auditoría de despliegue calcula el porcentaje de reglas compartidas de noindex, canonical y rastreadores de IA superadas. Sin evidencia suficiente, queda sin verificar.", "发布审查计算 noindex、canonical 和 AI 搜索爬虫三项共用规则的通过率。证据不足时评分未验证。"),
  "ci-gate": entry("Developers run selected checks in CI before deploying. GitHub Actions or another CI system can use the CLI exit code to stop a workflow.", "개발자는 배포 전 CI에서 선택한 검사를 실행합니다. GitHub Actions 같은 CI 시스템은 CLI 종료 코드로 워크플로 진행 여부를 판단할 수 있습니다.", "開発者はデプロイ前に CI で選んだ項目を検査します。GitHub Actions などは CLI の終了コードでワークフローを制御できます。", "Los desarrolladores ejecutan controles en CI antes del despliegue. GitHub Actions u otro sistema puede usar el código de salida para detener el flujo.", "开发者在部署前通过 CI 运行选定的检查。GitHub Actions 等系统可使用命令行退出码控制发布流程。"),
  "ci-severity": entry("A CI maintainer chooses whether only errors, or warnings as well, can fail the audit. A confirmed HTTP error can fail this policy even if content rules are unverified.", "CI 운영자는 오류만 또는 경고까지 실패 조건으로 선택합니다. 콘텐츠 규칙이 미확인이어도 관측된 HTTP 오류는 이 정책에 따라 실패할 수 있습니다.", "CI の管理者はエラーのみ、または警告も失敗条件に選べます。コンテンツが未確認でも、観測した HTTP エラーは失敗条件になります。", "El responsable de CI decide si fallan solo los errores o también las advertencias. Un error HTTP confirmado puede activar esta política aunque el contenido esté sin verificar.", "CI 维护者选择仅错误失败，或警告也失败。即使内容规则未验证，已观察到的 HTTP 错误仍可使策略失败。"),
  noindex: entry("Developers use this CI rule to catch a supported noindex directive on a page intended for search. Search crawlers retrieve the directive from robots meta tags or X-Robots-Tag.", "개발자는 검색 대상 페이지의 noindex를 배포 전에 발견하도록 이 규칙을 사용합니다. 검색 크롤러는 robots 메타나 X-Robots-Tag에서 지시를 읽습니다.", "開発者は検索対象ページの noindex をデプロイ前に検出するために使います。検索クローラーは robots メタや X-Robots-Tag から指示を読みます。", "Los desarrolladores usan esta regla de CI para detectar noindex en páginas destinadas a búsqueda. Los rastreadores leen la etiqueta robots o X-Robots-Tag.", "开发者用此 CI 规则在部署前发现应被收录的页面含有 noindex。搜索爬虫从 robots 元标签或 X-Robots-Tag 读取指令。", google + "crawling-indexing/block-indexing"),
  "missing-canonical": entry("Developers use this CI rule to catch missing canonical declarations in the HTML head and HTTP Link header. Search engines can use the declaration when consolidating duplicates.", "개발자는 HTML head와 HTTP Link 헤더의 canonical 누락을 배포 전에 확인합니다. 검색엔진은 이 선언을 중복 URL을 묶는 데 참고할 수 있습니다.", "開発者は HTML head と HTTP Link ヘッダーの canonical 宣言がない場合に検出できます。検索エンジンは重複 URL をまとめる際に参照します。", "Los desarrolladores usan esta regla para detectar si falta canonical en HTML y en la cabecera Link. Los buscadores lo usan para consolidar duplicados.", "开发者用此规则在部署前发现 HTML 头部和 HTTP Link 头均缺少 canonical。搜索引擎可用它合并重复网址。", google + "crawling-indexing/consolidate-duplicate-urls"),
  "blocked-ai-bots": entry("Developers use this CI rule to check whether robots.txt blocks any of the known AI search crawlers at the final URL.", "개발자는 이 규칙으로 최종 URL에서 알려진 AI 검색 크롤러를 robots.txt가 차단하는지 점검합니다.", "開発者は最終 URL で既知の AI 検索クローラーが robots.txt によりブロックされているか確認します。", "Los desarrolladores usan esta regla para comprobar si robots.txt bloquea a algún rastreador de búsqueda con IA conocido en la URL final.", "开发者用此规则检查最终网址上的 robots.txt 是否阻止已知的 AI 搜索爬虫。"),
  pass: entry("The observed evidence met this audit's criterion. Site maintainers use PASS to identify checks that met the selected policy.", "관측한 근거가 도구의 판정 기준을 충족했습니다. 운영자는 PASS로 기준을 통과한 항목을 확인합니다.", "観測結果が診断基準を満たしました。運営者は通過した項目を確認できます。", "La evidencia observada cumplió el criterio de la auditoría. El equipo identifica así los controles superados.", "观测证据符合审查标准。维护人员可用 PASS 找到通过的检查。"),
  warn: entry("The audit found something to review. A developer can configure a CI policy to fail on warnings.", "점검에서 검토할 사항을 발견했습니다. 개발자는 경고를 CI 실패 조건에 포함할 수 있습니다.", "確認が必要な項目が見つかりました。開発者は CI の失敗条件に警告を含められます。", "La auditoría detectó algo que merece revisión. Un desarrollador puede hacer que las advertencias fallen en CI.", "审查发现需要核对的事项。开发者可让 CI 在遇到警告时失败。"),
  fail: entry("The audit observed a violation of its criterion. A matching CI failure policy can stop deployment.", "점검 기준 위반을 관측했습니다. 해당 실패 정책을 CI에서 사용하면 배포를 중단할 수 있습니다.", "診断が基準違反を確認しました。該当する CI ポリシーでデプロイを停止できます。", "La auditoría observó un incumplimiento. Una política de CI aplicable puede detener el despliegue.", "审查观察到不符合标准的情况。相应的 CI 失败策略可停止部署。"),
  info: entry("The audit records a measurement or context for reviewers. INFO adds context to a result and is outside the checklist score.", "점검은 운영자가 참고할 관측값이나 맥락을 INFO로 기록합니다. 체크리스트 점수에는 반영하지 않습니다.", "診断は参考になる観測値や背景を INFO に記録します。チェックリストのスコア集計対象外です。", "La auditoría registra una medida o contexto para su revisión. INFO queda fuera de la puntuación.", "审查使用 INFO 记录供核对的观测值或背景，不计入检查表评分。"),
  unverified: entry("The audit lacks the response, data, or complete evidence needed to judge this check. Reviewers can collect the missing evidence and rerun the audit.", "판정에 필요한 응답이나 데이터가 부족한 상태입니다. 운영자는 빠진 근거를 확보한 뒤 다시 점검할 수 있습니다.", "判定に必要な応答やデータが不足しています。必要な情報を取得して再診断できます。", "Faltan respuestas o datos para emitir un veredicto. El equipo puede obtener la evidencia y repetir la auditoría.", "审查缺少作出判定所需的响应或数据。维护人员可以补充证据并重新审查。"),
  skipped: entry("The audit excluded this rule from scoring because it does not apply to the declared scope or intent.", "선언한 범위나 의도에 적용되지 않는 규칙입니다. 점검은 이 규칙을 점수 계산에서 제외합니다.", "指定範囲や意図に適用されないため、スコア計算の対象外です。", "La auditoría deja esta regla fuera de la puntuación porque no se aplica al alcance o la intención declarados.", "该规则不适用于声明的范围或意图，因此不计入评分。"),
};
