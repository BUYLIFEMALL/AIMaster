import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getThreadsAccountForUser } from "@/lib/threads/memberAccount";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/posts/StatusBadge";
import { Button } from "@/components/ui/Button";
import { confirmPublishingAction, deletePostAction, publishNowAction } from "@/lib/actions/posts";
import { DeleteButton } from "@/components/posts/DeleteButton";
import { canConfirmNotPublished } from "@/lib/posts/publish-core";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createClient();

  // v1.42: 이 화면은 읽기만 한다(렌더 중 DB 쓰기 없음). 게시 중 글의 상태는 회원이 아래 확인 버튼으로만 바꾼다.
  const [{ data: post }, account] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).eq("user_id", user.id).maybeSingle(),
    getThreadsAccountForUser(user.id),
  ]);

  if (!post) notFound();

  // v1.42: "publishing"은 Threads에 이미 올라갔을 수 있는 상태라 「지금 게시하기」·수정을 보이지 않는다
  // (예전에는 재시도용으로 열어 두어 같은 글이 두 번 올라갈 수 있었다). 시간이 지나도 자동으로 실패로 바꾸지 않는다.
  const isEditable =
    post.status === "draft" ||
    post.status === "scheduled" ||
    post.status === "failed";
  const notPublishedAllowed = post.status === "publishing" && canConfirmNotPublished(post.updated_at);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-neutral-900">게시글 결과</h1>
        <StatusBadge status={post.status} />
      </div>

      {post.status === "failed" && post.error_message && (
        <div className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">게시 실패 사유</p>
          <p className="mt-1">{post.error_message}</p>
        </div>
      )}

      {post.status === "publishing" && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          <p className="font-medium">게시 확인 중</p>
          <p className="mt-1">
            {post.error_message ??
              "Threads에 게시하고 있습니다. 잠시 뒤 새로고침해 결과를 확인해 주세요. 두 번 올라가지 않도록 게시 중에는 다시 게시할 수 없습니다."}
          </p>
          <p className="mt-2">
            Threads 앱이나 프로필에서 이 글이 올라갔는지 먼저 확인해 주세요. 확인한 결과를 아래에서 골라 주시면 상태가 바뀝니다.
            두 번 올라가지 않도록 자동으로 실패 처리하거나 다시 게시하지 않습니다.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={confirmPublishingAction}>
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="choice" value="published" />
              <Button type="submit" variant="secondary">
                올라가 있어요(게시됨으로 표시)
              </Button>
            </form>
            <form action={confirmPublishingAction}>
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="choice" value="not_published" />
              <Button type="submit" variant="secondary" disabled={!notPublishedAllowed}>
                안 올라갔어요(다시 게시할 수 있게)
              </Button>
            </form>
          </div>
          {!notPublishedAllowed && (
            <p className="mt-2 text-xs text-amber-700">
              게시 응답을 기다리는 중일 수 있어 「안 올라갔어요」는 마지막 게시 시도 2분 뒤부터 고를 수 있습니다. 잠시 뒤 새로고침해 주세요.
            </p>
          )}
        </div>
      )}

      {post.status === "published" && !post.threads_permalink && (
        <div className="mb-6 rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-800">
          <p className="font-medium">Threads에 게시된 글로 표시되어 있습니다.</p>
        </div>
      )}

      {post.status === "published" && post.threads_permalink && (
        <div className="mb-6 rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-800">
          <p className="font-medium">Threads에 게시되었습니다.</p>
          <a
            href={post.threads_permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block underline"
          >
            {post.threads_permalink}
          </a>
        </div>
      )}

      {post.status === "scheduled" && post.scheduled_at && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          예약 게시 시각: {new Date(post.scheduled_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
        </div>
      )}

      {/* 완성된 게시글 + 이미지 미리보기 (실제 Threads에 보이는 모습과 유사하게) */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {post.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.image_url}
            alt="게시글 이미지"
            className="max-h-[420px] w-full object-cover"
          />
        )}
        <div className="p-5">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-neutral-900">
            {post.content}
          </p>
          {post.video_filename && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">
              🎬 동영상 첨부: {post.video_filename}
            </span>
          )}
          <p className="mt-3 text-xs text-neutral-400">
            {new Date(post.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-6">
        {isEditable && (
          <Link href={`/posts/${post.id}/edit`}>
            <Button type="button" variant="secondary">
              수정하기
            </Button>
          </Link>
        )}
        {isEditable && post.status !== "scheduled" && (
          <form action={publishNowAction}>
            <input type="hidden" name="postId" value={post.id} />
            <Button type="submit" disabled={!account}>
              지금 게시하기
            </Button>
          </form>
        )}
        <form action={deletePostAction}>
          <input type="hidden" name="postId" value={post.id} />
          <DeleteButton variant="solid" />
        </form>
      </div>

      {isEditable && post.status !== "scheduled" && !account && (
        <p className="mt-2 text-xs text-red-600">
          Threads 계정이 연결되어 있지 않아 즉시 게시할 수 없습니다. 계정 연결 후 이용해주세요.
        </p>
      )}
    </div>
  );
}
