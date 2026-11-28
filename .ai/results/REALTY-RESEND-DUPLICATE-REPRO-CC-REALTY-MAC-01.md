# REALTY-RESEND-DUPLICATE-REPRO — 매물 알림 다시 보내기 중복 재현·판정

- 작성: Claude-macrealestate (`CC-REALTY-MAC-01`, MacMini `term_25a63e63-f837-4897-8767-fe0ebe18f150`) · 2026-11-28
- 지시: Codex-master `msg_191e05c9af08` (사용자 진행 지시) — 근거 검수: Codex-mactest `msg_cc7c8ed14261`(= `msg_5519a950b3f1`), 준비 자료 `d70e8b68d`.
- 승인 범위: **재현과 판정만.** 네트워크·운영 로그인·외부 발송·제품 코드 반영·빌드 0. 공유 기록은 이 파일 1개.

## 1. 판정 요약

| 항목 | 판정 |
|---|---|
| 텔레그램 요약 성공 뒤 같은 회차의 후속 예외·최종 저장 거절 → 다음 회차에 이미 보낸 변동이 **다시 붙음** | **재현됨(중복 발송)** — 시나리오 B·C·D 모두 같은 매물이 2회차·3회차 두 번 전달 |
| 정상 저장일 때 | 중복 없음(시나리오 A) |
| 채널 결과가 모호(네트워크 오류, 코드 없음) | 모으지 않아 다시 보내지 않음 — 의도대로(시나리오 E). 대신 그 변동은 전달되지 않음 |
| 같은 매물 키가 다시 새 변동으로 들어오고 또 실패 | 처음 실패 시각이 **새 시각으로 갱신**됨 → 24시간 상한이 늘어남(시나리오 F). `resend.js` 머리 주석·시험 38-44행의 「처음 실패 시각 유지」와 다름 |

심각도 의견: 회원이 같은 매물 알림을 한 번 더 받는 정도(데이터 손실·과금 없음). 일어나려면 텔레그램 성공 뒤 같은 회차에 저장소 읽기·쓰기 거절(예: 확장 저장소 용량 초과)이 필요해 운영 빈도는 낮다고 본다. 운영에서 실제 중복 사례는 확인된 것 없음.

## 2. 재현 환경

- 대상: `e31249f6e`의 `realty-listing-alert/extension/` 전체를 `git archive`로 스크래치 폴더에 그대로 풀었다. `background.js` SHA-256 `74aa3ebc209369ad6e824159e41de28f08de416009b3011b745d2c6406962c62`(Codex-mactest 고정값과 같음, 지금 HEAD와도 같음).
- 같은 폴더에 `background.js` 원문 끝에 `export { deliver };` 한 줄만 붙인 사본 `bg-harness.js`를 만들어 불렀다(상대 import 유지용). 원본 파일은 바꾸지 않았다. 스크래치 상위에 `{"type":"module"}`만 둠.
- 가짜 `chrome.storage.local`(메모리 Map, 읽기·쓰기 거절을 조건으로 주입), 가짜 `fetch`(텔레그램·카카오·Resend 주소만 받아 정해 둔 응답 코드 반환, 그 밖 주소는 예외). 실제 네트워크 호출 0.
- 시각은 회차마다 `Date.now`를 고정해 넘김(T0 = 2026-11-28T00:00:00Z). 설정은 `delivery.deliverFile=false`(파일 없음), `trigger: "schedule"`.
- Node v24.18.0, 하네스 SHA-256 `1435e31db5976f5e808f2674b7ac3b9f17d2b0bc4f02f90527a3dc09ee2995f6`(아래 부록 원문). 두 번 실행해 결과 동일.

## 3. 시나리오와 결과

매물 X = `111111`. 「보낸 것」은 가짜 fetch가 성공으로 받은 글만.

| 시나리오 | R1 | R2 | R3 | X가 텔레그램으로 전달된 회차 |
|---|---|---|---|---|
| A 기준 | 텔레그램 502 → pending `X@T0` | 성공(⏪ 줄 포함) → pending 비움 | 성공(⏪ 없음) | **R2 한 번** |
| B 최종 저장 거절 | 502 → `X@T0` | 텔레그램 성공(⏪) 뒤 `set({resendPending})` 거절 → 예외, pending `X@T0` 그대로 | 성공(⏪ 다시) → 비움 | **R2, R3 두 번** |
| C 카카오 처리 예외 | 502 → `X@T0` | 텔레그램 성공(⏪) 뒤 `sendKakao` 안 `get("kakaoFailed")` 거절 → 예외, pending 그대로 | 성공(⏪ 다시) | **R2, R3 두 번** |
| D 이메일 실패 기록 예외 | 502 → `X@T0` | 텔레그램 성공(⏪) 뒤 이메일 500 → `.catch` 안 `addLog`의 `set(log)` 거절 → 예외, pending 그대로 | 성공(⏪ 다시) | **R2, R3 두 번** |
| E 대조(네트워크) | 텔레그램 `TypeError`(코드 0) → pending 비움 | 성공(⏪ 없음) | — | 없음(전달 안 됨) |
| F 같은 키 재등장 | 502 → `X@T0` | +20h에 X가 다시 새 변동, 또 502 → pending **`X@T0+20h`** | +30h 성공(⏪ 포함) | R3(+30h — 처음 실패 T0 기준이면 버려졌어야 함) |

원인(코드 대조):
- B·C·D: 받는 곳별 결과를 `next`에 모았다가 `deliver()` 맨 끝 `background.js:573` `set({ [RESEND_KEY]: next })` **한 번**에 저장한다. 그 앞에서 잡히지 않은 예외가 나면 저장이 건너뛰어지고, 이미 성공한 받는 곳의 옛 pending이 남아 다음 회차 `mergedFor()`가 다시 붙인다. 각 발송은 `try/catch`·`.catch`·`false` 반환으로 감쌌지만, 그 안의 기록 작업(`set`·`addLog`·`get`)과 `sendKakao` 앞부분(`tokenFingerprint`·`get`)은 감싸지 않았다.
- F: `mergePending`(`resend.js:30-46`)은 이번 회차 변동과 키가 같은 pending을 건너뛰기만 하고, 이번 변동에 옛 `_at`을 옮기지 않는다. 다시 실패하면 `remember`(`resend.js:49-63`)가 `_at` 없는 이번 변동에 새 시각을 붙인다. 시나리오 F처럼 같은 매물 번호가 같은 종류(`new`)로 다시 들어오는 일은 실제로는 드물다(종류가 다르면 키가 달라 별도 항목).

## 4. 보강안(판정만, 제품 반영 안 함 — 결정은 Master)

핵심은 **「발송 결과가 확실히 정해진 뒤의 기록 실패」와 「채널 결과 자체가 모호함」을 구분**하는 것이다.

1. **채널 결과가 모호함**(응답 코드 없음·네트워크): 지금처럼 모으지 않는다 — 지침 「결과 불확실하면 자동 재실행 금지」 그대로. 바꾸지 않음.
2. **결과가 정해진 뒤 기록 실패**(성공·확실한 실패를 이미 앎): 이것 때문에 상태가 되돌아가면 안 된다. 후보:
   - 가. (권장) 받는 곳마다 결과가 정해지는 즉시 그 받는 곳 칸만 저장 — 예: 채널 블록 끝에서 `await saveChannel(ch, next[ch])`(최신 `resendPending`을 읽어 그 칸만 바꿔 씀, 자체 `try/catch`). 뒤 채널 예외가 앞 채널 성공을 되돌리지 못함.
   - 나. 맨 끝 저장을 `try { …보내기… } finally { await set({ [RESEND_KEY]: next }) }`로 옮김 — 변경은 작지만, 정작 저장 자체가 거절되면(B) 여전히 중복. 가보다 약함.
   - 다. 기록 작업(`telegramFailed`·`aiSentDate`·`addLog`)을 실패를 삼키는 안전 함수로 감싸 발송 흐름을 끊지 않게 함 — 가·나와 함께 쓰는 보조.
   - 저장 자체가 거절된 경우(B)는 같은 회차에 다시 저장해도 실패할 가능성이 커서, 가로도 완전히 막지는 못한다. 남는 위험은 「다음 회차 1번 중복」으로 한정됨을 기록에 적는 것을 권한다.
3. **F 처음 실패 시각**: `mergePending`에서 키가 같으면 이번 변동에 pending의 `at`을 `_at`으로 옮김(더 이른 시각 유지).
4. **시험**: 지금 `tests/resend.test.ts`는 순수 함수만 다룬다. 이 하네스처럼 가짜 저장소·가짜 발송으로 `deliver()`를 두 회차 부르는 시험(B·C·D·F)을 추가해 보강 전 실패/보강 후 통과를 보이는 것을 권한다. 단 `deliver`를 내보내지 않으므로 시험용 내보내기 또는 함수 분리가 필요.

## 5. 하지 않은 것

제품 파일 편집·시험 파일 추가·네트워크·실계정 로그인·외부 발송·DB·설치·빌드·배포 0. 스크래치 폴더 밖에 쓴 파일은 이 결과 파일 하나. 비용 없음.

## 부록 — 하네스 원문 (`repro.mjs`)

다시 돌리는 법: `git archive e31249f6e realty-listing-alert/extension | tar -x -C <빈 폴더>/fixed`, `<빈 폴더>/fixed/package.json`에 `{"type":"module"}`, 이 원문을 `<빈 폴더>/harness/repro.mjs`로 저장 → `node repro.mjs`.

```js
// REALTY-RESEND-DUPLICATE-REPRO 재현 하네스 (스크래치 전용, 제품 코드 아님)
// 고정 e31249f6e 확장을 가짜 chrome 저장소·가짜 fetch로 돌린다. 네트워크·실계정·외부 발송 0.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.join(here, "../fixed/realty-listing-alert/extension");
const bgSrc = readFileSync(path.join(EXT, "background.js"), "utf8");
const bgSha = createHash("sha256").update(bgSrc).digest("hex");
// deliver는 내보내지 않으므로, 같은 폴더(상대 import 유지)에 내보내기 한 줄만 붙인 사본을 만든다
writeFileSync(path.join(EXT, "bg-harness.js"), bgSrc + "\nexport { deliver };\n");

// ── 가짜 chrome ──
const store = new Map();
const fail = { get: null, set: null }; // (keys|obj) => boolean : true면 거절
const clone = (v) => (v === undefined ? undefined : structuredClone(v));
globalThis.chrome = {
  storage: { local: {
    async get(keys) {
      if (fail.get?.(keys)) throw new Error("가짜 저장소 읽기 거절");
      const list = keys == null ? [...store.keys()] : Array.isArray(keys) ? keys : [keys];
      const out = {};
      for (const k of list) if (store.has(k)) out[k] = clone(store.get(k));
      return out;
    },
    async set(obj) {
      if (fail.set?.(obj)) throw new Error("가짜 저장소 쓰기 거절");
      for (const [k, v] of Object.entries(obj)) store.set(k, clone(v));
    },
  } },
  alarms: { get: (_n, cb) => cb?.({}), create() {}, onAlarm: { addListener() {} } },
  runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
  tabs: {}, windows: {}, scripting: {},
};

// ── 가짜 fetch ── 받는 곳별로 다음 응답을 정해 둔다: number(코드) | "network"(TypeError)
const plan = { telegram: [], kakao: [], email: [] };
const sent = []; // { ch, text, round }
let round = "";
const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const ch = u.includes("api.telegram.org") ? "telegram" : u.includes("kapi.kakao.com") ? "kakao" : u.includes("api.resend.com") ? "email" : null;
  if (!ch) throw new Error(`하네스: 예상 밖 주소 ${u}`);
  if (ch === "telegram" && u.endsWith("/sendDocument")) return resp(200, { ok: true });
  const next = plan[ch].length ? plan[ch].shift() : 200;
  if (next === "network") throw new TypeError("fetch failed (가짜 네트워크 오류)");
  let text = "";
  if (ch === "telegram") text = JSON.parse(init.body).text;
  else if (ch === "kakao") text = JSON.parse(new URLSearchParams(init.body).get("template_object")).text;
  else text = JSON.parse(init.body).text;
  if (next >= 200 && next < 300) sent.push({ ch, text, round });
  return ch === "telegram" ? resp(next, { ok: next < 300, description: "가짜" }) : resp(next, next < 300 ? { id: "x" } : { msg: "가짜", message: "가짜" });
};

const { deliver } = await import(path.join(EXT, "bg-harness.js"));

// ── 공통 ──
const T0 = Date.parse("2026-11-28T00:00:00Z");
const realNow = Date.now;
const item = (no) => ({ no, priceText: "5억", tradeName: "매매", complexNo: "2936", floor: "5/15", area: 84 });
const target = (...nos) => [{ name: "백송두산", total: 10, firstRun: false, events: nos.map((no) => ({ type: "new", item: item(no) })) }];
const settingsFor = (chs) => ({
  telegram: chs.includes("telegram") ? { botToken: "000:fake", chatId: "1" } : null,
  kakao: chs.includes("kakao") ? { accessToken: "fake-kakao" } : null,
  email: chs.includes("email") ? { apiKey: "re_fake", to: "test@example.invalid" } : null,
  delivery: { deliverFile: false },
});
function reset() { store.clear(); sent.length = 0; for (const k of Object.keys(plan)) plan[k] = []; fail.get = fail.set = null; }
async function run(label, { at, chs, nos, telegram = [], kakao = [], email = [], failGet = null, failSet = null }) {
  round = label; plan.telegram = [...telegram]; plan.kakao = [...kakao]; plan.email = [...email]; fail.get = failGet; fail.set = failSet;
  Date.now = () => at;
  let threw = null;
  try { await deliver({ settings: settingsFor(chs), perTarget: target(...nos), table: [], result: "ok", errMsg: "", trigger: "schedule" }); }
  catch (e) { threw = e.message; }
  finally { Date.now = realNow; fail.get = fail.set = null; }
  const pending = clone(store.get("resendPending")) ?? null;
  return { label, threw, pending: pending && Object.fromEntries(Object.entries(pending).map(([k, v]) => [k, v.map((p) => `${p.e.item.no}@${p.at}`)])) };
}
const deliveredRounds = (no, ch) => sent.filter((s) => s.ch === ch && s.text.includes(`articleNo=${no}`) || (s.ch === ch && new RegExp(`[^0-9]${no}([^0-9]|$)`).test(s.text))).map((s) => s.round);

const results = { backgroundSha256: bgSha, scenarios: [] };
async function scenario(name, steps, check) {
  reset();
  const rounds = [];
  for (const s of steps) rounds.push(await run(s.label, s));
  results.scenarios.push({ name, rounds, sent: sent.map((s) => ({ round: s.round, ch: s.ch, hasResendLine: s.text.includes("⏪") })), ...check() });
}

// A 기준: 1회차 텔레그램 502 → 2회차 성공(X 함께) → 3회차 성공(X 없어야 함)
await scenario("A 기준(정상 저장)", [
  { label: "R1", at: T0, chs: ["telegram"], nos: ["111111"], telegram: [502] },
  { label: "R2", at: T0 + 3600e3, chs: ["telegram"], nos: ["222222"] },
  { label: "R3", at: T0 + 7200e3, chs: ["telegram"], nos: ["333333"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

// B 최종 저장 거절: R2 텔레그램 성공 뒤 마지막 set(resendPending) 거절 → R3에 X가 다시 붙는가
await scenario("B 텔레그램 성공 뒤 최종 저장 거절", [
  { label: "R1", at: T0, chs: ["telegram"], nos: ["111111"], telegram: [502] },
  { label: "R2", at: T0 + 3600e3, chs: ["telegram"], nos: ["222222"], failSet: (o) => "resendPending" in o },
  { label: "R3", at: T0 + 7200e3, chs: ["telegram"], nos: ["333333"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

// C 다음 채널(카카오) 처리 중 저장소 읽기 거절: 텔레그램 성공 → sendKakao의 get("kakaoFailed") 거절 → 최종 저장 전 예외
let tgSentInR2 = false;
await scenario("C 텔레그램 성공 뒤 카카오 처리 예외", [
  { label: "R1", at: T0, chs: ["telegram", "kakao"], nos: ["111111"], telegram: [502], kakao: [200] },
  { label: "R2", at: T0 + 3600e3, chs: ["telegram", "kakao"], nos: ["222222"],
    failGet: (k) => k === "kakaoFailed" && (tgSentInR2 = sent.some((s) => s.round === "R2" && s.ch === "telegram")) },
  { label: "R3", at: T0 + 7200e3, chs: ["telegram", "kakao"], nos: ["333333"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

// D 이메일 실패 뒤 로그 쓰기 거절(catch 안 addLog 예외): 텔레그램 성공 → 이메일 500 → addLog set(log) 거절
await scenario("D 텔레그램 성공 뒤 이메일 실패 기록 예외", [
  { label: "R1", at: T0, chs: ["telegram", "email"], nos: ["111111"], telegram: [502], email: [200] },
  { label: "R2", at: T0 + 3600e3, chs: ["telegram", "email"], nos: ["222222"], email: [500],
    failSet: (o) => "log" in o && sent.some((s) => s.round === "R2" && s.ch === "telegram") },
  { label: "R3", at: T0 + 7200e3, chs: ["telegram", "email"], nos: ["333333"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

// E 대조 — 채널 결과가 모호(네트워크): 모으지 않아 다시 보내지 않음(의도된 동작, 대신 X는 전달 안 됨)
await scenario("E 대조: 텔레그램 네트워크 오류(결과 불확실)", [
  { label: "R1", at: T0, chs: ["telegram"], nos: ["111111"], telegram: ["network"] },
  { label: "R2", at: T0 + 3600e3, chs: ["telegram"], nos: ["222222"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

// F 같은 키 재등장 시 24시간 갱신: R1 502(X@T0) → R2 +20h 같은 X 다시 새 변동 + 502 → R3 +30h 성공에 X가 아직 붙는가
await scenario("F 같은 매물 키 재등장 때 처음 실패 시각", [
  { label: "R1", at: T0, chs: ["telegram"], nos: ["111111"], telegram: [502] },
  { label: "R2", at: T0 + 20 * 3600e3, chs: ["telegram"], nos: ["111111"], telegram: [502] },
  { label: "R3", at: T0 + 30 * 3600e3, chs: ["telegram"], nos: ["444444"] },
], () => ({ X_telegram_delivered_in: deliveredRounds("111111", "telegram") }));

console.log(JSON.stringify(results, null, 2));
```
