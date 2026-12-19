import "server-only";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { multimediaDbRole as role, openMultimediaPool } from "../db/multimedia-pool";
import { fileSha256, memberFilePath, openMemberFiles, readVerified, removeQuietly, type MemberFiles } from "../storage/member-files";
import { projectAudioReport, type AudioAnalysisResponse } from "./admin-audio-details-contract";
import { adminAudioChunkBytes, type AudioCleanupStatus, type AudioUpload, type AudioUploadStart, type AudioUploadStatus } from "./admin-audio-upload-contract";
import { projectMusicModelVersion } from "./music-semantic-contract";

export type AudioUploadRow = {
  id: string; filename: string; status: AudioUploadStatus; request_hash: string; size_bytes: number; received_bytes: number;
  expires_at: Date; credential_version: number; analysis_id: string | null; analysis_hash: string | null;
  report: AudioAnalysisResponse | null; code: string | null; provider_file: string | null; cleanup: AudioCleanupStatus;
};
type Result = { status: number; row?: AudioUploadRow; code?: string; claimed?: true };
const maxActiveUploads = 2;

export function audioUploadDto(row: AudioUploadRow, expanded = false, includeModelVersion = false): AudioUpload {
  return { id: row.id, status: row.status, sizeBytes: row.size_bytes, receivedBytes: row.received_bytes,
    chunkBytes: adminAudioChunkBytes, expiresAt: row.expires_at.toISOString(), cleanup: row.cleanup,
    ...(row.report && { report: projectMusicModelVersion(projectAudioReport(row.report, expanded), includeModelVersion) }), ...(row.code && { code: row.code }) };
}

type ChunkRow = { upload_id: string; offset_bytes: number; sha256: string };
const chunkPaths = (owner: string, rows: ChunkRow[]) => rows.map(row => memberFilePath.chunk(owner, row.upload_id, row.offset_bytes, row.sha256));

async function expire(client: PoolClient, owner: string, doomed: string[], id?: string) {
  const { rows } = await client.query<ChunkRow>(`WITH expired AS (UPDATE multimedia_audio.uploads SET status='expired',code='expired'
    WHERE owner_id=$1 AND expires_at<=clock_timestamp() AND status IN ('uploading','uploaded','analyzing')
    ${id ? "AND id=$2" : ""} RETURNING id)
    DELETE FROM multimedia_audio.chunks c USING expired e WHERE c.owner_id=$1 AND c.upload_id=e.id
    RETURNING c.upload_id,c.offset_bytes,c.sha256`, id ? [owner, id] : [owner]);
  doomed.push(...chunkPaths(owner, rows));
}

/** doomed를 주면 줄을 잠그고, 기한이 지났으면 만료시킨 뒤 지울 파일 경로를 거기에 담는다. */
async function upload(client: PoolClient, owner: string, id: string, doomed?: string[]) {
  if (doomed) await expire(client, owner, doomed, id);
  const { rows: [row] } = await client.query<AudioUploadRow>(`SELECT id,filename,status,request_hash,size_bytes,received_bytes,expires_at,
    credential_version,analysis_id,analysis_hash,report,code,provider_file,cleanup
    FROM multimedia_audio.uploads WHERE owner_id=$1 AND id=$2${doomed ? " FOR UPDATE" : ""}`, [owner, id]);
  return row;
}

const unavailable = (row?: AudioUploadRow): Result => row?.status === "expired"
  ? { status: 410, row, code: "expired" } : { status: 404, code: "not_found" };

export function createAdminAudioUploadStore(pool: Pick<Pool, "connect">, files: MemberFiles) {
  async function transaction<T>(owner: string, write: boolean, action: (client: PoolClient, doomed: string[]) => Promise<T>) {
    const id = z.guid().parse(owner);
    const doomed: string[] = [];
    const client = await pool.connect();
    let broken = false;
    let result: T;
    try {
      await client.query(write ? "BEGIN" : "BEGIN READ ONLY");
      await client.query("SET LOCAL search_path=pg_catalog; SET LOCAL lock_timeout='4s'; SET LOCAL statement_timeout='10s'");
      const identity = await client.query(`SELECT current_user=session_user AND current_user=$1 AND
        NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolinherit) AND
        NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS ok FROM pg_roles r WHERE r.rolname=current_user`, [role]);
      if (!identity.rows[0]?.ok) throw new Error("Invalid audio upload role");
      await client.query("SELECT set_config('multimedia.owner_id',$1,true)", [id]);
      result = await action(client, doomed);
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { broken = true; }
      throw error;
    } finally { client.release(broken); }
    await removeQuietly(files, doomed); // 파일은 줄 삭제가 확정된 뒤에만 지운다.
    return result;
  }

  const deleteChunks = async (client: PoolClient, owner: string, id: string, doomed: string[]) => {
    const { rows } = await client.query<ChunkRow>(
      "DELETE FROM multimedia_audio.chunks WHERE owner_id=$1 AND upload_id=$2 RETURNING upload_id,offset_bytes,sha256", [owner, id]);
    doomed.push(...chunkPaths(owner, rows));
  };

  return {
    start: (owner: string, id: string, input: AudioUploadStart, fingerprint: string) => transaction(owner, true, async (client, doomed): Promise<Result> => {
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('admin-audio-upload:' || $1::text,0))", [owner]);
      await expire(client, owner, doomed);
      const { rows: [existing] } = await client.query<AudioUploadRow>("SELECT * FROM multimedia_audio.uploads WHERE owner_id=$1 AND request_id=$2", [owner, input.requestId]);
      if (existing) return existing.request_hash === fingerprint ? { status: 200, row: existing } : { status: 409, code: "request_conflict" };
      const { rows: [active] } = await client.query<{ count: number }>(`SELECT count(*)::int AS count FROM multimedia_audio.uploads
        WHERE owner_id=$1 AND status IN ('uploading','uploaded','analyzing')`, [owner]);
      if (active.count >= maxActiveUploads) return { status: 429, code: "upload_limit" };
      const { rows: [row] } = await client.query<AudioUploadRow>(`INSERT INTO multimedia_audio.uploads
        (owner_id,id,request_id,request_hash,credential_version,filename,size_bytes) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [owner, id, input.requestId, fingerprint, input.credentialVersion, input.filename, input.sizeBytes]);
      return { status: 201, row };
    }),
    get: (owner: string, id: string) => transaction(owner, true, (client, doomed) => upload(client, owner, id, doomed)),
    append: (owner: string, id: string, offset: number, bytes: Buffer, credentialVersion: number) => transaction(owner, true, async (client, doomed): Promise<Result> => {
      const row = await upload(client, owner, id, doomed);
      if (!row || row.status === "expired") return unavailable(row);
      if (row.credential_version !== credentialVersion) return { status: 409, row, code: "stale_credential" };
      if (row.status !== "uploading" && row.status !== "uploaded") return { status: 409, row, code: "upload_closed" };
      const expectedSize = Math.min(adminAudioChunkBytes, row.size_bytes - offset);
      if (offset % adminAudioChunkBytes || offset > row.received_bytes) return { status: 409, row, code: "offset_conflict" };
      if (offset >= row.size_bytes || bytes.length !== expectedSize) return { status: 400, row, code: "chunk_size" };
      const sha256 = fileSha256(bytes);
      if (offset < row.received_bytes) {
        const { rows: [prior] } = await client.query<{ same: boolean }>(`SELECT sha256=$4 AS same FROM multimedia_audio.chunks
          WHERE owner_id=$1 AND upload_id=$2 AND offset_bytes=$3`, [owner, id, offset, sha256]);
        return prior?.same ? { status: 200, row } : { status: 409, row, code: "chunk_conflict" };
      }
      await files.put(memberFilePath.chunk(owner, id, offset, sha256), bytes, "application/octet-stream");
      await client.query("INSERT INTO multimedia_audio.chunks(owner_id,upload_id,offset_bytes,sha256,byte_length) VALUES($1,$2,$3,$4,$5)",
        [owner, id, offset, sha256, bytes.length]);
      const { rows: [updated] } = await client.query<AudioUploadRow>(`UPDATE multimedia_audio.uploads SET received_bytes=received_bytes+$3,
        status=CASE WHEN received_bytes+$3=size_bytes THEN 'uploaded' ELSE 'uploading' END WHERE owner_id=$1 AND id=$2 RETURNING *`, [owner, id, bytes.length]);
      return { status: 200, row: updated };
    }),
    claim: (owner: string, id: string, requestId: string, fingerprint: string, credentialVersion: number) => transaction(owner, true, async (client, doomed): Promise<Result> => {
      const row = await upload(client, owner, id, doomed);
      if (!row || row.status === "expired") return unavailable(row);
      if (row.analysis_id === requestId && row.analysis_hash === fingerprint) {
        return { status: row.status === "analyzing" ? 202 : 200, row };
      }
      if (row.credential_version !== credentialVersion) return { status: 409, row, code: "stale_credential" };
      if (row.status !== "uploaded") return { status: 409, row, code: "analysis_conflict" };
      const { rows: [claimed] } = await client.query<AudioUploadRow>(`UPDATE multimedia_audio.uploads SET status='analyzing',
        analysis_id=$3,analysis_hash=$4 WHERE owner_id=$1 AND id=$2 RETURNING *`, [owner, id, requestId, fingerprint]);
      return { status: 202, row: claimed, claimed: true };
    }),
    chunk: async (owner: string, id: string, requestId: string, offset: number) => {
      const row = await transaction(owner, false, async client => (await client.query<{ sha256: string }>(`SELECT c.sha256 FROM multimedia_audio.chunks c JOIN multimedia_audio.uploads u
        ON (u.owner_id,u.id)=(c.owner_id,c.upload_id) WHERE c.owner_id=$1 AND c.upload_id=$2 AND u.analysis_id=$3
        AND c.offset_bytes=$4 AND u.status='analyzing' AND u.expires_at>clock_timestamp()`, [owner, id, requestId, offset])).rows[0]);
      return row && readVerified(files, memberFilePath.chunk(owner, id, offset, row.sha256), row.sha256);
    },
    recordFile: (owner: string, id: string, requestId: string, name: string) => transaction(owner, true, async client => {
      const { rowCount } = await client.query(`UPDATE multimedia_audio.uploads SET provider_file=$4,cleanup='pending'
        WHERE owner_id=$1 AND id=$2 AND analysis_id=$3 AND provider_file IS NULL`, [owner, id, requestId, name]);
      if (rowCount !== 1) throw new Error("Audio provider file was not recorded");
    }),
    finish: (owner: string, id: string, requestId: string, outcome: { report: AudioAnalysisResponse } | { code: string; uncertain?: boolean }) => transaction(owner, true, async (client, doomed) => {
      const row = await upload(client, owner, id, doomed);
      if (!row || row.analysis_id !== requestId) return row;
      if (row.status !== "analyzing") {
        if ("code" in outcome && outcome.uncertain && row.cleanup === "none") {
          const { rows: [changed] } = await client.query<AudioUploadRow>(`UPDATE multimedia_audio.uploads SET cleanup='unconfirmed'
            WHERE owner_id=$1 AND id=$2 RETURNING *`, [owner, id]);
          return changed;
        }
        return row;
      }
      const ready = "report" in outcome;
      const { rows: [updated] } = await client.query<AudioUploadRow>(`UPDATE multimedia_audio.uploads SET status=$3,report=$4::jsonb,code=$5,
        cleanup=CASE WHEN cleanup='none' AND $6 THEN 'unconfirmed' ELSE cleanup END WHERE owner_id=$1 AND id=$2 RETURNING *`,
      [owner, id, ready ? "completed" : "failed", ready ? JSON.stringify(outcome.report) : null, ready ? null : outcome.code, !ready && !!outcome.uncertain]);
      await deleteChunks(client, owner, id, doomed);
      return updated;
    }),
    cancel: (owner: string, id: string) => transaction(owner, true, async (client, doomed) => {
      const row = await upload(client, owner, id, doomed);
      if (!row || (row.status !== "uploading" && row.status !== "uploaded" && row.status !== "analyzing")) return row;
      const { rows: [updated] } = await client.query<AudioUploadRow>(`UPDATE multimedia_audio.uploads SET status='cancelled',code='cancelled'
        WHERE owner_id=$1 AND id=$2 RETURNING *`, [owner, id]);
      await deleteChunks(client, owner, id, doomed);
      return updated;
    }),
    cleaned: (owner: string, id: string, name: string) => transaction(owner, true, async client => {
      await client.query(`UPDATE multimedia_audio.uploads SET provider_file=NULL,cleanup='done'
        WHERE owner_id=$1 AND id=$2 AND provider_file=$3 AND status IN ('completed','failed','cancelled','expired')`, [owner, id, name]);
      return upload(client, owner, id);
    }),
  };
}

export type AdminAudioUploadStore = ReturnType<typeof createAdminAudioUploadStore>;
let configuredStore: AdminAudioUploadStore | undefined;
export function openAdminAudioUploadStore(): AdminAudioUploadStore | null {
  if (configuredStore) return configuredStore;
  const pool = openMultimediaPool(), files = openMemberFiles();
  return pool && files && (configuredStore = createAdminAudioUploadStore(pool, files));
}
