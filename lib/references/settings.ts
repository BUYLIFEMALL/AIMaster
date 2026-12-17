import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import {
  defaultReferenceLayout,
  mergeReferenceLayout,
  parseStoredReferenceLayout,
  type ReferenceLayout,
  type ReferenceNameStatus,
} from "./catalog";

// 공통 판정 계약 ref-catalog-v1: 원본과 판정 결과를 한 SELECT(reference_catalog_snapshot)로 읽고,
// 저장은 reference_catalog_save 한 함수(한 트랜잭션, 기존 revision 조건)로만 한다.
export const REFERENCE_CONTRACT_VERSION = "ref-catalog-v1";

export type ReferenceSettings = {
  layout: ReferenceLayout;
  revision: string | null;
  nameStatus: ReferenceNameStatus | null;
  accessControlsEnabled: boolean;
};

type SnapshotRow = {
  value_text: string | null;
  value_type: string | null;
  revision: string | null;
  state: "unset" | "ok" | "blocked";
  name_status: ReferenceNameStatus | null;
  access_controls_enabled: boolean;
};

type StoredSnapshot = {
  stored: ReferenceLayout | null; // 정상 미설정이면 null
  revision: string | null;
  nameStatus: ReferenceNameStatus | null;
  accessControlsEnabled: boolean;
};

async function readSnapshot(): Promise<StoredSnapshot> {
  const { data, error } = await createServiceClient().rpc("reference_catalog_snapshot");
  if (error) throw new Error("Could not load reference catalog settings");
  const row = (Array.isArray(data) ? data[0] : data) as SnapshotRow | undefined;
  if (!row || (row.state !== "unset" && row.state !== "ok")) throw new Error("Reference catalog settings are not bound");
  const accessControlsEnabled = row.access_controls_enabled === true;
  if (row.state === "unset") return { stored: null, revision: null, nameStatus: null, accessControlsEnabled };
  if (typeof row.value_text !== "string" || typeof row.revision !== "string" || !Number.isFinite(Date.parse(row.revision))) {
    throw new Error("Invalid reference catalog settings");
  }
  // 기존 readReferenceSettings와 같은 해석: text 열은 글자를 한 번, json·jsonb 열 값이 글자열이면 한 번 더.
  let raw: unknown = JSON.parse(row.value_text);
  if (row.value_type !== "text" && typeof raw === "string") raw = JSON.parse(raw);
  const stored = parseStoredReferenceLayout(raw);
  if (!stored) throw new Error("Invalid reference catalog settings");
  return { stored, revision: row.revision, nameStatus: row.name_status ?? null, accessControlsEnabled };
}

export async function readReferenceSettings(): Promise<ReferenceSettings> {
  const snap = await readSnapshot();
  return {
    layout: snap.stored ? mergeReferenceLayout(snap.stored) : defaultReferenceLayout,
    revision: snap.revision,
    nameStatus: snap.nameStatus,
    accessControlsEnabled: snap.accessControlsEnabled,
  };
}

// 저장 직전 비교용: 직전 저장본(병합 전 원래 값)과 revision.
export async function readReferenceSnapshotForSave() {
  const snap = await readSnapshot();
  return { previous: snap.stored, revision: snap.revision, accessControlsEnabled: snap.accessControlsEnabled };
}

export type WriteResult = { ok: true; revision: string } | { ok: false; reason: "conflict" | "locked" };

export async function writeReferenceSettings(
  layout: ReferenceLayout,
  expectedRevision: string | null,
  nameStatus: ReferenceNameStatus,
): Promise<WriteResult> {
  const { data, error } = await createServiceClient().rpc("reference_catalog_save", {
    p_value: JSON.stringify(layout),
    p_expected_revision: expectedRevision,
    p_name_status: nameStatus,
    p_contract: REFERENCE_CONTRACT_VERSION,
  });
  if (error) {
    if (error.message?.includes("reference_access_controls_locked")) return { ok: false, reason: "locked" };
    throw new Error("Could not save reference catalog settings");
  }
  if (data === null) return { ok: false, reason: "conflict" };
  if (typeof data !== "string" || !Number.isFinite(Date.parse(data))) throw new Error("Could not save reference catalog settings");
  return { ok: true, revision: data };
}
