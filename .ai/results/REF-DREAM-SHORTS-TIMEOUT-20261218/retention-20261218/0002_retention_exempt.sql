-- REF-DREAM-SHORTS-RETENTION-EXEMPT-20261218: 보관 예외 계정(public.profiles.retention_exempt = true,
-- 관리자·시험 계정과 저장 구독 회원)의 탐색 프로젝트는 30일 자동 삭제에서 뺀다(만료 = infinity).
-- 앱 역할은 profiles를 읽을 수 없으므로, 판정은 INSERT 직전 트리거(주인 권한 함수)가 한다.
-- 앱 코드의 purge(expires_at <= now)·읽기 조건(expires_at > now)·RLS(expires_at > now)는 그대로 둔다.
-- 다시 실행하면 멈춘다(설치 대상 확인). 되돌리기: 맨 아래 주석.
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF to_regclass('dream_shorts_vault.projects') IS NULL
    OR to_regclass('public.profiles') IS NULL
    OR to_regprocedure('dream_shorts_vault.project_retention()') IS NOT NULL
    OR (SELECT pg_get_constraintdef(oid) FROM pg_constraint
        WHERE conrelid = 'dream_shorts_vault.projects'::regclass AND conname = 'projects_check')
       IS DISTINCT FROM 'CHECK ((expires_at = (created_at + ''30 days''::interval)))'
  THEN RAISE EXCEPTION 'SHORTS_VAULT_0002_TARGET'; END IF;
END $$;

CREATE FUNCTION dream_shorts_vault.project_retention() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.owner_id AND p.retention_exempt IS TRUE) THEN
    NEW.expires_at := 'infinity';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION dream_shorts_vault.project_retention() FROM PUBLIC;

CREATE TRIGGER project_retention BEFORE INSERT ON dream_shorts_vault.projects
  FOR EACH ROW EXECUTE FUNCTION dream_shorts_vault.project_retention();

ALTER TABLE dream_shorts_vault.projects DROP CONSTRAINT projects_check;
ALTER TABLE dream_shorts_vault.projects ADD CONSTRAINT projects_check
  CHECK (expires_at = created_at + interval '30 days' OR expires_at = 'infinity'::timestamptz);

-- 이미 저장된 예외 계정 프로젝트도 무기한으로 바꾼다.
UPDATE dream_shorts_vault.projects v SET expires_at = 'infinity'
  FROM public.profiles p WHERE p.id = v.owner_id AND p.retention_exempt IS TRUE AND v.expires_at <> 'infinity';
COMMIT;

-- 되돌리기(필요할 때만):
-- BEGIN;
-- UPDATE dream_shorts_vault.projects SET expires_at = created_at + interval '30 days' WHERE expires_at = 'infinity';
-- DROP TRIGGER project_retention ON dream_shorts_vault.projects;
-- DROP FUNCTION dream_shorts_vault.project_retention();
-- ALTER TABLE dream_shorts_vault.projects DROP CONSTRAINT projects_check;
-- ALTER TABLE dream_shorts_vault.projects ADD CONSTRAINT projects_check CHECK (expires_at = created_at + interval '30 days');
-- COMMIT;
