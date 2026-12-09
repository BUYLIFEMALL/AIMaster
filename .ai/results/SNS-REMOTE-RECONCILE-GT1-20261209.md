# SNS 원격 반영 및 배포 인수인계

2026-12-09 KST · Codex-master

| 작업 | 확인 결과 | 담당 및 다음 작업 |
| --- | --- | --- |
| 로컬·원격 분기 | `origin/master`의 실제 원격 끝은 12월 4일 `2049768a5`. 로컬 전용 1,124개, 원격 전용 43개, Git 가상 병합 충돌 경로 8개. | Codex-master가 원격 기준 검토 브랜치부터 반영. 전체 통합에는 SNS·음악의 충돌 경로별 검토가 필요하다. |
| 웹툰 푸시 | 원격 기준 브랜치 `codex/sns-webtoon-v138-20261209`의 코드 끝 `b2050fa6c`를 원격에서 재조회했다. 웹툰 경로 15개, 원본 커밋 4개. | Codex-master가 다른 SNS 커밋의 대상 범위와 원격 반영을 담당한다. |
| 웹툰 문서 | 공용 `docs/HANDOFF.md`와 `docs/PENDING_DEPLOYS.md`에 기존 수정이 있어 이번 인계는 이 파일에 기록했다. | Codex-master가 공용 문서 작성자의 변경이 정리된 뒤 관련 항목을 반영한다. |
| INSTA 보관함 | v1.88 고정 입력 `D:/PDS/_tmp/SNS-INSTA-V188-RELEASE-20261207`. 기존 격리 시험에서 지연·복구·늦은 응답 표시가 통과했다. | 다음 INSTA 단독 배포에서 사용한다. 현재 v1.87 운영 유지. |

웹툰 재적용 커밋은 `6ab037bd0`, `7edb98bdf`, `a4c886c98`, `a426860bd`다. 격리 브랜치 버전은 v1.38이며 사이드바는 하단 매뉴얼 한 항목과 현재 페이지 표시를 보존한다. `git diff --check`, LF 시험 입력에서 Node 시험 108/108과 TypeScript를 통과했다.

웹툰 운영은 12월 9일 01:59 배포 `dpl_AUDg7iFLfnZB1ArN912Zs5cpCn7n`에서 v1.38 Ready다. 카탈로그 v1.38, 복구 로직·화면·시험 파일 3개가 운영 소스와 일치한다. 새 빌드는 필요하지 않다. 두 탭 시험의 기존 결과는 별도 확인한다.

INSTA v1.88 고정 입력의 SHA-256은 332/332 일치했다. 현재 공식 운영 별칭 `auto-instagram-posting.buylife.xyz`는 v1.87 배포 `dpl_5gTjh1DiQKuLNwz4WRedV2JqgkAx`에 연결되어 있다.
