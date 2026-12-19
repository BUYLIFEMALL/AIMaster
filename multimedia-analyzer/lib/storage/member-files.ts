import "server-only";
import { createHash } from "node:crypto";
import { programAdminClient } from "../auth/aimaster-access";
import { checkStorageQuota } from "./storageQuota";

// 회원별 비공개 파일 저장소(Supabase Storage 버킷 multimedia-files). 2026-12-19 주인님 결정: 이미지·오디오를 DB 표 대신 여기에 둔다.
// - 경로 첫 칸은 항상 로그인 확인된 회원 id라 메인의 회원 사용량(member_storage_measure)과 저장 구독 정리에 자동으로 잡힌다.
// - 버킷은 비공개이고 브라우저용 정책이 없다. 읽기는 DB(회원별 RLS)에서 그 회원의 줄을 확인한 뒤 서버만 한다.
// - 파일 이름에 내용 지문을 넣어 같은 이름의 내용이 바뀌지 않는다.
export const memberFilesBucket = "multimedia-files";
export const fileSha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export type MemberFiles = {
  put(path: string, bytes: Buffer, contentType: string): Promise<void>;
  /** 파일이 없으면 undefined. 연결 오류는 예외. */
  get(path: string): Promise<Buffer | undefined>;
  remove(paths: string[]): Promise<void>;
};

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const pathShape = new RegExp(`^${uuid}/(style|audio)/${uuid}/[0-9a-z-]{1,80}$`);
const checked = (path: string) => { if (!pathShape.test(path)) throw new Error("Invalid member file path"); return path; };

export const memberFilePath = {
  preview: (owner: string, record: string, media: string) => checked(`${owner}/style/${record}/${media}`.toLowerCase()),
  original: (owner: string, record: string, test: string) => checked(`${owner}/style/${record}/${test}-source`.toLowerCase()),
  chunk: (owner: string, upload: string, offset: number, sha256: string) => checked(`${owner}/audio/${upload}/${offset}-${sha256}`.toLowerCase()),
};

/** 지문까지 확인해서 읽는다. 없거나 내용이 다르면 undefined. */
export async function readVerified(files: MemberFiles, path: string, sha256: string) {
  const bytes = await files.get(path);
  return bytes && fileSha256(bytes) === sha256 ? bytes : undefined;
}

/** 지우기 실패는 회원 작업을 막지 않는다. 남은 파일은 정리 라우트가 DB에 줄이 없는 파일로 찾아 지운다. */
export async function removeQuietly(files: MemberFiles, paths: string[]) {
  if (paths.length) await files.remove(paths).catch(() => undefined);
}

// 없는 파일은 storage-js 버전에 따라 status 404, 또는 status 400 + 응답 본문의 statusCode "404"로 온다.
const isMissing = (error: { status?: number; statusCode?: string }) => error.status === 404 || error.statusCode === "404";

export function openMemberFiles(): MemberFiles | null {
  const admin = programAdminClient();
  if (!admin) return null;
  const bucket = admin.storage.from(memberFilesBucket);
  return {
    async put(path, bytes, contentType) {
      const send = () => bucket.upload(checked(path), bytes, { contentType, upsert: true, cacheControl: "0" });
      // 유료 생성 결과를 잠깐의 연결 오류로 잃지 않게 한 번만 다시 올린다(같은 경로·같은 내용이라 겹쳐도 같다).
      if ((await send()).error && (await send()).error) throw new Error("Member file upload failed");
    },
    async get(path) {
      const { data, error } = await bucket.download(checked(path));
      if (error) {
        if (isMissing(error)) return undefined;
        throw new Error("Member file download failed");
      }
      return Buffer.from(await data.arrayBuffer());
    },
    async remove(paths) {
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await bucket.remove(paths.slice(i, i + 100).map(checked));
        if (error) throw new Error("Member file removal failed");
      }
    },
  };
}

/** 회원 저장공간이 남았는가(공용 판정). 유료 호출과 새 파일 저장 전에 부른다. */
export async function hasStorageRoom(owner: string, bytes = 0) {
  const admin = programAdminClient();
  return !admin || (await checkStorageQuota(admin, owner, bytes)).allowed;
}
