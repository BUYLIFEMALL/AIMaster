-- Apply after the v1.33 production deployment serves the archive.
update public.programs
set version = 'v1.33'
where slug = 'music-video-studio' and version = 'v1.32';
