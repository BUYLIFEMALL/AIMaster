# BLOG-AGENT-V233-COMPLETED-ONLY — 결과 (CC-BLOG-01 Claude-subblog)

- 날짜: 2026-11-30 · 배정 Master `msg_6a5d456a0d40` · 검수 Master·맥미니
- 범위: 운영 중인 `naver-blog-agent` v2.33의 Perplexity 기본 수집(Agent API)에서 명시적 `status: "completed"`만 통과하게 고친 격리 후보입니다.
- 이유: 티스토리 맥 반례 `msg_b586eb57a562`와 같은 결함입니다.
- 하지 않은 것: 실제 API, 공유 반영, 빌드, 배포는 모두 0입니다.

## 1. 사전 확인

- 기준은 운영 v2.33 고정 판 `2d56204b1`(release `606c82981`, 앱 트리 `a67cf858`)입니다. `src/lib/collector.ts` blob `c93518fa`는 v2.33 판, 지금 공유 HEAD, 작업 파일이 모두 같습니다. v2.33 뒤 앱 폴더 변경은 문서 커밋 2건뿐입니다.
- 점유: 예전 `BLOG-AGENT-PPLX-PARTIAL-GUARD`·`BLOG-AGENT-PPLX-COST-CAP-APPLY`는 해제돼 있었습니다. 이번 작업은 `BLOG-AGENT-V233-COMPLETED-ONLY`로 등록했습니다(격리만). 진행 중 작업표에 겹치는 항목은 없었습니다.
- 고지: `NOTICE`, `public/ai.txt`, `public/robots.txt`, `extension/NOTICE` 모두 있었습니다.
- 공유 작업본: `naver-blog-agent/supabase/.temp/`(추적 안 됨, 다른 세션 것으로 보임) 말고는 변경이 없었습니다. 손대지 않았습니다.

## 2. 후보

- 격리 위치: `D:/PDS/_tmp/BLOG-AGENT-V233-COMPLETED-ONLY` (GT1). 기준 커밋 `4313cf1`(앱 트리 `a67cf858`) → 후보 `9246597`(앱 트리 `6e24ffd34db89706a6886692be576e16c263194e`)
- 패치 `candidate.patch`: 84줄, sha256 `fadd24168527a3b2f4ef6848e7d7dc1722c1c316f13665221bcd8282481a698a`
- 바뀐 파일: 정확히 2개, +36/−1

| 파일 | v2.33 blob | 후보 blob | 변경 |
|---|---|---|---|
| `src/lib/collector.ts` | `c93518fa45cb` | `00f2b6f802fb` | +5: 새 문구 상수 `PERPLEXITY_NOT_COMPLETED_MESSAGE`, `readAgentReport`의 빈 응답 검사 뒤 `status !== "completed"`면 중단 1줄 |
| `tests/perplexity-manual.test.cjs` | `ff107b9c91ad` | `3878fecf999e` | +31/−1: 반례 시험 1개 추가, 기존 「annotations 대체」 경우의 가짜 응답에 `status: "completed"`를 넣음 |

- 기존 시험 기대값을 바꾼 곳은 1곳입니다. 227줄 「annotations 대체」 경우는 상태 없는 응답을 성공으로 기대했는데, 이번 반례 지시(상태 누락은 중단)와 정면으로 겹쳐서 가짜 응답에 `completed`를 넣었습니다. 시험하려는 내용(annotations 주소 대체)은 그대로입니다.
- 공유 HEAD `938faa31c`(collector `c93518fa` 같음)에서 `git apply --check`가 통과했습니다.

## 3. 보존한 동작

- 순서: `failed`는 「답변을 만들지 못했습니다」, `incomplete`는 끊김 문구(기존) → 빈 답변은 「빈 응답」(기존) → 글이 있어도 `completed`가 아니면 새 문구로 중단합니다.
- 정상 완료는 그대로 정리·저장합니다. 시험의 대조 경우로 확인했습니다.
- 회원 본인 키(`resolveApiKey`), 호출 1회, 재시도 0, `COLLECT_OUTPUT_CAPS`(Agent 2000·모델 2000·정리 4096), 「검색만」·「검색 + 모델」 분기는 diff에 없습니다.

## 4. 합성 검증 (API 0)

- 초점 `tests/perplexity-manual.test.cjs` + `tests/perplexity-manual-screen.test.cjs`: 17/17 통과(기존 16 + 새 1), 건너뜀 0
  - TAP 로그 `focused-v2.tap`, sha256 `1bafdbcb122faae4e27f6d8cc3fd90e6af99cc1d6e2b5a908a9c72aa468d1a2d`
- 반례 3종(진행 중 `in_progress`, 상태 누락, 지원하지 않는 상태 `queued_or_new_value`)마다 확인한 것:
  - 응답은 200이 아니고, 오류 문구가 정확히 일치하며, 응답에 키가 없습니다.
  - 제공자 호출은 1회(재호출 0)이고, 정리 0, 저장 0입니다.
- 기준판 fail / 후보 pass: v2.33 수집 코드로 되돌리면 새 시험 1개만 실패하고 나머지 10개는 통과합니다.
- 앱 시험 파일 55개(`tests/*.test.cjs`, `scripts/test-*.cjs`)를 파일별로 비교했습니다(`all-files-base.txt`, `all-files-v2.txt`).
  - v2.33 판 52 통과·3 실패, 후보 53 통과·2 실패입니다. 달라진 것은 `tests/perplexity-manual.test.cjs` 하나뿐입니다.
  - 양쪽 공통 실패 2개:
    - `scripts/test-shared-input-rules.cjs`: 격리 사본에 옆 폴더 `ai-auto-blog/extension/blog-core.js`가 없어서입니다. 공유 작업본에서는 통과합니다.
    - `scripts/test-source-materials.cjs`: 공유 작업본에서도 실패합니다(「글감 원문을 조회하지 못했습니다」). 이번 변경 전부터 있던 실패이고, `package.json` 시험 스크립트 목록에도 없습니다.

## 5. 맥 검수용 재현 자료

- 정확 소스 ZIP: `naver-blog-agent-v233-completed-9246597-src.zip`(574개 파일, 풀면 앱 트리 `6e24ffd3…`, sha256 `720bc388df3eb32271db9a8c131111bb94a6ddcdbf3d06f0c60636033d35e0c6`)
- 조립 방법(Sub에서 빈 폴더로 확인함): 공유 저장소에서 `git -c core.autocrlf=false archive 2d56204b1 naver-blog-agent`를 꺼낸 뒤 `git apply candidate.patch` → 앱 트리 `6e24ffd34db89706a6886692be576e16c263194e`
- 최소 의존: 앱 `node_modules`(`typescript` 등, `NODE_PATH`), 화면 시험용 jsdom(`AIMASTER_JSDOM_PATH`). 새로 설치한 것은 없습니다.

## 6. 키워드·SEO 운영 근거 (읽기 확인만)

| 앱 | 운영 근거 | 공유 트리 | collector blob |
|---|---|---|---|
| `blog-keyword` | `docs/PENDING_DEPLOYS.md` 77줄 「✅ v1.14 운영에 실림」, 맞추기 커밋 `b8d282ea2` 「reconcile shared source with v1.14 production (tree 42582176)」 | `b8d282ea2`와 HEAD 모두 `42582176` | `61abf69a` |
| `naver-blog-seo-studio` | 84줄 「✅ v2.31 운영에 실림」, `105dd74eb` 「reconcile shared source with v2.31 production (tree 650a47b8)」 | 둘 다 `650a47b8` | `61abf69a` |

- 저장소 기록상 두 앱의 운영 소스는 지금 공유 트리와 같습니다. 배포 산출물을 직접 열어 보지는 않았습니다.
- 두 앱의 `collector.ts`는 같은 blob이라, 보완하면 같은 변경이 두 앱에 그대로 들어갑니다. `failed`만 막고 `incomplete`·미완료는 막지 않습니다.
- 수정은 Master 지시를 기다립니다.

## 7. 미확인 위험

1. 실제 API 미실행입니다. 실제 Agent 응답이 `completed` 말고 다른 정상 상태 이름을 쓰면 정상 답변도 멈춥니다. 공식 문서와 기존 기준(`completed`·`incomplete`·`failed`)을 따랐습니다. 배포 뒤 실계정 기본 수집 1회 확인이 필요합니다.
2. tsc와 빌드는 하지 않았습니다(맥 검수 때 확인).
3. 운영 v2.33에는 이 보완이 없습니다. 반영과 배포 시점은 Master와 주인님이 정합니다.
