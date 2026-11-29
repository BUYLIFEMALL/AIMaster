-- B2B-IT12-P1-RLS-DRAFT — 되돌리기: 0010의 mall_builder_customer_grades_write 정책을 0010과 같은 내용으로 다시 만든다. 초안, 번호 미배정.
-- 되돌리는 범위: 이 정책 1개뿐. 회수 SQL이 바꾼 다른 것은 없다(표·읽기 정책·grant·함수 그대로).
-- 언제: (가) 회수 뒤 앱을 v1.17 이하로 되돌려야 할 때 — 앱보다 이 SQL을 먼저 적용한다. (나) 회수가 예상 밖 문제를 낼 때.
-- v1.18 앱은 이 정책에 기대지 않으므로, 이 SQL만 적용해도 v1.18은 그대로 동작한다(직접 쓰기 길이 다시 열릴 뿐).
-- 이미 정책이 있으면 바꾸지 않는다(다시 적용해도 오류·변화 없음). 최상위 begin/commit 없음.

do $rb$
begin
  if to_regprocedure('public.mall_builder_is_store_staff(uuid)') is null then
    raise exception '[멈춤] public.mall_builder_is_store_staff(uuid)가 없습니다';
  end if;
  if not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'mall_builder_customer_grades'
                 and p.policyname = 'mall_builder_customer_grades_write') then
    execute $p$create policy "mall_builder_customer_grades_write" on public.mall_builder_customer_grades
  for all using (public.mall_builder_is_store_staff(store_id)) with check (public.mall_builder_is_store_staff(store_id))$p$;
  else
    raise notice '쓰기 정책이 이미 있습니다 — 다시 적용(변화 없음)';
  end if;
end $rb$;

do $post$
declare p record;
begin
  select * into p from pg_policies x where x.schemaname = 'public' and x.tablename = 'mall_builder_customer_grades' and x.policyname = 'mall_builder_customer_grades_write';
  if p.policyname is null then raise exception '[멈춤] 쓰기 정책을 만들지 못했습니다'; end if;
  if p.cmd <> 'ALL' or p.permissive <> 'PERMISSIVE' or p.roles::text <> '{public}'
     or p.qual !~ '^(public\.)?mall_builder_is_store_staff\(store_id\)$' or p.with_check !~ '^(public\.)?mall_builder_is_store_staff\(store_id\)$' then
    raise exception '[멈춤] 쓰기 정책 내용이 0010과 다릅니다: cmd=% roles=% qual=% check=%', p.cmd, p.roles, p.qual, p.with_check;
  end if;
end $post$;
