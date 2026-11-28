# REALTY-RESEND-DUPLICATE-FIX — 매물 알림 다시 보내기 중복 격리 수정 후보

- 작성: Claude-macrealestate (`CC-REALTY-MAC-01`, MacMini `term_25a63e63-f837-4897-8767-fe0ebe18f150`) · 2026-11-28
- 지시: Codex-master `msg_f822445f7e66` — 재현 `2e761d32c`(`REALTY-RESEND-DUPLICATE-REPRO`)의 후속.
- 범위: **고정 `e31249f6e` 기준 격리 후보만.** 제품 파일 적용·실발송·운영·빌드·배포 0. 수정본은 스크래치 폴더에만 있고, 이 파일에 diff와 새 시험 원문을 담았다. 독립 검수는 Master 수신 뒤.
- 기준 확인: `e31249f6e..HEAD`에서 확장 폴더를 바꾼 커밋은 `c02a1a7a4`(v1.48, `manifest.json`·ZIP만) 하나 — `background.js`·`lib/resend.js`는 고정 판 = 현재 HEAD(`background.js` SHA-256 `74aa3ebc…62c62`).

## 1. 바꾼 것 (파일 2개 + 새 시험 1개, `notify.js` 등 다른 파일 변경 0)

| 파일 | 바뀐 것 |
|---|---|
| `extension/background.js` `deliver()` | 받는 곳마다 결과가 정해지는 즉시 그 칸만 저장(`settle(ch, list)` = 최신 `resendPending`을 읽어 그 칸만 바꿔 씀, **로컬 저장만 1번 더 시도**). 발송 뒤 기록 작업(`telegramFailed`·`aiSentDate`·`addLog`)은 `quiet()`로 감싸 발송 흐름을 끊지 않음. 맨 끝 전체 저장은 유지(꺼진 받는 곳 비우기·이번에 안 보낸 받는 곳 유지)하되 실패해도 예외로 끝내지 않고 기록 1줄. 파일 끝에 시험용 `export { deliver };` 한 줄 |
| `extension/lib/resend.js` | `mergePending`: 이번 회차 변동과 키가 같은 못 보낸 변동이 있으면 더 이른 `at`을 이 받는 곳 사본의 `_at`으로 옮김(원본 변동 객체는 다른 받는 곳과 같이 쓰므로 안 고침) → 처음 실패 시각·24시간 상한 유지. 새 순수 함수 `withChannel(stored, ch, list)` |
| `tests/resendDeliver.test.mjs` (새) | 가짜 저장소·가짜 fetch로 `deliver()`를 회차별 호출하는 시험 7개. `RESEND_EXT`로 다른 확장 폴더를 가리킬 수 있음 |

### 받는 곳별 판정 (바뀌지 않은 규칙 포함)

| 받는 곳 | 결과 | 다음 회차 목록 |
|---|---|---|
| 텔레그램 | 요약 글 성공(파일만 실패 포함) | 비움 — 바로 저장 |
| 텔레그램 | 글 전에 실패 | 429·5xx만 모음, 코드 없음·4xx는 비움(기존 그대로) |
| 카카오 | `sendKakao` = true | 비움 |
| 카카오 | `sendKakao` = false | 저장된 `kakaoFailed.status`로 판정(읽기 실패면 0 → 비움) |
| 카카오 | `sendKakao`가 **예외** | 보냈는지 알 수 없음(발송 앞 지문·상태 읽기 또는 발송 뒤 상태 저장·기록 오류) → **모으지 않음**, 기록 1줄. 모호하면 큐에 넣지 않는 기존 원칙. `notify.js`는 고치지 않음 |
| 이메일 | 성공 / 실패 | 비움 / 429·5xx만 모음(기존 그대로) |

**상태 저장 재시도 ≠ 발송 재시도**: 다시 하는 것은 확장 저장소 쓰기(같은 회차 1번 더)뿐이고, 같은 회차에 다시 보내는 일은 없다.

## 2. 시험 결과 (Node v24.18.0, 스크래치 후보 폴더, 네트워크 0)

- 후보 판: `node --test tests/resendDeliver.test.mjs tests/resend.test.ts tests/kakaoFail.test.ts tests/ownership.test.ts tests/notify.test.ts` → **37개 통과 / 0 실패**(새 7 + 기존 30).
- 같은 새 시험을 고치기 전 판(`e31249f6e` 원본 + 시험용 내보내기 한 줄만 붙인 사본)에 `RESEND_EXT`로 실행 → **2 통과 / 5 실패**(아래 표 ✗).

| 시험 | 고치기 전 | 후보 |
|---|---|---|
| 정상: 502 → 다음 회차 함께 보내고 비움 → 그다음 안 붙음 | ✓ | ✓ |
| 저장 일시 거절: 텔레그램 성공 뒤 첫 저장 1번 거절 → 다시 저장해 중복 없음 | ✗ (R2·R3 두 번) | ✓ |
| 저장 계속 거절(남는 한계): 다음 회차 1번 중복, 예외 없이 끝나고 기록 시도 | ✗ (예외로 끝남) | ✓ (중복 1번은 그대로 — 한계로 명시) |
| 후속 카카오 처리 예외: 텔레그램 성공 유지, 카카오는 모으지 않음 | ✗ | ✓ |
| 후속 이메일 500 + 기록 실패: 텔레그램 비움, 이메일은 확실한 실패라 모음 → 다음 회차 이메일로 | ✗ | ✓ |
| 모호한 결과: 텔레그램 네트워크 오류는 모으지 않음 | ✓ | ✓ |
| 처음 실패 시각 유지: 같은 매물 재등장 + 재실패해도 24시간 뒤 버림 | ✗ (시각 갱신) | ✓ |

## 3. 남는 한계 (후보로도 막지 못함)

1. **저장 자체가 계속 거절**(2번 다 실패, 예: 확장 저장소 용량 초과): 그 받는 곳 칸이 옛 값으로 남아 다음 회차 1번 중복 가능. 끝에 「못 보낸 변동 목록을 저장하지 못했어요」 기록을 시도하지만, 같은 원인이면 기록도 실패할 수 있다.
2. **발송 직후 확장(서비스 워커)이 멈춤**: 발송과 저장 사이에 프로세스가 끝나면 같은 결과. 발송과 저장을 한 번에 묶을 방법은 없다.
3. **카카오 예외 경로**는 중복 대신 **누락 쪽**을 택했다: 발송 전 로컬 오류로 못 보냈어도 그 회차 카카오 몫(옛 못 보낸 변동 포함)은 다시 보내지 않는다.
4. 수동 실행·여러 회차 동시 실행 경합은 이번 범위 밖(기존 `busy` 잠금 그대로).

## 4. 반영할 때(Master 결정 뒤, 실행 담당)

- 위 두 파일에 아래 diff 적용 + 새 시험 파일 추가 + `package.json` `test` 목록에 `tests/resendDeliver.test.mjs` 추가(이번에 안 고침).
- 버전: 다음 매물 알림 배포 묶음에 함께(미배포 대기 `02ae55ac6`와 같이), 확장이 바뀌므로 manifest·ZIP·DB 버전 함께 — 핵심 원칙 10. 회원 PC 확장은 다시 받기 안내 필요.

## 5. 하지 않은 것

공유 제품 파일 편집·시험 파일 추가(저장소)·설치·빌드·배포·DB·실계정·외부 발송 0. 저장소에 쓴 파일은 이 결과 파일 하나. 비용 없음.

## 6. 정정 (2026-11-28, Master `msg_2149258e1143`)

처음 커밋(`31bf99111`)의 부록 diff는 **그대로 적용할 수 없었다**: 경로가 `a/a/…`·`b/b/…`로 나왔고, 경로를 바꾸려던 치환이 `./lib/resend.js` 안의 `lib/resend.js`까지 바꿔 import 문맥이 실제 원본과 달랐다. 코드 내용(후보 파일)은 그대로이고 **패치 표기만 잘못**이었다. 아래 부록 A를 실제 경로 3개 기준 표준 패치로 바꿨다(새 시험 파일 포함이라 옛 부록 B는 지움).

- 만든 방법: 빈 임시 저장소에 `git archive e31249f6e` 두 파일을 넣어 커밋 → 후보 파일을 덮어쓰고 새 시험은 `git add -N` → `git diff --full-index`.
- 패치 SHA-256 `7f4ff769915d691d4b84f81c7180f05988ff66868fe675c682d31e14c90f2b6d`, `git diff --numstat`: `background.js` +40/-14 · `lib/resend.js` +23/-4 · `tests/resendDeliver.test.mjs` +154/-0(새 파일).
- 기준 원본 SHA-256: `background.js` `74aa3ebc209369ad6e824159e41de28f08de416009b3011b745d2c6406962c62`, `lib/resend.js` `7c365add48455e2dfa3818e85f723d7464946e2a289b9f3b1c360c1e5e53d23a`.
- `git apply --check -v`: **`e31249f6e` 통과, 현재 HEAD `98418bf86` 통과**(각각 깨끗한 `git archive` 사본에서). 실제 적용한 결과 세 파일 SHA-256 = 후보와 같음 — `background.js` `2d7844b8…92f9e9`, `lib/resend.js` `98584cc8…0a441`, 새 시험 `66e489a7…7d87`.
- 실제 import 1줄: `-import { CHANNELS, RESEND_KEY, errStatus, freshPending, mergePending, nextPending, pendingLine } from "./lib/resend.js";` → `+… pendingLine, withChannel } from "./lib/resend.js";`
- 시험용 내보내기: 후보 `background.js` 끝에 **포함**(`+export { deliver };`, 주석 1줄과 함께). 반영할 때 빼려면 새 시험이 불러올 방법이 없어지므로 남겨 두기를 권한다.
- 시험 다시 실행: 37/37 통과(변경 없음).
- 남는 한계 그대로: 로컬 저장이 2번 다 계속 거절되면(또는 발송 직후 서비스 워커가 멈추면) **다음 회차 1번 중복될 수 있다**(§3-1·3-2).

## 부록 A — 표준 패치 (`e31249f6e` / HEAD → 후보, 3경로)

```diff
diff --git a/realty-listing-alert/extension/background.js b/realty-listing-alert/extension/background.js
index 50b9614b5cc7f018905bd85eb92387e77af12307..64edd25546aeb83442c375aebe117a962c43f492 100644
--- a/realty-listing-alert/extension/background.js
+++ b/realty-listing-alert/extension/background.js
@@ -7,7 +7,7 @@ import { compareComplex, filterEvents } from "./lib/compare.js";
 import { computeNextDue, kstDate, pickRunSlice, shouldRunScheduled } from "./lib/guard.js";
 import { COLUMNS, toCsv, toTable, toXlsx } from "./lib/sheet.js";
 import { buildSummary, sendDocument, sendMessage } from "./lib/telegram.js";
-import { CHANNELS, RESEND_KEY, errStatus, freshPending, mergePending, nextPending, pendingLine } from "./lib/resend.js";
+import { CHANNELS, RESEND_KEY, errStatus, freshPending, mergePending, nextPending, pendingLine, withChannel } from "./lib/resend.js";
 import { buildKakaoText, buildMailHtml, buildMailSubject, kakaoButtonFor, kakaoFailMessage, kakaoLinkFor, makeKakaoSender, sendKakaoMemo, sendResendMail } from "./lib/notify.js";
 import { pickEvents, pushEvents, pushHistory, summarizeTable } from "./lib/stats.js";
 import { compareToTrades, gapText } from "./lib/tradeCompare.js";
@@ -522,6 +522,22 @@ async function deliver({ settings, perTarget, table, result, errMsg, trigger, li
   const go = (ch) => changed || trigger === "manual" || pend[ch].length > 0;
   const mergedFor = (ch) => mergePending(perTarget, pend[ch]);
   const next = { telegram: [], kakao: [], email: [] };
+  // 받는 곳마다 결과가 정해지는 즉시 그 칸만 저장한다(2026-11-28 REALTY-RESEND-DUPLICATE-FIX): 뒤 받는 곳·기록 작업의 오류가
+  // 앞 받는 곳의 성공을 되돌려 다음 회차에 같은 변동이 다시 붙지 않게. 다시 하는 것은 이 로컬 저장(1번 더)뿐이고 발송은 같은 회차에 다시 하지 않는다.
+  // 결과가 모호하면(응답 코드 없음·처리 중 예외) 지금처럼 모으지 않는다. 남는 한계: 저장 자체가 계속 거절되거나 발송 직후 확장이 멈추면 다음 회차 1번 중복.
+  const quiet = async (fn) => { try { await fn(); } catch { /* 기록 실패는 발송 흐름을 끊지 않는다 */ } };
+  let saveFailed = false;
+  const settle = async (ch, list) => {
+    next[ch] = list;
+    for (let i = 0; i < 2; i++) {
+      try {
+        const { [RESEND_KEY]: cur } = await get(RESEND_KEY);
+        await set({ [RESEND_KEY]: withChannel(cur, ch, list) });
+        return;
+      } catch { /* 저장만 1번 더 */ }
+    }
+    saveFailed = true;
+  };
 
   // 🤖 AI 요약은 하루 1번만 텔레그램·메일 맨 위에 붙인다(카톡은 글자 수가 짧아 빼고, 결과 보기 화면에서 봄)
   const { aiSummary, aiSentDate } = await get(["aiSummary", "aiSentDate"]);
@@ -543,34 +559,41 @@ ${aiLine}
   if (tg && go("telegram")) {
     const m = mergedFor("telegram");
     let msgSent = d.deliverTelegram === false; // 요약 글을 안 받는 회원은 파일만 — 못 보낸 변동을 모으지 않음
+    let err = null;
     try {
       if (d.deliverTelegram !== false) { await sendMessage(tg.botToken, tg.chatId, summaryFor(m)); msgSent = true; }
       if (file) await sendDocument(tg.botToken, tg.chatId, file.bytes, file.filename, file.mime, "🏠 [매물 알림] 정리 파일");
-      await set({ telegramFailed: false, ...(aiLine ? { aiSentDate: kstDate() } : {}) });
-    } catch (e) {
-      await set({ telegramFailed: true });
-      await addLog(`텔레그램 보내기 실패: ${e.message}`);
-      // 글은 갔고 파일만 실패했으면 변동은 전달된 것 — 모으지 않음
-      if (!msgSent) next.telegram = nextPending(false, errStatus(e), m.perTarget, now);
-    }
+    } catch (e) { err = e; }
+    // 글은 갔고 파일만 실패했으면 변동은 전달된 것 — 모으지 않음
+    await settle("telegram", err && !msgSent ? nextPending(false, errStatus(err), m.perTarget, now) : []);
+    await quiet(() => set({ telegramFailed: !!err, ...(!err && aiLine ? { aiSentDate: kstDate() } : {}) }));
+    if (err) await quiet(() => addLog(`텔레그램 보내기 실패: ${err.message}`));
   }
   if (kakao && go("kakao")) {
     const m = mergedFor("kakao");
     const text = (m.count ? `⏪ 못 보낸 ${m.count}건 포함 · ` : "") + buildKakaoText(m.perTarget);
-    const ok = await sendKakao(kakao, "카톡 보내기", text, kakaoLinkFor(m.perTarget), kakaoButtonFor(m.perTarget));
-    if (!ok) { const { kakaoFailed: f = null } = await get("kakaoFailed"); next.kakao = nextPending(false, f?.status || 0, m.perTarget, now); }
+    // false = 못 보냄(sendKakao가 실패 상태를 저장한 뒤 돌려줌) / 예외 = 보냈는지 알 수 없음(발송 앞뒤 기록 오류) → 모으지 않음
+    let ok = false, threw = false, status = 0;
+    try { ok = await sendKakao(kakao, "카톡 보내기", text, kakaoLinkFor(m.perTarget), kakaoButtonFor(m.perTarget)); } catch { threw = true; }
+    if (!ok && !threw) { try { const { kakaoFailed: f = null } = await get("kakaoFailed"); status = f?.status || 0; } catch { status = 0; } }
+    await settle("kakao", ok || threw ? [] : nextPending(false, status, m.perTarget, now));
+    if (threw) await quiet(() => addLog("카톡 보내기: 처리 중 오류로 결과를 확인하지 못해 다시 보내지 않아요"));
   }
   if (email && go("email")) {
     const m = mergedFor("email");
-    if (aiLine) await set({ aiSentDate: kstDate() });
+    if (aiLine) await quiet(() => set({ aiSentDate: kstDate() }));
     const kakaoHtml = kakaoNotice ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px 14px;margin:0 0 14px">⚠ 카톡: ${esc(kakaoNotice)}</div>` : "";
     const pendHtml = m.count ? `<div style="background:#fef9c3;border:1px solid #fde68a;border-radius:10px;padding:10px 14px;margin:0 0 14px">${esc(pendingLine(m.count))}</div>` : "";
-    await sendResendMail(email.apiKey, { to: email.to, subject: buildMailSubject(m.perTarget), text: summaryFor(m), html: pendHtml + kakaoHtml + aiHtml + buildMailHtml(m.perTarget), file })
-      .catch(async (e) => { await addLog(`이메일 보내기 실패: ${e.message}`); next.email = nextPending(false, errStatus(e), m.perTarget, now); });
+    let err = null;
+    try { await sendResendMail(email.apiKey, { to: email.to, subject: buildMailSubject(m.perTarget), text: summaryFor(m), html: pendHtml + kakaoHtml + aiHtml + buildMailHtml(m.perTarget), file }); } catch (e) { err = e; }
+    await settle("email", err ? nextPending(false, errStatus(err), m.perTarget, now) : []);
+    if (err) await quiet(() => addLog(`이메일 보내기 실패: ${err.message}`));
   }
   // 이번에 보내지 않은 받는 곳(변동 없음)은 모아 둔 것을 그대로 둔다(24시간 지나면 freshPending이 버림)
   for (const ch of CHANNELS) if (on[ch] && !go(ch)) next[ch] = pend[ch];
-  await set({ [RESEND_KEY]: next });
+  // 끝에서 전체를 한 번 더 저장(꺼진 받는 곳 비우기·이번에 안 보낸 받는 곳 유지). 실패해도 보낸 받는 곳 칸은 위에서 이미 저장됨
+  try { await set({ [RESEND_KEY]: next }); } catch { saveFailed = true; }
+  if (saveFailed) await quiet(() => addLog("못 보낸 변동 목록을 저장하지 못했어요 — 다음 회차에 같은 변동이 한 번 더 붙을 수 있어요"));
 }
 
 // 📅 주간 리포트(D, 2026-10-26): 고른 요일의 그날 첫 수집 뒤 1번(놓치면 그 주 다음 수집 때). 같은 주에는 다시 보내지 않는다.
@@ -762,3 +785,6 @@ chrome.runtime.onMessage.addListener((msg, sender, reply) => {
   })();
   return true;
 });
+
+// 시험용(tests/resendDeliver.test.mjs): 가짜 저장소·가짜 발송으로 받는 곳별 저장 경계를 확인한다
+export { deliver };
diff --git a/realty-listing-alert/extension/lib/resend.js b/realty-listing-alert/extension/lib/resend.js
index 6370ab80f17290c4e085beac38fc16715bed2fd3..d3a7285d51a5f8cb3c34d3426a83535669583dae 100644
--- a/realty-listing-alert/extension/lib/resend.js
+++ b/realty-listing-alert/extension/lib/resend.js
@@ -31,15 +31,28 @@ const keyOf = (name, e) => `${name}|${e.type}|${e.item?.no ?? ""}`;
  *  반환 { perTarget, count } — count는 실제로 붙은 못 보낸 변동 수 */
 export function mergePending(perTarget, pending) {
   const out = perTarget.map((t) => ({ ...t, events: [...(t.events || [])] }));
-  const seen = new Set(out.flatMap((t) => t.events.map((e) => keyOf(t.name, e))));
+  const seen = new Map(); // 키 → { t, ev } (이번 회차 변동과 이미 붙인 못 보낸 변동)
+  for (const t of out) for (const ev of t.events) seen.set(keyOf(t.name, ev), { t, ev });
   let count = 0;
   for (const p of pending || []) {
     const k = keyOf(p.name, p.e);
-    if (seen.has(k)) continue;
-    seen.add(k);
+    const hit = seen.get(k);
+    if (hit) {
+      // 같은 변동이 다시 나왔으면 더 이른 처음 실패 시각을 옮겨 24시간 상한을 지킨다(2026-11-28 REALTY-RESEND-DUPLICATE-FIX).
+      // 원본 변동 객체는 다른 받는 곳과 같이 쓰므로 고치지 않고 이 받는 곳 사본만 바꾼다.
+      if (!hit.ev._at || Date.parse(p.at) < Date.parse(hit.ev._at)) {
+        const i = hit.t.events.indexOf(hit.ev);
+        const ev = { ...hit.ev, _at: p.at };
+        if (i >= 0) hit.t.events[i] = ev;
+        hit.ev = ev;
+      }
+      continue;
+    }
     let t = out.find((x) => x.name === p.name);
     if (!t) { t = { name: p.name, total: p.total ?? 0, events: [], firstRun: false }; out.push(t); }
-    t.events.unshift({ ...p.e, _at: p.at });
+    const ev = { ...p.e, _at: p.at };
+    t.events.unshift(ev);
+    seen.set(k, { t, ev });
     count++;
   }
   return { perTarget: out, count };
@@ -72,3 +85,9 @@ export function nextPending(ok, status, perTargetForChannel, now = Date.now()) {
 export function pendingLine(count) {
   return count ? `⏪ 지난 회차에 이 받는 곳으로 못 보낸 변동 ${count}건을 함께 보내요.` : "";
 }
+
+/** 저장된 목록에서 한 받는 곳 칸만 바꾼 새 값(받는 곳마다 결과가 정해지는 즉시 저장할 때) */
+export function withChannel(stored, ch, list) {
+  const base = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
+  return { ...base, [ch]: list };
+}
diff --git a/realty-listing-alert/tests/resendDeliver.test.mjs b/realty-listing-alert/tests/resendDeliver.test.mjs
new file mode 100644
index 0000000000000000000000000000000000000000..cc1c9bb775c4ba4e9622ea92e62549649caf089d
--- /dev/null
+++ b/realty-listing-alert/tests/resendDeliver.test.mjs
@@ -0,0 +1,154 @@
+// 받는 곳별 다시 보내기 — 발송 → 저장 경계 시험(2026-11-28 REALTY-RESEND-DUPLICATE-FIX).
+// 가짜 chrome 저장소·가짜 fetch로 deliver()를 회차마다 부른다. 네트워크·실계정·외부 발송 0.
+// RESEND_EXT 환경변수로 다른 확장 폴더(예: 고치기 전 판)를 가리킬 수 있다 — 기본은 ../extension.
+import { test } from "node:test";
+import assert from "node:assert/strict";
+import path from "node:path";
+import { fileURLToPath, pathToFileURL } from "node:url";
+
+const here = path.dirname(fileURLToPath(import.meta.url));
+const EXT = process.env.RESEND_EXT || path.join(here, "../extension");
+
+// ── 가짜 chrome ──
+const store = new Map();
+const fail = { get: null, set: null }; // (keys|obj) => boolean : true면 거절
+const clone = (v) => (v === undefined ? undefined : structuredClone(v));
+globalThis.chrome = {
+  storage: { local: {
+    async get(keys) {
+      if (fail.get?.(keys)) throw new Error("가짜 저장소 읽기 거절");
+      const list = keys == null ? [...store.keys()] : Array.isArray(keys) ? keys : [keys];
+      const out = {};
+      for (const k of list) if (store.has(k)) out[k] = clone(store.get(k));
+      return out;
+    },
+    async set(obj) {
+      if (fail.set?.(obj)) throw new Error("가짜 저장소 쓰기 거절");
+      for (const [k, v] of Object.entries(obj)) store.set(k, clone(v));
+    },
+  } },
+  alarms: { get: (_n, cb) => cb?.({}), create() {}, onAlarm: { addListener() {} } },
+  runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
+  tabs: {}, windows: {}, scripting: {},
+};
+
+// ── 가짜 fetch: 받는 곳별 다음 응답(number = 응답 코드, "network" = 응답 없음) ──
+const plan = { telegram: [], kakao: [], email: [] };
+const sent = [];
+let round = "";
+const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
+globalThis.fetch = async (url, init = {}) => {
+  const u = String(url);
+  const ch = u.includes("api.telegram.org") ? "telegram" : u.includes("kapi.kakao.com") ? "kakao" : u.includes("api.resend.com") ? "email" : null;
+  if (!ch) throw new Error(`시험: 예상 밖 주소 ${u}`);
+  if (ch === "telegram" && u.endsWith("/sendDocument")) return resp(200, { ok: true });
+  const next = plan[ch].length ? plan[ch].shift() : 200;
+  if (next === "network") throw new TypeError("fetch failed (가짜 네트워크 오류)");
+  const text = ch === "kakao" ? JSON.parse(new URLSearchParams(init.body).get("template_object")).text : JSON.parse(init.body).text;
+  if (next >= 200 && next < 300) sent.push({ ch, text, round });
+  return ch === "telegram" ? resp(next, { ok: next < 300, description: "가짜" }) : resp(next, next < 300 ? { id: "x" } : { msg: "가짜", message: "가짜" });
+};
+
+const bg = await import(pathToFileURL(path.join(EXT, process.env.RESEND_BG || "background.js")).href);
+const { deliver } = bg;
+
+const T0 = Date.parse("2026-11-28T00:00:00Z");
+const H = 3600e3;
+const realNow = Date.now;
+const item = (no) => ({ no, priceText: "5억", tradeName: "매매", complexNo: "2936", floor: "5/15", area: 84 });
+const target = (nos) => [{ name: "백송두산", total: 10, firstRun: false, events: nos.map((no) => ({ type: "new", item: item(no) })) }];
+const settingsFor = (chs) => ({
+  telegram: chs.includes("telegram") ? { botToken: "000:fake", chatId: "1" } : null,
+  kakao: chs.includes("kakao") ? { accessToken: "fake-kakao" } : null,
+  email: chs.includes("email") ? { apiKey: "re_fake", to: "test@example.invalid" } : null,
+  delivery: { deliverFile: false },
+});
+function reset() { store.clear(); sent.length = 0; for (const k of Object.keys(plan)) plan[k] = []; fail.get = fail.set = null; }
+async function run(label, { at, chs, nos, telegram = [], kakao = [], email = [], failGet = null, failSet = null }) {
+  round = label; plan.telegram = [...telegram]; plan.kakao = [...kakao]; plan.email = [...email]; fail.get = failGet; fail.set = failSet;
+  Date.now = () => at;
+  let threw = null;
+  try { await deliver({ settings: settingsFor(chs), perTarget: target(nos), table: [], result: "ok", errMsg: "", trigger: "schedule" }); }
+  catch (e) { threw = e.message; }
+  finally { Date.now = realNow; fail.get = fail.set = null; }
+  return threw;
+}
+const roundsWith = (no, ch) => sent.filter((s) => s.ch === ch && new RegExp(`[^0-9]${no}([^0-9]|$)`).test(s.text)).map((s) => s.round);
+const pendingNos = (ch) => (store.get("resendPending")?.[ch] || []).map((p) => p.e.item.no);
+const tgSentIn = (r) => sent.some((s) => s.round === r && s.ch === "telegram");
+const R1 = { label: "R1", at: T0, nos: ["111111"], telegram: [502] };
+
+test("정상: 1회차 502 → 2회차 함께 보내고 비움 → 3회차 다시 안 붙음", async () => {
+  reset();
+  const chs = ["telegram"];
+  await run("R1", { ...R1, chs });
+  await run("R2", { at: T0 + H, chs, nos: ["222222"] });
+  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
+  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
+});
+
+test("저장 일시 거절: 텔레그램 성공 뒤 첫 저장 1번 거절 → 다시 저장해 중복 없음", async () => {
+  reset();
+  const chs = ["telegram"];
+  await run("R1", { ...R1, chs });
+  let rejected = 0;
+  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failSet: (o) => "resendPending" in o && rejected++ === 0 });
+  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
+  assert.equal(threw, null);
+  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
+});
+
+test("저장 계속 거절(남는 한계): 다음 회차 1번 중복 — 예외 없이 끝나고 기록 시도", async () => {
+  reset();
+  const chs = ["telegram"];
+  await run("R1", { ...R1, chs });
+  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failSet: (o) => "resendPending" in o });
+  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
+  assert.equal(threw, null);
+  assert.deepEqual(roundsWith("111111", "telegram"), ["R2", "R3"]);
+  assert.ok((store.get("log") || []).some((l) => l.includes("저장하지 못했어요")));
+});
+
+test("후속 카카오 처리 예외: 텔레그램 성공은 되돌리지 않음, 카카오는 모호 → 모으지 않음", async () => {
+  reset();
+  const chs = ["telegram", "kakao"];
+  await run("R1", { ...R1, chs });
+  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failGet: (k) => k === "kakaoFailed" && tgSentIn("R2") });
+  assert.equal(threw, null);
+  assert.deepEqual(pendingNos("telegram"), []);
+  assert.deepEqual(pendingNos("kakao"), []);
+  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
+  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
+});
+
+test("후속 이메일 500 + 기록 실패: 텔레그램은 비우고, 이메일은 확실한 실패라 모음", async () => {
+  reset();
+  const chs = ["telegram", "email"];
+  await run("R1", { ...R1, chs });
+  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], email: [500], failSet: (o) => "log" in o && tgSentIn("R2") });
+  assert.equal(threw, null);
+  assert.deepEqual(pendingNos("telegram"), []);
+  assert.deepEqual(pendingNos("email"), ["222222"]);
+  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
+  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
+  assert.deepEqual(roundsWith("222222", "email"), ["R3"]);
+});
+
+test("모호한 결과: 텔레그램 네트워크 오류는 모으지 않음(재실행 금지)", async () => {
+  reset();
+  const chs = ["telegram"];
+  await run("R1", { label: "R1", at: T0, chs, nos: ["111111"], telegram: ["network"] });
+  assert.deepEqual(pendingNos("telegram"), []);
+  await run("R2", { at: T0 + H, chs, nos: ["222222"] });
+  assert.deepEqual(roundsWith("111111", "telegram"), []);
+});
+
+test("처음 실패 시각 유지: 같은 매물이 다시 나와 또 실패해도 24시간 뒤 버림", async () => {
+  reset();
+  const chs = ["telegram"];
+  await run("R1", { ...R1, chs });
+  await run("R2", { at: T0 + 20 * H, chs, nos: ["111111"], telegram: [502] });
+  assert.deepEqual((store.get("resendPending")?.telegram || []).map((p) => p.at), [new Date(T0).toISOString()]);
+  await run("R3", { at: T0 + 30 * H, chs, nos: ["444444"] });
+  assert.deepEqual(roundsWith("111111", "telegram"), []);
+});
```
