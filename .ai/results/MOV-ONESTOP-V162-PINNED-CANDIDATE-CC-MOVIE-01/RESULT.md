# MOV-ONESTOP-V162-PINNED-CANDIDATE — 원스톱 음량 변경 7경로 소스 후보 고정

- 담당: Claude-video `CC-MOVIE-01` (`term_04e0c718`) · 지시 Master `msg_11020a90b871` · 2026-11-28
- 범위: 소스 고정만. 공용 제품 소스·버전·lock 수정, 설치·시험·빌드·실렌더·운영·배포·푸시·유료 호출 없음. 공용 스테이징(`.git/index`)과 worktree는 쓰지 않았다.

## 기준과 후보

| 항목 | 값 |
|---|---|
| 기준 | 원스톱 v1.61 버전 커밋 `49f9fa6e6` → 앱 트리 `b5485d88d8425f0be179dadfa04e3f69b4372fab` |
| 후보 앱 트리 | `68b7ed7d04971419486483f0e262c87aaaa71fae` |
| 패치 | `onestop-v162-candidate.patch` (`git diff --binary --full-index <기준> <후보>`, 50,362바이트, 경로는 앱 폴더 기준) |
| 패치 SHA-256 | `4f22551c9ba891a87bb655252d01db9bfe6aab279a566f3725de0f00c3359ba6` |
| 변경 | 7개 파일, 641줄 추가, 5줄 삭제 |

## 7개 blob (모두 `b515ded5e`와 현재 HEAD에서 같은 값)

| 경로(앱 기준) | 모드 | blob |
|---|---|---|
| `src/lib/audio/loudness.ts` (신규) | 100644 | `4733b92fb71239063d0dc131d737b60e348ac2e8` |
| `src/lib/render/export.ts` | 100644 | `d3d17e2945be9254c9dfb25c185b9d0b731423c8` |
| `src/lib/voice.ts` | 100644 | `a7228efa658a4b6fed5be98d34103faf9dc32275` |
| `src/components/views/RenderView.tsx` | 100644 | `67ae50e7c9025b515c88577cab94447702f5cdfe` |
| `package.json` (test 목록에 시험 파일 2개 추가만) | 100644 | `8490fd87193d4b67f47bc2a5f5c6933675494e81` |
| `tests/loudness.test.ts` (신규) | 100644 | `1d6778de228a7c68331e725515d4cb903d12b9a7` |
| `tests/loudnessExport.test.ts` (신규) | 100644 | `89889c702481cbb809013b43a8062ea1865e1dbd` |

## 빠진 것 확인

- 기준 대비 `src/lib/version.ts`·`package-lock.json`·`docs/` 변경 0개.
- 후보와 현재 HEAD 원스톱 트리(`91446b23`)의 차이는 `docs/IMPROVEMENTS.md`·`docs/IMPROVEMENT_BACKLOG.md` 두 개뿐(문서 커밋 `22c8675df`).

## 재현 방법 (저장소 루트, 임시 인덱스)

```bash
export GIT_INDEX_FILE=<저장소 밖 임시 파일>
git read-tree b5485d88d8425f0be179dadfa04e3f69b4372fab
for p in src/lib/audio/loudness.ts src/lib/render/export.ts src/lib/voice.ts src/components/views/RenderView.tsx package.json tests/loudness.test.ts tests/loudnessExport.test.ts; do
  git update-index --add --cacheinfo 100644,$(git rev-parse b515ded5e:shorts-onestop-studio/$p),$p
done
git write-tree   # → 68b7ed7d04971419486483f0e262c87aaaa71fae
git diff --binary --full-index b5485d88d8425f0be179dadfa04e3f69b4372fab 68b7ed7d04971419486483f0e262c87aaaa71fae | sha256sum   # → 4f22551c…9ba6
```

검증: 같은 diff를 두 번 계산해 해시가 일치했다. 새 임시 인덱스에 기준 트리를 읽고 `git apply --cached onestop-v162-candidate.patch` 뒤 `write-tree`를 하면 같은 `68b7ed7d`가 나왔다.

## 남은 조건 (이번 범위 밖)

- 후보 트리로 격리 폴더 조립 → `npm test`·`tsc`·`next build`
- 버전 `v1.62` 커밋 (버전 파일은 후보에 넣지 않았다)
- 실제 검수: 음량 맞춤을 켠 MP4 렌더와 결과 표시, 꺼짐 상태의 기존 렌더 동작, 375px 배치
- 주인님 빌드 승인 · Master 순번 · 팀 빌드 대기열 0 · 배포 뒤 DB `programs.version`
