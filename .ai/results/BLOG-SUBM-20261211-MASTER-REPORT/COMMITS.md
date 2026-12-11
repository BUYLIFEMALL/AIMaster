# Claude-blog 미반영 커밋 목록 — Codex-master 단일 반영용 (2026-12-11 12:57)

- 근거 지시: Codex-master msg_6eba86238c79(Claude-sns 전달 msg_7d8a0f0107b1). 기준 `origin/master..HEAD`, 작성자 claude-blog, **113커밋**, 오래된 것부터. 푸시 시도 0.
- 검수 근거: 커밋 제목의 시험 수치·메시지 ID, 그리고 경로에 함께 들어 있는 결과 문서(.ai/results/BLOG-SUBM-*).
- **제품 코드 포함**: 앱 폴더의 코드·시험 경로 125개가 이 커밋들에 들어 있음(코드 경로를 바꾼 커밋 34개, 아래 「제품 코드 경로」 절). 근거는 각 커밋 제목의 시험 수치·메시지 ID와 같은 커밋의 결과 문서. 나머지 앱 폴더 경로는 문서(docs/IMPROVEMENTS.md 등).

| 순서 | 커밋 | 날짜 | 제목 | 경로 수 | 경로 |
|---|---|---|---|---|---|
| 1 | `ca8c1bb00` | 12-09 01:37 | fix(web-crawler): Perplexity default collection on official /v1/agent (effort fast, max_output_tokens 2000), failed/incomplete/not-completed answers not saved,  | 5 | `web-crawler/service/llm.py` `web-crawler/service/tests/test_llm_perplexity.py` `web-crawler/webapp/src/lib/ai/models.ts` `web-crawler/webapp/src/lib/inspect/ai.ts` `web-crawler/webapp/tests/inspect-ai-manual.test.cjs` |
| 2 | `a8ec0aeb7` | 12-09 01:42 | fix(kakao_auto_poster): Perplexity default collection on official /v1/agent (effort fast, max_output_tokens 2000), failed/incomplete/not-completed answers not s | 4 | `kakao_auto_poster/src/components/settings/PerplexityPreference.tsx` `kakao_auto_poster/src/lib/ai/collector.ts` `kakao_auto_poster/src/lib/perplexitySetting.ts` `kakao_auto_poster/tests/perplexity-manual-report.test.cjs` |
| 3 | `f9569c14f` | 12-09 01:50 | fix(naver-blog-seo-studio): aria-label on the two paste textareas in OptimizeView (existing Naver post body, post body to analyze) and screen a11y attribute tes | 2 | `naver-blog-seo-studio/components/studio/OptimizeView.tsx` `naver-blog-seo-studio/tests/screen-a11y-attrs.test.mjs` |
| 4 | `c0ca1fab7` | 12-09 01:53 | fix(naver-blog-agent): Perplexity settings a11y - keyboard-only focus ring on selects, role=status on model-count and save result, role=alert on model-check err | 2 | `naver-blog-agent/src/components/settings/PerplexityPreference.tsx` `naver-blog-agent/tests/screen-a11y-attrs.test.cjs` |
| 5 | `95fd8ed68` | 12-09 02:00 | fix(tistory-auto-blog): Perplexity settings a11y (keyboard-only focus ring, role=status on model-count and save result, role=alert on errors) and visible keyboa | 3 | `tistory-auto-blog/app/guide/page.tsx` `tistory-auto-blog/components/settings/PerplexityPreference.tsx` `tistory-auto-blog/tests/screen-a11y-attrs.test.cjs` |
| 6 | `76da6128b` | 12-09 02:06 | fix(wp-blogger-auto): visible keyboard focus outline (var(--wp)) for links on the guide page; screen a11y attribute test; SUBM-20261208-23, QA-SUBM-20261208-34  | 2 | `wp-blogger-auto/src/app/(dashboard)/guide/page.tsx` `wp-blogger-auto/tests/screen-a11y-attrs.test.mjs` |
| 7 | `9239c69e8` | 12-09 02:07 | fix(naver-cafe-poster): Perplexity settings a11y (keyboard-only focus ring, role=status on model-count and save result, role=alert on errors) and candidates sta | 3 | `naver-cafe-poster/src/app/(dashboard)/candidates/page.tsx` `naver-cafe-poster/src/components/settings/PerplexityPreference.tsx` `naver-cafe-poster/tests/screen-a11y-attrs.test.cjs` |
| 8 | `4e6652ac1` | 12-09 02:09 | test(web-crawler): xlsx preview F04 time budget applies to parse time only (PARSE_BUDGET_MS 3000 on child-reported ms), spawn timeout kept as a 60s hang guard ( | 1 | `web-crawler/webapp/tests/xlsx-preview.test.cjs` |
| 9 | `66b8d0d26` | 12-09 02:10 | chore(naver-blog-seo-studio): add test:safe-fetch npm script so tests/safe-fetch-article.test.cjs (the only .cjs test, 9 cases) runs from package scripts; no de | 1 | `naver-blog-seo-studio/package.json` |
| 10 | `190cf65db` | 12-09 02:12 | fix(blog perplexity): rename the default collection mode label in 6 apps from "Sonar Pro" to "Perplexity Agent API · fast" (matches the actual /v1/agent effort | 9 | `ai-auto-blog/app/guide/page.tsx` `ai-auto-blog/utils/ai/perplexityModels.ts` `naver-blog-agent/src/app/(dashboard)/guide/page.tsx` `naver-blog-agent/src/lib/perplexityModels.ts` `naver-blog-seo-studio/lib/collector/perplexityModels.ts` `naver-cafe-poster/src/lib/perplexityModels.ts` `tistory-auto-blog/app/guide/page.tsx` `tistory-auto-blog/utils/ai/perplexityModels.ts` 외 1 |
| 11 | `dee586fdd` | 12-09 02:14 | docs(blog results): record result files for SUBM-20261208-23/35/36/39 (reports, test logs and patches); documents only, no product code [role: blog] | 28 | `.ai/results/BLOG-SUBM-20261208-23/RESULT.md` `.ai/results/BLOG-SUBM-20261208-23/TEST-REQUEST.md` `.ai/results/BLOG-SUBM-20261208-23/base-naver-blog-agent.tap` `.ai/results/BLOG-SUBM-20261208-23/base-naver-blog-seo-studio.tap` `.ai/results/BLOG-SUBM-20261208-23/base-naver-cafe-poster.tap` `.ai/results/BLOG-SUBM-20261208-23/base-tistory-auto-blog.tap` `.ai/results/BLOG-SUBM-20261208-23/base-wp-blogger-auto.tap` `.ai/results/BLOG-SUBM-20261208-23/cand-naver-blog-agent.tap` 외 20 |
| 12 | `e06c0724c` | 12-09 02:28 | feat(naver-blog-agent): restore the extension auto-post entry (dashboard and queue cards, sidebar link) with the extension's last-seen status, no DB write or re | 7 | `naver-blog-agent/package.json` `naver-blog-agent/scripts/test-extension-autopost-entry.cjs` `naver-blog-agent/src/app/(dashboard)/dashboard/page.tsx` `naver-blog-agent/src/app/(dashboard)/queue/page.tsx` `naver-blog-agent/src/components/extension/ExtensionAutoPostCard.tsx` `naver-blog-agent/src/components/layout/Sidebar.tsx` `naver-blog-agent/src/lib/extensionAutoPostEntry.ts` |
| 13 | `74243211b` | 12-09 02:29 | feat(blog-keyword): draft-and-send to the blog agent auto-post queue (AutoPostPanel, /api/autopost/draft and /send); server-side agent access check on both rout | 11 | `blog-keyword/src/app/api/autopost/draft/route.ts` `blog-keyword/src/app/api/autopost/send/route.ts` `blog-keyword/src/components/kw/AutoPostPanel.tsx` `blog-keyword/src/components/kw/Workbench.tsx` `blog-keyword/src/lib/access.ts` `blog-keyword/src/lib/autopost/agentAccess.ts` `blog-keyword/src/lib/autopost/draftRow.ts` `blog-keyword/src/lib/autopost/generate.ts` 외 3 |
| 14 | `ce61e3f02` | 12-09 02:44 | revert(blog perplexity): restore the shared perplexityModels.ts default label (ai-auto-blog base and tistory, agent, cafe copies) to the pre-190cf65db text so t | 4 | `ai-auto-blog/utils/ai/perplexityModels.ts` `naver-blog-agent/src/lib/perplexityModels.ts` `naver-cafe-poster/src/lib/perplexityModels.ts` `tistory-auto-blog/utils/ai/perplexityModels.ts` |
| 15 | `10567713b` | 12-09 03:33 | feat(blog-keyword): bring the v1.16 storage widget and the Agent API default label into HEAD (B merge) [role: blog] | 2 | `blog-keyword/src/app/layout.tsx` `blog-keyword/src/lib/collector/perplexityModels.ts` |
| 16 | `85641618f` | 12-09 03:33 | feat(naver-blog-seo-studio): Agent API cost text for the default search mode (B merge) [role: blog] | 1 | `naver-blog-seo-studio/lib/collector/perplexityModels.ts` |
| 17 | `3574ae29c` | 12-09 03:33 | feat(naver-blog-agent): app-only perplexityModeInfo overrides the default mode label (B merge) [role: blog] | 4 | `naver-blog-agent/src/app/(dashboard)/collector/page.tsx` `naver-blog-agent/src/components/settings/PerplexityPreference.tsx` `naver-blog-agent/src/lib/perplexityModeInfo.ts` `naver-blog-agent/tests/perplexity-mode-info.test.cjs` |
| 18 | `3bd1c3740` | 12-09 03:33 | feat(tistory-auto-blog): app-only perplexityModeInfo overrides the default mode label (B merge) [role: blog] | 4 | `tistory-auto-blog/app/candidates/page.tsx` `tistory-auto-blog/components/settings/PerplexityPreference.tsx` `tistory-auto-blog/tests/perplexity-mode-info.test.cjs` `tistory-auto-blog/utils/ai/perplexityModeInfo.ts` |
| 19 | `d4172ee27` | 12-09 03:33 | feat(wp-blogger-auto): Agent API cost text for the default search mode (B merge) [role: blog] | 1 | `wp-blogger-auto/src/lib/collector/perplexityModels.ts` |
| 20 | `d73726ac3` | 12-09 03:33 | feat(naver-cafe-poster): app-only perplexityModeInfo label and the storage widget (B merge) [role: blog] | 5 | `naver-cafe-poster/src/app/layout.tsx` `naver-cafe-poster/src/components/candidates/CandidateCollector.tsx` `naver-cafe-poster/src/components/settings/PerplexityPreference.tsx` `naver-cafe-poster/src/lib/perplexityModeInfo.ts` `naver-cafe-poster/tests/perplexity-mode-info.test.cjs` |
| 21 | `44227082e` | 12-09 03:34 | fix(naver-cafe-poster): scheduled collection calls the Perplexity Agent API instead of the retired Sonar chat endpoint [role: blog] | 2 | `naver-cafe-poster/src/lib/ai/collector.ts` `naver-cafe-poster/tests/perplexity-manual.test.cjs` |
| 22 | `01a37100d` | 12-09 03:34 | feat(ai-auto-blog): v1.95 — API key delete reports its result, and the default mode label is overridden app-locally [role: blog] | 7 | `ai-auto-blog/app/candidates/page.tsx` `ai-auto-blog/app/settings/ApiKeyRow.tsx` `ai-auto-blog/app/settings/actions.ts` `ai-auto-blog/components/settings/PerplexityPreference.tsx` `ai-auto-blog/tests/api-key-delete.test.cjs` `ai-auto-blog/tests/perplexity-mode-info.test.cjs` `ai-auto-blog/utils/ai/perplexityModeInfo.ts` |
| 23 | `48d021fd1` | 12-09 03:34 | feat(blog perplexity): one-line summary under the search mode, and only the models your key can call (6 apps) [role: blog] | 18 | `ai-auto-blog/components/settings/PerplexityPreference.tsx` `ai-auto-blog/tests/perplexity-mode-summary.test.cjs` `ai-auto-blog/utils/ai/perplexityModeSummary.ts` `naver-blog-agent/src/components/settings/PerplexityPreference.tsx` `naver-blog-agent/src/lib/perplexityModeSummary.ts` `naver-blog-agent/tests/perplexity-mode-summary.test.cjs` `naver-blog-seo-studio/app/settings/PerplexityPreference.tsx` `naver-blog-seo-studio/lib/collector/perplexityModeSummary.ts` 외 10 |
| 24 | `f5a0f1c5b` | 12-09 03:34 | feat(blog-keyword): search mode summary and usable-model filter on the workspace Perplexity card [role: blog] | 3 | `blog-keyword/src/components/workspace/PerplexityPreference.tsx` `blog-keyword/src/lib/collector/perplexityModeSummary.ts` `blog-keyword/tests/perplexity-mode-summary.test.cjs` |
| 25 | `d82873ab0` | 12-09 03:36 | docs(blog results): deploy checklist r2 final with the 10 commit ids, SUBM-52 test-runner cause, SUBM-54 ai-auto-blog v1.95 decision [role: blog] | 4 | `.ai/results/BLOG-SUBM-20261209-51/DEPLOY-CHECKLIST.md` `.ai/results/BLOG-SUBM-20261209-51/subset-6inputs-vs-worktree.txt` `.ai/results/BLOG-SUBM-20261209-52/RESULT.md` `.ai/results/BLOG-SUBM-20261209-54/RESULT.md` |
| 26 | `693709e27` | 12-09 04:07 | docs(blog results): post-deploy screen checklist for the 7-app blog build [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 27 | `3a951c43a` | 12-09 04:11 | docs(blog results): agent v2.34 vs repo v2.33 cause (version labels only) and the blog isolated-copy cleanup list [role: blog] | 2 | `.ai/results/BLOG-SUBM-20261209-61/RESULT.md` `.ai/results/BLOG-SUBM-20261209-62/CLEANUP-LIST.md` |
| 28 | `1bdc78494` | 12-09 04:15 | docs(blog results): live versions of the three 「check needed」 apps and deploy checklist r2-8 [role: blog] | 2 | `.ai/results/BLOG-SUBM-20261209-51/DEPLOY-CHECKLIST.md` `.ai/results/BLOG-SUBM-20261209-65/RESULT.md` |
| 29 | `90e2ca734` | 12-09 06:19 | fix(safe-fetch): drop credentials on cross-origin redirects and turn POST redirects into GET, like fetch does [role: blog] | 3 | `.ai/results/BLOG-SUBM-20261209-74/RESULT.md` `tistory-auto-blog/tests/safe-fetch-redirect.test.cjs` `tistory-auto-blog/utils/safeFetch.ts` |
| 30 | `d2a742fb0` | 12-09 06:19 | fix(safe-fetch): synchronize redirect protections across seven shared copies [role: blog] AIMaster-Session: claude-sub-20261209-blog | 7 | `ai-auto-blog/utils/safeFetch.ts` `ai-influencer-studio/src/lib/blog/safeFetch.ts` `insta_auto_poster/src/lib/cardnews/safeFetch.ts` `naver-blog-agent/src/lib/safeFetch.ts` `naver-blog-seo-studio/lib/sharedSafeFetch.ts` `threads-affiliate-poster/src/lib/safeFetch.ts` `wp-blogger-auto/src/lib/safeFetch.ts` |
| 31 | `5f4008a3b` | 12-09 06:37 | feat(auth): sign out only this device and forward the browser User-Agent in cafe and kakao, like naver-blog-agent [role: blog] | 7 | `.ai/results/BLOG-SUBM-20261209-75/RESULT.md` `kakao_auto_poster/src/lib/actions/auth.ts` `kakao_auto_poster/src/lib/supabase/server.ts` `kakao_auto_poster/tests/login-policy.test.cjs` `naver-cafe-poster/src/lib/actions/auth.ts` `naver-cafe-poster/src/lib/supabase/server.ts` `naver-cafe-poster/tests/login-policy.test.cjs` |
| 32 | `c7474bcd3` | 12-09 06:37 | feat(wp-publish): show the destination and categories in the publish confirm dialog [role: blog] | 4 | `.ai/results/BLOG-SUBM-20261209-79/RESULT.md` `wp-blogger-auto/src/components/draft/PublishPanel.tsx` `wp-blogger-auto/src/lib/publishConfirm.ts` `wp-blogger-auto/tests/publish-confirm.test.mjs` |
| 33 | `f63939018` | 12-09 06:39 | feat(seo-style): tell members that applying a style may send one more AI request to fix sentence endings [role: blog] | 3 | `.ai/results/BLOG-SUBM-20261209-86/RESULT.md` `naver-blog-seo-studio/components/studio/StyleSelect.tsx` `naver-blog-seo-studio/tests/style-ending-note.test.mjs` |
| 34 | `a142182fe` | 12-09 06:47 | docs(blog): post-deploy checklist r2 for the 9-app input, deploy-input table r3 and the toolbar hold [role: blog] | 3 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` `.ai/results/BLOG-SUBM-20261209-78/RESULT.md` `.ai/results/BLOG-SUBM-20261209-85/RESULT.md` |
| 35 | `c5bac16e5` | 12-09 06:59 | fix(cafe): unify the topic-collection menu name to 글감 수집 across sidebar, dashboard, settings, guide and AGENTS [role: blog] | 7 | `.ai/results/BLOG-SUBM-20261209-97/RESULT.md` `naver-cafe-poster/AGENTS.md` `naver-cafe-poster/src/app/(dashboard)/dashboard/page.tsx` `naver-cafe-poster/src/app/(dashboard)/guide/page.tsx` `naver-cafe-poster/src/app/(dashboard)/settings/page.tsx` `naver-cafe-poster/src/components/layout/Sidebar.tsx` `naver-cafe-poster/tests/menu-name.test.cjs` |
| 36 | `c1377c6ac` | 12-09 13:58 | fix(wp): keep login page title words whole on mobile (break-keep, text-2xl below sm) [role: blog] | 2 | `wp-blogger-auto/src/app/(auth)/layout.tsx` `wp-blogger-auto/tests/auth-title-wrap.test.mjs` |
| 37 | `477f81d24` | 12-09 14:01 | fix(kakao): keep login page title words whole on mobile (break-keep, text-2xl below sm) [role: blog] | 2 | `kakao_auto_poster/src/app/(auth)/layout.tsx` `kakao_auto_poster/tests/auth-title-wrap.test.mjs` |
| 38 | `ba4f60aa5` | 12-09 14:06 | docs(blog results): post-deploy checklist r3 - SUBM-87/92 committed, iOS/Mac 375/390px real-device rows 37-39 for the next batch [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 39 | `a1dfea585` | 12-09 14:08 | fix(kakao): store only the scopes the member actually granted (token scope -> /v2/user/scopes -> empty) [role: blog] | 4 | `kakao_auto_poster/src/app/api/kakao/callback/route.ts` `kakao_auto_poster/src/lib/kakao/client.ts` `kakao_auto_poster/src/lib/kakao/memberAccount.ts` `kakao_auto_poster/tests/kakao-granted-scopes.test.cjs` |
| 40 | `742a2ce09` | 12-09 14:16 | fix(agent): give the tag input and its add button accessible names (aria-label) [role: blog] | 2 | `naver-blog-agent/src/components/BlogSmartEditorModal.tsx` `naver-blog-agent/tests/tag-input-labels.test.cjs` |
| 41 | `3e26e1bfb` | 12-09 14:20 | docs(cafe, kakao): guide FAQ on which devices can stay logged in (one PC + one mobile) [role: blog] | 4 | `kakao_auto_poster/src/app/(dashboard)/guide/page.tsx` `kakao_auto_poster/tests/login-device-faq.test.cjs` `naver-cafe-poster/src/app/(dashboard)/guide/page.tsx` `naver-cafe-poster/tests/login-device-faq.test.cjs` |
| 42 | `b8f72dff0` | 12-09 14:27 | docs(blog results): post-deploy checklist r4 - rows 40-43 for SUBM-93/100/101 in the next batch [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 43 | `fac4c6ae3` | 12-09 14:31 | docs(blog results): result files for SUBM-20261209-87/92/93/100/101 with QA, commits and the real PDS path [role: blog] | 5 | `.ai/results/BLOG-SUBM-20261209-100/RESULT.md` `.ai/results/BLOG-SUBM-20261209-101/RESULT.md` `.ai/results/BLOG-SUBM-20261209-87/RESULT.md` `.ai/results/BLOG-SUBM-20261209-92/RESULT.md` `.ai/results/BLOG-SUBM-20261209-93/RESULT.md` |
| 44 | `90c171a1c` | 12-09 15:10 | docs(blog results): SUBM-71 R2 read-only scan - 3 defects (double AI-generate submit, raw English JSON/network errors, 7 nameless icon buttons) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/RESULT.md` |
| 45 | `52bbea653` | 12-09 16:55 | docs(blog results): SUBM-71 R2 candidate 1 - isolated double-submit lock for the AI generate form (ai-auto-blog, tistory) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-1-DOUBLE-SUBMIT.md` |
| 46 | `dd23e3f98` | 12-09 22:06 | docs(blog): SUBM-71 R2 candidate 2 Korean fetch error patches prepared in isolation [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-2-KOREAN-FETCH-ERRORS.md` |
| 47 | `bea439f58` | 12-09 22:47 | docs(blog results): post-deploy checklist r5 - WordPress v1.08 production evidence and owner check [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 48 | `06b322386` | 12-09 22:49 | docs(blog results): post-deploy checklist r6 - WP v1.08 logged-in checks owned by GT1 [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 49 | `3e6a2fa81` | 12-09 22:54 | docs(blog results): SUBM-71 R2 candidate 3 - accessible names for 8 icon-only buttons prepared in isolation [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-3-ICON-BUTTON-NAMES.md` |
| 50 | `b797f55da` | 12-09 22:56 | docs(blog results): neighbor-care separate bundle - isolated v1.22 input with the manual FAQ line and checklist [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-NBC-MANUAL/INPUT-AND-CHECKLIST.md` |
| 51 | `4e82ea052` | 12-09 23:01 | docs(blog results): agent source-materials test - isolated fake shared table init for the pre-existing 503 failure [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-AGENT-SOURCE-TEST/RESULT.md` |
| 52 | `fc9bba536` | 12-09 23:10 | docs(blog results): SUBM-71 R2 follow-up - two-digit section numbers in the AI write form prepared in isolation [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-4-SECTION-NUMBER.md` |
| 53 | `4eeef558e` | 12-09 23:11 | docs(blog results): SUBM-71 R2 candidates 2-4 - patch line counts per git apply --stat [role: blog] | 3 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-2-KOREAN-FETCH-ERRORS.md` `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-3-ICON-BUTTON-NAMES.md` `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-4-SECTION-NUMBER.md` |
| 54 | `562ca29ce` | 12-09 23:55 | docs(blog results): SUBM-71 R2 candidate 2 follow-up - edit screen tests and network wording prepared in isolation [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/CANDIDATE-2-FOLLOWUP.md` |
| 55 | `7a31e6fd4` | 12-09 23:55 | docs(blog results): keep unsent SUBM-71 R2 follow-up replies while the command terminals are offline [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/UNSENT-REPLIES.md` |
| 56 | `2421b6a02` | 12-10 00:00 | docs(blog results): record QA handover to Codex-subtest and keep neighbor-care video-only read diagnosis [role: blog] | 2 | `.ai/results/BLOG-SUBM-20261209-71-R2/UNSENT-REPLIES.md` `.ai/results/BLOG-SUBM-20261209-NBC-MANUAL/VIDEO-ONLY-POST-DIAGNOSIS.md` |
| 57 | `903b39f92` | 12-10 00:07 | docs(blog results): SUBM-71 R2 apply order for the 10 accepted patches, rechecked on HEAD 2421b6a02 [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 58 | `36b0f9d24` | 12-10 00:10 | docs(blog results): SUBM-71 R2 apply order - pre-apply recheck steps and typecheck target apps [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 59 | `cdb01853d` | 12-10 00:11 | docs(blog results): SUBM-71 R2 apply order - typecheck after apply also covers naver-blog-agent (3 apps) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 60 | `900510277` | 12-10 00:13 | docs(cafe): align README and DESIGN_HANDOFF stepper names with the current sidebar (글감 수집, SUBM-20261209-97 follow-up) [role: blog] | 2 | `naver-cafe-poster/README.md` `naver-cafe-poster/docs/DESIGN_HANDOFF.md` |
| 61 | `c9a0aa449` | 12-10 00:15 | docs(blog results): reconcile the remaining blog list - fixed-input vs next-bundle vs isolated vs untouched (read-only) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/RECONCILE.md` |
| 62 | `8cef7317f` | 12-10 00:17 | docs(blog results): tistory 130 extension badge - history, existing ping signal, scope (read-only) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/TISTORY-130-EXTENSION-BADGE.md` |
| 63 | `883b7ebde` | 12-10 00:47 | docs(blog results): tistory 130 extension status badge and version compare - isolated candidate with tests [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/TISTORY-130-CANDIDATE.md` |
| 64 | `7ee0dfacd` | 12-10 01:04 | docs(blog results): tistory 130 r2 - latest ping only and shared tab-return refresh for settings and sidebar [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/TISTORY-130-CANDIDATE-R2.md` |
| 65 | `c0b14ddb6` | 12-10 01:07 | docs(blog results): add accepted tistory 130 r2 patch to the apply order as a separate candidate [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 66 | `b697cf77d` | 12-10 01:11 | docs(blog results): kakao storage widget one-liner - isolated candidate for the next kakao bundle [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/KAKAO-STORAGE-WIDGET.md` |
| 67 | `5decf627c` | 12-10 01:14 | docs(blog results): add accepted kakao storage widget patch to the apply order for the next kakao bundle [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 68 | `05110d682` | 12-10 01:18 | docs(blog results): reconcile pending marks in blog IMPROVEMENTS against recorded deploy sources (read-only) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/STALE-PENDING-MARKS.md` |
| 69 | `acec483f5` | 12-10 01:20 | docs(blog-neighbor-care): mark 14 pending marks shipped in v1.22 (source a3fe11b2e); open checks kept [role: blog] | 1 | `blog-neighbor-care/docs/IMPROVEMENTS.md` |
| 70 | `531627183` | 12-10 01:20 | docs(naver-blog-agent): mark 4 pending marks shipped in v2.33 (source 2d56204b1); open checks kept [role: blog] | 1 | `naver-blog-agent/docs/IMPROVEMENTS.md` |
| 71 | `22cd6ceec` | 12-10 01:25 | docs(blog results): second pass on undecided blog-neighbor-care pending marks, 11 lines tied to commits shipped in v1.22 (read-only) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/NEIGHBOR-UNDECIDED-R2.md` |
| 72 | `34b3d4bed` | 12-10 01:25 | docs(blog results): fix candidate count to 12 lines in neighbor-care second pass [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/NEIGHBOR-UNDECIDED-R2.md` |
| 73 | `b7d7a4621` | 12-10 01:26 | docs(blog-neighbor-care): mark 12 more pending lines (9 items) shipped by v1.22 source a3fe11b2e; retest/real-screen waits kept [role: blog] | 1 | `blog-neighbor-care/docs/IMPROVEMENTS.md` |
| 74 | `2e60eab09` | 12-10 01:42 | docs(blog results): third pass on bundled neighbor-care pending lines - 4 tied to shipped commits, 4 kept on hold (read-only) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/NEIGHBOR-UNDECIDED-R2.md` |
| 75 | `d2e19fbb2` | 12-10 01:43 | docs(blog-neighbor-care): mark 4 more pending lines shipped by v1.22 (266/281/481 commits, 355 checked in the live ZIP manifest) [role: blog] | 1 | `blog-neighbor-care/docs/IMPROVEMENTS.md` |
| 76 | `88929abc2` | 12-10 01:44 | docs(blog results): record neighbor-care follow-up - 4 marked, line 350 stays on hold [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/NEIGHBOR-UNDECIDED-R2.md` |
| 77 | `e53d71afe` | 12-10 02:03 | docs(blog results): re-check the 12 accepted blog patches on current HEAD - all apply clean, no app code drift [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 78 | `c583a000b` | 12-10 15:07 | docs(blog results): intent check for 2 shared-copy diffs (agent perplexityModels tiers, neighbor-care member keys) with isolated cleanup plan (read-only) [role: | 1 | `.ai/results/BLOG-SUBM-20261210-SHARED-DIFF/PLAN.md` |
| 79 | `07f5df3e6` | 12-10 15:47 | fix(blog results): SQL to replace the stale 'coming' badge on wp-blogger-auto with 'premium' (cause: private-registration badge never updated) [role: blog] | 2 | `.ai/results/BLOG-SUBM-20261210-WP-BADGE/README.md` `.ai/results/BLOG-SUBM-20261210-WP-BADGE/wp-badge-fix.sql` |
| 80 | `ce70acb1f` | 12-10 15:57 | docs(blog results): shared-diff isolated patch candidates for naver-blog-agent (tiers moved in-app) and blog-neighbor-care (copy synced) with tests and module c | 1 | `.ai/results/BLOG-SUBM-20261210-SHARED-DIFF/CANDIDATES.md` |
| 81 | `977529c67` | 12-10 16:04 | docs(blog results): record the actual WP badge fix ([] applied by Codex-master; premium SQL not applied) with pre/post evidence [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-WP-BADGE/README.md` |
| 82 | `4ed6175ca` | 12-10 16:11 | docs(blog results): path overlap check between the student distribution kit and pending tistory blog patches (sidebar and edit page overlap) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-KIT-OVERLAP/OVERLAP.md` |
| 83 | `7f8b1d3bc` | 12-10 19:10 | docs(blog results): SEO studio /settings 375px overflow is a pre-existing CSS defect (not a v2.33 regression); cause paths and an isolated CSS patch candidate w | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/RESULT.md` |
| 84 | `869919334` | 12-10 19:21 | docs(blog results): SEO settings overflow r2 candidate (token grid and token name shrink; 360px inner width browser regression test) and tistory v2.06 independe | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/R2.md` |
| 85 | `06d395b4c` | 12-10 19:26 | docs(blog results): queue SEO studio settings overflow r2 as item 13 (first candidate dropped) and note the 12/12 recheck after the kit commits [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 86 | `d024c7b0b` | 12-10 20:23 | docs(blog results): 41 pending-mark lines checked against the 12-10 blog deploy inputs (12 confirmed, 23 held with reasons), next 13 patches 13/13 on 7f727aaa4  | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-41-AND-NEXT13.md` |
| 87 | `02c39999e` | 12-10 20:25 | docs(blog results): checklist note - WP/kakao login title items wait for the next deploy (fixed inputs carry the parent blobs) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` |
| 88 | `d4e3b6b54` | 12-10 20:27 | docs(blog results): 41-line check matches the main PC input reconciliation record [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-41-AND-NEXT13.md` |
| 89 | `2dfdac3e9` | 12-10 20:31 | docs(blog improvements): mark 11 pending lines as shipped in the 12-10 blog deploys (SEO 1, agent 2, tistory 6, ai-auto 2; append-only, evidence DEPLOY-41-AND-N | 4 | `ai-auto-blog/docs/IMPROVEMENTS.md` `naver-blog-agent/docs/IMPROVEMENTS.md` `naver-blog-seo-studio/docs/IMPROVEMENTS.md` `tistory-auto-blog/docs/IMPROVEMENTS.md` |
| 90 | `751293baf` | 12-10 20:59 | docs(blog results): SEO settings r2 production check after dpl_G5UDJPPs - no horizontal overflow at 360/375/390, company+model selects on one row at 1280 [role: | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/R2.md` |
| 91 | `48b161e64` | 12-10 21:01 | docs(blog results): SEO settings r2 production QA complete - merge Codex-subtest independent PASS [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/R2.md` |
| 92 | `7b990082d` | 12-10 21:03 | docs(blog results): SEO r2 note - both production checks are browser viewport, iOS device check not run [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/R2.md` |
| 93 | `126e85260` | 12-10 21:32 | docs(blog results): second pass on 69 unversioned pending lines - 61 traced to commits inside the 12-10 deploy base, 8 held with reasons [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` |
| 94 | `b5a270d59` | 12-10 21:36 | docs(blog improvements): mark 51 more pending lines as shipped - added code of each evidence commit still present (>=90%) in the 12-10 deploy inputs; 18 held (a | 7 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` `ai-auto-blog/docs/IMPROVEMENTS.md` `kakao_auto_poster/docs/IMPROVEMENTS.md` `naver-blog-agent/docs/IMPROVEMENTS.md` `naver-blog-seo-studio/docs/IMPROVEMENTS.md` `naver-cafe-poster/docs/IMPROVEMENTS.md` `tistory-auto-blog/docs/IMPROVEMENTS.md` |
| 95 | `f02d0de37` | 12-10 21:47 | docs(blog results): fix broken multibyte cut in the 69-line table summary cells [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` |
| 96 | `49ee85306` | 12-10 21:53 | docs(blog improvements): core-function recheck of 25 marked lines - 24 confirmed in deploy inputs, cafe line 79 scope narrowed (STEP items not in code) [role: b | 2 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` `naver-cafe-poster/docs/IMPROVEMENTS.md` |
| 97 | `7236503af` | 12-10 22:13 | docs(blog results): core check of the 10 held lines - 8 features present in deploy inputs, 2 compound rows stay held [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` |
| 98 | `290e28bd8` | 12-10 22:16 | docs(blog improvements): mark 8 previously held lines as shipped after core-function check (append-only, DEPLOY-69-SECOND.md B5/B6) [role: blog] | 5 | `.ai/results/BLOG-SUBM-20261210-LIST/DEPLOY-69-SECOND.md` `ai-auto-blog/docs/IMPROVEMENTS.md` `kakao_auto_poster/docs/IMPROVEMENTS.md` `naver-blog-agent/docs/IMPROVEMENTS.md` `tistory-auto-blog/docs/IMPROVEMENTS.md` |
| 99 | `4b1df2aea` | 12-10 22:29 | docs(blog results): SEO r2 iOS device check not run - no iPhone/iPad attached on Sub PC or MacMini [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-SEO-SETTINGS-375/R2.md` |
| 100 | `631d11b68` | 12-10 22:34 | docs(blog results): ai-auto-blog next 1-5 production markers - 4 of 5 confirmed in live bundles, double-submit left to tester regression [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/AIBLOG-1-5-PROD.md` |
| 101 | `341fd97d2` | 12-10 22:45 | docs(blog results): record production IDs and QA for all 13 next patches (SEO, ai-auto, tistory, agent, kakao); checklist kakao title browser PASS, WP pending [ | 2 | `.ai/results/BLOG-SUBM-20261209-57/POSTDEPLOY-CHECKLIST.md` `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 102 | `e3dbecc61` | 12-10 22:50 | docs(blog results): tistory #11 screen test reads the web version from manifest (isolated follow-up patch, v2.04 and v2.06 both 18/18; old fixture fails 5/7 on  | 2 | `.ai/results/BLOG-SUBM-20261210-LIST/AIBLOG-1-5-PROD.md` `.ai/results/BLOG-SUBM-20261210-LIST/TISTORY11-FIXTURE.md` |
| 103 | `12b1c43f5` | 12-10 22:54 | docs(blog results): queue tistory #11 screen-test version fix as repo-only candidate right after #11 (independent QA accepted) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71-R2/APPLY-ORDER.md` |
| 104 | `b6ee0ebb3` | 12-10 23:21 | docs(blog results): production is ahead of master for 6 blog apps - version stamps and all 13 deployed patches missing from master; decision requested [role: bl | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-GAP.md` |
| 105 | `88c7f6f6d` | 12-10 23:34 | docs(blog results): isolated production-to-master sync candidates for 6 blog apps - 3-way diff, per-app patches (41 paths incl. 11-a), blob match, tests, revers | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 106 | `a99d8bc59` | 12-10 23:38 | docs(blog results): cafe row of the master-sync candidate now cites deploy/rollback ids and the 155/155 input check [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 107 | `9ea6a6153` | 12-10 23:45 | docs(blog results): correct ZIP note in master-sync candidate - repo latest ZIPs of ai-auto-blog/tistory/agent are old, production ZIPs come from prebuild [role | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 108 | `3a02dc05a` | 12-10 23:51 | docs(blog results): ZIP incremental candidates for ai-auto-blog/tistory/agent (latest + versioned, production SHA match, 15/15 contents) and notice count 21->22 | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 109 | `2bf2b2135` | 12-10 23:57 | docs(blog results): master-sync candidate - final acceptance of exactly 47 paths with independent QA references [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 110 | `9ab6d03d2` | 12-11 00:01 | docs(blog results): master-sync landed - 47/47 blobs match production inputs and ZIPs across 7 GT1 commits [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 111 | `80320d912` | 12-11 02:55 | docs(blog results): WP is also ahead of master (v1.08 vs v1.06) - one-line version sync candidate [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 112 | `8c166adac` | 12-11 02:59 | docs(blog results): WP version sync landed (7d2204423, blob 79f9d3b0 matches) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261210-LIST/MASTER-SYNC-CANDIDATE.md` |
| 113 | `049102d04` | 12-11 03:37 | docs(blog results): SUBM-20261209-71 remaining-notes review for 11 blog apps (uncommitted since 12-09) [role: blog] | 1 | `.ai/results/BLOG-SUBM-20261209-71/RESULT.md` |

## 제품 코드 경로(.md 아닌 앱 폴더 경로, 전체 125개)
- `ai-auto-blog/app/candidates/page.tsx`
- `ai-auto-blog/app/guide/page.tsx`
- `ai-auto-blog/app/settings/actions.ts`
- `ai-auto-blog/app/settings/ApiKeyRow.tsx`
- `ai-auto-blog/components/settings/PerplexityPreference.tsx`
- `ai-auto-blog/tests/api-key-delete.test.cjs`
- `ai-auto-blog/tests/perplexity-mode-info.test.cjs`
- `ai-auto-blog/tests/perplexity-mode-summary.test.cjs`
- `ai-auto-blog/utils/ai/perplexityModeInfo.ts`
- `ai-auto-blog/utils/ai/perplexityModels.ts`
- `ai-auto-blog/utils/ai/perplexityModeSummary.ts`
- `ai-auto-blog/utils/safeFetch.ts`
- `ai-influencer-studio/src/lib/blog/safeFetch.ts`
- `blog-keyword/src/app/api/autopost/draft/route.ts`
- `blog-keyword/src/app/api/autopost/send/route.ts`
- `blog-keyword/src/app/layout.tsx`
- `blog-keyword/src/components/kw/AutoPostPanel.tsx`
- `blog-keyword/src/components/kw/Workbench.tsx`
- `blog-keyword/src/components/workspace/PerplexityPreference.tsx`
- `blog-keyword/src/lib/access.ts`
- `blog-keyword/src/lib/autopost/agentAccess.ts`
- `blog-keyword/src/lib/autopost/draftRow.ts`
- `blog-keyword/src/lib/autopost/generate.ts`
- `blog-keyword/src/lib/autopost/send.ts`
- `blog-keyword/src/lib/autopost/validate.ts`
- `blog-keyword/src/lib/collector/perplexityModels.ts`
- `blog-keyword/src/lib/collector/perplexityModeSummary.ts`
- `blog-keyword/tests/autopost.test.mjs`
- `blog-keyword/tests/perplexity-mode-summary.test.cjs`
- `insta_auto_poster/src/lib/cardnews/safeFetch.ts`
- `kakao_auto_poster/src/app/(auth)/layout.tsx`
- `kakao_auto_poster/src/app/(dashboard)/guide/page.tsx`
- `kakao_auto_poster/src/app/api/kakao/callback/route.ts`
- `kakao_auto_poster/src/components/settings/PerplexityPreference.tsx`
- `kakao_auto_poster/src/lib/actions/auth.ts`
- `kakao_auto_poster/src/lib/ai/collector.ts`
- `kakao_auto_poster/src/lib/kakao/client.ts`
- `kakao_auto_poster/src/lib/kakao/memberAccount.ts`
- `kakao_auto_poster/src/lib/perplexitySetting.ts`
- `kakao_auto_poster/src/lib/supabase/server.ts`
- `kakao_auto_poster/tests/auth-title-wrap.test.mjs`
- `kakao_auto_poster/tests/kakao-granted-scopes.test.cjs`
- `kakao_auto_poster/tests/login-device-faq.test.cjs`
- `kakao_auto_poster/tests/login-policy.test.cjs`
- `kakao_auto_poster/tests/perplexity-manual-report.test.cjs`
- `naver-blog-agent/package.json`
- `naver-blog-agent/scripts/test-extension-autopost-entry.cjs`
- `naver-blog-agent/src/app/(dashboard)/collector/page.tsx`
- `naver-blog-agent/src/app/(dashboard)/dashboard/page.tsx`
- `naver-blog-agent/src/app/(dashboard)/guide/page.tsx`
- `naver-blog-agent/src/app/(dashboard)/queue/page.tsx`
- `naver-blog-agent/src/components/BlogSmartEditorModal.tsx`
- `naver-blog-agent/src/components/extension/ExtensionAutoPostCard.tsx`
- `naver-blog-agent/src/components/layout/Sidebar.tsx`
- `naver-blog-agent/src/components/settings/PerplexityPreference.tsx`
- `naver-blog-agent/src/lib/extensionAutoPostEntry.ts`
- `naver-blog-agent/src/lib/perplexityModeInfo.ts`
- `naver-blog-agent/src/lib/perplexityModels.ts`
- `naver-blog-agent/src/lib/perplexityModeSummary.ts`
- `naver-blog-agent/src/lib/safeFetch.ts`
- `naver-blog-agent/tests/perplexity-mode-info.test.cjs`
- `naver-blog-agent/tests/perplexity-mode-summary.test.cjs`
- `naver-blog-agent/tests/screen-a11y-attrs.test.cjs`
- `naver-blog-agent/tests/tag-input-labels.test.cjs`
- `naver-blog-seo-studio/app/settings/PerplexityPreference.tsx`
- `naver-blog-seo-studio/components/studio/OptimizeView.tsx`
- `naver-blog-seo-studio/components/studio/StyleSelect.tsx`
- `naver-blog-seo-studio/lib/collector/perplexityModels.ts`
- `naver-blog-seo-studio/lib/collector/perplexityModeSummary.ts`
- `naver-blog-seo-studio/lib/sharedSafeFetch.ts`
- `naver-blog-seo-studio/package.json`
- `naver-blog-seo-studio/tests/perplexity-mode-summary.test.cjs`
- `naver-blog-seo-studio/tests/screen-a11y-attrs.test.mjs`
- `naver-blog-seo-studio/tests/style-ending-note.test.mjs`
- `naver-cafe-poster/src/app/(dashboard)/candidates/page.tsx`
- `naver-cafe-poster/src/app/(dashboard)/dashboard/page.tsx`
- `naver-cafe-poster/src/app/(dashboard)/guide/page.tsx`
- `naver-cafe-poster/src/app/(dashboard)/settings/page.tsx`
- `naver-cafe-poster/src/app/layout.tsx`
- `naver-cafe-poster/src/components/candidates/CandidateCollector.tsx`
- `naver-cafe-poster/src/components/layout/Sidebar.tsx`
- `naver-cafe-poster/src/components/settings/PerplexityPreference.tsx`
- `naver-cafe-poster/src/lib/actions/auth.ts`
- `naver-cafe-poster/src/lib/ai/collector.ts`
- `naver-cafe-poster/src/lib/perplexityModeInfo.ts`
- `naver-cafe-poster/src/lib/perplexityModels.ts`
- `naver-cafe-poster/src/lib/perplexityModeSummary.ts`
- `naver-cafe-poster/src/lib/supabase/server.ts`
- `naver-cafe-poster/tests/login-device-faq.test.cjs`
- `naver-cafe-poster/tests/login-policy.test.cjs`
- `naver-cafe-poster/tests/menu-name.test.cjs`
- `naver-cafe-poster/tests/perplexity-manual.test.cjs`
- `naver-cafe-poster/tests/perplexity-mode-info.test.cjs`
- `naver-cafe-poster/tests/perplexity-mode-summary.test.cjs`
- `naver-cafe-poster/tests/screen-a11y-attrs.test.cjs`
- `threads-affiliate-poster/src/lib/safeFetch.ts`
- `tistory-auto-blog/app/candidates/page.tsx`
- `tistory-auto-blog/app/guide/page.tsx`
- `tistory-auto-blog/components/settings/PerplexityPreference.tsx`
- `tistory-auto-blog/tests/perplexity-mode-info.test.cjs`
- `tistory-auto-blog/tests/perplexity-mode-summary.test.cjs`
- `tistory-auto-blog/tests/safe-fetch-redirect.test.cjs`
- `tistory-auto-blog/tests/screen-a11y-attrs.test.cjs`
- `tistory-auto-blog/utils/ai/perplexityModeInfo.ts`
- `tistory-auto-blog/utils/ai/perplexityModels.ts`
- `tistory-auto-blog/utils/ai/perplexityModeSummary.ts`
- `tistory-auto-blog/utils/safeFetch.ts`
- `web-crawler/service/llm.py`
- `web-crawler/service/tests/test_llm_perplexity.py`
- `web-crawler/webapp/src/lib/ai/models.ts`
- `web-crawler/webapp/src/lib/inspect/ai.ts`
- `web-crawler/webapp/tests/inspect-ai-manual.test.cjs`
- `web-crawler/webapp/tests/xlsx-preview.test.cjs`
- `wp-blogger-auto/src/app/(auth)/layout.tsx`
- `wp-blogger-auto/src/app/(dashboard)/guide/page.tsx`
- `wp-blogger-auto/src/components/draft/PublishPanel.tsx`
- `wp-blogger-auto/src/components/settings/PerplexityPreference.tsx`
- `wp-blogger-auto/src/lib/collector/perplexityModels.ts`
- `wp-blogger-auto/src/lib/collector/perplexityModeSummary.ts`
- `wp-blogger-auto/src/lib/publishConfirm.ts`
- `wp-blogger-auto/src/lib/safeFetch.ts`
- `wp-blogger-auto/tests/auth-title-wrap.test.mjs`
- `wp-blogger-auto/tests/perplexity-mode-summary.test.cjs`
- `wp-blogger-auto/tests/publish-confirm.test.mjs`
- `wp-blogger-auto/tests/screen-a11y-attrs.test.mjs`
