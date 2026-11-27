// 기본 시험(npm test) — DB 연결·초기화가 없는 시험만(WS-TEST-ENTRY 2026-11-25).
// setupLocalDb·postgres·AWW_DATABASE_URL을 쓰는 통합 시험은 넣지 않는다 → npm run test:integration(scripts/test-integration.mjs).
// 새 시험이 DB를 쓰지 않으면 tests/unit/ 아래에 두거나 이 목록에 한 줄 추가한다. 0개면 실패(passWithNoTests 끔).
import base from './vitest.config.mjs';

export const DB_FREE_INTEGRATION = [
  'integration/appViewsDom.test.ts',
  'integration/appViewsRoute.test.ts',
  'integration/approvalTemplate.test.ts',
  'integration/bookingFormDom.test.ts',
  'integration/bookingSettingsCardDom.test.ts',
  'integration/calendarConnStatusDom.test.ts',
  'integration/calendarDragSession.test.ts',
  'integration/errorKo.test.ts',
  'integration/gemini.test.ts',
  'integration/gmailApiAdapter.test.ts',
  'integration/gmailInbox.test.ts',
  'integration/gmailInboxPanelDom.test.ts',
  'integration/idleSnapshotSkip.test.ts',
  'integration/importPanelDom.test.ts',
  'integration/lectureImportAssemble.test.ts',
  'integration/lectureImportModel.test.ts',
  'integration/lectureImportPreviewToken.test.ts',
  'integration/lectureImportPure.test.ts',
  'integration/lectureImportUiDom.test.ts',
  'integration/memberAiKeys.test.ts',
  'integration/memberStt.test.ts',
  'integration/notionSavedHtml.test.ts',
  'integration/pageWidth.test.ts',
  'integration/presenceE2.test.ts',
  'integration/recentPagesSpaceGuardDom.test.ts',
  'integration/providerNoRetry.test.ts',
  'integration/receiptRpcBound.test.ts',
  'integration/receiptsRoute.test.ts',
  'integration/receiptsRouteSpace.test.ts',
  'integration/receiptsViewDom.test.ts',
  'integration/rpcAccountGuard.test.ts',
  'integration/stagePolicy.test.ts',
  'integration/standaloneRpcAccount.test.ts',
  'integration/startupBoundary.test.ts',
  'integration/studioDashboard.test.ts',
  'integration/studioDashboardDom.test.ts',
  'integration/studioI18nDom.test.ts',
  'integration/studioRoute.test.ts',
  'integration/templateWarningDom.test.ts',
  'integration/webSearch.test.ts',
  'integration/workDashboardLectureDom.test.ts',
  'integration/workInbox.test.ts',
];

export default {
  ...base,
  test: {
    ...base.test,
    include: ['unit/**/*.test.ts', ...DB_FREE_INTEGRATION],
    passWithNoTests: false,
  },
};
