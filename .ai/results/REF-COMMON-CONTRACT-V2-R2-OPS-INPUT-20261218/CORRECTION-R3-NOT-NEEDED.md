# 정정: 계약 v2는 이미 운영 반영됨 — R3 재기준화 불필요 (2026-12-18)

Claude-dev `CC-REF-01`. Master msg_1a464376c809(R3 착수 승인)을 받고 대조하다 확인. **R3를 만들지 않았다. 운영 쓰기·푸시·배포 0.** 앞 문서 `OPS-INPUT.md`의 「선행 조건 2건」은 틀린 판단이었다.

## 확인한 사실(읽기 전용)
- 운영 DB(esgxyikcnnvmlhygjkth): `reference_catalog_verdict`·`reference_catalog_controls` 표(열 구성 = R2 SQL1과 같음), 함수 snapshot·save·attest·state·cards·layout_from, `reference_demo_catalog_allows` 있음. 판정 1행 `written_at` 2026-12-17 04:03:53Z, 잠금 `access_controls_enabled=false`(changed_by SQL1, 04:03:12Z) → **SQL1·attest·SQL2 적용됨, SQL3 미적용.** 마이그레이션 표에는 기록 없음.
- 메인: `c61a239afe4`(Codex-classmaster, 12-17 19:30, 원격 origin/master)에 canon 6개·catalog.ts·settings.ts(snapshot·save 사용)·actions·page·reference-manager·package.json/lock 반영. 운영 판 `dpl_A9vmwUELCQTXwg8fyS5Y2N72XxXF`(12-18 00:17 생성)는 그 뒤 판이고 `/references` 200(blocked면 503).
- 드림: 운영 판 `dpl_MxVTd8kt…` 소스에 `catalogAllows`(DREAM.patch 내용) 이미 포함. 그래서 패치가 「적용 안 됨」으로 보였다.
- 로컬 master는 origin/master보다 137개 뒤에 있어 로컬 `reference-manager.tsx`(335dfb63)는 옛 판이다. 원격 판은 15a1d567.

## 남은 것
- SQL3(숨김·등급 잠금 해제)만 남음 — 세 앱 입장·RLS 검증 뒤 별도 승인.
- 확인 권장: 메인 운영 판이 c61a239afe4를 포함하는지 배포 기록으로 확정(누가 접수했는지), 적용 기록(SQL1·attest·SQL2)을 남긴 문서 위치.
