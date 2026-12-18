-- 에드워드 견적 연락 이메일·이름 가명화(주인님 「1~10 승인 진행해」 10번, 2026-12-18, Claude-dev CC-REF-01).
-- 03과 같은 가짜 값(회원 id 해시). 원래 값은 03 백업 표(ref_p1_backup_20261215.changed)에 남긴다 → 03-backfill.rollback.sql로 되돌릴 수 있다(cleanup 전까지).
-- 대상이 이메일 1·이름 1이 아니면 전부 취소.
begin;
set local lock_timeout = '3s';
do $$
declare n_mail bigint; n_name bigint; c bigint;
begin
  select count(*) filter (where contact_email is not null and contact_email !~ '^demo-[0-9a-f]{12}@example\.invalid$'),
         count(*) filter (where contact_name is not null and contact_name !~ '^(admin:)?체험 회원( [0-9a-f]{6})?$')
    into n_mail, n_name from ext_edward_v2.quotes where user_id is not null;
  if n_mail <> 1 or n_name <> 1 then raise exception '대상 수가 다름(이메일 %, 이름 %) - 중단', n_mail, n_name; end if;

  insert into ref_p1_backup_20261215.changed (tbl, col, row_id, original, alias)
  select 'ext_edward_v2.quotes', 'contact_email', q.id::text, q.contact_email,
         'demo-' || left(encode(sha256(convert_to('aimaster-demo:' || q.user_id::text, 'UTF8')), 'hex'), 12) || '@example.invalid'
  from ext_edward_v2.quotes q
  where q.user_id is not null and q.contact_email is not null and q.contact_email !~ '^demo-[0-9a-f]{12}@example\.invalid$' for update of q;
  insert into ref_p1_backup_20261215.changed (tbl, col, row_id, original, alias)
  select 'ext_edward_v2.quotes', 'contact_name', q.id::text, q.contact_name,
         '체험 회원 ' || left(encode(sha256(convert_to('aimaster-demo:' || q.user_id::text, 'UTF8')), 'hex'), 6)
  from ext_edward_v2.quotes q
  where q.user_id is not null and q.contact_name is not null and q.contact_name !~ '^(admin:)?체험 회원( [0-9a-f]{6})?$' for update of q;

  update ext_edward_v2.quotes t set contact_email = b.alias from ref_p1_backup_20261215.changed b
   where b.tbl = 'ext_edward_v2.quotes' and b.col = 'contact_email' and b.row_id = t.id::text and t.contact_email = b.original;
  get diagnostics c = row_count; if c <> 1 then raise exception '이메일 바꾼 줄 % - 취소', c; end if;
  update ext_edward_v2.quotes t set contact_name = b.alias from ref_p1_backup_20261215.changed b
   where b.tbl = 'ext_edward_v2.quotes' and b.col = 'contact_name' and b.row_id = t.id::text and t.contact_name = b.original;
  get diagnostics c = row_count; if c <> 1 then raise exception '이름 바꾼 줄 % - 취소', c; end if;
end $$;
commit;
select tbl, col, count(*) as rows_in_backup from ref_p1_backup_20261215.changed group by 1, 2 order by 1, 2;
