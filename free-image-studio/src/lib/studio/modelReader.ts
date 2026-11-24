/**
 * 그림 모델 상태 읽기(GET /image-models) 공유기 — 2026-11-24 Master msg_602e9e97281b(Mac 검수 반례 2건).
 *
 * 1. 자동 진행 보기와 「다시 확인」이 같은 진행 중 읽기를 함께 기다린다 → 엔진에는 한 번에 GET 하나만 간다.
 * 2. 연결 해제·회원 전환·화면 이탈 때 reset()으로 세대를 바꾼다 → 그 전에 나간 읽기의 늦은 응답은 버려져(stale)
 *    화면이 「연결됨」으로 되돌아가지 않는다.
 * 읽기만 다룬다. 지우기·옮기기 같은 변경 요청은 여기를 거치지 않고, 다시 보내지도 않는다(재시도 0).
 */
export type ReadResult<T> = { stale: true } | { stale: false; ok: true; value: T } | { stale: false; ok: false; error: unknown };

export function createModelReader<T>() {
  let gen = 0;
  let pending: Promise<T> | null = null;
  return {
    /** 지금 세대 번호 — 화면이 여러 단계를 기다리는 동안 해제됐는지 비교할 때 쓴다 */
    get generation() {
      return gen;
    },
    /** 진행 중 읽기가 있으면 그것을 같이 기다리고, 없을 때만 fetch를 부른다 */
    async read(fetch: () => Promise<T>): Promise<ReadResult<T>> {
      const g = gen;
      if (!pending) {
        const p = fetch();
        pending = p;
        const clear = () => {
          if (pending === p) pending = null;
        };
        p.then(clear, clear);
      }
      const p = pending;
      try {
        const value = await p;
        return gen !== g ? { stale: true } : { stale: false, ok: true, value };
      } catch (error) {
        return gen !== g ? { stale: true } : { stale: false, ok: false, error };
      }
    },
    /** 연결 해제·회원 전환·화면 이탈 — 그 전에 나간 읽기의 결과는 모두 버린다 */
    reset() {
      gen += 1;
      pending = null;
    },
  };
}
