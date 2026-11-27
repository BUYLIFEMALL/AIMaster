import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserGeminiApiKey, getUserHostedApiKey } from "@/lib/apiKeys";
import { BUCKET, TABLE } from "@/lib/historyStore";
import { loadRetentionExemptIdsStrict } from "@/lib/retentionExempt";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkVideo, deleteVideo, forgetVideo, listVideos, readVideoModel, saveVideoModel, startVideo, type VideoDeps } from "@/lib/video/aiVideo";
import { makeVideoFrame } from "@/lib/video/videoFrame";
import { checkVideoJob, submitVideoJob } from "@/lib/video/videoProviders";
import { findVideoChoice } from "@/lib/video/videoChoices";
import { VIDEO_SOURCE_TABLE, videoAssetRow, type VideoAssetRow } from "@/lib/video/videoLibrary";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

function galleryIndexBatchRejected(error: { code?: string; message?: string }): boolean {
  return (error.code === "55000" && error.message === "gallery video is closing or deleted")
    || (error.code === "40001" && error.message === "gallery index changed concurrently");
}

function deps(userId: string): VideoDeps {
  const admin = createAdminClient();
  const memberLeaseRpc = async (name: string, id: string, token?: string): Promise<boolean> => {
    const { data, error } = await admin.rpc(name, {
      p_member: userId,
      p_video: id,
      ...(token ? { p_token: token } : {}),
    });
    if (error || typeof data !== "boolean") throw new Error("Video member lease unavailable");
    return data;
  };
  return {
    bucket: admin.storage.from(BUCKET),
    userId,
    ...(process.env.AIF_VIDEO_MEMBER_LEASE === "1" ? {
      memberLease: {
        acquire: (id, token) => memberLeaseRpc("aif_video_member_lease_acquire", id, token),
        release: (id, token) => memberLeaseRpc("aif_video_member_lease_release", id, token),
        holds: (id) => memberLeaseRpc("aif_video_member_lease_holds", id),
      },
    } : {}),
    videoGate: async (input) => {
      const { data, error } = await admin.rpc("aif_gallery_step", input);
      if (error || !data || typeof data.status !== "string") throw new Error("Video gate unavailable");
      return data;
    },
    getKey: (provider) => (provider === "gemini" ? getUserGeminiApiKey(userId) : getUserHostedApiKey(userId, provider)),
    checkQuota: (bytes) => checkStorageQuota(admin, userId, bytes),
    findPhoto: async (id) => {
      const { data } = await admin.from(TABLE).select("image_path").eq("user_id", userId).eq("id", id).maybeSingle();
      return data?.image_path ?? null;
    },
    makeFrame: makeVideoFrame,
    submit: submitVideoJob,
    check: checkVideoJob,
    loadExemptIds: () => loadRetentionExemptIdsStrict(admin),
    // 메인 사이트 「내 자료함」 색인(서버 키, 0059 「쓰기는 트리거·서버 키만」) — 영상 스튜디오 「영상 합치기로 바로 보내기」용(2026-11-24)
    library: {
      add: async (recs, bytes) => {
        const rows = recs.map((r) => videoAssetRow(userId, r, { bytes: recs.length === 1 ? bytes : null, modelName: findVideoChoice(r.model)?.name })).filter((x): x is VideoAssetRow => !!x);
        if (!rows.length) return;
        const upsert = (batch: VideoAssetRow[]) => admin.from("member_assets").upsert(batch, {
          onConflict: "source_table,source_id,source_index",
          ignoreDuplicates: true,
        });
        const { error } = await upsert(rows);
        if (!error) return;
        if (rows.length === 1 || !galleryIndexBatchRejected(error)) {
          throw new Error("Video index acknowledgement unavailable");
        }

        // The trigger rejected the whole batch. Retry each row independently so one
        // deleted or busy video cannot prevent unrelated videos from being indexed.
        const outcomes = await Promise.allSettled(rows.map((row) => upsert([row])));
        if (outcomes.some((outcome) => outcome.status === "rejected" || outcome.value.error)) {
          throw new Error("Some video index writes were not acknowledged");
        }
      },
      remove: async (ids) => {
        await admin.from("member_assets").delete().eq("user_id", userId).eq("source_table", VIDEO_SOURCE_TABLE).in("source_id", ids);
      },
    },
  };
}

/** GET — ?view=model 고른 모델 / 없으면 내 영상 목록 */
export async function GET(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const d = deps(access.user.id);
  if (new URL(request.url).searchParams.get("view") === "model") {
    try {
      return NextResponse.json({ model: await readVideoModel(d.bucket, d.userId) });
    } catch {
      return NextResponse.json({ error: "저장한 영상 모델을 불러오지 못했습니다." }, { status: 502 });
    }
  }
  const r = await listVideos(d);
  return NextResponse.json(r.body, { status: r.status });
}

/** POST — { action: "start", photoId, model, seconds, motion, confirmed } / { action: "check" | "forget", id } */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = (await request.json().catch(() => null)) as { action?: unknown; id?: unknown } | null;
  const d = deps(access.user.id);
  const r =
    body?.action === "start" ? await startVideo(d, body)
    : body?.action === "check" ? await checkVideo(d, body.id)
    : body?.action === "forget" ? await forgetVideo(d, body.id)
    : { status: 400, body: { error: "요청이 올바르지 않습니다." } };
  return NextResponse.json(r.body, { status: r.status });
}

/** PUT — { model } 저장 */
export async function PUT(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = (await request.json().catch(() => null)) as { model?: unknown } | null;
  try {
    const model = await saveVideoModel(createAdminClient().storage.from(BUCKET), access.user.id, body?.model);
    return model ? NextResponse.json({ model }) : NextResponse.json({ error: "고를 수 없는 모델입니다." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "모델을 저장하지 못했습니다." }, { status: 500 });
  }
}

/** DELETE — ?id= 내 영상 한 건 */
export async function DELETE(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const r = await deleteVideo(deps(access.user.id), new URL(request.url).searchParams.get("id"));
  return NextResponse.json(r.body, { status: r.status });
}
