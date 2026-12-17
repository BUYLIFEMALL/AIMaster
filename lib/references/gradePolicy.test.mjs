import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateReferenceDemoEntry,
  evaluateReferenceDetailAccess,
  evaluateReferenceGradeAccess,
  isReferenceVisibleInList,
  sanitizePublicReferenceLayout,
} from "./gradePolicy.ts";

const guest = { loggedIn: false, isAdmin: false, isSuspended: false, userGradeSortOrder: null };
const basicMember = { loggedIn: true, isAdmin: false, isSuspended: false, userGradeSortOrder: 10 };
const proMember = { loggedIn: true, isAdmin: false, isSuspended: false, userGradeSortOrder: 30 };
const suspendedPro = { loggedIn: true, isAdmin: false, isSuspended: true, userGradeSortOrder: 30 };
const adminViewer = { loggedIn: true, isAdmin: true, isSuspended: false, userGradeSortOrder: 10 };

const demoAllOpen = { shinhwa: true, dream: true, edward: true, edwardAdmin: false };
const demoEdwardAdmin = { shinhwa: true, dream: true, edward: true, edwardAdmin: true };
const demoClosed = { shinhwa: false, dream: false, edward: false, edwardAdmin: false };

test("separates list visibility (hidden) from grade restriction (requiredGradeId)", () => {
  assert.equal(isReferenceVisibleInList({ hidden: true }), false);
  assert.equal(isReferenceVisibleInList({ hidden: false }), true);
  assert.equal(isReferenceVisibleInList({}), true);

  // hidden=false + requiredGradeId 설정 → 목록에는 보이되(잠금 안내), 상세/체험은 등급으로 차단
  const card = { slug: "shinhwa-ai", hidden: false, requiredGradeId: "grade-pro" };
  assert.equal(isReferenceVisibleInList(card), true);
  const detailGuest = evaluateReferenceDetailAccess({
    card,
    requiredGradeSortOrder: 30,
    viewer: guest,
    demo: demoAllOpen,
  });
  assert.equal(detailGuest.status, "restricted");
  assert.equal(detailGuest.requiresLogin, true);
});

test("legacy records without requiredGradeId preserve existing guest/member/demo-switch flow", () => {
  const legacyCard = { slug: "shinhwa-ai", hidden: undefined, requiredGradeId: undefined };

  // 비로그인: 목록/상세 열람 가능, 직접 체험 진입은 로그인 필요(기존 demoButton 정책)
  const guestDetail = evaluateReferenceDetailAccess({
    card: legacyCard,
    requiredGradeSortOrder: null,
    viewer: guest,
    demo: demoClosed,
  });
  assert.equal(guestDetail.status, "allow");
  assert.equal(guestDetail.canEnterDemo, false);

  const guestDemo = evaluateReferenceDemoEntry({
    card: legacyCard,
    requiredGradeSortOrder: null,
    viewer: guest,
    demo: demoClosed,
  });
  assert.equal(guestDemo.status, "login_required");

  // 로그인 회원 + 공개 스위치 ON(또는 체험 허용 계정): 정상 체험 진입
  const memberDemoOpen = evaluateReferenceDemoEntry({
    card: legacyCard,
    requiredGradeSortOrder: null,
    viewer: basicMember,
    demo: demoAllOpen,
  });
  assert.equal(memberDemoOpen.status, "redirect");
  assert.equal(memberDemoOpen.target, "https://shinhwa-demo.buylife.xyz/");

  // 공개 스위치 만료/꺼짐 + 미허용 계정: 체험 차단
  const memberDemoClosed = evaluateReferenceDemoEntry({
    card: legacyCard,
    requiredGradeSortOrder: null,
    viewer: basicMember,
    demo: demoClosed,
  });
  assert.equal(memberDemoClosed.status, "denied");
  assert.equal(memberDemoClosed.reason, "demo_not_allowed");
});

test("enforces requiredGradeId consistently across detail and direct demo entry for disallowed/allowed/suspended/admin", () => {
  const proCard = { slug: "dream-ai-studio", hidden: false, requiredGradeId: "grade-pro" };

  // 비허용 회원(일반): 공개 스위치가 켜져 있어도 상세·직접 체험 진입 모두 차단
  assert.equal(
    evaluateReferenceDetailAccess({ card: proCard, requiredGradeSortOrder: 30, viewer: basicMember, demo: demoAllOpen }).status,
    "restricted"
  );
  const basicDemo = evaluateReferenceDemoEntry({
    card: proCard,
    requiredGradeSortOrder: 30,
    viewer: basicMember,
    demo: demoAllOpen,
  });
  assert.equal(basicDemo.status, "denied");
  assert.equal(basicDemo.reason, "grade_insufficient");

  // 정지된 프로 회원: 차단
  assert.equal(
    evaluateReferenceGradeAccess({ requiredGradeId: "grade-pro", requiredGradeSortOrder: 30, viewer: suspendedPro }).allowed,
    false
  );

  // 허용 회원(프로) + 스위치/권한 ON: 상세 및 직접 체험 진입 모두 허용
  const proDetail = evaluateReferenceDetailAccess({
    card: proCard,
    requiredGradeSortOrder: 30,
    viewer: proMember,
    demo: demoAllOpen,
  });
  assert.equal(proDetail.status, "allow");
  assert.equal(proDetail.canEnterDemo, true);

  const proDemo = evaluateReferenceDemoEntry({
    card: proCard,
    requiredGradeSortOrder: 30,
    viewer: proMember,
    demo: demoAllOpen,
  });
  assert.equal(proDemo.status, "redirect");
  assert.equal(proDemo.target, "https://dream-demo.buylife.xyz/");

  // 허용 회원(프로) + 스위치 OFF/만료 + 미허용 계정: 상세는 허용하되 체험 진입은 기존 스위치/권한 정책으로 차단
  const proDemoClosed = evaluateReferenceDemoEntry({
    card: proCard,
    requiredGradeSortOrder: 30,
    viewer: proMember,
    demo: demoClosed,
  });
  assert.equal(proDemoClosed.status, "denied");
  assert.equal(proDemoClosed.reason, "demo_not_allowed");

  // 관리자: 등급·숨김 모두 우회 + 에드워드 관리자 B안(/admin) 유지
  const hiddenEdward = { slug: "edward-parts-platform", hidden: true, requiredGradeId: "grade-pro" };
  assert.equal(
    evaluateReferenceDetailAccess({ card: hiddenEdward, requiredGradeSortOrder: 30, viewer: proMember, demo: demoAllOpen }).status,
    "not_found"
  );
  assert.equal(
    evaluateReferenceDemoEntry({ card: hiddenEdward, requiredGradeSortOrder: 30, viewer: proMember, demo: demoAllOpen }).status,
    "not_found"
  );
  const adminEdwardDemo = evaluateReferenceDemoEntry({
    card: hiddenEdward,
    requiredGradeSortOrder: 30,
    viewer: adminViewer,
    demo: demoEdwardAdmin,
  });
  assert.equal(adminEdwardDemo.status, "redirect");
  assert.equal(adminEdwardDemo.target, "https://edward-demo.buylife.xyz/admin");
});

test("sanitizePublicReferenceLayout strips hidden cards and custom href of locked cards before serialization", () => {
  const layout = {
    categories: [{ id: "cat-1", name: "카테고리" }],
    cards: [
      { slug: "shinhwa-ai", categoryId: "cat-1", href: "https://secret-custom-1.example.com/", hidden: true },
      { slug: "dream-ai-studio", categoryId: "cat-1", href: "https://secret-custom-2.example.com/", requiredGradeId: "grade-pro" },
      { slug: "edward-parts-platform", categoryId: "cat-1", href: "https://public-custom.example.com/" },
    ],
  };

  const sanitized = sanitizePublicReferenceLayout(layout, {
    "shinhwa-ai": true,
    "dream-ai-studio": false,
    "edward-parts-platform": true,
  });

  // hidden 카드 완전 제거
  assert.equal(sanitized.cards.some((c) => c.slug === "shinhwa-ai"), false);
  // 잠김 카드의 사용자 지정 href 제거
  const lockedCard = sanitized.cards.find((c) => c.slug === "dream-ai-studio");
  assert.ok(lockedCard);
  assert.equal(lockedCard.href, undefined);
  // 허용 카드의 href 유지
  const allowedCard = sanitized.cards.find((c) => c.slug === "edward-parts-platform");
  assert.equal(allowedCard?.href, "https://public-custom.example.com/");
});

test("fails closed on settings read error while preserving normal unconfigured default behavior", () => {
  const card = { slug: "shinhwa-ai", hidden: undefined, requiredGradeId: undefined };

  // 설정 조회 실패(settingsUnavailable=true): 상세·직접 체험 진입 모두 차단
  assert.equal(
    evaluateReferenceDetailAccess({
      card,
      requiredGradeSortOrder: null,
      viewer: proMember,
      demo: demoAllOpen,
      settingsUnavailable: true,
    }).status,
    "unavailable"
  );
  assert.equal(
    evaluateReferenceDemoEntry({
      card,
      requiredGradeSortOrder: null,
      viewer: proMember,
      demo: demoAllOpen,
      settingsUnavailable: true,
    }).status,
    "unavailable"
  );

  // 정상 미설정(settingsUnavailable=false): 기존 무등급 카드 정상 통과
  assert.equal(
    evaluateReferenceDetailAccess({
      card,
      requiredGradeSortOrder: null,
      viewer: guest,
      demo: demoClosed,
      settingsUnavailable: false,
    }).status,
    "allow"
  );
});
