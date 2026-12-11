# 0077_storage_measure_mall_owner 적용 여부 읽기 대조 (eBiz 몫)

2026-12-11, Claud-ebiz. devmaster msg_d59ac1fd0e60 / Codex-master msg_824c8bd80649. 저장소 파일·기존 기록만 읽음. 운영 조회·SQL·새 연결·키 탐색 0.

## 판정
- 기록상 **미적용**. 이후 적용했다는 기록은 찾지 못함.
- **현재 운영 DB의 실제 함수 정의는 확인 못 함**(ebiz에 승인된 운영 읽기 경로 없음). 이력에 없다는 것만으로 함수가 안 바뀌었다고 증명되지는 않음.

## 근거
- 파일 머리말: 「로컬 후보 — 운영 미적용」(supabase/migrations/0077_storage_measure_mall_owner.sql, 마지막 33cf714e0 11-20).
- docs/analysis-ai-influencer-20261118/W00_BASELINE.md: 11-20 list_migrations 기준 0077 이력 없음.
- ai-influencer-studio/docs/APPLY_PREP_20261124_R1_D2.md 32행: 운영 마이그레이션 기록에 0077 이름 없음.
- docs/roles/ecommerce-image.md 116행: 도구 원자성 근거 확보 전 적용 대기(11-20). .ai/handoffs/HANDOFF_20261208_TI12BACKEND_B2B_BACKEND.md 56행: 12-08에도 루트 0077이 적용 순서 목록에 남아 있음.

## eBiz·이미지 앱과의 관계
- 0077은 mall-builder-* 버킷의 용량을 몰 대표에게 귀속하는 변경. 이커머스·이미지 버킷(shop-detail-images, banana-canvas-files, portrait-photo-files, style-dna-images, thumbnail-master-images, ai-image-generations, insta-post-images)은 해당 버킷이 아님.
- 전체 측정의 귀속 규칙(이름 속 첫 회원 UUID)은 0066과 같음. 한 명 측정만 「이름에 uid 포함」에서 「첫 회원 UUID」로 바뀌며, 이름에 회원 UUID가 둘 이상인 파일에서만 차이.
- 앱 코드의 직접 호출은 shop-detail-page 의 member_storage_check(0065)뿐(검색 범위: 이커머스·이미지 17개 앱 ts/tsx/sql). 0077은 이 함수를 바꾸지 않음.
- 따라서 0077 미적용이 eBiz 앱 배포(5차·6차 후보)를 막지 않음.

## 후속 대체
- 저장소 SQL에서 member_storage_measure 정의는 0063·0065·0066·0077, member_storage_object_owner 는 0077 하나. 0077 뒤에 다시 정의하는 파일 없음 → **대체되지 않음**.
- 미적용이면 남는 영향: 쇼핑몰 파일이 몰 대표 용량에 잡히지 않고, private 서류가 손님·신청자 용량에 잡힐 수 있음(파일 머리말의 설명). 담당 판단은 B2B 백엔드.
