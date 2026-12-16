// 레퍼런스 체험 사이트 진입·로그인 복귀 고정값 (Claude-dev CC-REF-01, 2026-12-06 격리 후보)
// 체험 사이트 주소와 돌아갈 수 있는 경로를 여기 한 곳에만 둔다. 요청에서 받은 값으로 주소를 만들지 않는다.

export const SHINHWA_DEMO_PROGRAM_SLUG = "shinhwa-ai-demo";
export const SHINHWA_DEMO_HOST = "shinhwa-demo.buylife.xyz";
// 체험 진입은 관리자 화면(2026-12-08 주인님 지시: 관리자 기능 시연이 목적, 신화 실제 관리자 화면 = /manage).
export const SHINHWA_DEMO_ENTRY = `https://${SHINHWA_DEMO_HOST}/manage`;

// 드림AI 체험(가칭 주소·slug — 운영 등록은 별도 승인).
export const DREAM_DEMO_PROGRAM_SLUG = "dream-ai-demo";
export const DREAM_DEMO_HOST = "dream-demo.buylife.xyz";
// 체험 진입은 관리 화면(2026-12-08 주인님 지시 「완성형 데모」 — 체험 앱 proxy 가 바깥 진입을 /admin 으로 옮기므로 처음부터 그 주소로 보낸다).
export const DREAM_DEMO_ENTRY = `https://${DREAM_DEMO_HOST}/admin`;

// 에드워드 체험(가칭 주소·slug — 운영 등록은 별도 승인).
export const EDWARD_DEMO_PROGRAM_SLUG = "edward-parts-demo";
export const EDWARD_DEMO_HOST = "edward-demo.buylife.xyz";
// 체험 진입은 관리자 「처리할 일」 화면(2026-12-08 주인님 지시).
export const EDWARD_DEMO_ENTRY = `https://${EDWARD_DEMO_HOST}/admin`;

// 레퍼런스 카드 「체험 사이트」 버튼 주소 = 복원된 사이트 첫 화면(2026-12-14 주인님 지시:
// 「체험 사이트를 클릭하면 복원된 웹페이지가 뜨고 거기서 관리자 페이지를 누르면 관리자 페이지로」).
// 관리 화면은 각 사이트 첫 화면의 관리 버튼으로 들어간다(신화 「관리」, 드림 「관리자 페이지」, 에드워드 「관리자 페이지」).
// 위 *_DEMO_ENTRY는 로그인 복귀 값이 목록에 없을 때 보내는 곳으로 그대로 둔다.
export const SHINHWA_DEMO_HOME = `https://${SHINHWA_DEMO_HOST}/`;
export const DREAM_DEMO_HOME = `https://${DREAM_DEMO_HOST}/`;
export const EDWARD_DEMO_HOME = `https://${EDWARD_DEMO_HOST}/`;

type DemoSite = { host: string; entry: string; returns: ReadonlySet<string> };
// 로그인 뒤 돌아갈 수 있는 체험 주소 = 사이트마다 이 고정 문자열 그대로만(주소 정리 결과로 비교하지 않음).
const fixed = (host: string, paths: string[]) => new Set(paths.map((path) => `https://${host}${path}`));
const DEMO_SITES: readonly DemoSite[] = [
  { host: SHINHWA_DEMO_HOST, entry: SHINHWA_DEMO_ENTRY, returns: fixed(SHINHWA_DEMO_HOST, ["/", "/products", "/my", "/manage", "/consent"]) },
  { host: DREAM_DEMO_HOST, entry: DREAM_DEMO_ENTRY, returns: fixed(DREAM_DEMO_HOST, ["/", "/admin", "/cloud/projects", "/cloud/manage"]) },
  { host: EDWARD_DEMO_HOST, entry: EDWARD_DEMO_ENTRY, returns: fixed(EDWARD_DEMO_HOST, ["/", "/admin", "/products", "/mypage", "/mypage?tab=orders", "/admin/quotes", "/admin/orders"]) },
];

// 로그인 화면 주소. 복귀 값은 브라우저가 이 화면에서 해석하는 것과 똑같이 이 주소 기준으로 읽는다.
const MAIN_LOGIN_BASE = "https://www.buylife.xyz/login";

// 운영에서 메인 로그인으로 복귀를 위임하는 프로그램의 고정 출처.
// 로그인 복귀를 받는 고정 출처 = 운영 programs 에 등록된 app_url 출처 전체(활성·백업) + 기존 목록(2026-12-16 Claude-dev 1안, Codex-master msg_3c2c3068225d).
// 새 프로그램을 등록하면 이 목록에 그 출처를 한 줄 더한다(빠지면 로그인 뒤 메인 첫 화면으로 갈 뿐, 보안 문제는 아님).
const LOGIN_RETURN_ORIGINS = new Set([
  "https://ai-auto-blog.buylife.xyz",
  "https://ai-doc-chatbot.buylife.xyz",
  "https://ai-image-studio.buylife.xyz",
  "https://ai-influencer.buylife.xyz",
  "https://ai-mastering-studio.buylife.xyz",
  "https://ai-music-studio.buylife.xyz",
  "https://ai-prompt.buylife.xyz",
  "https://ai-slide-builder.buylife.xyz",
  "https://ai-stock-analysis.buylife.xyz",
  "https://ai-task-planner.buylife.xyz",
  "https://ai-video-studio.buylife.xyz",
  "https://ai-web-ui.buylife.xyz",
  "https://ai-webtoon-automation.buylife.xyz",
  "https://ai-webtoon-studio.buylife.xyz",
  "https://ai-work-workspace.buylife.xyz",
  "https://ai-writing-editor.buylife.xyz",
  "https://audio.buylife.xyz",
  "https://auto-detail-page.buylife.xyz",
  "https://auto-instagram-posting.buylife.xyz",
  "https://auto-threads-posting.buylife.xyz",
  "https://banana-canvas.buylife.xyz",
  "https://blog-content-maker.buylife.xyz",
  "https://blog-keyword.buylife.xyz",
  "https://blog-neighbor-care.buylife.xyz",
  "https://blog-workroom.buylife.xyz",
  "https://booking-reminder.buylife.xyz",
  "https://buylife.xyz",
  "https://cardnews-studio.buylife.xyz",
  "https://cinematic-storyboard-studio.buylife.xyz",
  "https://class-feature-dict.buylife.xyz",
  "https://class-ui-dict.buylife.xyz",
  "https://comment-inbox.buylife.xyz",
  "https://commercial-land-trade-alert.buylife.xyz",
  "https://competitor-analysis.buylife.xyz",
  "https://coupang-ops.buylife.xyz",
  "https://crm-google-form.buylife.xyz",
  "https://detail-12p.buylife.xyz",
  "https://document-translator.buylife.xyz",
  "https://dream-demo.buylife.xyz",
  "https://ebook-studio.buylife.xyz",
  "https://edward-demo.buylife.xyz",
  "https://elevenst-register.buylife.xyz",
  "https://emotion-writer.buylife.xyz",
  "https://esm-register.buylife.xyz",
  "https://fashion-style.buylife.xyz",
  "https://file-merge.buylife.xyz",
  "https://four-cut-comics.buylife.xyz",
  "https://free-image-studio.buylife.xyz",
  "https://free-music-studio.buylife.xyz",
  "https://graphic.buylife.xyz",
  "https://image-convert-studio.buylife.xyz",
  "https://infinite-loop-video.buylife.xyz",
  "https://instagram-comment-reply.buylife.xyz",
  "https://instagram-dm-reply.buylife.xyz",
  "https://kakao-auto-posting.buylife.xyz",
  "https://landing-architect.buylife.xyz",
  "https://longtail-keyword-expander.buylife.xyz",
  "https://lp-turntable.buylife.xyz",
  "https://lyric-video-studio.buylife.xyz",
  "https://mall-builder.buylife.xyz",
  "https://markdown-studio.buylife.xyz",
  "https://mbti-character.buylife.xyz",
  "https://music-automation.buylife.xyz",
  "https://music-player.buylife.xyz",
  "https://music-video-studio.buylife.xyz",
  "https://naver-blog-agent.buylife.xyz",
  "https://naver-blog-allinone.buylife.xyz",
  "https://naver-blog-auto-poster-web.buylife.xyz",
  "https://naver-blog-auto-poster.buylife.xyz",
  "https://naver-blog-seo-studio.buylife.xyz",
  "https://naver-cafe-poster.buylife.xyz",
  "https://naver-cafe-recruit.buylife.xyz",
  "https://persona-style-studio.buylife.xyz",
  "https://personality-code.buylife.xyz",
  "https://personality-suite.buylife.xyz",
  "https://photo-remake-studio.buylife.xyz",
  "https://playlist-maker.buylife.xyz",
  "https://portrait-photo.buylife.xyz",
  "https://prompt-template.buylife.xyz",
  "https://real-estate-sales.buylife.xyz",
  "https://realty-client-desk.buylife.xyz",
  "https://realty-listing-alert.buylife.xyz",
  "https://reverse-prompt.buylife.xyz",
  "https://seller-label-docs.buylife.xyz",
  "https://seo-thumbnail-pro.buylife.xyz",
  "https://shinhwa-demo.buylife.xyz",
  "https://shop-detail-page.buylife.xyz",
  "https://shop-order-report.buylife.xyz",
  "https://shorts-onestop-studio.buylife.xyz",
  "https://shorts-viral-studio.buylife.xyz",
  "https://shots.buylife.xyz",
  "https://smartstore-register.buylife.xyz",
  "https://stepmail.buylife.xyz",
  "https://style-dna-analyzer.buylife.xyz",
  "https://suno-music-studio.buylife.xyz",
  "https://tarot-reading.buylife.xyz",
  "https://threads-affiliate-poster.buylife.xyz",
  "https://threads-comment-reply.buylife.xyz",
  "https://threads-content-ops.buylife.xyz",
  "https://threads-easy-planner.buylife.xyz",
  "https://thumbnail-master.buylife.xyz",
  "https://tistory-auto-blog.buylife.xyz",
  "https://trending-product-finder.buylife.xyz",
  "https://ui-canvas.buylife.xyz",
  "https://video-to-gif.buylife.xyz",
  "https://web-crawler-saas.buylife.xyz",
  "https://website-scraper.buylife.xyz",
  "https://wp-blogger-auto.buylife.xyz",
  "https://www.buylife.xyz",
  "https://youtube-auto-reply.buylife.xyz",
  "https://youtube-channel-consultant.buylife.xyz",
  "https://youtube-playlist.buylife.xyz",
  "https://youtube-viral-studio.buylife.xyz",
]);

// AI Class 기능 사전 로그인 복귀(2026-12-16, Claude-dev): 정확한 https 출처의 첫 화면과 검사한 카드 번호(?f=F-###)만 받는다.
// 그 밖의 경로·쿼리·앵커는 그 앱 첫 화면으로 돌린다(이 앱이 만드는 복귀 주소는 이 두 가지뿐).
const FEATURE_DICT_ORIGIN = "https://class-feature-dict.buylife.xyz";
const FEATURE_DICT_CARD_QUERY = /^\?f=F-\d{3}$/;
function featureDictReturn(url: URL): string {
  if (url.pathname === "/" && !url.hash && (url.search === "" || FEATURE_DICT_CARD_QUERY.test(url.search))) return url.href;
  return `${FEATURE_DICT_ORIGIN}/`;
}

// 브라우저가 이 값을 어느 체험 사이트로 보내는가(상대 표기 //host·역슬래시·탭/줄바꿈·앞뒤 공백·대소문자·끝 점 포함). 아니면 null.
function targetDemoSite(param: string): DemoSite | null {
  let host: string;
  try {
    host = new URL(param, MAIN_LOGIN_BASE).hostname.toLowerCase().replace(/\.+$/, "");
  } catch {
    return null;
  }
  return DEMO_SITES.find((site) => site.host === host) ?? null;
}

// 로그인 화면 ?redirect= 값 → 로그인 뒤 이동할 곳.
// 1) 먼저 메인 로그인 주소 기준으로 해석해 체험 사이트로 가는 입력인지 가려낸다.
//    그렇다면 원문이 그 사이트의 고정 전체 주소 중 하나와 글자까지 같을 때만 그 주소, 아니면 그 사이트 첫 화면.
// 2) 메인 내부 경로와 검증된 운영 프로그램 출처만 허용한다.
export function resolveLoginRedirect(param: string | null): string {
  if (!param || param === "/dashboard") return "/";
  const site = targetDemoSite(param);
  if (site) return site.returns.has(param) ? param : site.entry;

  if (param.startsWith("/")) {
    if (param.startsWith("//") || param.includes("\\")) return "/";
    try {
      const url = new URL(param, MAIN_LOGIN_BASE);
      if (url.origin !== "https://www.buylife.xyz" || url.pathname.startsWith("//")) return "/";
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return "/";
    }
  }

  if (!/^https:\/\//i.test(param)) return "/";
  try {
    const url = new URL(param);
    if (url.username || url.password) return "/";
    if (url.origin === FEATURE_DICT_ORIGIN) return featureDictReturn(url);
    if (!LOGIN_RETURN_ORIGINS.has(url.origin)) return "/";
    return url.href;
  } catch {
    return "/";
  }
}
