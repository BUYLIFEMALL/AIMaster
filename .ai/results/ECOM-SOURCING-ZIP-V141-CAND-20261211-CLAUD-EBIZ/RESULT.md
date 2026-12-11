# 상품소싱 v1.41 확장 ZIP 후보

2026-12-11, Claud-ebiz. devmaster msg_3c0d27d9f8d8 / Codex-master msg_b86239a6af04. 공용 ZIP 교체·배포 0.

- 후보: trending-product-finder-extension-v141.zip, sha256 bede87085616075f963835e806b47c71c1a0d1f443dc82de56b19cc45c99ee18, 16파일(FILES.txt 파일별 지문)
- 만든 법: 로컬 master HEAD 격리 사본 + 공유 작업본 manifest(1.41) → node scripts/build-extension-archive.mjs
- 확인: manifest 1.41.0/v1.41(= lib/version.ts APP_VERSION v1.41), NOTICE 있음, 운영 ZIP과 파일 목록·내용 일치(줄바꿈 정규화), CRC 정상
- 다운로드 참조: coupang-reviews·naver-reviews·Sidebar·api/extension/version·popup.js 모두 trending-product-finder-extension-latest.zip (이름 변화 없음)
- 남은 것: 저장소에 커밋된 ZIP(1.40, 721fc84a…) 교체는 승인 순번 뒤. 고정 v1.42 입력과 별개.
