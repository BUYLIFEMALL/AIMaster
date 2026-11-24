-- 결함 C(2026-11-24, 주인님 채팅 승인): 실거래 알림을 받는 곳(telegram·email·kakao)마다 기록해,
-- 실패한 받는 곳만 다음 회차에 다시 보낸다. 기존 행은 null 그대로 = 예전 방식대로 「모든 받는 곳에 보냄」으로 본다.
-- 되돌리기: alter table public.commercial_land_user_trades drop column notified_channels;
alter table public.commercial_land_user_trades
  add column if not exists notified_channels text[];

comment on column public.commercial_land_user_trades.notified_channels is
  '성공한 받는 곳 목록(telegram·email·kakao). null = 2026-11-24 이전 기록(모든 받는 곳에 보낸 것으로 봄)';
