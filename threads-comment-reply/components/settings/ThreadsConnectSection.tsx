"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { connectThreadsAction, disconnectThreadsAction } from "@/lib/actions/threads";

export function ThreadsConnectSection({
  connected,
  username,
  needsReconnect,
}: {
  connected: boolean;
  username: string | null;
  needsReconnect: boolean;
}) {
  const pathname = usePathname();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  // connectThreadsAction은 성공 시 서버에서 바로 redirect()하므로(next/navigation의 redirect는
  // 내부적으로 특수 예외를 던져 Next.js가 처리한다), 실패했을 때만 이 컴포넌트로 결과가 돌아온다.
  async function handleConnect(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsPending(true);
    try {
      const result = await connectThreadsAction({}, new FormData(e.currentTarget));
      if (result?.error) setError(result.error);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <section className="glass-card space-y-3 rounded-2xl border border-th-border bg-th-surface p-6">
      <h2 className="text-lg font-bold text-th-text">🧵 쓰레드 계정 연결</h2>

      {needsReconnect && (
        <p className="rounded-lg border border-th-warn/40 bg-th-warn/10 p-2 text-xs font-medium text-th-warn">
          ⚠️ 쓰레드 연결이 만료되었습니다. 아래에서 다시 연결해주세요.
        </p>
      )}

      <div role="note" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-amber-900">
        <p className="text-sm font-bold">⚠️ 연결할 Threads 계정으로 먼저 로그인하세요</p>
        <p className="mt-1 text-xs leading-relaxed">
          계정이 여러 개라면 <b>threads.com에서 연결할 계정으로 로그인한 상태</b>에서 연결 버튼을 누르세요. 그러지 않으면 이전에
          로그인한 계정이 연결 화면에 표시됩니다.
        </p>
        <p className="mt-2 text-xs leading-relaxed">
          연결 버튼은 위 <b>① 기존 주소</b>로 연결합니다. 이 주소가 Meta 앱의 리디렉션 콜백 URL에 있어야 하며, ② 새 주소도
          함께 등록해 두세요. 연결 중 <b>&lsquo;URL이 차단됨&rsquo;</b>이 뜨면 ① 기존 주소를 Meta 앱에 추가한 뒤 연결
          버튼을 다시 누르세요.
        </p>
      </div>
      {connected && !needsReconnect ? (
        <div className="space-y-3">
          <p className="text-sm text-th-success">✅ @{username ?? "내 계정"}으로 연동되어 있어요.</p>
          <p className="text-xs text-th-muted">연동을 해제하면 이 계정을 함께 쓰는 다른 Threads 프로그램에서도 해제됩니다.</p>
          <form action={disconnectThreadsAction}>
            <button type="submit" className="rounded-lg bg-th-danger/10 px-4 py-2 text-xs font-bold text-th-danger hover:bg-th-danger/20">
              연동 해제
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleConnect} className="space-y-3">
          <input type="hidden" name="returnTo" value={pathname} />
          <p className="text-sm text-th-muted">
            위 Threads 앱 ID / Threads 앱 시크릿 코드를 먼저 등록한 뒤 연결해주세요. 연결 시 동의 화면에서 댓글 읽기/답글
            권한(<code className="text-xs">threads_read_replies</code>,{" "}
            <code className="text-xs">threads_manage_replies</code>)에 동의하셔야 합니다.
          </p>
          <button
            type="submit"
            disabled={isPending}
            className="w-full to-black disabled:opacity-60 text-black font-bold py-3 px-4 rounded-full transition-all bg-th-primary hover:bg-white"
          >
            {isPending ? "연결 중..." : connected ? "다시 연결하기" : "계정 연결하기"}
          </button>
          {error && <p className="text-sm text-th-danger bg-th-danger/10 rounded-lg px-3 py-2">{error}</p>}
        </form>
      )}
    </section>
  );
}
