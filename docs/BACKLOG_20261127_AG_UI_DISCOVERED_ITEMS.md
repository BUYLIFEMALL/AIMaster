# 작업 중 발견한 수정·개선 사항 및 마스터 개발 플랜 대기 리스트 등재 요청

- **작성일**: 2026-11-27
- **작성 세션**: Antigravity (`AG-UI-01`, `agy-win-design`)
- **목적**: 전사 사용자 매뉴얼 리뉴얼(83/83), `threads-content-ops` IMP-04~08, `B2B-STAFF-GRADES-A11Y` P3 대조 과정에서 발견한 미완료 수정·개선·배포·승인 대기 항목을 `Codex-master` 마스터 개발 플랜(`docs/MASTER_DEVELOPMENT_PLAN_20261116.md`) 작업 대기 리스트에 등재하기 위한 공식 취합표.
- **참고**: `docs/MASTER_DEVELOPMENT_PLAN_20261116.md`는 `Codex-master` 총괄 관리 파일이므로 직접 수정하지 않고 본 문서와 오케스트레이션 보고로 등재를 요청합니다.

---

## 1. 작업 대기 리스트 (마스터 개발 플랜 등재 요청 항목)

| 대기 ID | 우선순위 | 대상 | 구분 | 발견 내용 (근거) | 현재 상태 | 다음 조치 |
|:---:|:---:|---|---|---|---|---|
| **AGY-Q-01** | P1 | 메인 사이트 `platform_guides` 1단계 (`F-02a/b`, `F-06`, `F-07`) | 운영 DB 정리 | 백업 프로그램 가이드 2건 잔재, 도메인 이전 공지 `SNS sort_order=0` 상단 고정, Claude 가이드 구 모델명(`Claude 3.5`/`Claude 3`), Perplexity Search API 문구 보완 | 승인 자료 v3(`f4725237e`) + 드라이런/스냅샷/롤백 스크립트(`8ccc2b3aa`, `--dry-run` 5/5 PASS) 완료 | 주인님·Master 승인 후 행·링크 보존형 1단계 적용 |
| **AGY-Q-02** | P2 | 메인 사이트 `platform_guides` 2단계 (`F-03`, `F-04a/b`) | 중복 통합·코드 | 구글 Drive OAuth(`markdown-studio` 3곳), Threads 댓글 메타 앱(3곳), Instagram 릴스·댓글·DM(5곳) 중복 가이드 총 11곳 코드 참조 | 승인 자료 v3(`f4725237e`) 제출 완료 | 동일 UUID 안내 유지 이전 승인 후 하위 앱 11곳 UUID 교체 및 묶음 배포 |
| **AGY-Q-03** | P2 | `mall-builder` `admin/{staff,grades}/page.tsx` | 모바일·접근성 | `375px` 긴 무공백 이메일 4곳 넘침(`+251px`), 등급·할인율·최소마진 입력 10곳 높이 `30~34px`(<44px) | 격리 패치(`f8a935a7…`) 작성·검증 및 MacMini 공유 묶음 인계 완료(`msg_fa11fb7d8cc3`) | MacMini 독립 검수(AVS·AIF 이후) → Master 제품 반영 배정 |
| **AGY-Q-04** | P3 | `mall-builder` `admin/staff/invite-form.tsx` | 모바일·접근성 | P3 대조 중 추가 발견: `L16` 이메일 입력·`L19` 권한 체크박스 라벨·`L23` 초대 버튼·`L29` 링크 입력 4곳 `min-h-11`(44px) 미적용 | `.ai/results/B2B-STAFF-GRADES-P3-AG-UI-01.md` 별도 분리 기록 | `AGY-Q-03` 이후 별도 P3 후속 범위 배정 시 보완 |
| **AGY-Q-05** | P1 | `threads-content-ops` (`IMP-04`~`IMP-08`) | UI 실측·배포 | 로컬 구현·단위 48/48·Mac 집중 31/31 통과, 단 `375px`·키보드·ARIA·모달 런타임 실측 `NOT_RUN` (로컬 포트 3051 미실행) | 고정 범위(`1a594b91b`/`HEAD 4f009000`) 및 환경 보고 완료(`msg_194a72550d30`) | 격리 로컬 서버·제어 브라우저 승인 후 375px 실측 → 묶음 배포 승인 |
| **AGY-Q-06** | P2 | `mall-builder` `admin/suppliers/page.tsx` | 모바일·접근성 | 공급사 관리 화면 `44px` 터치 영역·`375px` 줄바꿈 후속 보완 | Master 보류(`msg_f47b59c63dce`, B2B Backend/Sub 범위 대조 대기) | Backend/Sub 범위 확정 후 배정 재개 |
| **AGY-Q-07** | P1 | 0번 규칙 `proxy.ts` 4개 앱 + 전사 매뉴얼 35개 앱 | 묶음 배포 대기 | `image-convert-studio`·`style-dna-analyzer`·`ai-doc-chatbot`·`cinematic-storyboard-studio` `/robots.txt`·`/ai.txt` 로그인 차단 수정 및 35개 앱 매뉴얼 현행화(모두 로컬 커밋·미배포) | 커밋 `6600f3142`, `1a594b91b`, `8e645862e`, `29493180e`, `11c6790c6`, `02ae55ac6`, `0e2e6aa2e`, `06645156a` (각 담당 공유 완료, `four-cut-comics`는 다음 묶음 편입 확정) | 각 프로그램 다음 승인 배포 묶음에 포함 (단독 배포 금지) |
| **AGY-Q-08** | P3 | `mall-builder` 로그인 UI 3대 시안 (122·123·124번) | 디자인 결정 | B2B 쇼핑몰 로그인 UI 디자인 3대 시안 중 채택 및 구현 범위 미확정 | 주인님 결정 대기 (`docs/roles/design.md`) | 시안 채택 후 구현 착수 |

---

## 2. 추가 관찰 참고 사항 (Master 전용 확인)
- `docs/MASTER_DEVELOPMENT_PLAN_20261116.md` 46~60행 부근(2026-11-27 02:39 KST 섹션)에 UTF-8/CP949 인코딩 깨짐 문자가 관찰되었습니다(읽기 전용 확인, 직접 수정하지 않음).
