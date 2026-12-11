# 이커머스·이미지 17개 앱 타입 검사·시험 (읽기 점검)

2026-12-11, Claud-ebiz. 기준 로컬 master 4033313b6 의 격리 사본(npm ci --ignore-scripts). 공유 변경 0. build·화면 검수는 하지 않음.

- tsc: 17/17 통과.
- 시험: 통과 1404, 실패 0, 건너뜀 13 (shop-detail-page 12, free-image-studio 1).
- 앱별 통과: shop-detail-page 61, shop-order-report 50, smartstore-register 38, esm-register 20, coupang-ops 150, elevenst-register 44, seller-label-docs 48, image-convert-studio 83, trending-product-finder 88, emotion-writer 85, style-dna-analyzer 47, thumbnail-master 38, portrait-photo 47, banana-canvas 143, fashion-style 21, ai-image-studio 51, free-image-studio 390.
- 참고: 이웃 앱 파일이 필요한 시험이 있음(shop-detail-page → shorts-onestop-studio/src/lib). trending-product-finder 의 test:fixtures 는 여기 포함 안 됨(별도 후보 b32556fa).
