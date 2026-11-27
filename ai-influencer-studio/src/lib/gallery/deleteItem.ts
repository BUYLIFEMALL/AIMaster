export type GalleryItemRef = { userId: string; kind: "photo" | "video"; id: string };

type Phase = "active" | "draining" | "storage_pending" | "files_removed" | "deleted";
type StepResult = {
  status: Phase | "absent" | "running" | "missing" | "stale" | "closed" | "busy";
  revision?: number;
  original_path?: string | null;
  io_token?: string | null;
};
type VideoState = "starting" | "running" | "done" | "failed" | "unknown";
type Step =
  | { name: "observe" | "finish" }
  | { name: "begin_delete"; revision: number; videoState?: VideoState }
  | { name: "claim_remove" | "remove_confirmed" | "remove_uncertain"; token: string };

type Deps = {
  gate: (item: GalleryItemRef, step: Step) => Promise<StepResult>;
  legacyVideo: (item: GalleryItemRef) => Promise<VideoState | "missing">;
  remove: (paths: string[]) => Promise<boolean>;
  exists: (path: string) => Promise<boolean | null>;
  newToken: () => string;
};

type DeleteResult =
  | { status: 200; removed: 0 | 1 }
  | { status: 404 | 409 | 500 | 502 | 503; code: "missing" | "running" | "db" | "storage" | "pending" };

const pending = { status: 503, code: "pending" } as const;
const storageError = { status: 502, code: "storage" } as const;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
const videoStates = new Set<unknown>(["starting", "running", "done", "failed", "unknown"]);

function missing(kind: GalleryItemRef["kind"]): DeleteResult {
  return kind === "photo" ? { status: 200, removed: 0 } : { status: 404, code: "missing" };
}

function pathsOf(item: GalleryItemRef, original?: string | null): string[] {
  if (item.kind === "video") {
    const base = `${item.userId}/videos/${item.id}`;
    return [`${base}.json`, `${base}.frame.jpg`, `${base}.mp4`];
  }
  const base = `${item.userId}/history/${item.id}`;
  if (!original || !["jpg", "png", "webp"].some((ext) => original === `${base}.${ext}`)) {
    throw new Error("Unexpected gallery photo path");
  }
  return [original, `${base}.thumb.jpg`];
}

async function pathsAbsent(d: Deps, paths: string[]): Promise<boolean> {
  try {
    return (await Promise.all(paths.map((path) => d.exists(path)))).every((exists) => exists === false);
  } catch {
    return false;
  }
}

export async function deleteGalleryItem(d: Deps, item: GalleryItemRef): Promise<DeleteResult> {
  if (!uuid.test(item.userId) || !uuid.test(item.id)) return missing(item.kind);
  const step = (input: Step) => d.gate(item, input);
  try {
    const observed = await step({ name: "observe" });
    let videoState: VideoState | undefined;
    if (observed.status === "absent" && item.kind === "video") {
      try {
        const legacy = await d.legacyVideo(item);
        if (legacy === "missing") return missing("video");
        if (!videoStates.has(legacy)) return storageError;
        videoState = legacy;
      } catch {
        return storageError;
      }
    }

    if (observed.status === "deleted") return { status: 200, removed: 1 };
    if (typeof observed.revision !== "number" || !Number.isSafeInteger(observed.revision)) return pending;
    const next = await step({ name: "begin_delete", revision: observed.revision, videoState });
    if (next.status === "missing") return missing(item.kind);
    if (next.status === "running") return { status: 409, code: "running" };
    if (next.status === "deleted") return { status: 200, removed: 1 };
    if (next.status === "storage_pending") {
      const paths = pathsOf(item, next.original_path);
      const token = d.newToken();
      const claimed = await step({ name: "claim_remove", token });
      if (claimed.status === "busy") {
        // A previous remove may have succeeded before its DB acknowledgement was saved.
        if (!claimed.io_token || !(await pathsAbsent(d, paths))) return pending;
        if ((await step({ name: "remove_confirmed", token: claimed.io_token })).status !== "files_removed") return pending;
      } else {
        if (claimed.status !== "storage_pending" || claimed.io_token !== token) return pending;
        let removed = false;
        try {
          removed = await d.remove(paths);
        } catch {
          // Keep the deletion pending when the remote outcome cannot be verified.
        }
        if (!removed || !(await pathsAbsent(d, paths))) {
          await step({ name: "remove_uncertain", token });
          return storageError;
        }
        if ((await step({ name: "remove_confirmed", token })).status !== "files_removed") return pending;
      }
    } else if (next.status !== "files_removed") {
      return pending;
    }
    return (await step({ name: "finish" })).status === "deleted" ? { status: 200, removed: 1 } : pending;
  } catch {
    return { status: 500, code: "db" };
  }
}
