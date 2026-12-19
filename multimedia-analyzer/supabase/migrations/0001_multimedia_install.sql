-- 멀티미디어 분석 자동화 DB 설치 (Claude-dev CC-REF-01, 2026-12-19)
-- 대상: AIMaster 공용 DB(ref esgxyikcnnvmlhygjkth). 새 스키마 4개와 전용 접속 계정 1개만 만들고, 기존 표는 읽기만 한다.
--   multimedia_style    이미지 분석 보관함(records·media·originals)과 생성 요청 원장(requests)
--   multimedia_audio    오디오 업로드·분석 결과(uploads·chunks)
--   multimedia_shorts   영상 탐색 프로젝트·프롬프트 세트·요청 기록
--   multimedia_settings 회원별 설정 1줄(키 값은 공용 public.user_api_keys에 있고 여기에는 없다)
-- 이미지·오디오 파일은 DB가 아니라 비공개 저장소 버킷 multimedia-files에 <회원 id>/… 경로로 둔다(주인님 결정 2026-12-19).
--   표에는 지문(SHA-256)과 크기만 남긴다. 버킷에는 브라우저용 정책을 만들지 않으므로 서버 키로만 읽고 쓴다.
-- 회원 구분: 모든 표는 owner_id + 강제 RLS. 서버가 로그인 확인 뒤 거래 안에서만 multimedia.owner_id를 정한다.
-- 설치 뒤: multimedia_app은 NOLOGIN이다. 비밀번호와 LOGIN은 운영자가 따로 정한다(이 파일에 비밀번호 없음).
-- 다시 실행하면 첫 확인에서 멈춘다. 되돌리기: supabase/rollback/0001_multimedia_install.sql
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '5s';
DO $target$
BEGIN
  IF current_database() <> 'postgres'
    OR to_regnamespace('multimedia_style') IS NOT NULL OR to_regnamespace('multimedia_audio') IS NOT NULL
    OR to_regnamespace('multimedia_shorts') IS NOT NULL OR to_regnamespace('multimedia_settings') IS NOT NULL
    OR to_regrole('multimedia_app') IS NOT NULL
    OR to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL
    OR NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid = to_regclass('public.profiles')
      AND attname = 'retention_exempt' AND NOT attisdropped)
  THEN RAISE EXCEPTION 'MULTIMEDIA_INSTALL_TARGET'; END IF;
  -- 정리 함수가 버킷 파일 목록을 빠짐없이 볼 수 있어야 한다(안 보이는 파일을 없는 파일로 잘못 판정하지 않게).
  IF row_security_active('storage.objects') THEN RAISE EXCEPTION 'MULTIMEDIA_INSTALL_STORAGE_VISIBILITY'; END IF;
END $target$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('multimedia-files', 'multimedia-files', false, 16777216, ARRAY['image/webp', 'image/png', 'image/jpeg', 'application/octet-stream'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

CREATE ROLE multimedia_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS NOREPLICATION;
CREATE SCHEMA multimedia_style;
CREATE SCHEMA multimedia_audio;
CREATE SCHEMA multimedia_shorts;
CREATE SCHEMA multimedia_settings;

-- ── 이미지 분석 ─────────────────────────────────────────────────────────────
CREATE TABLE multimedia_style.records (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 100),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX style_records_created ON multimedia_style.records (owner_id, created_at DESC, id);

CREATE TABLE multimedia_style.media (
  owner_id uuid NOT NULL,
  record_id uuid NOT NULL,
  id uuid NOT NULL,
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  byte_length integer NOT NULL CHECK (byte_length BETWEEN 1 AND 8388608),
  PRIMARY KEY (owner_id, record_id, id),
  FOREIGN KEY (owner_id, record_id) REFERENCES multimedia_style.records (owner_id, id) ON DELETE RESTRICT
);

-- 생성 공급자가 준 원본 파일의 정보(형식·크기·SHA-256). 미리보기(media)와 함께 지워진다.
CREATE TABLE multimedia_style.originals (
  owner_id uuid NOT NULL,
  record_id uuid NOT NULL,
  test_id uuid NOT NULL,
  mime text NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 16384),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 16384),
  byte_length integer NOT NULL CHECK (byte_length BETWEEN 1 AND 16777216),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_id, record_id, test_id),
  FOREIGN KEY (owner_id, record_id, test_id) REFERENCES multimedia_style.media (owner_id, record_id, id) ON DELETE CASCADE
);

-- 같은 요청을 두 번 실행하지 않기 위한 원장(유료 생성 이중 과금 방지).
CREATE TABLE multimedia_style.requests (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
  outcome jsonb CHECK (outcome IS NULL OR jsonb_typeof(outcome) = 'object'),
  generation_record_id uuid,
  generation_model text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_id, id),
  CONSTRAINT style_generation_model_bound CHECK (generation_model IS NULL OR (generation_record_id IS NOT NULL AND generation_model IN (
    'seedream-5.5', 'flux-2-pro', 'gpt-image-2.6', 'flux-2-klein-4b', 'flux-2-dev', 'flux-2-klein-9b', 'flux-3.1-image', 'flux-3-image',
    'flux-2-flex', 'flux-2-max', 'z-image-turbo-replicate', 'seedream-4', 'seedream-5-lite', 'seedream-4.5', 'z-image-turbo-fal', 'gpt-image-2.6-flare')))
);
CREATE INDEX style_request_outcome_record ON multimedia_style.requests (owner_id,
  (COALESCE(outcome#>>'{body,record,id}', outcome#>>'{body,test,id}', outcome#>>'{body,comparison,baseline,testId}')))
  WHERE outcome IS NOT NULL;
CREATE UNIQUE INDEX style_one_pending_generation ON multimedia_style.requests (owner_id, generation_record_id)
  WHERE generation_record_id IS NOT NULL AND outcome IS NULL;

CREATE FUNCTION multimedia_style.guard_generation_model() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $fn$
BEGIN
  IF NEW.generation_model IS DISTINCT FROM OLD.generation_model
    OR (OLD.generation_model IS NOT NULL AND (NEW.owner_id, NEW.id, NEW.generation_record_id)
      IS DISTINCT FROM (OLD.owner_id, OLD.id, OLD.generation_record_id)) THEN
    RAISE EXCEPTION 'generation model binding is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION multimedia_style.guard_generation_model() FROM PUBLIC;
CREATE TRIGGER style_generation_model_guard
  BEFORE UPDATE OF owner_id, id, generation_record_id, generation_model ON multimedia_style.requests
  FOR EACH ROW EXECUTE FUNCTION multimedia_style.guard_generation_model();

-- ── 오디오 분석 ─────────────────────────────────────────────────────────────
CREATE TABLE multimedia_audio.uploads (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  request_id uuid NOT NULL,
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  credential_version int NOT NULL CHECK (credential_version >= 1),
  filename text NOT NULL CHECK (char_length(filename) BETWEEN 5 AND 255),
  size_bytes int NOT NULL CHECK (size_bytes BETWEEN 1 AND 104857600),
  received_bytes int NOT NULL DEFAULT 0 CHECK (received_bytes BETWEEN 0 AND size_bytes),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '30 minutes'),
  status text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'uploaded', 'analyzing', 'completed', 'failed', 'cancelled', 'expired')),
  analysis_id uuid,
  analysis_hash text CHECK (analysis_hash ~ '^[0-9a-f]{64}$'),
  report jsonb CHECK (jsonb_typeof(report) = 'object'),
  code text,
  provider_file text CHECK (provider_file ~ '^files/[a-z0-9][a-z0-9-]{0,39}$'),
  cleanup text NOT NULL DEFAULT 'none' CHECK (cleanup IN ('none', 'pending', 'done', 'unconfirmed')),
  PRIMARY KEY (owner_id, id),
  UNIQUE (owner_id, request_id),
  CHECK ((analysis_id IS NULL) = (analysis_hash IS NULL)),
  CHECK (status NOT IN ('analyzing', 'completed', 'failed') OR (analysis_id IS NOT NULL AND received_bytes = size_bytes)),
  CHECK ((status = 'completed') = (report IS NOT NULL)),
  CHECK ((cleanup = 'pending') = (provider_file IS NOT NULL))
);
CREATE INDEX audio_upload_active ON multimedia_audio.uploads (owner_id, expires_at) WHERE status IN ('uploading', 'uploaded', 'analyzing');

CREATE TABLE multimedia_audio.chunks (
  owner_id uuid NOT NULL,
  upload_id uuid NOT NULL,
  offset_bytes int NOT NULL CHECK (offset_bytes >= 0 AND offset_bytes < 104857600 AND offset_bytes % 2097152 = 0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  byte_length integer NOT NULL CHECK (byte_length BETWEEN 1 AND 2097152 AND offset_bytes + byte_length <= 104857600),
  PRIMARY KEY (owner_id, upload_id, offset_bytes),
  FOREIGN KEY (owner_id, upload_id) REFERENCES multimedia_audio.uploads (owner_id, id) ON DELETE RESTRICT
);

-- ── 영상 분석 ───────────────────────────────────────────────────────────────
CREATE TABLE multimedia_shorts.prompt_sets (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object' AND octet_length(document::text) <= 262144),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX shorts_prompt_sets_created ON multimedia_shorts.prompt_sets (owner_id, created_at DESC, id);

CREATE TABLE multimedia_shorts.projects (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 1000000),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object' AND octet_length(document::text) <= 524288),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT shorts_project_expiry CHECK (expires_at = created_at + interval '30 days' OR expires_at = 'infinity'::timestamptz),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX shorts_projects_updated ON multimedia_shorts.projects (owner_id, updated_at DESC, id);
CREATE INDEX shorts_projects_expiry ON multimedia_shorts.projects (owner_id, expires_at);

CREATE TABLE multimedia_shorts.requests (
  owner_id uuid NOT NULL,
  id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('prompt_set', 'project')),
  input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
  outcome jsonb NOT NULL CHECK (jsonb_typeof(outcome) = 'object' AND octet_length(outcome::text) <= 4096),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX shorts_requests_created ON multimedia_shorts.requests (owner_id, created_at);

-- 보관 예외 회원(public.profiles.retention_exempt)의 프로젝트는 만료 없이 저장한다.
-- 전용 계정은 profiles를 읽을 수 없으므로 주인 권한 함수가 판정만 한다.
CREATE FUNCTION multimedia_shorts.project_retention() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.owner_id AND p.retention_exempt IS TRUE) THEN
    NEW.expires_at := 'infinity';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION multimedia_shorts.project_retention() FROM PUBLIC;
CREATE TRIGGER project_retention BEFORE INSERT ON multimedia_shorts.projects
  FOR EACH ROW EXECUTE FUNCTION multimedia_shorts.project_retention();

-- ── 회원별 설정 ─────────────────────────────────────────────────────────────
CREATE TABLE multimedia_settings.member_settings (
  owner_id uuid PRIMARY KEY,
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object' AND octet_length(settings::text) <= 32768),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ── 회원 구분(강제 RLS) ─────────────────────────────────────────────────────
-- maintenance 정책은 표 주인(설치 계정)의 정리 작업용이다. 전용 계정에는 적용되지 않는다.
DO $rls$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['multimedia_style.records', 'multimedia_style.media', 'multimedia_style.originals', 'multimedia_style.requests',
    'multimedia_audio.uploads', 'multimedia_audio.chunks', 'multimedia_shorts.prompt_sets', 'multimedia_shorts.projects',
    'multimedia_shorts.requests', 'multimedia_settings.member_settings'] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON %s FROM PUBLIC', item);
    EXECUTE format('CREATE POLICY maintenance ON %s FOR ALL TO CURRENT_USER USING (true) WITH CHECK (true)', item);
    IF item <> 'multimedia_shorts.projects' THEN
      EXECUTE format($policy$CREATE POLICY member_owner ON %s FOR ALL TO multimedia_app
        USING (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid)
        WITH CHECK (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid)$policy$, item);
    END IF;
  END LOOP;
END $rls$;
-- 만료된 프로젝트는 새로 넣거나 덮어쓸 수 없다. 읽기·삭제는 본인 것 전부(서버가 만료분을 지울 수 있어야 한다).
CREATE POLICY member_read ON multimedia_shorts.projects FOR SELECT TO multimedia_app
  USING (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid);
CREATE POLICY member_insert ON multimedia_shorts.projects FOR INSERT TO multimedia_app
  WITH CHECK (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid AND expires_at > clock_timestamp());
CREATE POLICY member_update ON multimedia_shorts.projects FOR UPDATE TO multimedia_app
  USING (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid AND expires_at > clock_timestamp())
  WITH CHECK (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid AND expires_at > clock_timestamp());
CREATE POLICY member_delete ON multimedia_shorts.projects FOR DELETE TO multimedia_app
  USING (owner_id = nullif(current_setting('multimedia.owner_id', true), '')::uuid);

-- ── 전용 계정 권한(필요한 만큼만) ───────────────────────────────────────────
REVOKE ALL ON SCHEMA multimedia_style, multimedia_audio, multimedia_shorts, multimedia_settings FROM PUBLIC;
GRANT USAGE ON SCHEMA multimedia_style, multimedia_audio, multimedia_shorts, multimedia_settings TO multimedia_app;
GRANT SELECT, INSERT ON multimedia_style.records, multimedia_style.media, multimedia_style.originals, multimedia_style.requests TO multimedia_app;
GRANT UPDATE (revision, document) ON multimedia_style.records TO multimedia_app;
GRANT UPDATE (outcome) ON multimedia_style.requests TO multimedia_app;
GRANT DELETE ON multimedia_style.records, multimedia_style.media TO multimedia_app;
GRANT SELECT ON multimedia_audio.uploads, multimedia_audio.chunks TO multimedia_app;
GRANT INSERT (owner_id, id, request_id, request_hash, credential_version, filename, size_bytes) ON multimedia_audio.uploads TO multimedia_app;
GRANT UPDATE (received_bytes, status, analysis_id, analysis_hash, report, code, provider_file, cleanup) ON multimedia_audio.uploads TO multimedia_app;
GRANT INSERT, DELETE ON multimedia_audio.chunks TO multimedia_app;
GRANT SELECT, INSERT, DELETE ON multimedia_shorts.prompt_sets, multimedia_shorts.projects, multimedia_shorts.requests TO multimedia_app;
GRANT UPDATE (revision, document, updated_at) ON multimedia_shorts.projects TO multimedia_app;
GRANT SELECT, INSERT ON multimedia_settings.member_settings TO multimedia_app;
GRANT UPDATE (settings, updated_at) ON multimedia_settings.member_settings TO multimedia_app;

-- ── 30일 정리 ───────────────────────────────────────────────────────────────
-- 생성일에서 30일이 지난 회원 데이터를 지운다. 보관 예외 회원은 뺀다. 판정은 실행할 때마다 profiles에서 다시 읽는다.
-- 30분 넘게 끝나지 않은 오디오 업로드는 만료로 바꾸고 조각을 지운다(모든 회원).
-- 저장 구독 회원의 파일은 메인 중앙 정리가 요금제 기간에 맞춰 지운다. 그렇게 원본 이미지가 사라진 30일 지난 기록은 여기서 함께 지운다.
-- 이 함수는 표의 줄만 지운다. 줄이 없어진 파일은 서버 정리 라우트(/api/cron/files)가 저장소 API로 지운다(SQL로 storage.objects를 지우지 않는다).
-- 한 번에 표마다 batch줄까지만 처리하고, 쓰는 중인 줄은 건너뛰어 다음 실행에 맡긴다. 전용 계정은 실행할 수 없다.
CREATE FUNCTION multimedia_settings.purge_expired(batch integer DEFAULT 200) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = pg_catalog AS $fn$
DECLARE
  cutoff constant timestamptz := clock_timestamp() - interval '30 days';
  files_visible constant boolean := NOT row_security_active('storage.objects');
  item record;
  stale int := 0; uploads int := 0; records int := 0; style_requests int := 0;
  prompt_sets int := 0; projects int := 0; shorts_requests int := 0; settings int := 0;
BEGIN
  IF batch IS NULL OR batch NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'MULTIMEDIA_PURGE_BATCH'; END IF;

  FOR item IN SELECT owner_id, id FROM multimedia_audio.uploads
    WHERE expires_at <= clock_timestamp() AND status IN ('uploading', 'uploaded', 'analyzing')
    ORDER BY expires_at LIMIT batch FOR UPDATE SKIP LOCKED LOOP
    UPDATE multimedia_audio.uploads u SET status = 'expired', code = 'expired' WHERE (u.owner_id, u.id) = (item.owner_id, item.id);
    DELETE FROM multimedia_audio.chunks c WHERE (c.owner_id, c.upload_id) = (item.owner_id, item.id);
    stale := stale + 1;
  END LOOP;

  FOR item IN SELECT owner_id, id FROM multimedia_audio.uploads t WHERE t.created_at < cutoff
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE)
    ORDER BY t.created_at LIMIT batch FOR UPDATE SKIP LOCKED LOOP
    DELETE FROM multimedia_audio.chunks c WHERE (c.owner_id, c.upload_id) = (item.owner_id, item.id);
    DELETE FROM multimedia_audio.uploads u WHERE (u.owner_id, u.id) = (item.owner_id, item.id);
    uploads := uploads + 1;
  END LOOP;

  FOR item IN SELECT owner_id, id FROM multimedia_style.records t WHERE t.created_at < cutoff
    AND (NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE)
      OR (files_visible AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'multimedia-files'
        AND o.name = t.owner_id::text || '/style/' || t.id::text || '/' || t.id::text)))
    ORDER BY t.created_at LIMIT batch FOR UPDATE SKIP LOCKED LOOP
    DELETE FROM multimedia_style.media m WHERE (m.owner_id, m.record_id) = (item.owner_id, item.id);
    DELETE FROM multimedia_style.records r WHERE (r.owner_id, r.id) = (item.owner_id, item.id);
    records := records + 1;
  END LOOP;

  DELETE FROM multimedia_style.requests q USING (SELECT owner_id, id FROM multimedia_style.requests t WHERE t.created_at < cutoff
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE)
    LIMIT batch FOR UPDATE SKIP LOCKED) due WHERE (q.owner_id, q.id) = (due.owner_id, due.id);
  GET DIAGNOSTICS style_requests = ROW_COUNT;

  DELETE FROM multimedia_shorts.prompt_sets s USING (SELECT owner_id, id FROM multimedia_shorts.prompt_sets t WHERE t.created_at < cutoff
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE)
    LIMIT batch FOR UPDATE SKIP LOCKED) due WHERE (s.owner_id, s.id) = (due.owner_id, due.id);
  GET DIAGNOSTICS prompt_sets = ROW_COUNT;

  -- 저장한 뒤 보관 예외가 켜지거나 꺼진 회원의 프로젝트 만료를 지금 상태에 맞춘 다음 지운다.
  UPDATE multimedia_shorts.projects t SET expires_at = 'infinity' WHERE t.expires_at <> 'infinity'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE);
  UPDATE multimedia_shorts.projects t SET expires_at = t.created_at + interval '30 days' WHERE t.expires_at = 'infinity'
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.owner_id AND p.retention_exempt IS TRUE);
  DELETE FROM multimedia_shorts.projects j USING (SELECT owner_id, id FROM multimedia_shorts.projects t
    WHERE t.expires_at <= clock_timestamp() LIMIT batch FOR UPDATE SKIP LOCKED) due WHERE (j.owner_id, j.id) = (due.owner_id, due.id);
  GET DIAGNOSTICS projects = ROW_COUNT;

  DELETE FROM multimedia_shorts.requests q USING (SELECT owner_id, id FROM multimedia_shorts.requests t
    WHERE t.created_at < cutoff LIMIT batch FOR UPDATE SKIP LOCKED) due WHERE (q.owner_id, q.id) = (due.owner_id, due.id);
  GET DIAGNOSTICS shorts_requests = ROW_COUNT;

  -- 설정은 생성 데이터가 아니라 30일 대상이 아니다. 탈퇴해서 profiles에 없는 회원의 줄만 지운다.
  DELETE FROM multimedia_settings.member_settings s WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = s.owner_id);
  GET DIAGNOSTICS settings = ROW_COUNT;

  RETURN jsonb_build_object('stale_uploads', stale, 'uploads', uploads, 'records', records, 'style_requests', style_requests,
    'prompt_sets', prompt_sets, 'projects', projects, 'shorts_requests', shorts_requests, 'settings', settings);
END $fn$;
REVOKE ALL ON FUNCTION multimedia_settings.purge_expired(integer) FROM PUBLIC;

-- 어느 줄에도 속하지 않는 파일의 경로(올린 지 1시간 지난 것만 — 저장 중인 파일은 뺀다). 서버 정리 라우트만 쓴다.
CREATE FUNCTION multimedia_settings.unreferenced_files(batch integer DEFAULT 500) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
  SELECT o.name FROM storage.objects o
  CROSS JOIN LATERAL (SELECT string_to_array(o.name, '/') AS part) s
  WHERE o.bucket_id = 'multimedia-files' AND greatest(o.created_at, o.updated_at) < clock_timestamp() - interval '1 hour'
    AND CASE
      WHEN o.name ~ '^[0-9a-f-]{36}/style/[0-9a-f-]{36}/[0-9a-f-]{36}$' THEN NOT EXISTS (SELECT 1 FROM multimedia_style.media m
        WHERE (m.owner_id, m.record_id, m.id) = (part[1]::uuid, part[3]::uuid, part[4]::uuid))
      WHEN o.name ~ '^[0-9a-f-]{36}/style/[0-9a-f-]{36}/[0-9a-f-]{36}-source$' THEN NOT EXISTS (SELECT 1 FROM multimedia_style.originals g
        WHERE (g.owner_id, g.record_id, g.test_id) = (part[1]::uuid, part[3]::uuid, left(part[4], 36)::uuid))
      WHEN o.name ~ '^[0-9a-f-]{36}/audio/[0-9a-f-]{36}/[0-9]{1,9}-[0-9a-f]{64}$' THEN NOT EXISTS (SELECT 1 FROM multimedia_audio.chunks c
        WHERE (c.owner_id, c.upload_id, c.offset_bytes) = (part[1]::uuid, part[3]::uuid, split_part(part[4], '-', 1)::int)
          AND c.sha256 = split_part(part[4], '-', 2))
      ELSE false END
  ORDER BY o.created_at LIMIT least(greatest(batch, 1), 1000)
$fn$;
REVOKE ALL ON FUNCTION multimedia_settings.unreferenced_files(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION multimedia_settings.unreferenced_files(integer) TO multimedia_app;
COMMIT;
