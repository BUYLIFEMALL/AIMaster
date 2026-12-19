import type { MemberFiles } from "@/lib/storage/member-files";

// 설치 SQL이 기대하는 공용 DB의 모양(회원 표와 Supabase 저장소 표)만 흉내 낸다. 합성 DB에서만 쓴다.
export const hostSchemaSql = `CREATE TABLE public.profiles (id uuid PRIMARY KEY, retention_exempt boolean NOT NULL DEFAULT false);
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  CREATE TABLE storage.objects (bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), PRIMARY KEY (bucket_id, name))`;
/** 슈퍼유저가 아닌 설치 계정에 운영의 postgres 계정만큼 저장소 권한을 준다. */
export const hostGrantsSql = (installer: string) => `GRANT ALL ON public.profiles TO ${installer}; GRANT USAGE ON SCHEMA storage TO ${installer};
  GRANT ALL ON storage.buckets, storage.objects TO ${installer}`;

/** 메모리 파일 저장소. stored로 내용과 경로를 확인한다. */
export function memoryFiles(stored = new Map<string, Buffer>()) {
  const files: MemberFiles = {
    put: async (path, bytes) => { stored.set(path, Buffer.from(bytes)); },
    get: async path => stored.get(path),
    remove: async paths => { for (const path of paths) stored.delete(path); },
  };
  return { files, stored };
}
