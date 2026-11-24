-- insta-post-images 게시 표식 활성화 — 관리자 승인 회차 전용 고정 SQL 후보 v3 (2026-11-24, CC-SNS-01, Master msg_e76c0970ecaf·msg_967eaf00ab1c)
-- ★ 후보. 앱·RPC로 부르지 않는다. 이 파일은 **틀**이다: 승인 회차가 아래 세 자리표시를 채운 사본을 만들고, 그 사본의 SHA를 승인 기록에 고정한 뒤 한 번 실행한다.
--   __EXPECTED_COUNT__  : 승인된 근거 파일 개수(0 이상 정수)
--   __EXPECTED_DIGEST__ : 근거 파일 이름을 바이트 순서(C 정렬)로 정렬한 뒤, 각 이름을 「UTF-8 바이트 길이(10진수) + ':' + 이름」으로 적어
--                         구분자 없이 이은 문자열의 SHA-256 16진수 소문자 64자(길이 접두어라 이름에 줄바꿈·':'이 있어도 모호하지 않음)
--                         (0건이면 빈 문자열의 SHA-256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
--   __APPROVED_ZERO__   : 0건을 승인했으면 true, 아니면 false — 「검증을 빠뜨린 빈 목록」과 「승인된 0건」을 구별한다
-- 자리표시를 채우지 않은 틀을 그대로 실행하면 실행 오류(column "__expected_count__" does not exist)로 아무것도 바뀌지 않는다.
-- 근거 목록은 같은 세션의 임시표 pg_temp.mp_gate_evidence(object_name text)로 넘긴다. 사전 상태가 하나라도 다르면 아무것도 바꾸지 않고 멈춘다.
do $gate$
declare
  expected_count constant integer := __EXPECTED_COUNT__;
  expected_digest constant text := '__EXPECTED_DIGEST__';
  approved_zero constant boolean := __APPROVED_ZERO__;
  already integer;
  r text;
  p text;
  total integer;
  distinct_n integer;
  digest text;
  unmarked integer;
begin
  -- 1) 아직 등록되지 않았어야 한다
  select count(*) into already from public.storage_posting_tracked_buckets where bucket_id = 'insta-post-images';
  if already <> 0 then
    raise exception 'AIF_GATE_ALREADY: insta-post-images는 이미 등록돼 있습니다';
  end if;
  -- 2) 기록 함수가 있어야 한다(분리 후보 적용 뒤에만)
  if to_regprocedure('public.member_record_posted(uuid, text, text[], text, text, timestamptz)') is null then
    raise exception 'AIF_GATE_NO_RECORD_FN';
  end if;
  -- 3) 앱 역할이 등록 표에 어떤 쓰기 권한도 다시 갖고 있지 않아야 한다(표 단위 + 열 단위 INSERT·UPDATE)
  --    has_table_privilege는 열 단위 권한을 보지 않으므로 has_any_column_privilege로 따로 본다(PostgreSQL functions-info, privilege inquiry)
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    foreach p in array array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] loop
      if has_table_privilege(r, 'public.storage_posting_tracked_buckets', p) then
        raise exception 'AIF_GATE_APP_CAN_WRITE: % 역할이 % 권한을 갖고 있습니다', r, p;
      end if;
    end loop;
    foreach p in array array['INSERT', 'UPDATE'] loop
      if has_any_column_privilege(r, 'public.storage_posting_tracked_buckets', p) then
        raise exception 'AIF_GATE_APP_CAN_WRITE: % 역할이 열 단위 % 권한을 갖고 있습니다', r, p;
      end if;
    end loop;
  end loop;
  -- 4) 승인 상수가 올바른 모양이어야 한다
  if expected_count is null or expected_count < 0 then
    raise exception 'AIF_GATE_BAD_CONST: expected_count';
  end if;
  if expected_digest !~ '^[0-9a-f]{64}$' then
    raise exception 'AIF_GATE_BAD_CONST: expected_digest';
  end if;
  if expected_count = 0 and approved_zero is not true then
    raise exception 'AIF_GATE_EMPTY_NOT_APPROVED: 0건은 approved_zero = true로 승인돼야 합니다';
  end if;
  if approved_zero is true and expected_count <> 0 then
    raise exception 'AIF_GATE_ZERO_FLAG_MISMATCH';
  end if;
  -- 5) 근거 목록이 승인된 목록과 개수·내용 모두 같아야 한다
  if to_regclass('pg_temp.mp_gate_evidence') is null then
    raise exception 'AIF_GATE_NO_EVIDENCE: 사전 확인 목록(pg_temp.mp_gate_evidence)이 없습니다';
  end if;
  execute $q$select count(*) from pg_temp.mp_gate_evidence where object_name is null or object_name = ''$q$ into total;
  if total <> 0 then
    raise exception 'AIF_GATE_EVIDENCE_BLANK: 근거 목록에 빈 이름 % 줄', total;
  end if;
  execute $q$select count(*), count(distinct object_name),
      encode(sha256(convert_to(coalesce(string_agg(
        octet_length(convert_to(object_name, 'UTF8'))::text || ':' || object_name, '' order by object_name collate "C"), ''), 'UTF8')), 'hex')
    from pg_temp.mp_gate_evidence$q$ into total, distinct_n, digest;
  if total <> distinct_n then
    raise exception 'AIF_GATE_EVIDENCE_DUPLICATE: 근거 목록에 중복 % 줄', total - distinct_n;
  end if;
  if total <> expected_count then
    raise exception 'AIF_GATE_EVIDENCE_COUNT: 근거 %개, 승인 %개', total, expected_count;
  end if;
  if digest <> expected_digest then
    raise exception 'AIF_GATE_EVIDENCE_DIGEST: 근거 목록 내용이 승인된 목록과 다릅니다';
  end if;
  -- 6) 근거 파일은 모두 표식이 있어야 한다(백필 완료)
  execute $q$select count(*) from pg_temp.mp_gate_evidence e
    where not exists (select 1 from public.member_posted_assets m where m.bucket_id = 'insta-post-images' and m.object_name = e.object_name)$q$
    into unmarked;
  if unmarked <> 0 then
    raise exception 'AIF_GATE_UNMARKED: 게시 근거가 있는데 표식이 없는 파일 %개', unmarked;
  end if;
  insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values ('insta-post-images', 'insta_auto_poster');
end $gate$;
