// 작업 대기열 — 원본 기능을 옮김(2026-11-03). 생성·커버를 쌓아 두면 한 번에 하나씩 차례로 만든다.
// 상태: queued(대기) → running(진행) → done(완료) | failed(실패) | cancelled(취소) | interrupted(엔진이 꺼져 중단).
// 엔진을 다시 켜면 진행 중이던 작업은 interrupted가 되고, 회원이 [다시 하기]를 누르면 같은 내용으로 다시 대기열에 들어간다.
// 대기 중이던 작업은 그대로 남아 엔진이 준비되면 이어서 만든다. 탭을 닫아도 엔진이 계속 만든다.
// 저장: 데이터 폴더 queue.json. 끝난 작업은 최근 100개만 남긴다.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const STATUS_LABEL = { queued: "대기 중", running: "만드는 중", done: "완료", failed: "실패", cancelled: "취소됨", interrupted: "중단됨" };
const FINISHED = new Set(["done", "failed", "cancelled", "interrupted"]);
export const KEEP_FINISHED = 100;
export const KEEP_DAYS = 30;
export const MAX_QUEUED = 50;
export const SAVE_RETRY_MS = [5000, 30000, 60000]; // 0.9.0: 실행 중 저장 실패 뒤 다시 시도 간격(계속 실패하면 마지막 간격으로 고정)
export const REMOVED_KEEP = 200; // 0.9.0: 범위별로 남기는 정리·삭제된 접수 번호 수

/** 화면에 보낼 모양 — 생성 요청 원문(task)과 원곡 파일 경로는 빼고 기록용 정보만 */
export function publicJob(j) {
  const { task: _task, fields: _fields, source: _source, ...rest } = j;
  return rest;
}

/** 같은 범위·같은 접수 ID인데 요청 내용이 다를 때(IMG-P1 PR-A) — 연결 문이 409로 답한다 */
export class QueueConflictError extends Error {
  constructor() {
    super("같은 접수 번호로 다른 내용을 보냈습니다. 새 접수 번호로 다시 보내 주세요.");
    this.status = 409;
  }
}
/** 대기열 파일이 깨져 이 대기열을 닫았을 때(failClosed) */
export class QueueClosedError extends Error {
  constructor(reason) {
    super(`작업 기록 파일을 읽지 못해 이 작업 목록을 멈췄습니다(${reason}). 파일은 그대로 두었습니다.`);
    this.status = 503;
  }
}

/**
 * 두 대기열을 합쳐 한 번에 한 작업만(IMG-P1 PR-A) — 상대 대기열이 만드는 중이 아니고, 이 작업이 상대 맨 앞 대기 작업보다
 * 먼저 접수됐을 때만 차례다(접수 시각 순). canRun 안에서 부르고, 각 대기열의 onFinished에서 상대 pump()를 다시 부른다.
 * pump는 「확인 → running 표시」 사이에 await가 없어 두 대기열이 동시에 시작하지 않는다.
 */
export function sharedTurn(job, other) {
  return !other.running() && Date.parse(job.createdAt) <= other.headQueuedAt();
}

/**
 * @param {{ file: string, run: (job: object, signal: AbortSignal, stage: (s: string) => void) => Promise<object>,
 *           canRun?: (job: object) => boolean, onFinished?: (job: object) => Promise<void> | void, log?: (e: unknown) => void,
 *           failClosed?: boolean }} opts
 * failClosed(IMG-P1 PR-A, 새 그림 사이트 범위 전용): 파일이 있는데 읽지 못하면 원본을 덮어쓰지 않고 이 대기열을 닫는다
 * (목록·넣기·실행 모두 거절). 없으면 빈 대기열. 기존 queue.json은 이 옵션 없이 예전 동작 그대로.
 * validate(failClosed와 함께): 저장돼 있던 작업 항목이 이 대기열의 저장 형식에 맞는지 — 하나라도 false면 닫는다.
 * scopeRecords(엔진 0.9.0, 새 그림 사이트 범위 전용): 같은 파일에 범위별 「정리·삭제된 접수 번호」(removed, 최근 200개)와
 * 「일시정지한 범위」(paused)를 함께 저장한다. 기존 queue.json은 이 옵션 없이 예전 모양 그대로.
 * writeFileImpl·renameImpl: 시험에서 저장 하나하나를 골라 실패시키려고 바꿔 끼우는 칸(기본은 실제 fs 함수, createScopedTokens와 같은 방식).
 */
export function createQueue({ file, run, canRun = () => true, onFinished = () => {}, onDrop = () => {}, log = () => {}, now = Date.now, failClosed = false, onQueuedCancel = () => {}, validate = () => true, scopeRecords = false, writeFileImpl = writeFile, renameImpl = rename, retryDelays = SAVE_RETRY_MS }) {
  let jobs = [];
  const adding = new Map(); // 0.9.0: 넣은 뒤 아직 저장 중인 작업 → 저장 결과(true/false) 약속. 같은 접수 번호 재요청이 기다린다
  // 0.9.0(Master msg_68b71096e4a6): 아직 저장이 확정되지 않은 새 작업. 어떤 저장도 이 작업들을 파일에 쓰지 않는다(자기 저장만 예외) —
  // 겹친 두 접수에서 A의 저장이 B까지 써 두면, B의 저장만 실패해 메모리에서 되돌려도 파일에 남아 다시 켤 때 되살아났다
  const pending = new Set();
  let removed = []; // [{ site, scope, clientRequestId, at, reason: "deleted"|"pruned" }] — 작업 내용·설명문은 남기지 않는다
  let paused = []; // [{ site, scope }] — 그 범위의 대기 작업은 꺼내지 않는다(만드는 중인 작업은 끝까지)
  let working = false;
  let executing = false; // 실행 함수가 도는 중(취소로 표시 상태가 바뀌어도 실제로 끝날 때까지 true)
  let controller = null;
  let broken = "";

  // 저장은 한 번에 하나씩 — 넣기와 처리가 같은 임시 파일에 동시에 쓰면 윈도우에서 이름 바꾸기가 부딪혀 실패했다(2026-11-04 시험에서 가끔 재현)
  let saving = Promise.resolve();
  /** 멈춤 목록에 한 범위의 멈춤·재개를 얹은 새 목록(같은 값이면 그대로) */
  const withPause = (list, { site, scope, on }) => {
    const rest = list.filter((p) => !(p.site === site && p.scope === scope));
    return on ? [...rest, { site, scope }] : rest;
  };
  /**
   * 저장 하나 — 확정된 상태 + 이번 후보만 쓴다(0.9.0, Master msg_68b71096e4a6·msg_4b48db321e26).
   * c.job: 이번에 확정할 새 작업 하나(그 밖의 확정 전 작업은 쓰지 않음). c.pause: 이번에 확정할 멈춤 변경(확정된 멈춤 목록 위에 얹음).
   * 쓴 멈춤 목록을 돌려준다 — 부르는 쪽이 성공 처리에서 그 값으로 확정한다(다음 저장보다 먼저).
   */
  const saveNow = async (c = {}) => {
    if (broken) return paused; // 닫힌 대기열은 깨진 원본을 덮어쓰지 않는다
    await mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    const rows = jobs
      .filter((j) => !pending.has(j) || j === c.job) // 확정된 작업 + 이번에 확정할 작업 하나만
      .map((j) => (starting && j === starting.job && c.start !== j ? starting.prev : j)); // 확정 전 시작은 시작 전 모습으로
    const pausedOut = c.pause ? withPause(paused, c.pause) : paused; // 확정된 멈춤 + 이번 변경 하나만
    await writeFileImpl(tmp, JSON.stringify(scopeRecords ? { jobs: rows, removed, paused: pausedOut } : { jobs: rows }, null, 2));
    await renameImpl(tmp, file);
    dirty = false; // 어떤 저장이든 성공하면 밀린 완료 기록도 함께 파일에 들어갔다
    retryStep = 0;
    return pausedOut;
  };
  const save = (c) => (saving = saving.catch(() => {}).then(() => saveNow(c)));
  const assertOpen = () => {
    if (broken) throw new QueueClosedError(broken);
  };
  /** 저장돼 있던 작업 항목이 쓸 수 있는 모양인지(failClosed 대기열을 읽을 때) — 번호·종류·상태·접수 시각, 끝난 시각이 있으면 그것도 */
  const validJob = (j) =>
    !!j &&
    typeof j === "object" &&
    !Array.isArray(j) &&
    typeof j.id === "string" &&
    !!j.id &&
    typeof j.kind === "string" &&
    typeof j.status === "string" &&
    Object.hasOwn(STATUS_LABEL, j.status) &&
    typeof j.createdAt === "string" &&
    Number.isFinite(Date.parse(j.createdAt)) &&
    (j.finishedAt === undefined || (typeof j.finishedAt === "string" && Number.isFinite(Date.parse(j.finishedAt))));

  const sameScope = (a, site, scope) => a.site === site && a.scope === scope;
  /** 그 범위가 일시정지돼 있는가 */
  const isPaused = (site, scope) => !!site && paused.some((p) => sameScope(p, site, scope));
  /** 지금 꺼낼 수 있는 대기 작업인가 — 일시정지한 범위의 작업은 차례에서도 빠진다(상대 대기열을 막지 않게) */
  /** 저장을 마친 작업인가 — 넣은 뒤 저장 중인 작업은 목록·조회·한 건 찾기·실행 차례 어디에도 보이지 않는다(0.9.0, Master msg_3e23449d17e6) */
  const visible = (j) => !pending.has(j);
  const takeable = (j) => j.status === "queued" && visible(j) && !isPaused(j.site, j.scope);
  /** 정리·삭제한 접수 번호 기록(범위별 최근 REMOVED_KEEP개) */
  const remember = (j, reason) => {
    if (!scopeRecords || !j?.clientRequestId || !j.site) return;
    const key = (r) => sameScope(r, j.site, j.scope) && r.clientRequestId === j.clientRequestId;
    removed = removed.filter((r) => !key(r));
    removed.push({ site: j.site, scope: j.scope, clientRequestId: j.clientRequestId, at: new Date(now()).toISOString(), reason });
    const mine = removed.filter((r) => sameScope(r, j.site, j.scope));
    if (mine.length > REMOVED_KEEP) {
      const cut = new Set(mine.slice(0, mine.length - REMOVED_KEEP));
      removed = removed.filter((r) => !cut.has(r));
    }
  };
  const validRemoved = (r) =>
    !!r && typeof r === "object" && typeof r.site === "string" && typeof r.scope === "string" && typeof r.clientRequestId === "string" && typeof r.at === "string" && Number.isFinite(Date.parse(r.at)) && (r.reason === "deleted" || r.reason === "pruned");
  const validPaused = (p) => !!p && typeof p === "object" && typeof p.site === "string" && !!p.site && typeof p.scope === "string" && !!p.scope;

  const saveFailed = () => Object.assign(new Error("작업을 저장하지 못해 넣지 않았습니다. 엔진 창을 확인해 주세요."), { status: 500, stage: "save" });

  // 끝난 작업은 100개까지, 그리고 끝난 지 30일 지난 기록은 지운다(0.6.9, 원본 boks-music `store.mjs pruneJobs` 규칙, MIT).
  // 사이트에 아직 기록하지 않은 완성 작업은 남긴다. 지운 작업의 원곡 사본은 onDrop으로 부르는 쪽이 지운다.
  const trim = (now = Date.now()) => {
    const old = (j) => FINISHED.has(j.status) && !(j.status === "done" && !j.recorded) && now - Date.parse(j.finishedAt ?? j.createdAt ?? "") > KEEP_DAYS * 864e5;
    const finished = jobs.filter((j) => FINISHED.has(j.status));
    const drop = new Set([...finished.slice(0, Math.max(0, finished.length - KEEP_FINISHED)), ...jobs.filter(old)].map((j) => j.id));
    if (!drop.size) return;
    for (const j of jobs) {
      if (!drop.has(j.id)) continue;
      remember(j, "pruned");
      Promise.resolve(onDrop(j)).catch(() => {});
    }
    jobs = jobs.filter((j) => !drop.has(j.id));
  };

  // 0.9.0(Master msg_4a76545c1d7f): 멈춤·재개 요청은 들어온 순서대로 하나씩 — 앞 요청이 확정·실패로 끝난 뒤에 다음 요청이 상태를 본다.
  // (같은 범위 멈춤 저장이 도는 동안 재개가 확정 전 상태만 보고 바로 성공을 돌려주면, 뒤늦게 멈춤이 확정돼 마지막 요청과 반대가 됐다)
  let pauseTurn = Promise.resolve();
  // 0.9.0(Master msg_2b9a1ce2a010, 분석 894b01885): 실행 중 저장 실패 복구 — 거부를 밖으로 내지 않고(엔진이 꺼지지 않게)
  // 시작 저장 실패는 시작 안 한 것으로 되돌리고, 완료 저장 실패는 결과는 그대로 둔 채 저장만 다시 시도한다. 타이머는 한 번에 하나.
  let dirty = false; // 메모리의 완료 기록이 아직 파일에 없음
  let retryStep = 0;
  let retryTimer = null;
  let yielding = false;
  let starting = null; // { job, prev } — 시작 저장이 아직 확정되지 않은 작업과 그 직전 모습 // 시작 저장이 실패해 다시 시도를 기다리는 동안은 상대 대기열에 차례를 양보한다(맨 앞 자리를 붙잡고 있지 않게)
  const scheduleRetry = () => {
    if (retryTimer) return; // 타이머 겹침 없음
    const ms = retryDelays[Math.min(retryStep, retryDelays.length - 1)];
    retryStep += 1;
    retryTimer = setTimeout(async () => {
      retryTimer = null;
      if (dirty) {
        try {
          await save();
        } catch (e) {
          log(e);
          scheduleRetry();
          return; // 양보 중이었다면 그대로(다음 타이머까지 시작하지 않음)
        }
      }
      yielding = false; // 다시 시도 — 이제 다시 차례를 본다
      void q.pump();
    }, ms);
    retryTimer.unref?.(); // 이 타이머 때문에 엔진이 꺼지지 못하는 일 없게
  };
  /** setPaused의 한 차례 — 앞선 멈춤·재개가 모두 끝난 뒤 확정된 상태로 판단한다 */
  const applyPause = async (site, scope, on) => {
    assertOpen();
    if (isPaused(site, scope) === !!on) return !!on;
    // 저장이 성공해야 확정한다 — 그 전에는 목록·차례·다른 저장 어디에도 바뀐 멈춤이 보이지 않는다.
    // 확정은 저장 약속에 가장 먼저 걸린 처리라 뒤따르는 다음 저장(두 틱 뒤 시작)보다 먼저 끝난다
    const committed = save({ pause: { site, scope, on: !!on } }).then(
      (out) => ((paused = out), true),
      (e) => (log(e), false)
    );
    if (!(await committed)) throw Object.assign(new Error("멈춤 상태를 저장하지 못했습니다. 엔진 창을 확인해 주세요."), { status: 500 });
    try {
      onQueuedCancel({ site, scope });
    } catch (e) {
      log(e);
    }
    if (!on) void q.pump();
    return !!on;
  };

  const q = {
    /** 저장된 대기열 읽기 — 진행 중이던 작업은 엔진이 꺼져 끊긴 것이므로 「중단됨」 */
    async load() {
      let text = null;
      try {
        text = await readFile(file, "utf8");
      } catch (e) {
        // 파일이 없으면 빈 대기열. 그 밖의 읽기 실패는 failClosed일 때 닫는다
        if (failClosed && e?.code !== "ENOENT") broken = "읽기 실패";
      }
      try {
        const data = text == null ? { jobs: [] } : JSON.parse(text);
        if (!Array.isArray(data?.jobs)) throw new Error("jobs 없음");
        jobs = data.jobs;
        if (scopeRecords) {
          // 0.8.x가 남긴 파일에는 두 칸이 없다 — 빈 기록으로 시작. 있는데 모양이 틀리면 아래에서 닫는다
          removed = data.removed ?? [];
          paused = data.paused ?? [];
          if (!Array.isArray(removed) || !Array.isArray(paused) || !removed.every(validRemoved) || !paused.every(validPaused)) throw new Error("기록 칸이 올바르지 않음");
        }
      } catch {
        jobs = [];
        removed = [];
        paused = [];
        if (failClosed) broken = broken || "내용이 올바르지 않음";
      }
      // 새 그림 사이트 범위(failClosed): 배열 안 항목까지 본다 — 항목이 깨졌는데 그대로 쓰면 아래 정리에서 예외가 나
      // 엔진 기동(최상위 await)까지 막을 수 있다. 하나라도 올바르지 않으면 이 대기열만 닫고 파일은 그대로 둔다.
      if (failClosed && !broken) {
        let ok = false;
        try {
          ok = jobs.every((j) => validJob(j) && validate(j) === true);
        } catch {
          ok = false; // 검증하다 난 예외도 손상으로 본다
        }
        if (!ok) {
          jobs = [];
          broken = "작업 항목이 올바르지 않음";
        }
      }
      if (broken) {
        log(new QueueClosedError(broken));
        return;
      }
      for (const j of jobs) {
        if (j.status === "running") Object.assign(j, { status: "interrupted", stage: STATUS_LABEL.interrupted, finishedAt: new Date().toISOString() });
      }
      trim(now()); // 엔진을 켤 때 30일 지난 기록 정리
      // 새 그림 사이트 범위(failClosed): 파일이 없고 작업도 없으면 만들지 않는다 — 그 사이트를 쓰지 않는 PC에 빈 파일을 남기지 않게.
      // 기존 queue.json은 예전처럼 켤 때마다 저장한다.
      if (failClosed && text == null && !jobs.length) return;
      await save();
    },

    /** 이 대기열이 닫혔으면 그 이유(failClosed), 아니면 "" */
    get broken() {
      return broken;
    },

    /** 목록 — keep을 주면 그 조건에 맞는 작업만(새 그림 사이트 범위 거르기). 닫힌 대기열은 빈 목록 */
    list(keep) {
      if (broken) return [];
      const shown = jobs.filter(visible);
      return (keep ? shown.filter(keep) : shown).map(publicJob);
    },

    get(id) {
      if (broken) return null;
      return jobs.find((j) => j.id === id && visible(j)) ?? null;
    },

    /**
     * 만드는 중인 작업이 있는지(두 대기열을 합쳐 한 번에 하나만 돌릴 때 상대가 본다).
     * 표시 상태만 보지 않는다 — 만드는 중에 취소하면 상태는 바로 「취소됨」이 되지만 실행 함수는 아직 끝나지 않았을 수 있다.
     * 실행 함수와 끝난 뒤 정리(저장)까지 마쳐야 false가 된다(executing).
     */
    running() {
      return executing || jobs.some((j) => j.status === "running");
    },

    /** 맨 앞 대기 작업의 접수 시각(ms), 없으면 Infinity — 두 대기열의 차례(접수 시각 순) */
    headQueuedAt() {
      if (broken || yielding) return Infinity;
      const j = jobs.find(takeable);
      return j ? Date.parse(j.createdAt) : Infinity;
    },

    /** 작업 하나 넣기. request: { kind, title, track, task?(JSON 본문) | fields?+source?(커버·부분 수정) } */
    // IMG-P1 PR-A(새 그림 사이트만): site·scope·clientRequestId·digest가 오면 작업에 적고, 같은 site·scope·접수 ID가
    // 기록에 남아 있으면 새로 넣지 않는다 — 내용 요약(digest)이 같으면 그 작업을, 다르면 QueueConflictError(409).
    // 확인부터 jobs.push까지 await가 없어 동시에 여러 번 와도 작업은 하나만 생긴다.
    async add(request) {
      assertOpen();
      if (request.clientRequestId) {
        const same = jobs.find((j) => j.clientRequestId === request.clientRequestId && j.site === request.site && j.scope === request.scope);
        if (same) {
          if (same.digest !== request.digest) throw new QueueConflictError();
          // 첫 요청의 저장이 아직 끝나지 않았으면 기다린다 — 그 저장이 실패해 되돌려지면 이 요청도 「넣지 않음」(Mac CX-QA-01 msg_471c86a237df)
          if (adding.has(same) && !(await adding.get(same))) throw saveFailed();
          return publicJob(same);
        }
      }
      if (jobs.filter((j) => j.status === "queued" || j.status === "running").length >= MAX_QUEUED) {
        throw new Error(`대기열에는 ${MAX_QUEUED}개까지 넣을 수 있습니다. 앞의 작업이 끝난 뒤 넣어 주세요.`);
      }
      const job = {
        id: randomUUID(),
        kind: request.kind,
        // 엔진 이름은 연결 문이 확인한 것만 온다(0.4.0: 추가 엔진). 분류는 엔진이 정한 값, 없으면 YuE2만 비상업용
        engine: typeof request.engine === "string" && request.engine ? request.engine : "acestep",
        license: request.license === "noncommercial" || request.engine === "yue2" ? "noncommercial" : "commercial",
        title: request.title,
        track: request.track,
        ...(request.task ? { task: request.task } : {}),
        ...(request.fields ? { fields: request.fields } : {}),
        ...(request.source ? { source: request.source } : {}),
        ...(request.site ? { site: request.site, scope: request.scope } : {}),
        ...(request.clientRequestId ? { clientRequestId: request.clientRequestId, digest: request.digest } : {}),
        status: "queued",
        stage: STATUS_LABEL.queued,
        createdAt: new Date().toISOString(),
        recorded: false,
      };
      jobs.push(job);
      pending.add(job);
      // 저장하지 못했으면 넣지 않은 것으로 되돌린다(0.9.0) — 웹이 「접수됨」으로 오해하고 같은 작업을 다시 넣지 않게.
      // 되돌리기까지 끝난 뒤에 결과를 알리는 약속 하나를 두고, 같은 접수 번호로 겹쳐 온 요청도 이것을 기다린다
      // 이 처리는 저장 약속에 가장 먼저 걸려, 뒤따르는 다음 저장보다 먼저 확정·되돌리기가 끝난다(다음 저장은 두 틱 뒤 시작)
      const saved = save({ job }).then(
        () => (pending.delete(job), true),
        (e) => {
          pending.delete(job);
          jobs = jobs.filter((j) => j !== job);
          log(e);
          return false;
        }
      );
      adding.set(job, saved);
      const ok = await saved;
      adding.delete(job);
      if (!ok) throw saveFailed();
      void q.pump();
      return publicJob(job);
    },

    /**
     * 접수 번호 한 건 찾기(0.9.0, scopeRecords) — { job } | { removed: { at, reason } } | null.
     * 같은 출처·범위만 본다(남의 범위 번호는 null).
     */
    findByRequest(site, scope, clientRequestId) {
      if (broken || !site) return null;
      const job = jobs.find((j) => j.clientRequestId === clientRequestId && sameScope(j, site, scope));
      if (job) return visible(job) ? { job: publicJob(job) } : null; // 저장 중이면 아직 접수 전(예전 삭제 기록도 보이지 않음)
      const r = removed.find((x) => x.clientRequestId === clientRequestId && sameScope(x, site, scope));
      return r ? { removed: { at: r.at, reason: r.reason } } : null;
    },

    /** 그 범위가 일시정지돼 있는가(0.9.0) */
    isPaused(site, scope) {
      return !broken && isPaused(site, scope);
    },

    /**
     * 범위 일시정지·재개(0.9.0) — 대기 중인 작업만 멈춘다(만드는 중인 작업은 끝까지). 파일에 저장해 엔진을 다시 켜도 유지한다.
     * 저장하지 못하면 예전 상태로 되돌리고 500. 맨 앞 대기 작업이 바뀌므로 상대 대기열에도 알린다.
     */
    async setPaused(site, scope, on) {
      assertOpen();
      if (!site || !scope) throw Object.assign(new Error("범위가 올바르지 않습니다."), { status: 400 });
      const turn = pauseTurn.then(() => applyPause(site, scope, !!on));
      pauseTurn = turn.catch(() => {}); // 앞 요청이 실패해도 다음 요청은 그 뒤 확정된 상태에서 판단한다
      return turn;
    },

    /** 대기 중이면 바로 빼고, 만드는 중이면 기다리기를 멈춘다(음악 엔진 안에서는 그 곡이 끝까지 만들어질 수 있음). */
    async cancel(id) {
      const job = q.get(id);
      if (!job || !(job.status === "queued" || job.status === "running")) return false;
      const wasQueued = job.status === "queued";
      if (job.status === "running") controller?.abort();
      Object.assign(job, { status: "cancelled", stage: STATUS_LABEL.cancelled, finishedAt: new Date().toISOString() });
      await save();
      // 대기 중이던 작업을 빼면 맨 앞 대기 작업이 바뀐다 — 두 대기열을 합쳐 돌릴 때 상대가 차례를 다시 보게 알린다(IMG-P1 PR-A)
      if (wasQueued) {
        try {
          onQueuedCancel(job);
        } catch (e) {
          log(e);
        }
      }
      return true;
    },

    /** 중단·실패한 작업을 같은 내용으로 다시 대기열에(곡 번호는 새로 — 엔진 파일 이름이 겹치지 않게) */
    async rerun(id, newTrackId) {
      const prev = q.get(id);
      if (!prev || !(prev.status === "interrupted" || prev.status === "failed")) throw new Error("다시 할 수 있는 작업이 아닙니다.");
      // 마스터링은 원곡을 보관함에서 다시 읽으므로 따로 둔 원곡 사본이 없어도 다시 할 수 있다(0.6.9)
      if (prev.kind !== "text2music" && prev.kind !== "master" && prev.kind !== "stems" && prev.kind !== "align" && prev.kind !== "art" && !prev.source) throw new Error("원곡 파일이 남아 있지 않아 다시 할 수 없습니다. 가져온 음악 화면에서 다시 올려 주세요.");
      jobs = jobs.filter((j) => j !== prev);
      const job = { ...prev, id: randomUUID(), track: { ...prev.track, id: newTrackId }, status: "queued", stage: STATUS_LABEL.queued, createdAt: new Date().toISOString(), recorded: false };
      for (const k of ["startedAt", "finishedAt", "error", "result"]) delete job[k];
      jobs.push(job);
      await save();
      void q.pump();
      return publicJob(job);
    },

    /** 끝난 작업을 목록에서 지운다(만든 음원은 보관함에 그대로) */
    async dismiss(id) {
      const job = q.get(id);
      if (!job || !FINISHED.has(job.status)) return false;
      jobs = jobs.filter((j) => j !== job);
      remember(job, "deleted");
      await save();
      return true;
    },

    /** 사이트가 「모든 음악」 기록을 남겼음 */
    async markRecorded(id) {
      const job = q.get(id);
      if (!job || job.status !== "done") return false;
      job.recorded = true;
      await save();
      return true;
    },

    /** 대기 중인 작업을 차례로 처리한다. 음악 엔진이 준비되지 않았으면 기다린다(준비되면 다시 부른다). */
    async pump() {
      if (working || broken || yielding) return; // 시작 저장 재시도를 기다리는 동안은 어떤 계기로도 시작하지 않는다(타이머만 푼다)
      working = true;
      try {
        // 차례는 넣은 순서 그대로 — 맨 앞 작업을 지금 만들 수 없으면(예: 음악 엔진 준비 중) 기다린다
        for (let job; (job = jobs.find(takeable)) && canRun(job); ) {
          controller = new AbortController();
          executing = true; // 「확인 → 표시」 사이에 await 없음. 실행 함수가 끝나고 정리를 마칠 때까지 유지한다
          starting = { job, prev: { ...job } };
          Object.assign(job, { status: "running", stage: "작업 준비 중", startedAt: new Date().toISOString() });
          // 확정·해제는 저장 약속에 가장 먼저 걸린 처리 — 뒤따르는 다음 저장보다 먼저 starting을 푼다
          const startSaved = save({ start: job }).then(
            () => ((starting = null), null),
            (e) => ((starting = null), e)
          );
          const startError = await startSaved;
          if (startError) {
            const e = startError;
            // 시작 저장 실패 — 실행 함수는 부르지 않았다. 대기로 되돌리고(그사이 회원이 취소했으면 취소 그대로) 실행 표지를 푼다.
            // 이 대기열은 잠시 뒤 다시 시도하고, 상대 대기열에는 차례를 다시 보라고 알린다(이 작업 때문에 멈춰 있지 않게)
            if (job.status === "running") {
              Object.assign(job, { status: "queued", stage: STATUS_LABEL.queued });
              delete job.startedAt;
            }
            controller = null;
            executing = false;
            yielding = true;
            log(e);
            scheduleRetry();
            try {
              onQueuedCancel(job);
            } catch (x) {
              log(x);
            }
            break;
          }
          try {
            const result = await run(job, controller.signal, (s) => {
              if (job.status === "running") job.stage = s;
            });
            if (job.status === "running") Object.assign(job, { status: "done", stage: STATUS_LABEL.done, result, finishedAt: new Date().toISOString() });
          } catch (err) {
            if (job.status === "running") {
              const aborted = controller.signal.aborted;
              Object.assign(job, {
                status: aborted ? "cancelled" : "failed",
                stage: aborted ? STATUS_LABEL.cancelled : STATUS_LABEL.failed,
                ...(aborted ? {} : { error: err instanceof Error ? err.message : String(err) }),
                finishedAt: new Date().toISOString(),
              });
            }
            if (!controller.signal.aborted) log(err);
          } finally {
            controller = null;
          }
          trim(now());
          try {
            await save();
          } catch (e) {
            // 완료 저장 실패 — 결과는 이미 만들었으니 다시 만들지 않는다. 완료·정리(onFinished)는 그대로 하고 저장만 다시 시도
            dirty = true;
            log(e);
            scheduleRetry();
          } finally {
            executing = false; // 상대 대기열을 깨우는 onFinished보다 먼저 푼다
          }
          try {
            await onFinished(job);
          } catch (e) {
            log(e);
          }
        }
      } catch (e) {
        log(e); // 어떤 경우에도 pump는 거부하지 않는다 — 운영은 `void q.pump()`라 거부가 처리 안 된 오류로 엔진을 끄던 것
      } finally {
        executing = false;
        working = false;
      }
    },
  };
  return q;
}
