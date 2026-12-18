#!/usr/bin/env node
// 공용 기준 코드(docs/SHARED_MODULES.md) 사본 검사 — 기준 파일과 각 프로그램 사본이 글자 하나까지 같은지 확인한다.
// 이미지 생성 호출(generateGeminiImage)의 최악 소요 시간이 Vercel 300초 한도 안인지도 함께 검사한다(아래 「시간 검사」).
// 사용: node scripts/check-shared-modules.mjs          (전체 검사, 다르면 종료 코드 1)
//       node scripts/check-shared-modules.mjs --sync   (기준 파일 내용으로 사본을 덮어씀 — 기준을 고친 뒤에만)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");

// 모듈 목록: 기준(source) 1개 + 사본(copies). 새 모듈은 docs/SHARED_MODULES.md 표와 여기에 함께 추가한다.
const MODULES = [
  { id: "naver-member-api-keys", source: "blog-keyword/src/lib/apiKeys.ts", copies: ["blog-neighbor-care/src/lib/search/memberNaverKeys.ts"] },
  // 브라우저 무료 지우기(LaMa·PP-OCRv4, Apache-2.0) — 2026-10-24 바나나 캔버스 C-1에서 등록, 사본: 상세페이지 v1.31 문구 고치기(docs/SHARED_MODULES.md)
  ...["protocol.ts", "worker.ts", "engine.ts"].map((file) => ({
    id: `browser-free-erase-${file.split(".")[0]}`,
    source: `banana-canvas/src/lib/freeErase/${file}`,
    copies: [`shop-detail-page/lib/freeErase/${file}`],
  })),
  // 마켓 수수료 대표값·정산 추정(ESM 공식 확인값 + 미확인 대표값) — 2026-10-25 AI 쇼핑몰 주문·매출 리포트 v1.01에서 등록, 사본은 상품소싱 E1부터(docs/SHARED_MODULES.md)
  // 쇼핑몰 흐름 띠·발송 전 주문→라벨 넘기기 — 2026-10-25 E9(주문 리포트 v1.03)에서 등록(docs/SHARED_MODULES.md)
  { id: "shop-flow", source: "shop-order-report/src/lib/shopFlow.ts", copies: ["seller-label-docs/src/lib/shopFlow.ts", "trending-product-finder/lib/shopFlow.ts", "shop-detail-page/lib/shopFlow.ts", "smartstore-register/src/lib/shopFlow.ts", "elevenst-register/src/lib/shopFlow.ts"] },
  { id: "shop-flow-bar", source: "shop-order-report/src/components/ShopFlowBar.tsx", copies: ["seller-label-docs/src/components/ShopFlowBar.tsx", "trending-product-finder/components/ShopFlowBar.tsx", "shop-detail-page/components/ShopFlowBar.tsx", "smartstore-register/src/components/ShopFlowBar.tsx", "elevenst-register/src/components/ShopFlowBar.tsx"] },
  { id: "market-fees", source: "shop-order-report/src/lib/marketFees.ts", copies: ["trending-product-finder/lib/marketFees.ts"] },
  // 브라우저 무료 음성(Supertone supertonic-3) — 2026-10-24 쇼츠 원스톱 v1.42에서 등록, 사본은 다음 적용 프로그램부터(docs/SHARED_MODULES.md)
  ...["supertonic.ts", "worker.ts", "engine.ts", "protocol.ts"].map((file) => ({
    id: `browser-free-tts-${file.split(".")[0]}`,
    source: `shorts-onestop-studio/src/lib/freeTts/${file}`,
    copies: [],
  })),
  ...["config.ts", "transport.ts", "keyStore.ts", "ProviderSelect.tsx", "ProviderGuide.tsx", "ProviderKeys.tsx"].map((file) => ({
    id: `compatible-chat-${file.split(".")[0]}`,
    source: `ai-doc-chatbot/src/lib/compatibleChat/${file}`,
    copies: [`ai-prompt-studio/src/lib/compatibleChat/${file}`],
  })),
  {
    id: "compatible-chat-keys-api",
    source: "ai-doc-chatbot/src/app/api/settings/compatible-keys/route.ts",
    copies: ["ai-prompt-studio/src/app/api/settings/compatible-keys/route.ts"],
  },
  {
    // 텔레그램 승인·알림 봇(회원 본인 BotFather 봇): 연동 확인 findChatIdFromUpdates(deleteWebhook → getUpdates allowed_updates=["message"]),
    // 메시지·버튼 메시지·버튼 처리 응답·웹훅 걸기/해제. 2026-10-21 등록 — 10곳이 같은 코드를 손 복사로 쓰고 있었음(알림 전용 5곳은 일부만)
    id: "telegram-bot-client",
    source: "instagram-comment-reply/lib/telegram/client.ts",
    copies: [
      "instagram-comment-reply/lib/dmApp/telegram/client.ts",
      "threads-comment-reply/lib/telegram/client.ts",
      "youtube-auto-reply/lib/telegram/client.ts",
      "kakao_auto_poster/src/lib/telegram/client.ts",
      "booking-reminder/lib/telegram/client.ts",
      "crm-google-form/lib/telegram/client.ts",
      "longtail-keyword-expander/lib/telegram/client.ts",
      "competitor-analysis/lib/telegram/client.ts",
      "real_estate_sales/src/lib/telegram/client.ts",
      "trending-product-finder/lib/telegram/client.ts",
      "realty-listing-alert/lib/telegram/client.ts",
      "coupang-ops/src/lib/telegram/client.ts",
    ],
  },
  {
    // SOLAPI 발송(회원 본인 SOLAPI 계정 — 문자·알림톡·친구톡·RCS·잔액). 2026-10-23 등록 — 6곳이 같은 코드를 손 복사로 쓰고 있었음(3곳은 RCS 함수만 없었음).
    // 계정 저장·테스트 문자(lib/actions/solapiAccount.ts)는 프로그램마다 기능이 달라 공용 아님. 메인 사이트 lib/sms/solapi.ts는 운영자 발송용이라 대상 아님.
    id: "solapi-client",
    source: "crm-google-form/lib/solapi/client.ts",
    copies: [
      "booking-reminder/lib/solapi/client.ts",
      "stepmail/lib/solapi/client.ts",
      "kakao_auto_poster/src/lib/solapi/client.ts",
      "trending-product-finder/lib/solapi/client.ts",
      "real_estate_sales/src/lib/solapi/client.ts",
      "realty-client-desk/src/lib/solapi/client.ts",
    ],
  },
  {
    // 대시보드 「검토를 기다리는 ○○」 목록(작성자·시각·배지·본문·글 앞부분·썸네일, 누르면 검토 화면 묶음으로). 2026-10-21 세 댓글 프로그램 통일
    id: "pending-review-list",
    source: "instagram-comment-reply/components/PendingReviewList.tsx",
    copies: [
      "threads-comment-reply/components/PendingReviewList.tsx",
      "youtube-auto-reply/components/PendingReviewList.tsx",
    ],
  },
  {
    // 최근 7일 응대 그래프 — 날짜 나누기(한국 시간 7칸, 플랫폼별 묶음). 2026-10-22 받은편지함 v1.07에서 만들어 세 댓글 프로그램 대시보드에 공유
    id: "week-reply-bucket",
    source: "comment-inbox/lib/weekChart/bucket.ts",
    copies: ["instagram-comment-reply/lib/weekChart/bucket.ts", "threads-comment-reply/lib/weekChart/bucket.ts", "youtube-auto-reply/lib/weekChart/bucket.ts", "threads-affiliate-poster/src/lib/weekChart/bucket.ts", "insta_auto_poster/src/lib/weekChart/bucket.ts", "ai-influencer-studio/src/lib/weekChart/bucket.ts", "ai-webtoon-studio/src/lib/weekChart/bucket.ts", "four-cut-comics/src/lib/weekChart/bucket.ts"],
  },
  {
    // 최근 7일 응대 막대그래프 컴포넌트(CSS 막대, 플랫폼별 쌓기·막대 고르기는 선택). 카드 테두리는 부르는 쪽이 감싼다
    id: "week-reply-chart",
    source: "comment-inbox/components/weekChart/WeekReplyChart.tsx",
    copies: ["instagram-comment-reply/components/weekChart/WeekReplyChart.tsx", "threads-comment-reply/components/weekChart/WeekReplyChart.tsx", "youtube-auto-reply/components/weekChart/WeekReplyChart.tsx", "threads-affiliate-poster/src/components/weekChart/WeekReplyChart.tsx", "insta_auto_poster/src/components/weekChart/WeekReplyChart.tsx", "ai-influencer-studio/src/components/weekChart/WeekReplyChart.tsx", "ai-webtoon-studio/src/components/weekChart/WeekReplyChart.tsx", "four-cut-comics/src/components/weekChart/WeekReplyChart.tsx"],
  },
  {
    // 최근 7일 응대 그래프 + 막대 누르면 그날 답한 목록(원래 댓글·답장 앞부분). 서버 동작·테마 색은 부르는 쪽이 넘김. 2026-10-22 받은편지함 v1.08
    id: "week-reply-panel",
    source: "comment-inbox/components/weekChart/WeekReplyPanel.tsx",
    copies: ["instagram-comment-reply/components/weekChart/WeekReplyPanel.tsx", "threads-comment-reply/components/weekChart/WeekReplyPanel.tsx", "youtube-auto-reply/components/weekChart/WeekReplyPanel.tsx", "threads-affiliate-poster/src/components/weekChart/WeekReplyPanel.tsx", "insta_auto_poster/src/components/weekChart/WeekReplyPanel.tsx", "ai-influencer-studio/src/components/weekChart/WeekReplyPanel.tsx", "ai-webtoon-studio/src/components/weekChart/WeekReplyPanel.tsx", "four-cut-comics/src/components/weekChart/WeekReplyPanel.tsx"],
  },
  {
    // 인스타 게시 기록 API 하나로 「최근 7일 게시」 그래프 + 그날 게시한 글(접힌 한 줄 → 펼치기). 2026-10-22 카드뉴스 홈에서 만들어 AI 인플루언서·웹툰에 공유
    id: "insta-week-posts",
    source: "insta_auto_poster/src/components/weekChart/InstaWeekPosts.tsx",
    copies: ["ai-influencer-studio/src/components/weekChart/InstaWeekPosts.tsx", "ai-webtoon-studio/src/components/weekChart/InstaWeekPosts.tsx", "four-cut-comics/src/components/weekChart/InstaWeekPosts.tsx"],
  },
  {
    // 통합 받은편지함(comment-inbox) 승인 게시 — instagram-comment-reply 게시 함수(2026-10-21)
    id: "instagram-reply-post",
    source: "instagram-comment-reply/lib/comments/post.ts",
    copies: ["comment-inbox/lib/comments/instagramPost.ts"],
  },
  {
    // instagram-comment-reply memberAccount — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-reply-memberaccount",
    source: "instagram-comment-reply/lib/instagram/memberAccount.ts",
    copies: ["comment-inbox/lib/instagram/memberAccount.ts"],
  },
  {
    // instagram-comment-reply client — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-reply-client",
    source: "instagram-comment-reply/lib/instagram/client.ts",
    copies: ["comment-inbox/lib/instagram/client.ts"],
  },
  {
    // instagram-comment-reply token — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-reply-token",
    source: "instagram-comment-reply/lib/instagram/token.ts",
    copies: ["comment-inbox/lib/instagram/token.ts"],
  },
  {
    // 통합 받은편지함(comment-inbox) 승인 게시 — instagram-comment-reply 게시 함수(2026-10-21)
    id: "instagram-dm-reply-post",
    source: "instagram-comment-reply/lib/dmApp/dm/post.ts",
    copies: ["comment-inbox/lib/dmApp/dm/post.ts"],
  },
  {
    // instagram-comment-reply memberAccount — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-dm-reply-memberaccount",
    source: "instagram-comment-reply/lib/dmApp/instagram/memberAccount.ts",
    copies: ["comment-inbox/lib/dmApp/instagram/memberAccount.ts"],
  },
  {
    // instagram-comment-reply client — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-dm-reply-client",
    source: "instagram-comment-reply/lib/dmApp/instagram/client.ts",
    copies: ["comment-inbox/lib/dmApp/instagram/client.ts"],
  },
  {
    // instagram-comment-reply token — 받은편지함 게시 사본(2026-10-21)
    id: "instagram-dm-reply-token",
    source: "instagram-comment-reply/lib/dmApp/instagram/token.ts",
    copies: ["comment-inbox/lib/dmApp/instagram/token.ts"],
  },
  {
    // 통합 받은편지함(comment-inbox) 승인 게시 — threads-comment-reply 게시 함수(2026-10-21)
    id: "threads-reply-post",
    source: "threads-comment-reply/lib/comments/post.ts",
    copies: ["comment-inbox/lib/comments/threadsPost.ts"],
  },
  {
    // threads-comment-reply memberAccount — 받은편지함 게시 사본(2026-10-21)
    id: "threads-reply-memberaccount",
    source: "threads-comment-reply/lib/threads/memberAccount.ts",
    copies: ["comment-inbox/lib/threads/memberAccount.ts"],
  },
  {
    // threads-comment-reply client — 받은편지함 게시 사본(2026-10-21)
    id: "threads-reply-client",
    source: "threads-comment-reply/lib/threads/client.ts",
    copies: ["comment-inbox/lib/threads/client.ts"],
  },
  {
    // threads-comment-reply token — 받은편지함 게시 사본(2026-10-21)
    id: "threads-reply-token",
    source: "threads-comment-reply/lib/threads/token.ts",
    copies: ["comment-inbox/lib/threads/token.ts"],
  },
  {
    // 통합 받은편지함(comment-inbox) 승인 게시 — youtube-auto-reply 게시 함수(2026-10-21)
    id: "youtube-reply-post",
    source: "youtube-auto-reply/lib/comments/post.ts",
    copies: ["comment-inbox/lib/comments/youtubePost.ts"],
  },
  {
    // youtube-auto-reply memberAccount — 받은편지함 게시 사본(2026-10-21)
    id: "youtube-reply-memberaccount",
    source: "youtube-auto-reply/lib/youtube/memberAccount.ts",
    copies: ["comment-inbox/lib/youtube/memberAccount.ts"],
  },
  {
    // youtube-auto-reply client — 받은편지함 게시 사본(2026-10-21)
    id: "youtube-reply-client",
    source: "youtube-auto-reply/lib/youtube/client.ts",
    copies: ["comment-inbox/lib/youtube/client.ts"],
  },
  {
    // youtube-auto-reply token — 받은편지함 게시 사본(2026-10-21)
    id: "youtube-reply-token",
    source: "youtube-auto-reply/lib/youtube/token.ts",
    copies: ["comment-inbox/lib/youtube/token.ts"],
  },
  {
    // 키 이름표(apiKeys.ts가 다시 내보냄) — 받은편지함 사본(2026-10-21)
    id: "ytreply-api-key-labels",
    source: "youtube-auto-reply/lib/apiKeyLabels.ts",
    copies: ["comment-inbox/lib/apiKeyLabels.ts"],
  },
  {
    // 회원 본인 키 조회(유튜브 토큰 갱신에 필요) — 받은편지함 사본(2026-10-21)
    id: "ytreply-api-keys",
    source: "youtube-auto-reply/lib/apiKeys.ts",
    copies: ["comment-inbox/lib/apiKeys.ts"],
  },
  {
    // 검토 화면 게시물·영상 「묶음 머리」(썸네일 또는 아이콘·제목·건수). 2026-10-21
    id: "review-group-header",
    source: "instagram-comment-reply/components/ReviewGroupHeader.tsx",
    copies: [
      "threads-comment-reply/components/ReviewGroupHeader.tsx",
      "youtube-auto-reply/components/ReviewGroupHeader.tsx",
    ],
  },
  {
    // 주소 #id 묶음을 잠깐 테두리로 강조(대시보드에서 검토 화면으로 넘어왔을 때). 2026-10-21
    id: "hash-highlight",
    source: "instagram-comment-reply/components/HashHighlight.tsx",
    copies: [
      "threads-comment-reply/components/HashHighlight.tsx",
      "youtube-auto-reply/components/HashHighlight.tsx",
    ],
  },
  {
    // 영상 합치기(회원 PC 브라우저 렌더, Remotion) — 시간 계산·자막 줄바꿈·저장 형식(순수 함수). AI 영상 스튜디오 v1.04~v1.05에서 만들어 운영 검증, 뮤직비디오 최종 합치기에 사본(2026-10-23)
    id: "video-edit-timeline",
    source: "ai-video-studio/lib/edit/timeline.ts",
    copies: ["music-video-studio/src/lib/edit/timeline.ts"],
  },
  {
    // 영상 합치기 음성 모델 목록·낱말 시각 계산(timeline이 씀). 원래 쇼츠 원스톱 voice.ts(v1.27)에서 가져옴
    id: "video-edit-voice",
    source: "ai-video-studio/lib/edit/voice.ts",
    copies: ["music-video-studio/src/lib/edit/voice.ts"],
  },
  {
    // 영상 합치기 Remotion 구성(그리기 층: 영상·사진 장면·페이드·SVG 한글 자막·내레이션·배경음악)
    id: "video-edit-composition",
    source: "ai-video-studio/components/edit/Composition.tsx",
    copies: ["music-video-studio/src/components/edit/Composition.tsx"],
  },
  {
    // 영상 합치기 렌더 단계 기록(v1.23 ?render=trace) — Composition.tsx가 가져오므로 사본도 같이 둔다(사본 쪽은 켜지 않아 아무 일 안 함). 2026-11-06 기준·사본 어긋남 정리
    id: "video-edit-render-trace",
    source: "ai-video-studio/lib/edit/renderTrace.ts",
    copies: ["music-video-studio/src/lib/edit/renderTrace.ts"],
  },
  {
    // AI 동영상(장면 사진 → 5~10초 영상, 회원 본인 키): 모델·단가·길이 목록. 2026-10-22 원스톱 v1.23~v1.25에서 만들어 ai-image-studio를 기준으로 등록, Shots에 사본
    id: "ai-video-models",
    source: "ai-video-studio/lib/video/videoModels.ts",
    copies: ["ai-image-studio/lib/video/videoModels.ts", "shorts-onestop-studio/src/lib/videoModels.ts", "shots/src/lib/video/videoModels.ts", "music-video-studio/src/lib/video/videoModels.ts", "ai-influencer-studio/src/lib/video/videoModels.ts"],
  },
  {
    // 참고 자료 베끼기 방지(연속 6어절 겹침 찾기·검사 대상 고르기, 순수 함수 — 원스톱 v1.30~v1.31, INSTA v1.57 리메이크 문구, 쇼츠 바이럴 v1.13·유튜브 바이럴 v1.22 대사 넘기기)
    id: "reference-copy-guard",
    source: "shorts-onestop-studio/src/lib/reference.ts",
    copies: ["insta_auto_poster/src/lib/cardnews/referenceCopy.ts", "shorts-viral-studio/src/lib/reference.ts", "youtube-viral-studio/src/lib/reference.ts", "thumbnail-master/src/lib/reference.ts"],
  },
  {
    // 브라우저 안 영상 → 장면 이미지·소리(모노 WAV) 추출(INSTA v1.49~v1.50 운영 검증, 원스톱 v1.29 레퍼런스 쇼츠 대본 따기)
    id: "browser-video-extract",
    source: "insta_auto_poster/src/lib/cardnews/reelsMedia.ts",
    copies: ["shorts-onestop-studio/src/lib/reelsMedia.ts"],
  },
  {
    // 무료 사진 검색(회원 본인 Pixabay·Pexels 키)·고른 사진 받기(INSTA v1.63~v1.64 크롬 검수, 감성 글귀 v1.18 방식에서 옮김)
    id: "free-photo-search",
    source: "insta_auto_poster/src/lib/cardnews/photoSearch.ts",
    copies: ["emotion-writer/src/lib/studio/photoSearch.ts", "threads/src/lib/photoSearch.ts", "threads-content-ops/lib/photoSearch.ts", "lyric-video-studio/src/lib/photoSearch.ts"],
  },
  {
    // 한국어 주제 → 사진 검색용 영어 키워드(AI 없이 단어 사전, 2026-10-23 쓰레드 포스팅 v1.31) — 무료 사진 검색과 함께 씀
    id: "photo-keywords",
    source: "threads/src/lib/photoKeywords.ts",
    copies: ["insta_auto_poster/src/lib/cardnews/photoKeywords.ts", "threads-content-ops/lib/photoKeywords.ts", "emotion-writer/src/lib/studio/photoKeywords.ts", "lyric-video-studio/src/lib/photoKeywords.ts"],
  },
  {
    // 상품 제휴 연동(affiliate-clients): 쿠팡 제휴 링크 판정·붙여넣은 HTML 해석(순수 함수, 브라우저 공용). 2026-10-23 등록 — 쇼핑제휴·콘텐츠 운영이 손 복사로 따로 고쳐 쓰던 것을 합침
    id: "affiliate-clients-coupanglinks",
    source: "threads-affiliate-poster/src/lib/affiliate-clients/coupangLinks.ts",
    copies: ["threads-content-ops/lib/affiliate-clients/coupangLinks.ts"],
  },
  {
    // 상품 제휴 연동(affiliate-clients): 쿠팡 파트너스 상품 검색·딥링크·서명. 2026-10-23 등록 — 쇼핑제휴·콘텐츠 운영이 손 복사로 따로 고쳐 쓰던 것을 합침
    id: "affiliate-clients-coupangapi",
    source: "threads-affiliate-poster/src/lib/affiliate-clients/coupangApi.ts",
    copies: ["threads-content-ops/lib/affiliate-clients/coupangApi.ts"],
  },
  {
    // 상품 제휴 연동(affiliate-clients): 쿠팡 블로그용 태그 배너에서 상품 사진 잘라내기. 2026-10-23 등록 — 쇼핑제휴·콘텐츠 운영이 손 복사로 따로 고쳐 쓰던 것을 합침
    id: "affiliate-clients-coupangbanner",
    source: "threads-affiliate-poster/src/lib/affiliate-clients/coupangBanner.ts",
    copies: ["threads-content-ops/lib/affiliate-clients/coupangBanner.ts"],
  },
  {
    // 상품 제휴 연동(affiliate-clients): 알리익스프레스 제휴 링크·상품 상세·사진 찾기. 2026-10-23 등록 — 쇼핑제휴·콘텐츠 운영이 손 복사로 따로 고쳐 쓰던 것을 합침
    id: "affiliate-clients-aliexpress",
    source: "threads-affiliate-poster/src/lib/affiliate-clients/aliexpress.ts",
    copies: ["threads-content-ops/lib/affiliate-clients/aliexpress.ts"],
  },
  {
    // 상품 제휴 연동(affiliate-clients): 토스쇼핑 쉐어링크(고정 IP 프록시) 상품 목록·링크 발급. 2026-10-23 등록 — 쇼핑제휴·콘텐츠 운영이 손 복사로 따로 고쳐 쓰던 것을 합침
    id: "affiliate-clients-toss",
    source: "threads-affiliate-poster/src/lib/affiliate-clients/toss.ts",
    copies: ["threads-content-ops/lib/affiliate-clients/toss.ts"],
  },
  {
    // AI 동영상: 업체 응답 해석·키를 보낼 주소 검사·장면 사진 주소 검사(순수 함수)
    id: "ai-video-parse",
    source: "ai-video-studio/lib/video/videoParse.ts",
    copies: ["ai-image-studio/lib/video/videoParse.ts", "shorts-onestop-studio/src/lib/videoParse.ts", "shots/src/lib/video/videoParse.ts", "music-video-studio/src/lib/video/videoParse.ts", "ai-influencer-studio/src/lib/video/videoParse.ts"],
  },
  {
    // AI 동영상: Gemini Omni Flash·fal·Replicate 제출·상태 확인·영상 받기(VideoGenError — 각 프로그램이 자기 오류·저장소로 바꿈)
    id: "ai-video-providers",
    source: "ai-video-studio/lib/video/videoProviders.ts",
    copies: ["ai-image-studio/lib/video/videoProviders.ts", "shorts-onestop-studio/src/lib/videoProviders.ts", "shots/src/lib/video/videoProviders.ts", "music-video-studio/src/lib/video/videoProviders.ts", "ai-influencer-studio/src/lib/video/videoProviders.ts"],
  },
  {
    // 게시처 규격(인스타 피드·세로·스토리·유튜브 썸네일·블로그 공유·스마트스토어) 이름·크기, 크기로 규격 고르기 — 변환 스튜디오 ?preset= 값(2026-10-22)
    id: "post-presets",
    source: "image-convert-studio/src/lib/imageTools/postPresets.ts",
    copies: ["emotion-writer/src/lib/studio/postPresets.ts", "four-cut-comics/src/lib/comic/postPresets.ts", "portrait-photo/src/lib/portrait/postPresets.ts", "banana-canvas/src/lib/bnc/postPresets.ts"],
  },
  {
    // 전후 비교 슬라이더 위치 계산(화면 좌표→비율, 키보드 이동, 틀 안 이미지 좌표·색 차이) — 화면 모양은 각 프로그램(2026-10-22)
    id: "compare-slider",
    source: "style-dna-analyzer/src/lib/dna/compare.ts",
    copies: ["banana-canvas/src/lib/bnc/compare.ts", "image-convert-studio/src/lib/imageTools/compare.ts", "portrait-photo/src/lib/portrait/compare.ts"],
  },
  {
    // 프로그램 사이 연계 기록(정해진 값만·첫 1회만 저장·화면 한 번만 보내기)과 받는 쪽 보낸 곳 이름표 `?via=`(2026-10-22)
    id: "link-mark",
    source: "banana-canvas/src/lib/bnc/linkMark.ts",
    copies: ["ai-image-studio/lib/linkMark.ts", "image-convert-studio/src/lib/linkMark.ts", "cinematic-storyboard-studio/src/lib/linkMark.ts", "portrait-photo/src/lib/linkMark.ts", "four-cut-comics/src/lib/linkMark.ts"],
  },
  {
    // 이미지 변환 스튜디오 「○○에 다시 저장」을 받는 쪽 공통(CORS 그 주소만·본문 base64·첫 바이트 형식 판별·이름표) — 저장할 곳은 각 프로그램(2026-10-22)
    id: "resave-receiver",
    source: "four-cut-comics/src/lib/resaveReceiver.ts",
    copies: ["portrait-photo/src/lib/resaveReceiver.ts", "banana-canvas/src/lib/bnc/resaveReceiver.ts", "ai-image-studio/lib/resaveReceiver.ts"],
  },
  {
    // 바나나 캔버스 「이미지 생성」 아이디어 칸으로 보내는 주소(`/studio?idea=`·600자 한도·보낸 곳 `src`) — 문구는 각 프로그램(2026-10-22)
    id: "banana-idea-link",
    source: "style-dna-analyzer/src/lib/dna/bananaIdeaLink.ts",
    copies: ["emotion-writer/src/lib/studio/bananaIdeaLink.ts", "reverse-prompt/src/lib/rpa/bananaIdeaLink.ts", "banana-canvas/src/lib/bnc/bananaIdeaLink.ts", "ai-image-studio/lib/bananaIdeaLink.ts"],
  },
  {
    // 외부 라이브러리 없는 ZIP 만들기(저장 방식·UTF-8 파일 이름) — 여러 크기 한 번에 받기(2026-10-22)
    id: "store-zip",
    source: "portrait-photo/src/lib/portrait/zip.ts",
    copies: ["emotion-writer/src/lib/studio/zip.ts", "shop-detail-page/lib/zip.ts", "video-to-gif/lib/zip.ts"],
  },
  { id: "nukki-handoff", source: "banana-canvas/src/lib/nukkiHandoff.ts", copies: ["shop-detail-page/lib/nukkiHandoff.ts", "thumbnail-master/src/lib/nukkiHandoff.ts", "insta_auto_poster/src/lib/nukkiHandoff.ts"] }, // E5-2(2026-10-26) 상세페이지 → 바나나 무료 이미지 도구 그림 넘기기
  { id: "product-photo-handoff", source: "banana-canvas/src/lib/productPhotoHandoff.ts", copies: ["shop-detail-page/lib/productPhotoHandoff.ts", "mall-builder/src/lib/productPhotoHandoff.ts"] }, // 메이커 P2(2026-11-13) 상세페이지 상품 → 바나나 상품 대표사진 합성 → 결과 반환
  { id: "reference-photo-handoff", source: "shop-detail-page/lib/referencePhotoHandoff.ts", copies: ["trending-product-finder/lib/referencePhotoHandoff.ts"] }, // 2026-11-13 상품소싱 → 상세페이지 새 상품 창으로 수집 참고 사진 넘기기
  { id: "collected-photo", source: "shop-detail-page/lib/collectedPhoto.ts", copies: ["elevenst-register/src/lib/collectedPhoto.ts", "smartstore-register/src/lib/collectedPhoto.ts"] }, // 2026-11-13 수집 원본 사진 판정·등록 전 경고 문구(등록기는 경고 후 회원 선택)
  {
    // GIF 자동화 창 → 상세페이지 「GIF 받기」 창으로 브라우저 안에서 GIF 넘기기 약속(postMessage, 허용 주소·메시지 검사). 2026-10-22 상세 v1.28·GIF v1.14
    id: "gif-handoff",
    source: "shop-detail-page/lib/gifHandoff.ts",
    copies: ["video-to-gif/lib/gifHandoff.ts"],
  },
  {
    // 브라우저 안 MP4 만들기(WebCodecs + mp4-muxer, 내레이션·배경음악 섞기). 2026-10-21 엔진 공유 2번 — Shots 「브라우저에서 만들기(무료)」에 사용
    id: "browser-mp4-encoder",
    source: "shorts-onestop-studio/src/lib/render/mp4Encoder.ts",
    copies: ["shots/src/lib/render/mp4Encoder.ts", "lyric-video-studio/src/lib/render/mp4Encoder.ts", "video-to-gif/lib/mp4Encoder.ts", "ai-influencer-studio/src/lib/render/mp4Encoder.ts"], // 2026-11-15 video-to-gif 「상품 사진 영상」(메이커 후속 M2)
  },
  {
    // 가사 시간표 읽기·쓰기(.srt·.lrc·붙여넣기, 형식 오류에 너그러움, 탭 싱크·줄 끝·파형 끌기 규칙). 2026-10-21 — 기준 시험 lyric-video-studio/tests/lyrics.test.ts
    id: "lyric-timing",
    source: "lyric-video-studio/src/lib/lyrics.ts",
    copies: ["playlist-channel-studio/src/lib/lyrics.ts"],
  },
  {
    // AI 음악 스튜디오 곡의 Lyria 시간 가사(「[0.0:3.7] 가사」) → 가사 줄 시간표. 2026-10-23 등록 — 가사영상·플레이리스트의 ?ams= 곡 가져오기
    id: "ams-timed-lyrics",
    source: "lyric-video-studio/src/lib/amsLyrics.ts",
    copies: ["playlist-channel-studio/src/lib/amsLyrics.ts", "music-video-studio/src/lib/music/amsLyrics.ts"],
  },
  {
    // sunoapi.org Suno 연동(생성·연장·상태 조회·크레딧 등). 2026-10-23 등록 — AI 음악 스튜디오가 음악(SUNO)자동화 코드를 그대로 씀(주인님 결정).
    // 콜백 주소(SUNO_CALLBACK_ORIGIN)는 음악(SUNO)자동화 주소로 고정 — 사본 프로그램은 콜백 대신 상태 조회로 결과를 받는다.
    id: "suno-api-client",
    source: "music/lib/ai/suno.ts",
    copies: ["ai-music-studio/lib/ai/suno.ts", "shots/src/lib/ai/suno.ts"],
  },
  {
    // 요청 안에서 바로 음원을 주는 공급자(Google Lyria·ElevenLabs Music) 호출·오류 안내. 2026-10-23 등록 — 쇼츠 배경음악 모델 고르기(배경음악 공용화 4단계)
    id: "music-sync-calls",
    source: "ai-music-studio/lib/providers/musicCalls.ts",
    copies: ["shots/src/lib/ai/musicCalls.ts"],
  },
  {
    // Suno 시간 가사(get-timestamped-lyrics의 alignedWords) → 줄 단위 가사 시간표. 2026-10-21 등록 — 가사영상 곡 가져오기·플레이리스트 여러 곡 가져오기
    id: "suno-timed-lyrics",
    source: "lyric-video-studio/src/lib/sunoAlign.ts",
    copies: ["playlist-channel-studio/src/lib/sunoAlign.ts"],
  },
  {
    // 유튜브 연결·토큰 갱신·업로드(한 번에 올리기 + 재개 가능 업로드 주소). 2026-10-21 엔진 공유 1번 — 쇼츠 원스톱이 브라우저에서 만든 MP4를 올릴 때 사용
    id: "youtube-upload-client",
    source: "shots/src/lib/youtube/client.ts",
    copies: ["shorts-onestop-studio/src/lib/youtube/client.ts", "lyric-video-studio/src/lib/youtube/client.ts", "playlist-channel-studio/src/lib/youtube/client.ts", "ai-influencer-studio/src/lib/youtube/client.ts"],
  },
  {
    // OpenAI 모델별 요청 규칙(추론 모델 GPT-5·GPT-6·o는 temperature 제외·max_completion_tokens) + 모델 안내·거부 이유 문구. 2026-10-20
    // 테스트 기준 naver-blog-seo-studio/tests/openaiRequestParams.test.mjs — 폴더 구조가 달라 사본 테스트는 경로만 다른 자체 파일
    id: "openai-request-params",
    source: "naver-blog-seo-studio/lib/ai/openaiRequestParams.ts",
    copies: ["insta_auto_poster/src/lib/cardnews/ai/openaiRequestParams.ts", "threads-affiliate-poster/src/lib/ai/openaiRequestParams.ts", "style-dna-analyzer/src/lib/ai/openaiRequestParams.ts", "naver-blog-allinone/src/lib/blog/openaiRequestParams.ts", "naver-blog-agent/src/lib/ai/openaiRequestParams.ts", "ai-auto-blog/utils/ai/openaiRequestParams.ts", "tistory-auto-blog/utils/ai/openaiRequestParams.ts", "threads-content-ops/lib/openaiRequestParams.ts", "blog-neighbor-care/src/lib/analysis/openaiRequestParams.ts", "coupang-ops/src/lib/ai/openaiRequestParams.ts", "ebook-studio/src/lib/ai/openaiRequestParams.ts", "kakao_auto_poster/src/lib/ai/openaiRequestParams.ts", "emotion-writer/src/lib/studio/openaiRequestParams.ts", "free-image-studio/src/lib/convert/openaiRequestParams.ts"],
  },
  {
    // 회원 연동 정보 공용 저장 — 한 번 연결한 플랫폼 계정(member_platform_accounts)을 모든 프로그램이 함께 사용. 2026-10-20, docs/MEMBER_INTEGRATIONS.md
    id: "member-integrations",
    source: "lib/memberIntegrations.ts",
    copies: ["wp-blogger-auto/src/lib/memberIntegrations.ts", "coupang-ops/src/lib/memberIntegrations.ts", "commercial-land-trade-alert/src/lib/memberIntegrations.ts", "comment-inbox/lib/memberIntegrations.ts", "threads/src/lib/memberIntegrations.ts", "threads-comment-reply/lib/memberIntegrations.ts", "threads-affiliate-poster/src/lib/memberIntegrations.ts", "threads-content-ops/lib/memberIntegrations.ts", "insta_auto_poster/src/lib/memberIntegrations.ts", "instagram-comment-reply/lib/memberIntegrations.ts", "shots/src/lib/memberIntegrations.ts", "youtube-auto-reply/lib/memberIntegrations.ts", "kakao_auto_poster/src/lib/memberIntegrations.ts", "naver-cafe-poster/src/lib/memberIntegrations.ts", "ai-influencer-studio/src/lib/memberIntegrations.ts", "ai-webtoon-studio/src/lib/memberIntegrations.ts", "shorts-onestop-studio/src/lib/memberIntegrations.ts", "lyric-video-studio/src/lib/memberIntegrations.ts", "playlist-channel-studio/src/lib/memberIntegrations.ts", "realty-listing-alert/lib/memberIntegrations.ts", "ai-work-workspace/src/lib/memberIntegrations.ts", "youtube-viral-studio/src/lib/memberIntegrations.ts"],
  },
  {
    // 인스타그램 게시(피드 1장·캐러셀 2~10장) — 회원 본인 연결값(insta_accounts, 한 번 연결해 여러 프로그램이 함께 사용). 2026-10-19
    id: "instagram-publish",
    source: "insta_auto_poster/src/lib/instagram/publish.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/publish.ts", "ai-webtoon-studio/src/lib/instagram/publish.ts", "four-cut-comics/src/lib/instagram/publish.ts"],
  },
  {
    // 인스타 예약 게시 시각 검사(10분 뒤~60일·24시간 지연·일시 오류 판정·중복 확인·한국 시간) — 2026-10-20 등록
    id: "insta-schedule-time",
    source: "insta_auto_poster/src/lib/cardnews/schedule.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/schedule.ts", "ai-webtoon-studio/src/lib/instagram/schedule.ts", "four-cut-comics/src/lib/instagram/schedule.ts"],
  },
  {
    // 인스타 예약 회원 실행 방식(Vercel / 내 cron-job.org·일시정지 안전 처리·실패 시 되돌리기) — 2026-10-20 등록. 프로그램 값은 각 폴더 schedulerConfig.ts
    // 2026-10-20 인스타 4개 → 예약 프로그램 15개로 확대(구 id insta-member-scheduler). 값은 같은 폴더 schedulerConfig.ts
    id: "member-scheduler",
    source: "insta_auto_poster/src/lib/cardnews/instagram/memberScheduler.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/memberScheduler.ts", "ai-webtoon-studio/src/lib/instagram/memberScheduler.ts", "four-cut-comics/src/lib/instagram/memberScheduler.ts",
      "threads-content-ops/lib/memberScheduler.ts", "threads/src/lib/posts/memberScheduler.ts", "insta_auto_poster/src/lib/posts/memberScheduler.ts", "threads-affiliate-poster/src/lib/posts/memberScheduler.ts",
      "booking-reminder/lib/schedulerMember/memberScheduler.ts", "crm-google-form/lib/schedulerMember/memberScheduler.ts", "kakao_auto_poster/src/lib/schedulerMember/memberScheduler.ts",
      "naver-cafe-poster/src/lib/scheduledSource/memberScheduler.ts", "stepmail/lib/schedulerMember/memberScheduler.ts", "trending-product-finder/lib/schedulerMember/memberScheduler.ts",
      "youtube-auto-reply/lib/schedulerMember/memberScheduler.ts", "threads-comment-reply/lib/schedulerMember/memberScheduler.ts", "instagram-comment-reply/lib/schedulerMember/memberScheduler.ts",
      "realty-client-desk/src/lib/schedulerMember/memberScheduler.ts",
      "ai-work-workspace/src/lib/schedulerMember/memberScheduler.ts", // U11 2026-11-10
    ],
  },
  {
    // 인스타 예약 회원 cron-job.org 작업 만들기·켜기/끄기·지우기 — 2026-10-20 등록. 실행 주소·작업 이름은 각 폴더 schedulerConfig.ts
    id: "insta-cronjob-org",
    source: "insta_auto_poster/src/lib/cardnews/instagram/cronJobOrg.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/cronJobOrg.ts", "ai-webtoon-studio/src/lib/instagram/cronJobOrg.ts", "four-cut-comics/src/lib/instagram/cronJobOrg.ts"],
  },
  {
    // 30일 정리 기록(usage_logs action cleanup_expired, 회원별 한 줄) — logCleanupUsage·addCleanupCount·ownerFromPath. 2026-10-23 등록
    id: "cleanup-usage-log",
    source: "four-cut-comics/src/lib/cleanupUsageLog.ts",
    copies: [
      "cinematic-storyboard-studio/src/lib/cleanupUsageLog.ts",
      "threads-content-ops/lib/cleanupUsageLog.ts",
      "music/lib/cleanupUsageLog.ts",
      "portrait-photo/src/lib/cleanupUsageLog.ts",
      "banana-canvas/src/lib/cleanupUsageLog.ts",
      "style-dna-analyzer/src/lib/cleanupUsageLog.ts",
      "ai-image-studio/lib/cleanupUsageLog.ts",
      "reverse-prompt/src/lib/cleanupUsageLog.ts",
      "threads-affiliate-poster/src/lib/cleanupUsageLog.ts",
      "trending-product-finder/lib/cleanupUsageLog.ts",
      "youtube-auto-reply/lib/cleanupUsageLog.ts",
      "real_estate_sales/src/lib/cleanupUsageLog.ts",
      // 2026-10-24 상세페이지 30일 정리(맥미니 이커머스 담당)
      "shop-detail-page/lib/cleanupUsageLog.ts",
      "threads/src/lib/cleanupUsageLog.ts",
      "ai-music-studio/lib/cleanupUsageLog.ts",
      // 블로그 6곳 — 2026-10-23 블로그 전담 세션(claude-win-20261023-seo-bg)
      "ai-auto-blog/utils/cleanupUsageLog.ts",
      "tistory-auto-blog/utils/cleanupUsageLog.ts",
      "blog-workroom/src/lib/cleanupUsageLog.ts",
      "naver-blog-agent/src/lib/cleanupUsageLog.ts",
      "naver-blog-allinone/src/lib/cleanupUsageLog.ts",
      "naver-blog-seo-studio/lib/cleanupUsageLog.ts",
      // 뮤직비디오 v1.22 완성본 보관 30일 정리 — 2026-10-24 음악 담당(claude-win-20261024-music)
      "music-video-studio/src/lib/cleanupUsageLog.ts",
      // 플레이리스트 v1.41 30일 정리 — 2026-11-13 음악 담당
      "playlist-channel-studio/src/lib/cleanupUsageLog.ts",
    ],
  },
  {
    // 브라우저 소리 크기 측정(BS.1770 통합 LUFS·샘플 피크·배율·버퍼 적용·표시값, 화면 무관 순수 함수) — 2026-11-25 등록(영상 담당 CC-MOVIE-01, 영상 자동화 플랜 M2).
    // 기준은 첫 사용처 원스톱(d45159d1c), 사본은 AVS 트랙별 볼륨 제안(M2-2). 사본은 글자 그대로.
    id: "browser-loudness",
    source: "shorts-onestop-studio/src/lib/audio/loudness.ts",
    copies: ["ai-video-studio/lib/audio/loudness.ts"],
  },
  {
    // 말 사이 긴 쉼 줄이기(무음 찾기·자를 쉼/남길 쉼 옵션 정리·판정, 화면 무관 순수 함수) — 2026-11-25 등록(영상 담당 CC-MOVIE-01, 영상 자동화 플랜 M1).
    // 사본은 원스톱 내레이션 흐름 확인 뒤 추가(docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md §1 M1·§3).
    id: "browser-silence-trim",
    source: "ai-video-studio/lib/clip/silenceTrim.ts",
    copies: [],
  },
  {
    // 「AIMaster 내 PC 고속 변환」 웹 연결(확장·실행기 감지, 파일 올리기, 명령 실행, 결과 받기 — 명령 종류와 상관없는 부분) — 2026-10-24 등록(음악 담당 claude-win-20261024-music).
    // 확장·실행기는 video-to-gif/local-renderer. 사본은 로드맵 2단계(플레이리스트·LP)부터 추가(docs/analysis-pc-renderer-20261024/ROADMAP.md).
    id: "pc-renderer-client",
    source: "ai-mastering-studio/src/lib/pcRenderer.ts",
    copies: ["infinite-loop-video/src/lib/pcRenderer.ts", "ai-music-studio/lib/pcRenderer.ts", "music/lib/pcRenderer.ts", "ai-video-studio/lib/pcRenderer.ts"],
  },
  {
    // 「내 PC 고속 변환」 소리 명령 만들기(형식·음량 맞춤 값, 측정값 해석, 확장자 바꾸기) — 2026-10-24 등록(음악 담당 claude-win-20261024-music). 로드맵 5단계.
    id: "pc-audio-command",
    source: "ai-mastering-studio/src/lib/pcAudio.ts",
    copies: ["ai-music-studio/lib/pcAudio.ts", "music/lib/pcAudio.ts"],
  },
  {
    // 성격·운세 4개 「이어서 보기」 링크(타로점·캐릭코드·성격코드 주소, 넘어온 곳 이름) — 2026-10-20 등록
    id: "personality-program-links",
    source: "personality-suite/src/lib/programLinks.ts",
    copies: ["mbti/lib/programLinks.ts", "mbti-character/lib/programLinks.ts", "tarot/lib/programLinks.ts"],
  },
  {
    // 인스타 예약 화면 동작(상태 줄 훅·상태 문구·게시 기록 시각 문구·예약 취소 훅) — 2026-10-20 등록. 화면 모양과 주소는 각 프로그램
    id: "insta-posts-client",
    source: "insta_auto_poster/src/lib/cardnews/instagram/postsClient.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/postsClient.ts", "ai-webtoon-studio/src/lib/instagram/postsClient.ts", "four-cut-comics/src/lib/instagram/postsClient.ts"],
  },
  {
    // 프로그램 공지 띠(메인 공지의 「관련 프로그램」 → 작업 화면 맨 위 최근 공지 1건) — 2026-10-20 등록. 다른 프로그램은 다음 배포 때 사본 추가
    id: "program-notice-banner",
    source: "ai-webtoon-studio/src/components/ProgramNoticeBanner.tsx",
    copies: ["comment-inbox/components/ProgramNoticeBanner.tsx", 
      "instagram-comment-reply/components/ProgramNoticeBanner.tsx",
      "threads-comment-reply/components/ProgramNoticeBanner.tsx",
      "youtube-auto-reply/components/ProgramNoticeBanner.tsx",
      "kakao_auto_poster/src/components/ProgramNoticeBanner.tsx",
      "insta_auto_poster/src/components/ProgramNoticeBanner.tsx",
      "youtube-viral-studio/src/components/ProgramNoticeBanner.tsx",
      "playlist-channel-studio/src/components/ProgramNoticeBanner.tsx",
    ],
  },
  {
    // 인스타 게시 처리(즉시·예약 실행 공통 publishPaths, 게시 기록, 30일 정리) — 2026-10-20 2단계 등록(기준 웹툰, 카드뉴스는 구조가 달라 제외). 프로그램 값은 각 폴더 schedulerConfig.ts
    id: "insta-posting",
    source: "ai-webtoon-studio/src/lib/instagram/posting.ts",
    copies: ["ai-influencer-studio/src/lib/instagram/posting.ts", "four-cut-comics/src/lib/instagram/posting.ts"],
  },
  {
    // 인스타 게시 기록·예약 등록/취소 API — 2026-10-20 2단계 등록(기준 웹툰, 카드뉴스는 구조가 달라 제외). 프로그램 값은 각 폴더 schedulerConfig.ts
    id: "insta-posts-route",
    source: "ai-webtoon-studio/src/app/api/instagram/posts/route.ts",
    copies: ["ai-influencer-studio/src/app/api/instagram/posts/route.ts", "four-cut-comics/src/app/api/instagram/posts/route.ts"],
  },
  {
    // 인스타 예약 실행(Vercel 5분) — 2026-10-20 2단계 등록(기준 웹툰, 카드뉴스는 구조가 달라 제외). 프로그램 값은 각 폴더 schedulerConfig.ts
    id: "insta-dispatch-route",
    source: "ai-webtoon-studio/src/app/api/instagram/dispatch/route.ts",
    copies: ["ai-influencer-studio/src/app/api/instagram/dispatch/route.ts", "four-cut-comics/src/app/api/instagram/dispatch/route.ts"],
  },
  {
    // 인스타 예약 실행(회원 cron-job.org 1분) — 2026-10-20 2단계 등록(기준 웹툰, 카드뉴스는 구조가 달라 제외). 프로그램 값은 각 폴더 schedulerConfig.ts
    id: "insta-dispatch-member-route",
    source: "ai-webtoon-studio/src/app/api/instagram/dispatch-member/route.ts",
    copies: ["ai-influencer-studio/src/app/api/instagram/dispatch-member/route.ts", "four-cut-comics/src/app/api/instagram/dispatch-member/route.ts"],
  },
  {
    // 인스타 예약 실행 방식 설정 API — 2026-10-20 2단계 등록(기준 웹툰, 카드뉴스는 구조가 달라 제외). 프로그램 값은 각 폴더 schedulerConfig.ts
    id: "insta-scheduler-route",
    source: "ai-webtoon-studio/src/app/api/instagram/scheduler/route.ts",
    copies: ["ai-influencer-studio/src/app/api/instagram/scheduler/route.ts", "four-cut-comics/src/app/api/instagram/scheduler/route.ts"],
  },
  {
    // 외부 주소를 서버에서 가져올 때 내부망·사설 주소 차단(리디렉트마다 재검사, DNS 바꿔치기 방지) — 2026-10-19 기준 등록
    id: "safe-fetch",
    // 2026-11-19 기준 이동(Master msg_9f1547aee90d): ghost-scraper가 T-08(e038f405e)로 기준 파일을 지워 살아 있는 사본 중 티스토리로 옮김 — 4개 모두 blob d3369f74로 같았음
    source: "tistory-auto-blog/utils/safeFetch.ts",
    copies: ["wp-blogger-auto/src/lib/safeFetch.ts", "insta_auto_poster/src/lib/cardnews/safeFetch.ts", "naver-blog-seo-studio/lib/sharedSafeFetch.ts", "naver-blog-agent/src/lib/safeFetch.ts", "ai-auto-blog/utils/safeFetch.ts", "ai-influencer-studio/src/lib/blog/safeFetch.ts"], // 2026-11-23 AI 인플루언서 워드프레스 발행(SNS) · 2026-11-23 블로그 2곳 추가 · 2026-10-22 BLC-12: 티스토리 글감 URL 수집 · 2026-10-24 D-4: SEO 스튜디오 PDF·유튜브 자료 읽기(기존 lib/safeFetch.ts 자체 코드는 그대로)
  },
  {
    // 글 생성 결과의 과거 연도 보정(제목·태그는 올해로, 본문은 최신 정보 표기만). 2026-10-22 BLC-12 등록 — 기준은 블로그 에이전트(v2.09 검증)
    id: "year-policy",
    source: "naver-blog-agent/src/lib/yearPolicy.ts",
    copies: ["tistory-auto-blog/utils/yearPolicy.ts", "naver-blog-allinone/src/lib/blog/yearPolicy.ts", "ai-auto-blog/utils/yearPolicy.ts"], // 2026-10-23 BLC-13: 같은 규칙의 기존 파일 2곳을 사본으로 등록(올인원은 주석만 달랐음)
  },
  {
    // 올린 사진을 브라우저 안에서 풀어 보고 깨졌으면 「사진을 읽지 못했어요」(2026-10-19). 사본은 프로그램을 적용할 때마다 추가
    id: "image-file-check",
    source: "portrait-photo/src/lib/imageFileCheck.ts",
    copies: ["insta_auto_poster/src/lib/cardnews/imageFileCheck.ts", "image-convert-studio/src/lib/imageFileCheck.ts", "photo-remake-studio/src/lib/imageFileCheck.ts", "banana-canvas/src/lib/imageFileCheck.ts", "ai-influencer-studio/src/lib/imageFileCheck.ts", "allinone-graphic/src/lib/imageFileCheck.ts", "four-cut-comics/src/lib/imageFileCheck.ts", "naver-blog-agent/src/lib/imageFileCheck.ts"],
  },
  {
    id: "image-file-check-test",
    source: "portrait-photo/tests/imageFileCheck.test.mjs",
    copies: ["image-convert-studio/tests/imageFileCheck.test.mjs", "photo-remake-studio/tests/imageFileCheck.test.mjs", "banana-canvas/tests/imageFileCheck.test.mjs", "ai-influencer-studio/tests/imageFileCheck.test.mjs", "allinone-graphic/tests/imageFileCheck.test.mjs", "four-cut-comics/tests/imageFileCheck.test.mjs", "naver-blog-agent/tests/imageFileCheck.test.mjs"],
  },
  {
    id: "youtube-golden-engine",
    // 2026-10-20 병합 C: 기준을 youtube-channel-consultant → youtube-viral-studio(YOUTUBE 트렌드 분석)로 이동(옛 앱은 주소 전달만)
    source: "youtube-viral-studio/src/lib/youtube/goldenEngine.ts",
    copies: [],
  },
  {
    id: "youtube-data-client",
    source: "youtube-viral-studio/src/lib/youtube/youtubeData.ts", // 2026-10-20 병합 C로 기준 이동
    copies: [
      "shorts-viral-studio/src/lib/youtube/youtubeData.ts",
      // 2단계(2026-10-17): 폴더 구조가 달라 공용 테스트 파일은 넣지 않고 각 프로그램 기존 테스트로 확인
      "ai-auto-blog/utils/ai/youtubeData.ts",
      "tistory-auto-blog/utils/ai/youtubeData.ts",
      "threads-content-ops/lib/youtubeData.ts",
      "naver-blog-agent/src/lib/youtubeData.ts",
      "trending-product-finder/lib/youtube/youtubeData.ts",
    ],
  },
  {
    id: "youtube-data-client-test",
    source: "youtube-viral-studio/tests/youtubeData.test.mjs", // 2026-10-20 병합 C로 기준 이동
    copies: ["shorts-viral-studio/tests/youtubeData.test.mjs"],
  },
  {
    // 2026-11-20 MOV-SVS-RELEVANCE-FILTER-INTEGRATION: 검색 결과 관련성·언어·종교 거르기(네트워크 없음, boks-youtube-finder MIT 이식)
    id: "youtube-relevance-filter",
    source: "youtube-viral-studio/src/lib/youtube/relevanceFilter.ts",
    copies: ["shorts-viral-studio/src/lib/youtube/relevanceFilter.ts"],
  },
  {
    // 이미지 생성 호출(엔드포인트·대기·이미지 받아오기). 프롬프트·모델·화질·온도는 각 프로그램 값 그대로(2026-10-17)
    id: "gemini-image-client",
    source: "ai-image-studio/lib/providers/geminiImage.ts",
    copies: [
      "homepage-builder/src/lib/ai/geminiImage.ts", // 2026-12-18 홈페이지 제작 자동화 AI 사진
      "wp-blogger-auto/src/lib/image/geminiImage.ts", // 2026-11-11 AI 워드프레스·구글블로그 자동화 본문 이미지
      "threads-easy-planner/src/lib/ai/geminiImage.ts", // 2026-10-23 Threads AI 기획 자동화 이미지 모듈
      "ai-auto-blog/utils/ai/geminiImage.ts",
      "tistory-auto-blog/utils/ai/geminiImage.ts",
      "naver-blog-seo-studio/lib/ai/geminiImage.ts",
      "naver-blog-auto-poster_app/web/lib/naverBlogAutoPoster/geminiImage.ts",
      "naver-blog-auto-poster_web/web/lib/naverBlogAutoPoster/geminiImage.ts",
      "shots/src/lib/ai/geminiImage.ts",
      "blog_auto_poster/src/geminiImage.ts",
      // 2단계 SNS 생성기 묶음(2026-10-17)
      "insta_auto_poster/src/lib/ai/geminiImage.ts",
      "threads/src/lib/ai/geminiImage.ts",
      "threads-affiliate-poster/src/lib/ai/geminiImage.ts",
      "naver-cafe-poster/src/lib/ai/geminiImage.ts",
      "threads-content-ops/lib/geminiImage.ts",
      // 3묶음 단일 주소형(2026-10-17)
      "kakao_auto_poster/src/lib/ai/geminiImage.ts",
      "stepmail/lib/ai/geminiImage.ts",
      "tarot/lib/ai/geminiImage.ts",
      "mbti-character/lib/ai/geminiImage.ts",
      "music/lib/ai/geminiImage.ts",
      "naver-blog-agent/src/lib/ai/geminiImage.ts",
      "naver-blog-allinone/src/lib/blog/geminiImage.ts",
      // 4묶음 A 직접 호출형(2026-10-17)
      "style-dna-analyzer/src/lib/ai/geminiImage.ts",
      "shop-detail-page/lib/ai/geminiImage.ts",
      "blog-content-maker/src/lib/geminiImage.ts",
      "blog-workroom/src/lib/geminiImage.ts",
      "music-video-studio/src/lib/ai/geminiImage.ts",
      "emotion-writer/src/lib/studio/geminiImage.ts",
      "photo-remake-studio/src/lib/geminiImage.ts",
      "shorts-onestop-studio/src/lib/geminiImage.ts",
      // 4묶음 B SDK 사용형(2026-10-18)
      "playlist-channel-studio/src/lib/geminiImage.ts",
      "four-cut-comics/src/lib/geminiImage.ts",
      "thumbnail-master/src/lib/geminiImage.ts",
      "portrait-photo/src/lib/geminiImage.ts",
      "banana-canvas/src/lib/geminiImage.ts",
      "fashion-style/src/lib/geminiImage.ts",
      "allinone-graphic/src/lib/geminiImage.ts",
      "cinematic-storyboard-studio/src/lib/geminiImage.ts",
      "ai-influencer-studio/src/lib/geminiImage.ts",
      // 5묶음 Imagen 교체분(2026-10-18)
      "ai-webtoon-studio/src/lib/geminiImage.ts",
      "ebook-studio/src/lib/geminiImage.ts",
      "vinyl-lp-studio/src/lib/geminiImage.ts",
      "free-music-studio/src/lib/ai/geminiImage.ts", // 2026-11-05 AI 무료음악 앨범 그림
    ],
  },
  {
    // 나노바나나 등급별 모델·화질·온도(2026-10-17 주인님 지시로 통합). 파일 이름은 프로그램마다 달라도 내용은 같다
    id: "gemini-image-models",
    source: "ai-image-studio/lib/providers/nanoBananaModels.ts",
    copies: [
      "homepage-builder/src/lib/ai/nanoBananaModels.ts", // 2026-12-18 홈페이지 제작 자동화 AI 사진
      "wp-blogger-auto/src/lib/image/nanoBananaModels.ts", // 2026-11-11 AI 워드프레스·구글블로그 자동화 본문 이미지
      "threads-easy-planner/src/lib/ai/nanoBananaModels.ts", // 2026-10-23 Threads AI 기획 자동화 이미지 모듈
      "ai-auto-blog/utils/news/nanoBananaConfig.ts",
      "tistory-auto-blog/utils/news/nanoBananaConfig.ts",
      "naver-blog-seo-studio/lib/ai/nanoBananaConfig.ts",
      "naver-blog-auto-poster_app/web/lib/naverBlogAutoPoster/nanoBananaConfig.ts",
      "naver-blog-auto-poster_web/web/lib/naverBlogAutoPoster/nanoBananaConfig.ts",
      "shots/src/lib/ai/nanoBananaModels.ts",
      "blog_auto_poster/src/nanoBananaConfig.ts",
      // 2단계 SNS 생성기 묶음(2026-10-17)
      "insta_auto_poster/src/lib/ai/nanoBananaModels.ts",
      "threads/src/lib/ai/nanoBananaModels.ts",
      "threads-affiliate-poster/src/lib/ai/nanoBananaModels.ts",
      "naver-cafe-poster/src/lib/ai/nanoBananaModels.ts",
      "threads-content-ops/lib/nanoBananaModels.ts",
      // 3묶음 단일 주소형(2026-10-17)
      "kakao_auto_poster/src/lib/ai/nanoBananaModels.ts",
      "stepmail/lib/ai/nanoBananaModels.ts",
      "tarot/lib/ai/nanoBananaModels.ts",
      "mbti-character/lib/ai/nanoBananaModels.ts",
      "music/lib/ai/nanoBananaModels.ts",
      "naver-blog-agent/src/lib/ai/nanoBananaModels.ts",
      "naver-blog-allinone/src/lib/blog/nanoBananaModels.ts",
      // 4묶음 A 직접 호출형(2026-10-17)
      "style-dna-analyzer/src/lib/ai/nanoBananaModels.ts",
      "shop-detail-page/lib/ai/nanoBananaModels.ts",
      "blog-content-maker/src/lib/nanoBananaModels.ts",
      "blog-workroom/src/lib/nanoBananaModels.ts",
      "music-video-studio/src/lib/ai/nanoBananaModels.ts",
      "emotion-writer/src/lib/studio/nanoBananaModels.ts",
      "photo-remake-studio/src/lib/nanoBananaModels.ts",
      "shorts-onestop-studio/src/lib/nanoBananaModels.ts",
      // 4묶음 B SDK 사용형(2026-10-18)
      "playlist-channel-studio/src/lib/nanoBananaModels.ts",
      "four-cut-comics/src/lib/nanoBananaModels.ts",
      "thumbnail-master/src/lib/nanoBananaModels.ts",
      "portrait-photo/src/lib/nanoBananaModels.ts",
      "banana-canvas/src/lib/nanoBananaModels.ts",
      "fashion-style/src/lib/nanoBananaModels.ts",
      "allinone-graphic/src/lib/nanoBananaModels.ts",
      "cinematic-storyboard-studio/src/lib/nanoBananaModels.ts",
      "ai-influencer-studio/src/lib/nanoBananaModels.ts",
      // 5묶음 Imagen 교체분(2026-10-18)
      "ai-webtoon-studio/src/lib/nanoBananaModels.ts",
      "ebook-studio/src/lib/nanoBananaModels.ts",
      "vinyl-lp-studio/src/lib/nanoBananaModels.ts",
      "free-music-studio/src/lib/ai/nanoBananaModels.ts", // 2026-11-05 AI 무료음악 앨범 그림
    ],
  },
  {
    id: "work-inbox-client",
    // 2026-10-25 U8: 업무 워크스페이스 「받은 업무」(공용 표 work_inbox)로 보내기. 사용 안내 docs/WORK_INBOX.md
    source: "ai-work-workspace/src/lib/workInbox.ts",
    // 2026-11-06 U9: 음성 분석·슬라이드·번역·문서 챗봇 사본 추가(받기 함수 listReceivedWorkInbox·markWorkInboxImported 포함)
    // 2026-11-06 U10: 발행 프로그램 사본(인스타) 추가
    // 2026-11-13 U10 유튜브: 플레이리스트 채널 제작 사본 추가(playlist_youtube_uploads)
    // 2026-11-12 U10 유튜브: YOUTUBE Shots·쇼츠 원스톱 사본 추가(유튜브 올린 기록 → 콘텐츠 캘린더)
    // 2026-11-07 U10 2차: 블로그 포스팅 자동화·네이버 블로그 에이전트·키워드·경쟁사 분석·웹 크롤러·블로그 키워드 사본 추가
    copies: ["ai-task-planner/src/lib/workInbox.ts", "ai-audio-analyzer/src/lib/workInbox.ts", "ai-slide-builder/src/lib/workInbox.ts", "document-translator/src/lib/workInbox.ts", "ai-doc-chatbot/src/lib/workInbox.ts", "insta_auto_poster/src/lib/workInbox.ts", "threads-content-ops/lib/workInbox.ts", "ai-auto-blog/lib/workInbox.ts", "naver-blog-agent/src/lib/workInbox.ts", "competitor-analysis/lib/workInbox.ts", "web-crawler/webapp/src/lib/workInbox.ts", "blog-keyword/src/lib/workInbox.ts", "shots/src/lib/workInbox.ts", "shorts-onestop-studio/src/lib/workInbox.ts", "playlist-channel-studio/src/lib/workInbox.ts"],
  },
  {
    id: "member-assets-client",
    // 2026-11-11 「내 자료함」: 같은 회원이 다른 프로그램에서 만든 음악·이미지·영상·글을 공용 표 member_assets에서 찾아 가져다 쓰기(서버 전용).
    // 사용 안내 docs/MEMBER_LIBRARY.md. 사본은 각 담당이 자기 프로그램에 붙일 때 추가한다(메인 사이트가 기준).
    source: "lib/library/memberAssets.ts",
    copies: ["ai-video-studio/lib/memberAssets.ts", "shorts-onestop-studio/src/lib/memberAssets.ts", "music-video-studio/src/lib/memberAssets.ts"],
  },
  {
    id: "storage-quota-client",
    // 2026-11-11 저장공간 2단계: 회원 저장공간이 가득 찼으면 유료 AI 생성·새 저장 전에 막기(DB member_storage_check, 0065). 서버 전용.
    // 사본은 이미지·영상·음악 등 큰 파일을 저장하는 프로그램이 다음 배포 때 붙인다(docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md §8).
    source: "lib/storage/storageQuota.ts",
    copies: ["shorts-onestop-studio/src/lib/storage/storageQuota.ts", "ai-work-workspace/src/lib/storage/storageQuota.ts", "shop-detail-page/lib/storage/storageQuota.ts", "ai-influencer-studio/src/lib/storage/storageQuota.ts", "music-video-studio/src/lib/storage/storageQuota.ts", "music/lib/storage/storageQuota.ts"], // 2026-11-28 음악 리믹스 원곡 올리기 완료 전 실제 바이트 검사 · // 2026-11-26 뮤직비디오 완성본 업로드 전 검사 · 2026-11-23 AI 인플루언서 40MB 원본 생성 전 검사 · 2026-11-14 상품 사진 업로드 전 용량 검사(정책 검토 §6) · 워크스페이스 큰 파일(4MB 초과) Storage 올리기 전 검사 · 2026-11-22 상세페이지 직접 올리는 섹션 이미지 업로드 전 검사
  },
  {
    id: "storage-mark-posted",
    // 2026-11-11 저장 구독 「생성 / 포스팅」 보관 기간 분리(DB 0068): 발행 성공 직후 그 파일을 「포스팅됨」으로 기록. 서버 전용.
    // 사본은 블로그·인스타·쓰레드·유튜브 등 발행 기능이 있는 프로그램이 다음 배포 때 붙인다(docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md §9).
    source: "lib/storage/markPosted.ts",
    copies: ["elevenst-register/src/lib/storage/markPosted.ts", "smartstore-register/src/lib/storage/markPosted.ts"], // 2026-11-13 11번가 상세설명 사진(주인님 결정, 정책 검토 §4-1) · 2026-11-15 스마트스토어 「상품 등록 = 발행」(주인님 결정)
  },
  {
    id: "youtube-golden-engine-test",
    source: "youtube-viral-studio/tests/goldenEngine.test.mjs", // 2026-10-20 병합 C로 기준 이동
    copies: [],
  },
  // 워드프레스·구글 블로그 공식 API 발행 엔진(재시도 없음, 불확실하면 uncertain) — 2026-11-23 등록(CC-BLOG-01, SNS 담당 CC-SNS-01 동의 c32c3b441).
  // 사본: AI 인플루언서 v1.30 블로그 올리기. 검사·동기화는 --module blog-publish(접두사로 4개 함께).
  ...["http", "types", "wordpress", "blogger"].map((name) => ({
    id: `blog-publish-${name}`,
    source: `wp-blogger-auto/src/lib/publish/${name}.ts`,
    copies: [`ai-influencer-studio/src/lib/blog/publish/${name}.ts`],
  })),
  {
    // 2026-11-24 CC-BLOG-01: 참고 주소 읽기 실패 안내 문장(화면 모양은 각 프로그램, 문장만 공용)
    id: "read-fail-copy",
    source: "tistory-auto-blog/utils/news/readFailCopy.ts",
    copies: [
      "naver-blog-agent/src/lib/readFailCopy.ts",
      "naver-blog-seo-studio/lib/readFailCopy.ts",
      "wp-blogger-auto/src/lib/readFailCopy.ts",
    ],
  },
  {
    // 2026-11-24 CC-BLOG-01: 다른 프로그램이 만든 블로그 글 받기 약속(A안, 열린 창끼리 postMessage)
    id: "draft-import",
    source: "ai-auto-blog/utils/draftImport.ts",
    copies: ["tistory-auto-blog/utils/draftImport.ts", "ai-influencer-studio/src/lib/blog/draftImport.ts"],
  },
  // 2026-11-26 CC-BLOG-01 (Master msg_c37d55ec0cf7): Perplexity 기준 — 모델·최소 등급 허용 목록·검증, 오류 분류, 화면 주인 회원 추적, 요청 회원 확인.
  // 저장 키·회원 인증·후보 저장·앱 주소는 각 앱 소유(utils/ai/perplexitySetting.ts·utils/collectDraft.ts 등). 검사·동기화는 --module perplexity-shared(접두사로 4개).
  { id: "perplexity-shared-models", source: "ai-auto-blog/utils/ai/perplexityModels.ts", copies: ["tistory-auto-blog/utils/ai/perplexityModels.ts", "naver-blog-agent/src/lib/perplexityModels.ts", "naver-cafe-poster/src/lib/perplexityModels.ts", "threads/src/lib/perplexityModels.ts", "threads-content-ops/lib/perplexityModels.ts", "insta_auto_poster/src/lib/perplexityModels.ts", "kakao_auto_poster/src/lib/perplexityModels.ts"] },
  { id: "perplexity-shared-errors", source: "ai-auto-blog/utils/ai/perplexityErrors.ts", copies: ["tistory-auto-blog/utils/ai/perplexityErrors.ts", "naver-blog-agent/src/lib/perplexityErrors.ts", "naver-cafe-poster/src/lib/perplexityErrors.ts", "threads/src/lib/perplexityErrors.ts", "threads-content-ops/lib/perplexityErrors.ts", "insta_auto_poster/src/lib/perplexityErrors.ts", "kakao_auto_poster/src/lib/perplexityErrors.ts", "web-crawler/webapp/src/lib/perplexityErrors.ts", "shots/src/lib/perplexityErrors.ts"] },
  { id: "perplexity-shared-member-gate", source: "ai-auto-blog/utils/memberScreenGate.ts", copies: ["tistory-auto-blog/utils/memberScreenGate.ts", "naver-blog-agent/src/lib/memberScreenGate.ts", "naver-cafe-poster/src/lib/memberScreenGate.ts", "threads/src/lib/memberScreenGate.ts", "threads-content-ops/lib/memberScreenGate.ts", "insta_auto_poster/src/lib/memberScreenGate.ts", "kakao_auto_poster/src/lib/memberScreenGate.ts", "web-crawler/webapp/src/lib/memberScreenGate.ts", "shots/src/lib/memberScreenGate.ts"] },
  { id: "perplexity-shared-expected-member", source: "ai-auto-blog/utils/expectedMember.ts", copies: ["tistory-auto-blog/utils/expectedMember.ts", "naver-blog-agent/src/lib/expectedMember.ts", "naver-cafe-poster/src/lib/expectedMember.ts", "threads/src/lib/expectedMember.ts", "threads-content-ops/lib/expectedMember.ts", "insta_auto_poster/src/lib/expectedMember.ts", "kakao_auto_poster/src/lib/expectedMember.ts", "web-crawler/webapp/src/lib/expectedMember.ts", "shots/src/lib/expectedMember.ts"] },
];

const sync = process.argv.includes("--sync");
const forceTest = process.argv.includes("--test");
// 작업 범위만 검사/동기화: --module compatible-chat (정확한 ID 또는 ID의 접두사).
const moduleIndex = process.argv.indexOf("--module");
const moduleFilter = moduleIndex < 0 ? null : process.argv[moduleIndex + 1];
const selectedModules = moduleFilter ? MODULES.filter((m) => m.id === moduleFilter || m.id.startsWith(`${moduleFilter}-`)) : MODULES;
if (moduleIndex >= 0 && (!moduleFilter || !selectedModules.length)) {
  console.error("--module 뒤에 등록된 모듈 ID 또는 접두사를 지정해 주세요.");
  process.exit(1);
}
// 2026-12-10 [role: sns]: 작업 폴더 줄 끝(CRLF·LF)만 다른 사본을 「다름」으로 잘못 알리지 않도록 비교 전에 줄 끝을 맞춘다(git 저장 내용은 같음).
const hash = (p) => crypto.createHash("sha256").update(fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 12);
let bad = 0;
// 2026-10-21: 사본이 있는 폴더 중 자동 시험이 있는 곳 — 그 사본이 동기화되면(또는 --test) 시험을 돌린다.
// comment-inbox: 댓글·DM 게시 묶음(이중 게시 방지) 시험 26개(가짜 DB·플랫폼, tests/double-post.test.mjs).
const COPY_TEST_DIRS = ["comment-inbox"];
const testDirsToRun = new Set(forceTest ? COPY_TEST_DIRS : []);

for (const m of selectedModules) {
  const src = path.join(root, m.source);
  if (!fs.existsSync(src)) {
    console.log(`MISSING  ${m.id}: 기준 파일 없음 ${m.source}`);
    bad++;
    continue;
  }
  const srcHash = hash(src);
  for (const c of m.copies) {
    const dst = path.join(root, c);
    const same = fs.existsSync(dst) && hash(dst) === srcHash;
    if (same) {
      console.log(`OK       ${m.id}: ${c}`);
    } else if (sync) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      console.log(`SYNCED   ${m.id}: ${c} ← ${m.source}`);
      const testDir = COPY_TEST_DIRS.find((d) => c.startsWith(`${d}/lib/`));
      if (testDir) testDirsToRun.add(testDir);
    } else {
      console.log(`DIFF     ${m.id}: ${c} (기준 ${m.source} 과 다름 — 기준을 먼저 고치고 --sync)`);
      bad++;
    }
  }
}

// 범위를 지정하면 관계없는 이미지 호출·다른 프로그램 검사/수정은 하지 않는다.
if (moduleIndex >= 0) process.exit(bad ? 1 : 0);

// 이미지 생성 호출 시간 검사(2026-10-17, docs/SHARED_MODULE_CHECKPOINTS.md §2-1):
// generateGeminiImage() 호출마다 최악 소요 시간 = (retries+1) × timeoutMs + 재시도 전 대기(1.5초 × 회차)를 계산해
// Vercel 함수 한도 300초를 넘으면 실패로 본다. 값을 읽지 못한 호출은 CHECK(직접 확인)로만 표시한다.
// 앞뒤의 다른 작업 시간과 한 요청 안의 여러 번 호출은 계산하지 않는다 — 그 부분은 사람이 확인한다.
const LIMIT_SEC = 300;
const DEFAULT_TIMEOUT_MS = 120_000; // 기준 geminiImage.ts 기본값과 같게 유지
const DEFAULT_RETRIES = 1;
const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "out", "public", ".vercel", "tests", "test"]);
const imageModule = MODULES.find((m) => m.id === "gemini-image-client");
const programDirs = [...new Set([imageModule.source, ...imageModule.copies].map((p) => p.split("/")[0]))];

function listCode(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !e.name.startsWith(".")) listCode(path.join(dir, e.name), acc);
    } else if (/\.(ts|tsx|js|mjs)$/.test(e.name) && !/^geminiImage\./.test(e.name)) {
      acc.push(path.join(dir, e.name));
    }
  }
  return acc;
}

function callArgs(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return text.slice(start + 1, i);
  }
  return "";
}

// 숫자 또는 같은 파일의 숫자 상수만 읽는다(예: 110_000, 4 * 60_000, IMAGE_TIMEOUT_MS). 못 읽으면 null.
function resolveNumber(expr, text) {
  const e = expr.trim();
  if (/^[\d_\s*+()]+$/.test(e)) return Function(`return (${e.replace(/_/g, "")})`)();
  if (/^[A-Za-z_$][\w$]*$/.test(e)) {
    const m = text.match(new RegExp(`(?:const|let)\\s+${e}\\s*(?::[^=]+)?=\\s*([\\d_\\s*+()]+)[;\\n]`));
    if (m) return resolveNumber(m[1], text);
  }
  return null;
}

// 호출 객체의 최상위 내용만 남긴다(parts 배열 안의 ...펼치기 같은 안쪽 값은 지움).
function topLevel(args) {
  let depth = 0;
  let out = "";
  for (const ch of args) {
    if ("{[(".includes(ch)) depth++;
    if (depth <= 1) out += ch;
    if ("}])".includes(ch)) depth--;
  }
  return out;
}

function option(rawArgs, name, fallback, text) {
  const args = topLevel(rawArgs);
  const m = args.match(new RegExp(`\\b${name}\\s*:\\s*([^,}\\n]+)`));
  if (m) return resolveNumber(m[1], text);
  if (new RegExp(`\\b${name}\\b`).test(args) || /\.\.\./.test(args)) return null; // 줄임 표기·펼치기는 직접 확인
  return fallback;
}

let timeChecked = 0;
let timeUnknown = 0;
console.log("");
for (const dir of programDirs) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) continue;
  for (const file of listCode(abs)) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file).replace(/\\/g, "/");
    for (const hit of text.matchAll(/generateGeminiImage\s*\(/g)) {
      const open = hit.index + hit[0].length - 1;
      const args = callArgs(text, open);
      const line = text.slice(0, hit.index).split("\n").length;
      const timeoutMs = option(args, "timeoutMs", DEFAULT_TIMEOUT_MS, text);
      const retries = option(args, "retries", DEFAULT_RETRIES, text);
      timeChecked++;
      if (timeoutMs == null || retries == null) {
        timeUnknown++;
        console.log(`CHECK    시간: ${rel}:${line} (timeoutMs·retries 값을 읽지 못함 — 최악 시간이 ${LIMIT_SEC}초 안인지 직접 확인)`);
        continue;
      }
      let waitMs = 0;
      for (let a = 1; a <= retries; a++) waitMs += 1500 * a;
      const worst = ((retries + 1) * timeoutMs + waitMs) / 1000;
      const detail = `최악 ${worst}초 = ${timeoutMs / 1000}초 × ${retries + 1}회 + 대기 ${waitMs / 1000}초`;
      if (worst > LIMIT_SEC) {
        console.log(`OVER     시간: ${rel}:${line} ${detail} > ${LIMIT_SEC}초 — timeoutMs를 줄이거나 retries: 0`);
        bad++;
      } else {
        console.log(`OK       시간: ${rel}:${line} ${detail}`);
      }
    }
  }
}
console.log(`이미지 호출 ${timeChecked}곳 시간 검사(직접 확인 ${timeUnknown}곳)`);

// Tailwind 없는 프로그램의 사본 클래스 검사(2026-10-22): 공용 컴포넌트는 Tailwind 클래스로 쓰여 있어,
// Tailwind가 없는 프로그램은 자기 CSS의 범위(scope) 안에 같은 이름을 직접 정의해 둔다.
// 기준이 새 클래스를 쓰기 시작했는데 그 CSS에 없으면 그 프로그램에서만 모양이 빠지므로 문제로 보고한다.
// ignore: 정의하지 않아도 되는 클래스(다른 클래스가 대신 그리는 것). 새 프로그램을 붙이면 아래 표에 한 줄 추가.
const PLAIN_CSS_COPIES = [
  {
    dir: "four-cut-comics",
    css: "four-cut-comics/src/app/globals.css",
    scope: ".fcc-week",
    files: [
      "four-cut-comics/src/components/weekChart/WeekReplyChart.tsx",
      "four-cut-comics/src/components/weekChart/WeekReplyPanel.tsx",
      "four-cut-comics/src/components/weekChart/InstaWeekPosts.tsx",
    ],
    ignore: ["ring-pink-400", "ring-offset-1", "ring-offset-transparent", "from-rose-500", "to-pink-400", "focus-visible:ring-pink-400"],
  },
];

/** t[i]가 '{'일 때 짝이 맞는 '}' 다음 위치(문자열·템플릿 안의 괄호는 건너뜀) */
function skipBraces(t, i) {
  let d = 0;
  while (i < t.length) {
    const ch = t[i];
    if (ch === '"' || ch === "'") { i = t.indexOf(ch, i + 1) + 1 || t.length; continue; }
    if (ch === "`") { i = skipTemplate(t, i); continue; }
    if (ch === "{") d++;
    else if (ch === "}" && --d === 0) return i + 1;
    i++;
  }
  return i;
}
function skipTemplate(t, i) {
  i++;
  while (i < t.length) {
    if (t[i] === "\\") { i += 2; continue; }
    if (t[i] === "`") return i + 1;
    if (t[i] === "$" && t[i + 1] === "{") { i = skipBraces(t, i + 1); continue; }
    i++;
  }
  return i;
}
/** 파일의 className 값에 글자로 적힌 클래스 이름들(변수로 넘긴 것은 제외) */
function classTokens(text) {
  const out = new Set();
  const re = /className=/g;
  let m;
  while ((m = re.exec(text))) {
    const i = m.index + m[0].length;
    const end = text[i] === '"' ? text.indexOf('"', i + 1) + 1 : text[i] === "{" ? skipBraces(text, i) : i;
    const expr = text.slice(i, end);
    const parts = [];
    for (const q of expr.matchAll(/"([^"]*)"|'([^']*)'/g)) parts.push(q[1] ?? q[2]);
    for (const q of expr.matchAll(/`([^`]*)`/g)) parts.push(q[1].replace(/\$\{[^}]*\}/g, " "));
    for (const p of parts) for (const tok of p.split(/\s+/)) if (/^[a-z][a-z0-9:/.\[\]#%-]*$/.test(tok)) out.add(tok);
  }
  return out;
}
const cssEscape = (tok) => tok.replace(/[:/.[\]#%]/g, (ch) => "\\" + ch);
for (const p of PLAIN_CSS_COPIES) {
  const cssPath = path.join(root, p.css);
  if (!fs.existsSync(cssPath)) continue;
  const css = fs.readFileSync(cssPath, "utf8");
  const missing = new Set();
  for (const file of p.files) {
    const fp = path.join(root, file);
    if (!fs.existsSync(fp)) continue;
    for (const tok of classTokens(fs.readFileSync(fp, "utf8"))) {
      if (p.ignore.includes(tok)) continue;
      const sel = `${p.scope} .${cssEscape(tok)}`;
      let at = css.indexOf(sel), found = false;
      while (at >= 0 && !found) { found = /[{:>,\s]/.test(css[at + sel.length] ?? ""); at = css.indexOf(sel, at + 1); }
      if (!found) missing.add(tok);
    }
  }
  if (missing.size) {
    console.log(`FAIL     CSS: ${p.dir} — ${p.css}의 ${p.scope} 안에 정의가 없는 클래스 ${missing.size}개(이 프로그램은 Tailwind가 없어 공용 컴포넌트 모양이 빠짐): ${[...missing].join(" ")}`);
    bad++;
  } else {
    console.log(`OK       CSS: ${p.dir} — 공용 사본 ${p.files.length}개의 클래스가 ${p.scope} 안에 모두 정의됨`);
  }
}

// 동기화된 사본 폴더의 자동 시험(게시 묶음을 고치면 이중 게시 방지 시험이 함께 돈다)
for (const dir of testDirsToRun) {
  const r = spawnSync("npm", ["test"], { cwd: path.join(root, dir), shell: true, encoding: "utf8" });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  const pass = out.match(/ℹ pass (\d+)/)?.[1] ?? "?";
  const fail = out.match(/ℹ fail (\d+)/)?.[1] ?? "?";
  if (r.status === 0) {
    console.log(`OK       시험: ${dir} npm test (통과 ${pass}, 실패 ${fail})`);
  } else {
    console.log(`FAIL     시험: ${dir} npm test (통과 ${pass}, 실패 ${fail}) — 실패한 항목:`);
    const failed = [...new Set(out.split("\n").filter((l) => l.startsWith("✖") && !l.includes("failing tests")).map((l) => l.replace(/\s*\([\d.]+ms\)$/, "")))];
    for (const line of failed.slice(0, 10)) console.log(`         ${line}`);
    bad++;
  }
}

if (bad) {
  console.log(`\n${bad}건 문제(사본 불일치·시간 초과·시험 실패·Tailwind 없는 사본 CSS 누락)`);
  process.exit(1);
}
console.log("\n모든 사본이 기준과 같고, 이미지 호출 시간이 300초 안입니다.");
