"use client";

// 앨범 목록(v1.35) — DB 기록 + 이 PC 엔진의 앨범 그림을 합쳐 읽고, 작은 그림 주소를 만든다(다 쓰면 놓아 줌).
import { useCallback, useEffect, useRef, useState } from "react";
import { useEngine } from "@/components/engine/useEngine";
import { fetchAlbumImage, hasAlbums, listAlbumImages } from "@/lib/engine";
import { mergeAlbums, type Album } from "@/lib/albums";

export type AlbumItem = ReturnType<typeof mergeAlbums>[number];

// 2026-11-24 MUS-20261124-ALBUM-STATUS: 예전엔 엔진이 꺼짐·미연결·구버전(앨범 기능 0.7.3 전)·목록 실패여도 카드가 모두
// 「그림을 읽는 중…」으로 남았다(메인 PC 엔진 0.5.0 사례). 이 PC 그림 상태를 나눠 안내한다. 순수 판정 — 시험 tests/album-status.test.mjs.
export type AlbumPcState = "checking" | "offline" | "unpaired" | "oldEngine" | "loading" | "ready" | "listFailed";

export function albumPcState(s: { checking: boolean; online: boolean; paired: boolean; albums: boolean; listed: boolean; listFailed: boolean }): AlbumPcState {
  if (s.checking) return "checking";
  if (!s.online) return "offline";
  if (!s.paired) return "unpaired";
  if (!s.albums) return "oldEngine";
  if (s.listFailed) return "listFailed";
  return s.listed ? "ready" : "loading";
}

/** 그림이 아직 없는 카드에 보일 문구와 「다시 시도」 버튼 여부(이미 받은 썸네일은 이 함수를 거치지 않는다) */
export function albumCardMessage(state: AlbumPcState, onPc: boolean | null, thumbFailed: boolean, version?: string): { text: string; retry: boolean } {
  if (onPc === false) return { text: "이 PC에 그림이 없습니다(다른 PC에서 만들었거나 지움)", retry: false };
  switch (state) {
    case "checking":
      return { text: "내 PC 엔진을 확인하는 중…", retry: false };
    case "offline":
      return { text: "내 PC 엔진이 꺼져 있어 그림을 볼 수 없습니다", retry: false };
    case "unpaired":
      return { text: "내 PC 엔진 연결이 필요합니다", retry: false };
    case "oldEngine":
      return { text: `엔진 ${version || "구버전"}에서는 앨범 그림을 볼 수 없습니다(0.7.3 이상 필요)`, retry: false };
    case "listFailed":
      return { text: "내 PC 그림 목록을 읽지 못했습니다", retry: true };
    case "loading":
      return { text: "그림을 읽는 중…", retry: false };
    case "ready":
      return thumbFailed ? { text: "그림을 불러오지 못했습니다", retry: true } : { text: "그림을 읽는 중…", retry: false };
  }
}

/**
 * 아직 캐시에 없는 앨범 그림만 받는다. 응답이 온 뒤 isCurrent()가 거짓이면(연결 변경·새 읽기·화면 떠남) URL을 만들지 않고
 * 그대로 멈춘다(stale: true) — 늦은 옛 응답이 캐시에 남아 다음 읽기에 재사용되지 않게. 그 사이 같은 키가 캐시에 생겼으면 기존 URL을 보존한다.
 */
export async function loadAlbumThumbs(
  ids: string[],
  cache: Record<string, string>,
  fetchImage: (id: string) => Promise<Blob>,
  isCurrent: () => boolean,
  makeUrl: (blob: Blob) => string,
): Promise<{ failed: string[]; stale: boolean }> {
  const failed: string[] = [];
  for (const id of ids) {
    if (cache[id]) continue;
    const blob = await fetchImage(id).catch(() => null);
    if (!isCurrent()) return { failed, stale: true };
    if (cache[id]) continue;
    if (blob) cache[id] = makeUrl(blob);
    else failed.push(id);
  }
  return { failed, stale: false };
}

export function useAlbums() {
  const engine = useEngine(10000);
  const albumsFeature = hasAlbums(engine.status);
  const ok = engine.paired && albumsFeature;
  const [rows, setRows] = useState<Album[]>([]);
  const [pcIds, setPcIds] = useState<string[] | null>(null);
  const [listFailed, setListFailed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const urls = useRef<Record<string, string>>({});
  // 연결 상태가 바뀌어 새로 읽기 시작하면, 앞선 읽기의 늦은 응답은 화면 상태를 덮지 않는다
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const my = ++seq.current;
    setError("");
    const res = await fetch("/api/albums").catch(() => null);
    const data = await res?.json().catch(() => null);
    if (my !== seq.current) return;
    if (res?.ok) setRows(data?.albums ?? []);
    else setError(data?.error || "앨범 목록을 읽지 못했습니다.");
    if (ok) {
      const ids = await listAlbumImages().catch(() => null);
      if (my !== seq.current) return;
      setListFailed(ids === null);
      setPcIds(ids);
      // 새로 생긴(또는 바뀐) 그림만 다시 받는다 — 바뀐 그림은 forget()으로 먼저 지운다
      const { failed, stale } = await loadAlbumThumbs(ids ?? [], urls.current, fetchAlbumImage, () => my === seq.current, (b) => URL.createObjectURL(b));
      if (stale) return;
      setThumbFailed(failed);
      setThumbs({ ...urls.current });
    } else {
      setPcIds(null);
      setListFailed(false);
      setThumbFailed([]);
    }
    setLoading(false);
  }, [ok]);

  const pcState = albumPcState({
    checking: engine.checking,
    online: engine.online,
    paired: engine.paired,
    albums: albumsFeature,
    listed: pcIds !== null,
    listFailed,
  });

  useEffect(() => {
    void reload();
  }, [reload]);
  // 화면을 떠나면 진행 중인 읽기를 무효화하고(seq 증가 — 늦은 응답은 URL을 만들지 않음) 만든 URL을 놓아 준다
  useEffect(
    () => () => {
      seq.current++;
      Object.values(urls.current).forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  /** 그림을 바꾸거나 지운 앨범의 작은 그림을 버린다(다음 reload에서 다시 받음) */
  const forget = (id: string) => {
    if (urls.current[id]) URL.revokeObjectURL(urls.current[id]);
    delete urls.current[id];
  };

  return {
    engine,
    ok,
    albums: mergeAlbums(rows, pcIds),
    thumbs,
    loading,
    error,
    reload,
    forget,
    pcState,
    engineVersion: engine.status?.version ?? "",
    thumbFailed,
  };
}
