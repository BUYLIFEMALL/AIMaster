-- 0003 되돌리기: 새 모델로 만든 기록이 하나라도 있으면 제약 추가가 실패해 아무것도 바뀌지 않는다(자료를 지우지 않는다).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE multimedia_style.requests
  DROP CONSTRAINT style_generation_model_bound,
  ADD CONSTRAINT style_generation_model_bound CHECK (generation_model IS NULL OR (generation_record_id IS NOT NULL AND generation_model IN (
    'seedream-5.5', 'flux-2-pro', 'gpt-image-2.6', 'flux-2-klein-4b', 'flux-2-dev', 'flux-2-klein-9b', 'flux-3.1-image', 'flux-3-image', 'flux-2-flex', 'flux-2-max', 'z-image-turbo-replicate', 'seedream-4', 'seedream-5-lite', 'seedream-4.5', 'z-image-turbo-fal', 'gpt-image-2.6-flare')));
COMMIT;
