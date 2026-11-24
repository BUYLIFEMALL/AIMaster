-- insta-post-images 게시 표식 활성화 — 관리자 승인 회차 전용 고정 SQL 후보 (2026-11-24, CC-SNS-01)
-- ★ 후보. 앱·RPC로 부르지 않는다. 주인님 승인 회차에서 이 파일 그대로(고정 SHA) 한 번 실행한다.
-- 사전 상태가 하나라도 다르면 아무것도 바꾸지 않고 멈춘다.
do $gate$
declare
  already integer;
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
  -- 3) 앱 역할이 등록 표에 직접 쓸 수 없어야 한다
  if has_table_privilege('service_role', 'public.storage_posting_tracked_buckets', 'INSERT')
     or has_table_privilege('authenticated', 'public.storage_posting_tracked_buckets', 'INSERT')
     or has_table_privilege('anon', 'public.storage_posting_tracked_buckets', 'INSERT') then
    raise exception 'AIF_GATE_APP_CAN_WRITE';
  end if;
  -- 4) 백필 완료: 대상 버킷에 남은 「게시 성공 근거가 있는 파일」 중 표식 없는 것 0 — 근거 목록은 승인 회차에서 mp_gate_evidence로 넘긴다
  if to_regclass('pg_temp.mp_gate_evidence') is null then
    raise exception 'AIF_GATE_NO_EVIDENCE: 사전 확인 목록(pg_temp.mp_gate_evidence)이 없습니다';
  end if;
  execute $q$select count(*) from pg_temp.mp_gate_evidence e
    where not exists (select 1 from public.member_posted_assets m where m.bucket_id = 'insta-post-images' and m.object_name = e.object_name)$q$
    into unmarked;
  if unmarked <> 0 then
    raise exception 'AIF_GATE_UNMARKED: 게시 근거가 있는데 표식이 없는 파일 %개', unmarked;
  end if;
  insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values ('insta-post-images', 'insta_auto_poster');
end $gate$;
