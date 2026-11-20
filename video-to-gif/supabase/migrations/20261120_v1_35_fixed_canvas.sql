-- v1.35(2026-11-20): 녹화 중 크기가 바뀐 영상의 GIF 뒷부분 깨짐/일부 오류 수정 — 첫 장면 크기 고정 캔버스 + 장면마다 비율 유지·가운데 여백(389a12a07),
-- 길이·썸네일이 없어도 첫 장면 크기 보존(b4ba68bc5). 크기 고정 영상은 결과 바이트 동일. 확장 ZIP version_name도 v1.35(핵심 원칙 10, 확장 코드 변경 없음).
-- 대상: ① AIMaster 운영(ref esgxyikcnnvmlhygjkth). 되돌리기: version·extension_version을 'v1.34'로.
update public.programs
   set version = 'v1.35',
       extension_version = 'v1.35',
       updated_at = now()
 where slug = 'video-to-gif';

select slug, version, extension_version from public.programs where slug = 'video-to-gif';
