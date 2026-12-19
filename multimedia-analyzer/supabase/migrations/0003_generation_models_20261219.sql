-- 이미지 생성 허용 모델에 xAI Grok 2종, Ideogram v4 2종, Recraft v4.1 추가(2026-12-19 주인님 승인).
-- 기존 허용 값은 모두 그대로 두는 확장이다. 자료는 바꾸지 않는다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE multimedia_style.requests
  DROP CONSTRAINT style_generation_model_bound,
  ADD CONSTRAINT style_generation_model_bound CHECK (generation_model IS NULL OR (generation_record_id IS NOT NULL AND generation_model IN (
    'seedream-5.5', 'flux-2-pro', 'gpt-image-2.6', 'flux-2-klein-4b', 'flux-2-dev', 'flux-2-klein-9b', 'flux-3.1-image', 'flux-3-image', 'flux-2-flex', 'flux-2-max', 'z-image-turbo-replicate', 'seedream-4', 'seedream-5-lite', 'seedream-4.5', 'z-image-turbo-fal', 'gpt-image-2.6-flare', 'grok-imagine-image-2', 'grok-imagine-image', 'ideogram-v4-turbo', 'ideogram-v4-quality', 'recraft-v4.1')));
COMMIT;
