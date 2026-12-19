import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Pool } from "pg";
import { expect } from "vitest";
import { createAdminAudioUploadStore } from "@/lib/reference-analysis/admin-audio-upload-store";
import { pgSettingsBackend } from "@/lib/reference-analysis/analysis-credential-store";
import { createShortsVaultStore } from "@/lib/reference-analysis/shorts-vault-store";
import { createStyleDnaStore } from "@/lib/reference-analysis/style-dna-store";
import { styleDnaGenerationRequestModel, type StyleDnaRecord } from "@/lib/reference-analysis/style-dna-contract";
import { memberFilePath } from "@/lib/storage/member-files";
import { memoryFiles } from "./synthetic-storage";
import { projectDocument, promptSetDocument } from "../reference-analysis/admin-shorts-vault-fixture";

// supabase/migrations/0001을 설치한 DB에서 확인할 내용. 합성 값만 쓴다. DB를 어떻게 띄우는지는 부르는 쪽이 정한다.
// 0001 설치 뒤 생성 모델 목록을 넓히는 0003까지 이어 적용한다(0002는 예약 작업이라 따로 확인).
export const multimediaInstallSql = async () => (await Promise.all(["0001_multimedia_install", "0003_generation_models_20261219"]
  .map(name => readFile(`supabase/migrations/${name}.sql`, "utf8")))).join("\n");
export const multimediaRollbackSql = () => readFile("supabase/rollback/0001_multimedia_install.sql", "utf8");
export { hostGrantsSql, hostSchemaSql } from "./synthetic-storage";

type Row = Record<string, unknown>;
export type MultimediaDb = {
  /** 표 주인(설치 계정) 실행. 여러 문장이면 값 없이. */
  owner(sql: string, values?: unknown[]): Promise<Row[]>;
  /** 전용 계정 multimedia_app 연결. */
  app: Pick<Pool, "connect">;
};

const tables = ["multimedia_audio.chunks", "multimedia_audio.uploads", "multimedia_settings.member_settings", "multimedia_shorts.projects",
  "multimedia_shorts.prompt_sets", "multimedia_shorts.requests", "multimedia_style.media", "multimedia_style.originals",
  "multimedia_style.records", "multimedia_style.requests"];
const bytes = Buffer.from("synthetic-bytes");
const { files, stored } = memoryFiles();
const styleStore = (db: MultimediaDb) => createStyleDnaStore(db.app, files);
const audioStore = (db: MultimediaDb) => createAdminAudioUploadStore(db.app, files);
/** 저장소 표(storage.objects)를 메모리 파일 목록과 같게 맞춘다. age는 올린 지 몇 시간 됐는지. */
async function syncObjects(db: MultimediaDb, age = 2) {
  await db.owner("DELETE FROM storage.objects");
  await db.owner(`INSERT INTO storage.objects(bucket_id,name,created_at,updated_at) SELECT 'multimedia-files', value, clock_timestamp()-make_interval(hours=>$2::int),
    clock_timestamp()-make_interval(hours=>$2::int) FROM jsonb_array_elements_text($1::jsonb)`, [JSON.stringify([...stored.keys()]), age]);
}
const unreferenced = async (db: MultimediaDb) => {
  const client = await db.app.connect();
  try { return (await client.query<{ path: string }>("SELECT path FROM multimedia_settings.unreferenced_files(500) AS path")).rows.map(row => row.path).sort(); }
  finally { await client.release(); }
};
const record = (id: string): StyleDnaRecord => ({ id, title: "합성 기록", revision: 1, createdAt: "2026-12-19T00:00:00.000Z",
  updatedAt: "2026-12-19T00:00:00.000Z", revisions: [], tests: [] } as unknown as StyleDnaRecord);

/** 회원 한 명이 네 영역에 하나씩 저장한다. */
async function seed(db: MultimediaDb, owner: string) {
  const style = styleStore(db), audio = audioStore(db), shorts = createShortsVaultStore(db.app);
  const recordId = randomUUID(), requestId = randomUUID(), uploadId = randomUUID();
  expect(await style.reserve(owner, requestId, "a".repeat(64))).toBeUndefined();
  expect((await style.finish(owner, requestId, { kind: "analysis", record: record(recordId), original: bytes })).status).toBe(201);
  expect((await audio.start(owner, uploadId, { requestId: randomUUID(), credentialVersion: 1, filename: "sample.mp3", sizeBytes: bytes.length } as never,
    "b".repeat(64))).status).toBe(201);
  expect((await audio.append(owner, uploadId, 0, bytes, 1)).status).toBe(200);
  expect((await shorts.createPromptSet(owner, randomUUID(), promptSetDocument() as never)).status).toBe(201);
  expect((await shorts.createProject(owner, randomUUID(), projectDocument() as never)).status).toBe(201);
  await pgSettingsBackend(db.app).update(owner, current => ({ next: { ...current, youtube: { rev: 1 } }, result: true }));
  await syncObjects(db);
  return { recordId, uploadId };
}
async function counts(db: MultimediaDb, owner: string) {
  const entries = await Promise.all(tables.map(async table =>
    [table, (await db.owner(`SELECT count(*)::int AS n FROM ${table} WHERE owner_id=$1`, [owner]))[0].n as number] as const));
  return Object.fromEntries(entries);
}
async function age(db: MultimediaDb, owner: string, days: number) {
  for (const table of ["multimedia_style.records", "multimedia_style.requests", "multimedia_audio.uploads", "multimedia_shorts.prompt_sets", "multimedia_shorts.requests"]) {
    await db.owner(`UPDATE ${table} SET created_at = created_at - make_interval(days => $2::int) WHERE owner_id=$1`, [owner, days]);
  }
  await db.owner(`UPDATE multimedia_shorts.projects SET created_at = created_at - make_interval(days => $2::int),
    expires_at = CASE WHEN expires_at='infinity' THEN expires_at ELSE created_at - make_interval(days => $2::int) + interval '30 days' END WHERE owner_id=$1`, [owner, days]);
}
const purge = async (db: MultimediaDb) => (await db.owner("SELECT multimedia_settings.purge_expired() AS r"))[0].r as Record<string, number>;

export const multimediaDbChecks: [string, (db: MultimediaDb) => Promise<void>][] = [
  ["모든 표에 강제 RLS가 있고 전용 계정은 최소 권한이다", async db => {
    const rls = await db.owner(`SELECT n.nspname || '.' || c.relname AS name, c.relrowsecurity AND c.relforcerowsecurity AS forced FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname LIKE 'multimedia\\_%' AND c.relkind='r' ORDER BY 1`);
    expect(rls).toEqual(tables.map(name => ({ name, forced: true })));
    const [role] = await db.owner(`SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolinherit, rolreplication FROM pg_roles WHERE rolname='multimedia_app'`);
    expect(role).toEqual({ rolsuper: false, rolbypassrls: false, rolcreaterole: false, rolcreatedb: false, rolinherit: false, rolreplication: false });
    const [granted] = await db.owner(`SELECT has_function_privilege('multimedia_app','multimedia_settings.purge_expired(integer)','EXECUTE') AS purge,
      has_table_privilege('multimedia_app','public.profiles','SELECT') AS profiles,
      has_table_privilege('multimedia_app','storage.objects','SELECT') AS objects,
      has_table_privilege('multimedia_app','multimedia_settings.member_settings','DELETE') AS settings_delete,
      has_table_privilege('multimedia_app','multimedia_style.requests','DELETE') AS requests_delete`);
    expect(granted).toEqual({ purge: false, profiles: false, objects: false, settings_delete: false, requests_delete: false });
    const [bucket] = await db.owner("SELECT public, file_size_limit::int AS size FROM storage.buckets WHERE id='multimedia-files'");
    expect(bucket).toEqual({ public: false, size: 16777216 });
  }],
  ["DB의 생성 모델 목록이 코드 목록과 같다", async db => {
    const [{ def }] = await db.owner(`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname='style_generation_model_bound'`);
    const listed = [...String(def).matchAll(/'([^']+)'::text/g)].map(match => match[1]);
    expect(listed.sort()).toEqual([...styleDnaGenerationRequestModel.options].sort());
  }],
  ["네 영역의 데이터를 회원마다 따로 저장하고 다른 회원에게 보이지 않는다", async db => {
    const a = randomUUID(), b = randomUUID();
    await db.owner("INSERT INTO public.profiles(id) VALUES($1),($2)", [a, b]);
    const { recordId, uploadId } = await seed(db, a);
    const style = styleStore(db), audio = audioStore(db), shorts = createShortsVaultStore(db.app);
    expect((await style.list(a)).map(item => item.id)).toEqual([recordId]);
    expect(await style.media(a, recordId, recordId)).toEqual(bytes);
    expect(await style.list(b)).toEqual([]);
    expect(await style.get(b, recordId)).toBeUndefined();
    expect(await style.media(b, recordId, recordId)).toBeUndefined();
    expect(await style.remove(b, recordId)).toBe(false);
    expect((await audio.get(a, uploadId))?.status).toBe("uploaded");
    expect(await audio.get(b, uploadId)).toBeUndefined();
    expect(await shorts.listPromptSets(b)).toEqual([]);
    expect(await shorts.listProjects(b)).toEqual([]);
    expect(await pgSettingsBackend(db.app).get(b)).toEqual({});
    expect(await pgSettingsBackend(db.app).get(a)).toEqual({ youtube: { rev: 1 } });
    // SQL에 회원 조건이 없어도 DB가 막는다.
    const client = await db.app.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('multimedia.owner_id',$1,true)", [b]);
      for (const table of tables) expect((await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n, table).toBe(0);
      await client.query("ROLLBACK");
      await client.query("BEGIN");
      for (const table of tables) expect((await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n, `${table} 회원 미지정`).toBe(0);
      await client.query("ROLLBACK");
    } finally { client.release(); }
  }],
  ["30일이 지난 데이터만 지우고 보관 예외 회원과 설정은 남긴다", async db => {
    const old = randomUUID(), fresh = randomUUID(), exempt = randomUUID(), later = randomUUID(), gone = randomUUID();
    await db.owner("INSERT INTO public.profiles(id,retention_exempt) VALUES($1,false),($2,false),($3,true),($4,false),($5,false)", [old, fresh, exempt, later, gone]);
    for (const owner of [old, fresh, exempt, later]) await seed(db, owner);
    await pgSettingsBackend(db.app).update(gone, current => ({ next: { ...current, youtube: { rev: 1 } }, result: true }));
    const full = await counts(db, exempt);
    for (const owner of [old, exempt, later]) await age(db, owner, 31);
    await age(db, fresh, 29);
    await db.owner("UPDATE public.profiles SET retention_exempt=true WHERE id=$1", [later]);
    await db.owner("DELETE FROM public.profiles WHERE id=$1", [gone]);
    const result = await purge(db);
    expect(result).toMatchObject({ uploads: 1, records: 1, style_requests: 1, prompt_sets: 1, projects: 1, settings: 1 });
    expect(await counts(db, old)).toEqual({ ...Object.fromEntries(tables.map(table => [table, 0])), "multimedia_settings.member_settings": 1 });
    expect(await counts(db, fresh)).toEqual(full);
    for (const owner of [exempt, later]) expect(await counts(db, owner)).toEqual({ ...full, "multimedia_shorts.requests": 0 });
    // 저장한 뒤 예외가 된 회원도 앱 자체 만료 정리에 지워지지 않는다.
    expect(await createShortsVaultStore(db.app).listProjects(later)).toHaveLength(1);
    // 지운 줄의 파일만 정리 대상이고, 남은 회원의 파일은 대상이 아니다.
    const doomed = [...stored.keys()].filter(path => path.startsWith(old));
    expect(doomed).toHaveLength(2);
    expect(await unreferenced(db)).toEqual(doomed.sort());
    expect(await purge(db)).toEqual({ stale_uploads: 0, uploads: 0, records: 0, style_requests: 0, prompt_sets: 0, projects: 0, shorts_requests: 0, settings: 0 });
  }],
  ["끝나지 않은 오디오 업로드는 30분 뒤 만료되고 조각이 지워진다", async db => {
    const owner = randomUUID();
    await db.owner("INSERT INTO public.profiles(id,retention_exempt) VALUES($1,true)", [owner]);
    const { uploadId } = await seed(db, owner);
    await db.owner("UPDATE multimedia_audio.uploads SET expires_at=clock_timestamp()-interval '1 minute' WHERE owner_id=$1", [owner]);
    expect((await purge(db)).stale_uploads).toBe(1);
    expect((await audioStore(db).get(owner, uploadId))?.status).toBe("expired");
    expect((await counts(db, owner))["multimedia_audio.chunks"]).toBe(0);
  }],
  ["파일은 회원 폴더에 두고, 기록 삭제와 업로드 취소 때 함께 지운다", async db => {
    const owner = randomUUID();
    await db.owner("INSERT INTO public.profiles(id) VALUES($1)", [owner]);
    const { recordId, uploadId } = await seed(db, owner);
    const mine = () => [...stored.keys()].filter(path => path.startsWith(`${owner}/`));
    expect(mine()).toHaveLength(2);
    expect(mine()).toContain(memberFilePath.preview(owner, recordId, recordId));
    expect((await audioStore(db).append(owner, uploadId, 0, bytes, 1)).status).toBe(200);
    expect((await audioStore(db).append(owner, uploadId, 0, Buffer.alloc(bytes.length), 1)).code).toBe("chunk_conflict");
    await audioStore(db).cancel(owner, uploadId);
    expect(mine()).toEqual([memberFilePath.preview(owner, recordId, recordId)]);
    expect(await styleStore(db).remove(owner, recordId)).toBe(true);
    expect(mine()).toEqual([]);
  }],
  ["오디오는 조각 파일을 순서대로 다시 읽고, 내용이 다르면 돌려주지 않는다", async db => {
    const owner = randomUUID(), analysis = randomUUID();
    await db.owner("INSERT INTO public.profiles(id) VALUES($1)", [owner]);
    const { uploadId } = await seed(db, owner), audio = audioStore(db);
    expect((await audio.claim(owner, uploadId, analysis, "e".repeat(64), 1)).claimed).toBe(true);
    expect(await audio.chunk(owner, uploadId, analysis, 0)).toEqual(bytes);
    const path = [...stored.keys()].find(name => name.startsWith(`${owner}/audio/`))!;
    stored.set(path, Buffer.from("changed"));
    expect(await audio.chunk(owner, uploadId, analysis, 0)).toBeUndefined();
  }],
  ["저장에 실패하면 기록도 남지 않고, 방금 올린 파일은 정리 대상에서 뺀다", async db => {
    const owner = randomUUID(), recordId = randomUUID(), requestId = randomUUID();
    await db.owner("INSERT INTO public.profiles(id) VALUES($1)", [owner]);
    const broken = createStyleDnaStore(db.app, { ...files, put: async () => { throw new Error("storage down"); } });
    await broken.reserve(owner, requestId, "f".repeat(64));
    await expect(broken.finish(owner, requestId, { kind: "analysis", record: record(recordId), original: bytes })).rejects.toThrow("storage down");
    expect(await styleStore(db).list(owner)).toEqual([]);
    const orphan = memberFilePath.preview(owner, recordId, recordId);
    stored.set(orphan, bytes);
    await syncObjects(db, 0);
    expect(await unreferenced(db)).not.toContain(orphan);
    await syncObjects(db);
    expect(await unreferenced(db)).toContain(orphan);
    stored.delete(orphan);
  }],
  ["보관 연장 회원은 메인 중앙 정리로 원본 파일이 사라진 30일 지난 기록만 지운다", async db => {
    const owner = randomUUID();
    await db.owner("INSERT INTO public.profiles(id,retention_exempt) VALUES($1,true)", [owner]);
    const seeded = async () => { const item = await seed(db, owner); await audioStore(db).cancel(owner, item.uploadId); return item; };
    const kept = await seeded(), lost = await seeded(), recent = await seeded();
    await age(db, owner, 31);
    await db.owner("UPDATE multimedia_style.records SET created_at=clock_timestamp() WHERE owner_id=$1 AND id=$2", [owner, recent.recordId]);
    for (const { recordId } of [lost, recent]) stored.delete(memberFilePath.preview(owner, recordId, recordId));
    await syncObjects(db);
    expect((await purge(db)).records).toBe(1);
    expect((await styleStore(db).list(owner)).map(item => item.id).sort()).toEqual([kept.recordId, recent.recordId].sort());
    expect(await styleStore(db).media(owner, recent.recordId, recent.recordId)).toBeUndefined();
  }],
  ["유료 생성 요청의 모델은 바꿀 수 없고 진행 중 요청은 기록마다 하나다", async db => {
    const owner = randomUUID(), request = randomUUID();
    await db.owner("INSERT INTO public.profiles(id) VALUES($1)", [owner]);
    const { recordId } = await seed(db, owner), style = styleStore(db);
    expect(await style.reserve(owner, request, "c".repeat(64), recordId, "flux-2-pro")).toBeUndefined();
    expect(await style.reserve(owner, randomUUID(), "d".repeat(64), recordId, "flux-2-pro")).toMatchObject({ status: 409, body: { requestId: request } });
    await expect(db.owner("UPDATE multimedia_style.requests SET generation_model='seedream-5.5' WHERE owner_id=$1 AND id=$2", [owner, request])).rejects.toThrow(/immutable/);
  }],
  ["되돌리기는 데이터가 있으면 멈추고 비어 있으면 모두 지운다", async db => {
    const rollback = await multimediaRollbackSql();
    await expect(db.owner(rollback)).rejects.toThrow(/MULTIMEDIA_ROLLBACK_HAS_DATA/);
    await db.owner("ROLLBACK");
    for (const table of ["multimedia_style.media", "multimedia_style.records", "multimedia_style.requests", "multimedia_audio.chunks", "multimedia_audio.uploads",
      "multimedia_shorts.prompt_sets", "multimedia_shorts.projects", "multimedia_shorts.requests", "multimedia_settings.member_settings", "storage.objects"]) await db.owner(`DELETE FROM ${table}`);
    await db.owner(rollback);
    const [left] = await db.owner(`SELECT (SELECT count(*)::int FROM pg_namespace WHERE nspname LIKE 'multimedia\\_%') AS schemas,
      to_regrole('multimedia_app') IS NULL AS role_gone, to_regclass('public.profiles') IS NOT NULL AS profiles_kept`);
    expect(left).toEqual({ schemas: 0, role_gone: true, profiles_kept: true });
    await db.owner(await multimediaInstallSql());
  }],
];
