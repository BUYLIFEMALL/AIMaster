import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("문구 넣기 화면 연결 — 완료 카드 버튼, 편집 창, 글꼴 3개, 서버·AI 호출 없음", () => {
  const jobs = read("src/components/studio/JobsScreen.tsx");
  assert.match(jobs, /import \{ TextOverlayDialog \} from "\.\/TextOverlayDialog"/);
  // 버튼은 완성(done) 그림에만
  assert.match(jobs, /\{!!thumbKey\(memberId, scope, r\) && \(\s*<button[\s\S]{0,200}overlayOpener\.current = e\.currentTarget;[\s\S]{0,400}✍️ 문구 넣기/);
  assert.match(jobs, /useDismiss<HTMLElement>\(!!overlayRow, \(\) => setOverlayOpen\(null\)\)/);
  assert.match(jobs, /<TextOverlayDialog[\s\S]{0,200}load=\{overlayLoad\}[\s\S]{0,80}write=\{write\}/);

  const dialog = read("src/components/studio/TextOverlayDialog.tsx");
  assert.ok(!dialog.includes("fetch("), "편집 창은 서버를 부르지 않는다");
  assert.match(dialog, /role="dialog" aria-modal="true"/);
  assert.match(dialog, /document\.fonts\.load\(/);
  assert.match(dialog, /overlayFileName\(row, format\)/);
  assert.ok(dialog.includes("원본 그림은 바꾸지 않고 새 파일로 저장합니다"));

  const layout = read("src/app/layout.tsx");
  for (const f of ["gowun-dodum", "nanum-myeongjo", "nanum-pen-script"]) assert.ok(layout.includes(`@fontsource/${f}/400.css`), f);
  const pkg = JSON.parse(read("package.json"));
  for (const f of ["gowun-dodum", "nanum-myeongjo", "nanum-pen-script"]) assert.equal(pkg.dependencies[`@fontsource/${f}`], "5.3.0");
});

test("문구 넣기 화면 — 버튼과 저장 경로가 같은 신선도 판정을 쓴다(늦게 끝난 이전 그리기는 버림)", () => {
  const d = read("src/components/studio/TextOverlayDialog.tsx");
  assert.ok(!d.includes("setReady("), "따로 두는 저장 가능 상태가 없다");
  assert.match(d, /const ready = canSaveOverlay\(drawn, key, inputError, false\);/);
  assert.match(d, /if \(!c \|\| !canSaveOverlay\(drawn, key, inputError, busy\)\) return;/);
  assert.match(d, /disabled=\{!ready \|\| busy\}[\s\S]{0,80}PNG/);
  // 그리기를 시작할 때의 열쇠값으로 결과를 적고, 정리된(지난) 그리기는 캔버스·상태를 건드리지 않는다
  assert.match(d, /const drawKey = overlayKey\(text, sub, design\);/);
  assert.match(d, /if \(!live\) return null;[\s\S]{0,800}drawOverlay\(ctx/);
  assert.match(d, /setDrawn\(\{ key: drawKey, \.\.\.r \}\)/);
});

// 편집창 소스의 save 콜백 규칙을 그대로 따른 모형 — createMounted는 소스에서 떼어 실행
function loadMounted() {
  const src = read("src/components/studio/TextOverlayDialog.tsx");
  const a = src.indexOf("function createMounted() {");
  const b = src.indexOf("\n}\n", a);
  return new Function(`${src.slice(a, b + 2).replace("(x: boolean)", "(x)")}; return createMounted;`)();
}
function saveModel({ alive }) {
  const createMounted = loadMounted();
  const mounted = createMounted();
  mounted.set(true);
  const current = () => mounted.get() && alive();
  const log = { writes: 0, saved: 0, errors: 0, busyOff: 0 };
  let pendingBlob = null; // toBlob 콜백(나중에 불림)
  let pendingWrite = null;
  const save = () => {
    pendingBlob = (blob) => {
      if (!current()) return;
      if (!blob) return;
      log.writes++;
      pendingWrite = (ok) => {
        if (ok && current()) log.saved++;
        if (!ok && current()) log.errors++;
        if (mounted.get()) log.busyOff++;
      };
    };
  };
  return { mounted, save, blob: (b = {}) => pendingBlob?.(b), finish: (ok = true) => pendingWrite?.(ok), log };
}

test("늦은 편집 저장(Master msg_02619dab6aed) — 무효 뒤 toBlob 콜백은 쓰기 0, 이미 시작한 쓰기는 두고 늦은 결과 표시만 버림, 정상 1회", () => {
  // 정상: 같은 편집에서 명시 저장 → 쓰기 1·안내 1
  let key = "m1|s1|j1";
  const live = () => key === "m1|s1|j1";
  let x = saveModel({ alive: live });
  x.save();
  x.blob();
  x.finish(true);
  assert.deepEqual(x.log, { writes: 1, saved: 1, errors: 0, busyOff: 1 });
  // 콜백 전에 창 닫힘(그만두기·Esc) → 쓰기 0
  x = saveModel({ alive: () => true });
  x.save();
  x.mounted.set(false);
  x.blob();
  assert.equal(x.log.writes, 0);
  // 콜백 전에 회원·연결·작업이 바뀜 → 쓰기 0
  key = "m1|s1|j1";
  x = saveModel({ alive: live });
  x.save();
  key = "m1|s2|j1";
  x.blob();
  assert.equal(x.log.writes, 0, "연결 교체");
  key = "m1|s1|j1";
  x = saveModel({ alive: live });
  x.save();
  key = "m1|s1|j2";
  x.blob();
  assert.equal(x.log.writes, 0, "같은 접수의 새 작업");
  // 이미 적법하게 시작한 쓰기 → 되돌리지 않음(쓰기 1), 끝날 때 무효면 성공·실패 안내 0(다른 안내 덮기 0)
  key = "m1|s1|j1";
  x = saveModel({ alive: live });
  x.save();
  x.blob();
  key = "m2|s1|j1";
  x.finish(true);
  assert.deepEqual(x.log, { writes: 1, saved: 0, errors: 0, busyOff: 1 });
  key = "m1|s1|j1";
  x = saveModel({ alive: live });
  x.save();
  x.blob();
  x.mounted.set(false);
  x.finish(false);
  assert.deepEqual(x.log, { writes: 1, saved: 0, errors: 0, busyOff: 0 }, "닫힌 창에 상태 쓰기 0");
});

test("늦은 편집 저장 — 소스 계약: 쓰기 시작 직전·결과 직전 재확인, 화면이 넘기는 alive는 살아 있는 편집 열쇠와 비교", () => {
  const d = read("src/components/studio/TextOverlayDialog.tsx");
  assert.match(d, /alive = \(\) => true \}: Props\) \{\s*const \[mounted\] = useState\(createMounted\);\s*useEffect\(\(\) => \{\s*mounted\.set\(true\);\s*return \(\) => mounted\.set\(false\);\s*\}, \[mounted\]\);/);
  assert.match(d, /const current = \(\) => mounted\.get\(\) && alive\(\);/);
  assert.match(d, /\(blob\) => \{\s*\/\/[^\n]*\n\s*if \(!current\(\)\) return;\s*if \(!blob\)/, "toBlob 콜백 첫 줄에서 재확인");
  const at = d.indexOf("if (!current()) return;");
  assert.ok(at > 0 && d.indexOf("write(name, blob)") > at, "쓰기 시작보다 앞");
  assert.match(d, /\.then\(\(\) => \{\s*if \(current\(\)\) onSaved\(/);
  assert.match(d, /\.catch\(\(\) => \{\s*if \(current\(\)\) setError\(/);
  assert.match(d, /\.finally\(\(\) => \{\s*if \(mounted\.get\(\)\) setBusy\(false\);/);
  const j = read("src/components/studio/JobsScreen.tsx");
  assert.match(j, /const \[liveOverlay\] = useState\(\(\) => createHolder<string \| null>\(null\)\);\s*useEffect\(\(\) => liveOverlay\.set\(overlayRow && overlayOpen \? overlayOpen\.key : null\)\);/);
  assert.match(j, /alive=\{\(\(open\) => \(\) => editAlive\(open, liveOverlay\.get\(\), memberId, engine\)\)\(/, "부를 때마다 엔진에서 직접 대조");
  // 기존 보존: Esc 닫기·포커스 복귀 훅, 저장 안내 경로
  assert.match(j, /useDismiss<HTMLElement>\(!!overlayRow, \(\) => setOverlayOpen\(null\)\)/);
  assert.match(j, /onSaved=\{\(m\) => \{\s*setOverlayOpen\(null\);\s*setBananaSent\(false\);\s*setNotice\(m\);/);
});

// 화면 소스의 thumbKey·editAlive를 떼어 실행
function loadEditAlive() {
  const src = read("src/components/studio/JobsScreen.tsx");
  const a = src.indexOf("export const thumbKey = ");
  const key = src.slice(a, src.indexOf(";\n", a) + 1).replace("export ", "").replace(/\(member: string, scope: string \| null, r: Pick<Row, "phase" \| "jobId" \| "inScope">\)/, "(member, scope, r)");
  const c = src.indexOf("export function editAlive(");
  const body = src.slice(src.indexOf("{\n", src.indexOf("): boolean", c)), src.indexOf("\n}\n", c) + 2);
  return new Function(key + "\nfunction editAlive(open, live, member, eng) " + body + "\nreturn editAlive;")();
}

test("조회 전 연결 변경(Master msg_0c856fb8c9b8) — 3초 읽기 없이 연결만 바뀌어도 쓰기·안내 0, 유효하면 1, 이미 시작한 쓰기는 안내만 막음", () => {
  const editAlive = loadEditAlive();
  // 모의 엔진: 실제 연결 범위와 접수 소속을 바로 바꿀 수 있다(화면 목록은 아직 옛 값)
  const eng = { scope: "s1", mine: new Set(["a"]), scopeId() { return this.scope; }, inCurrentScope(id) { return this.mine.has(id); } };
  const open = { key: "m1|s1|j1", requestId: "a", jobId: "j1" };
  const live = "m1|s1|j1"; // 화면이 적어 둔 값 — 연결이 바뀐 뒤에도 다음 목록 읽기 전까지 그대로
  assert.equal(editAlive(open, live, "m1", eng), true, "유효");
  eng.scope = "s2"; // 연결만 바뀜(목록 읽기 전)
  assert.equal(editAlive(open, live, "m1", eng), false, "화면 값만으로 통과하지 않음");
  eng.scope = "s1";
  eng.mine.delete("a"); // 같은 연결 표시지만 이 접수가 지금 범위가 아님
  assert.equal(editAlive(open, live, "m1", eng), false);
  eng.mine.add("a");
  assert.equal(editAlive(open, live, "m2", eng), false, "회원 다름");
  assert.equal(editAlive(open, "m1|s1|j2", "m1", eng), false, "화면 편집 열쇠 다름");
  assert.equal(editAlive(null, live, "m1", eng), false);
  assert.equal(editAlive(open, live, "m1", null), false);

  // 저장 흐름 모형(편집창 save 규칙): toBlob 대기 중 연결만 바뀜 → 쓰기 0·안내 0 / 유효 → 1·1 / 시작 뒤 바뀜 → 쓰기 1·안내 0
  const run = (changeBeforeBlob, changeAfterStart) => {
    eng.scope = "s1";
    const log = { writes: 0, notices: 0 };
    const current = () => editAlive(open, live, "m1", eng);
    if (changeBeforeBlob) eng.scope = "s2";
    if (current()) {
      log.writes++;
      if (changeAfterStart) eng.scope = "s2";
      if (current()) log.notices++;
    }
    return log;
  };
  assert.deepEqual(run(true, false), { writes: 0, notices: 0 });
  assert.deepEqual(run(false, false), { writes: 1, notices: 1 });
  assert.deepEqual(run(false, true), { writes: 1, notices: 0 }, "이미 시작한 쓰기는 두고 안내만 막음");
});
