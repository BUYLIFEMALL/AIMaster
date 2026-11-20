-- v1.34(2026-11-20): 화면 녹화본(중간에 크기 바뀜) 변환이 0바이트 「완료」로 나가던 버그 수정(9d26cf18d·e5c092a3f)
-- + 공용 browser-mp4-encoder 사본 안정화(4936c5e72·2b9a06c9c) + 사용법 문구(d15c93983).
-- 확장 ZIP version_name도 v1.34(핵심 원칙 10, 확장 코드 변경 없음). 대상: ① AIMaster 운영(ref esgxyikcnnvmlhygjkth).
-- 되돌리기: version·extension_version을 'v1.33'으로(.ai/results/MOV-GIF-V134-RELEASE-CANDIDATE-CC-MOVIE-01.md §3).
update public.programs
   set version = 'v1.34',
       extension_version = 'v1.34',
       extension_download_url = 'https://video-to-gif.buylife.xyz/downloads/local-renderer/gif-renderer-extension-latest.zip',
       updated_at = now()
 where slug = 'video-to-gif';

select slug, version, extension_version from public.programs where slug = 'video-to-gif';
