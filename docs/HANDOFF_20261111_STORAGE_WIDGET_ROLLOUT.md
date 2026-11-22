# 인수인계 — 하위 프로그램에 「💾 저장공간 위젯」 한 줄 붙이기 (2026-11-11, 모든 CLI 공통)

> 주인님 지시(2026-11-11): 「각 사용자들이 본인들이 사용하고 있는 용량과 사용용량을 어떤 프로그램에서든 볼수 있게」 → 하위 프로그램 적용 방식 결정: 「일단 계속 계발중이니 해당 프로그램 배포할때 배포되도록 해두고 일단 먼저 배포된건 그렇게 적용하고 나중에 봐서 남아있는것 모아서 한번에 정리하자 급한건 아니야」「메인 개발지침 상단에 넣어놓고 다른 CLI들이 보고 작업할때 병행할수 있도록 인수 인계 문서로 남겨놔」
> 작성: 세션 `claude-win-rea`. 기능 전체 설계·규칙: [`PLAN_20261111_MEMBER_STORAGE_QUOTA.md`](PLAN_20261111_MEMBER_STORAGE_QUOTA.md) §8 · 보관 규칙: [`TOP_RULE_PERSONAL_ACCOUNT_API.md`](TOP_RULE_PERSONAL_ACCOUNT_API.md) §0 ⚠️

## 1. 한 줄 요약
**어떤 하위 프로그램이든 다음에 배포할 때, 그 프로그램 레이아웃에 위젯 스크립트 한 줄을 함께 넣어 내보낸다.** 이것 때문에 따로 배포하지 않는다(빌드 비용). 남은 프로그램은 나중에 주인님 지시로 모아서 한 번에 처리한다.

## 2. 무엇이 생기나
- 로그인한 회원에게 화면 **왼쪽 아래 「💾 사용량 / 한도」** 작은 표시(누르면 프로그램별 사용량·보관 기간·「다시 계산」·「용량·보관 늘리기」).
- 사용량 **80%·100%**에서 하루 한 번 **저장 구독 안내 팝업**(→ `https://www.buylife.xyz/storage`).
- 관리자·시험 계정은 「무제한」으로만 보이고 팝업 없음. 비로그인이면 아무것도 안 보임.
- 데이터는 메인 사이트 `GET https://www.buylife.xyz/api/storage/me`(본인만, `.buylife.xyz` 로그인 쿠키). 프로그램 쪽 API·DB·환경변수 추가 없음.

## 3. 넣는 법 (Next.js 프로그램)
레이아웃 파일 하나만 고친다 — `app/layout.tsx` 또는 `src/app/layout.tsx`(웹이 `web/` 아래면 그 안).
```tsx
import Script from "next/script";
// …
      <body …>
        {children}
        {/* 💾 회원 저장공간 위젯(메인 사이트 공용) — docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md */}
        <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
      </body>
```
- 이미 `next/script`를 쓰고 있으면 import는 그대로 둔다. 다른 코드·화면은 건드리지 않는다.
- **버전 +0.01은 따로 올리지 않는다** — 그 배포의 원래 버전 올림에 포함(이 한 줄만을 위한 배포 금지).

## 4. 배포할 때 순서
1. 배포 전 확인: `node scripts/pending-check.mjs <폴더>` → `• [공통] 저장공간 위젯 한 줄 미적용`이 보이면 3번대로 넣는다.
2. 로컬 검사(`tsc`/`npm run build`) → 평소대로 배포.
3. 배포 뒤 확인(1분): 그 프로그램 주소(`<이름>.buylife.xyz`)에서 로그인 상태로 왼쪽 아래 💾가 보이는지. 프로그램 화면의 왼쪽 아래 버튼·채팅 단추와 겹치면 그 프로그램 CSS로 위치를 피하지 말고 이 문서 §7에 적어 알린다(위젯 쪽에서 맞춤).
4. 그 프로그램 `docs/IMPROVEMENTS.md` 변경 이력에 「저장공간 위젯 적용(vX.YY)」 한 줄. 이 문서 §6 표는 고치지 않아도 된다(스크립트가 코드를 보고 셈).

## 5. 넣지 않는 곳
- Next 웹 레이아웃이 없는 것: 크롬 확장(`extension/`), 데스크톱 앱(Electron), 라이브러리 → 스크립트가 자동으로 대상에서 뺀다.
- `labs/`(AIMaster_dev Lab, 회원 체계 다름) — 넣지 않는다.
- 비공개 카테고리(REA 등)·꺼진(비활성) 프로그램 — 넣어도 문제는 없지만 배포할 일이 없으면 억지로 하지 않는다.
- `vercel.app` 주소로만 쓰는 프로그램 — 로그인 쿠키가 없어 위젯이 숨겨진다(넣어도 무해). `<이름>.buylife.xyz` 연결 뒤 동작.

## 6. 현황 확인
- 남은 프로그램 목록: `node scripts/pending-check.mjs --all` 마지막 줄 「[공통 — 저장공간 위젯] 적용 N / 웹 프로그램 M개 · 남은 것: …」.
- 2026-11-11 시작 시점: 적용 0 / 웹 프로그램 99개. 메인 사이트(`www.buylife.xyz`)는 적용 완료(커밋 `751b733ed`).
- **나중에 일괄 정리**: 주인님이 「남은 것 모아서 정리」를 지시하면, 위 목록을 받아 한 줄씩 넣고 **프로그램을 한 번에 하나씩 순차 배포**(동시 빌드 금지, 빌드 비용 사전 승인)한다.

## 7. 알려진 점·문의
- 위젯은 모든 페이지 왼쪽 아래(12px)에 고정된다. 프로그램 고유 UI와 겹친 사례가 나오면 여기에 적는다: (아직 없음)
- 위젯·API 수정은 메인 사이트 `public/storage-widget.js`·`app/api/storage/me/route.ts` 한 곳만 고친다(하위 프로그램은 주소만 부르므로 다시 배포할 필요 없음).

## 8. 저장공간이 가득 찼을 때 새 저장 막기 (2단계, 2026-11-11 추가)
> 주인님 「저장공간이 꽉 찼을 때 저장 막기(2단계) … 진행해」. 위젯(알림)은 80%·100%에 안내만 하고, 이 단계는 **실제로 막는다.** 판정은 DB 함수 `member_storage_check` 한 곳(마이그레이션 `0065`).

**대상(우선순위)**: 큰 파일을 만드는 프로그램부터 — 영상(`ai-video-studio`·`shorts-onestop-studio`·`music-video-studio`·`lyric-video-studio`·`shots`), 음악(`ai-music-studio`·`free-music-studio`·`playlist-channel-studio`), 이미지(`ai-image-studio`·`banana-canvas`·`portrait-photo`·`thumbnail-master`·`ai-influencer-studio`·`ai-webtoon-studio`·`four-cut-comics`). 글만 만드는 프로그램은 넣지 않아도 된다(용량이 거의 없음).

**넣는 법(그 프로그램을 다음에 배포할 때, 위젯 한 줄과 함께)**
1. 공용 기준 코드 사본: `scripts/check-shared-modules.mjs`의 `storage-quota-client` 항목 `copies`에 `<프로그램>/lib/storageQuota.ts`(또는 `src/lib/…`)를 추가하고 `node scripts/check-shared-modules.mjs --sync --module storage-quota-client`로 기준 `lib/storage/storageQuota.ts`를 복사한다(사본은 직접 고치지 않음).
2. **유료 AI 호출·업로드 직전**(권한 확인 바로 다음)에:
   ```ts
   import { checkStorageQuota } from "@/lib/storageQuota";
   const q = await checkStorageQuota(admin /* 서버 키 */, user.id, 예상바이트 /* 모르면 0 */);
   if (!q.allowed) return NextResponse.json({ error: q.message, code: "STORAGE_FULL", upgradeUrl: q.upgradeUrl }, { status: 403 });
   ```
3. 화면은 `code === "STORAGE_FULL"`이면 기존 오류 안내에 「저장공간 늘리기」 링크(`upgradeUrl`)를 붙인다. 회원 키를 쓰는 유료 호출 **전에** 막으므로 회원 비용이 새지 않는다.
4. 판정 장애(DB 오류) 때는 허용으로 돌아간다(서비스가 멈추지 않게). 관리자·시험 계정·무제한 요금제는 항상 허용.

**시험(2026-11-11 운영 DB)**: 일반 회원 1KB 허용·2GB 막힘, 시험 계정 2GB 허용, 공개 키 호출 차단. 회원 한 명 다시 계산 약 6초 → 약 0.1초(0065에서 회원 지정 측정은 정규식 없이 바로 합산).

## 9. 발행 성공 때 「포스팅됨」 표시 붙이기 (3단계, 2026-11-11 추가)

**왜**: 저장 구독은 「생성 콘텐츠」와 「포스팅된 콘텐츠」 보관 기간이 다르다(라이트 30일/90일, 스탠다드 60일/180일, 프로 180일/1년 — 관리자 「저장공간 요금제」에서 조정). 발행한 파일만 더 오래 남기려면 발행 성공 순간에 표시해야 한다.

**넣는 법(발행 기능이 있는 프로그램, 다음 배포 때 함께)**:
1. 메인 `lib/storage/markPosted.ts`를 프로그램 `lib/storage/markPosted.ts`로 복사하고 `scripts/check-shared-modules.mjs`의 `storage-mark-posted` `copies`에 경로를 추가한다.
2. 발행 성공 직후(글 주소를 받은 뒤) 서버 키 클라이언트로 부른다:
   `await markPosted(admin, { userId, files: [발행에 쓴 이미지·영상·음악 공개 주소...], program: "<slug>", postUrl });`
3. 확장이 발행 결과를 돌려주는 프로그램(네이버·티스토리)은 결과를 받는 서버 API에서 부른다.

**주의**: 한 번이라도 부른 버킷은 「표시 중인 버킷」이 되어, 그 버킷에서 표시 없는 파일은 생성 기간으로 정리된다. 그러니 **그 버킷에 파일을 올리는 모든 발행 경로(즉시·예약·확장)에 같이 붙인 뒤** 배포한다. 아직 부르지 않은 버킷은 모두 포스팅된 것으로 보고 길게 보관한다(주인님 결정). 무료 회원은 생성·포스팅 모두 30일이라 영향 없음.
**대상 예시**: 블로그(네이버·티스토리·워드프레스·블로그스팟), 인스타·쓰레드, 유튜브 업로드, 카페. 표시 현황: DB `storage_posting_tracked_buckets`.

## 메인 사이트 저장공간 담당께 — 워크스페이스 버킷 제외 요청 (2026-11-14, [역할: workspace] `claude-win-20261025-workspace`)
- 배경: 업무 워크스페이스(`ai-work-workspace`)가 4MB 넘는 파일을 비공개 버킷 **`workspace-files`**(경로 `<회원 id>/<파일 id>/<이름>`)에 저장하도록 바꿨습니다(미배포, 플랜 `ai-work-workspace/docs/PLAN_20261114_STORAGE_AND_PUBLIC.md` A-5). 회원 용량 계산에는 그대로 잡히게 했습니다.
- 문제: 중앙 정리 함수 `member_storage_expired_files`(마이그레이션 0063·0068)가 보관 연장 회원의 기간 지난 Storage 파일을 지우는데, 워크스페이스는 주인님 지정 예외(일반 자료 1년·음악/영상 30일)로 **자체 정리**를 합니다. 연장 회원(예: 90일)의 첨부가 페이지에 남은 채 먼저 지워질 수 있습니다.
- 요청: 함수의 `where`에 `and o.bucket_id <> 'workspace-files'` 한 줄을 더해 주세요(운영 DB 변경이라 주인님 승인 뒤). 워크스페이스 배포 전후 어느 쪽이든 괜찮습니다 — 일반 회원(30일)은 영향이 없고 보관 연장 회원만 해당됩니다.
- 처리하시면 이 칸에 「반영함(날짜·커밋)」을 적어 주세요.
- **반영함(2026-11-15, 주인님 「너가 해」로 workspace 세션이 직접 처리)**: 마이그레이션 `supabase/migrations/0073_storage_expired_skip_workspace_files.sql` 운영 적용(cand에 `where o.bucket_id <> 'workspace-files'` 한 줄). 확인: 함수 정의에 제외 줄 있음, 실행 결과 workspace-files 0건. 용량 계산(`member_storage_measure`)은 그대로.

## 쇼핑몰 비공개 서류 버킷 제외 — 로컬 후보 (2026-11-19, [역할: workspace] `claude-win-20261025-workspace`, Master `msg_42a884229750` · B2B-20261119-MALL-STORAGE 보완)
- 상태: **로컬 후보·합성 시험만. 운영 미적용**(운영 조회·SQL·cron 실행·빌드·배포 없음). 운영 적용은 Master 승인·실행.
- 후보: `supabase/migrations/0076_storage_expired_skip_mall_private.sql` — 0073 정의 그대로에 `cand`의 `where` 한 줄 `and o.bucket_id <> 'mall-builder-private'`만 추가. 함수 서명·`SECURITY DEFINER`·`search_path`·권한 문장 없음(`CREATE OR REPLACE`라 기존 권한 유지).
- 문제: `mall-builder-private` 경로는 `<몰 id>/<회원 id>/business-cert-…`·`reseller-apply-…`·`supplier-apply-…`라 회원 id가 이름에 있다. 그 회원이 보관 연장 회원이면 후보가 되고, 이 버킷은 포스팅 추적 버킷이 아니어서 포스팅 보관 기간이 지나면 정리 cron(`app/api/cron/storage-retention/route.ts`, 매일 19:30 UTC = 04:30 KST)이 **실제로 지운다.**
- 다른 쇼핑몰 버킷까지 뺄 필요가 있는가(코드 대조):

  | 버킷 | 경로 | 이름에 회원 id | 지금 후보가 되는가 |
  |---|---|---|---|
  | `mall-builder-private` | `<몰>/<회원 id>/…` | 있음 | **된다 → 0076으로 제외** |
  | `mall-builder-public` | `<몰>/products/<무작위>`, `<몰>/supplier/<공급사 행 번호>/<무작위>`, `<몰>/banners/…`, `<몰>/logo/…` | 없음(공급사 폴더는 `mall_builder_suppliers.id`이고 `user_id`가 아님 — 저장소 규칙 `0054d`가 `x.id::text`로 대조) | 안 된다 |
  | `mall-builder-proposals` | `<몰>/<제안 id>.jpg` | 없음 | 안 된다 |
  | `mall-builder-applied` | `<몰>/<apply id>.<kid>.<sha256>.<서명>.jpg` | 없음 | 안 된다 |

  결론: **지금 코드 기준으로는 `private` 하나면 충분하다.** 다만 후보 판정이 「이름 어디에든 회원 id가 있으면」이라, 나중에 다른 몰 버킷 경로에 회원 id가 들어가면 0076으로는 막히지 않는다(합성 시험의 가정 사례로 확인). 「등록 상품 사진 최소 1년·30일 삭제 요청 취소」 지시를 경로 규칙이 아니라 함수에서 보장하려면 네 버킷을 모두 빼는 넓은 안(`not in (…4개)`)이 필요하다 — Master 결정. 운영에 예전 경로 규칙으로 올라간 객체가 있는지는 조회하지 않아 모른다.
- 합성 시험: `supabase/tests/storage_expired_skip_mall_private.check.mjs`(전용 로컬 fixture `aimaster_storage_fx_0076`를 직접 만들고 OID·이름·표식 대조 뒤 삭제, 127.0.0.1만). 2026-11-19 실행 **15개 통과**(oid 2741913, 삭제 뒤 잔여 0, 새로 만든 역할 0):
  기준(0073)에서 private 서류 4건이 후보로 재현 → 0076에서 private 0건 · 빠진 것은 그 4건뿐 · 새 후보 없음 · 다른 버킷 후보 동일 · `workspace-files` 제외 유지 · 회원 id 없는 몰 버킷은 앞뒤 모두 비후보 · 함수 속성·실행 권한(service_role만) 동일 · `max_rows` 동작 · 객체 수 불변 · 0073 재실행으로 기준 복귀.
  합성 대역이므로 운영의 실제 `member_storage_policy`·실제 객체로 확인한 것은 아니다.
- 바뀌지 않는 것: 용량 측정(`member_storage_measure`)·권한·`workspace-files` 제외·다른 버킷의 정리. 쇼핑몰 코드 변경 없음.
- **운영 반영 전 확인 절차(Master, 읽기만)**:
  1. 운영의 현재 정의가 0073과 같은지: `select pg_get_functiondef('public.member_storage_expired_files(integer)'::regprocedure);` — `workspace-files` 한 줄만 있고 다른 차이가 없어야 한다. 다르면 중단.
  2. 지금 걸려 있는 후보 수: `select bucket_id, count(*) from public.member_storage_expired_files(100000) group by 1 order by 1;` — 버킷별 건수와 **전체 합계**를 적어 둔다(`mall-builder-private`가 0이어도 적용 가치는 같다). 이 함수는 정렬 없이 `limit max_rows`만 걸므로 **합계가 넘긴 상한(여기서는 100000)과 같으면 「상한 도달」**이고, 그때 버킷별 건수는 전체가 아니라 임의의 일부다 — 합계가 상한보다 작을 때만 전체 집합이다. 상한 도달 여부를 함께 적는다.
  3. 넓은 안이 필요한지: `select o.bucket_id, count(*) from storage.objects o join public.profiles p on o.name like '%' || p.id::text || '%' where o.bucket_id like 'mall-builder-%' group by 1;` — `private` 말고도 나오면 넓은 안으로 바꾼다.
  4. 이미 지워진 것이 있는지: 정리 cron의 최근 응답(`removed`)·Vercel 로그. 지워진 파일은 이 변경으로 되살아나지 않는다(별도 판단).
  5. 적용 시각: 다음 cron(04:30 KST) 전에 적용.
- **적용 뒤 확인**(2026-11-19 Master `msg_f5b822c01b10`로 상한 조건 보완):
  1. 정의에 새 한 줄이 있는지(반영 전 1번 재실행).
  2. 반영 전 2번을 같은 상한으로 다시 실행 — **항상 확인**: `mall-builder-private` 0건.
  3. 다른 버킷 건수 비교는 **적용 전·후 두 실행 모두 합계가 상한보다 작을 때(둘 다 상한 미도달)만** 적용한다: 그때는 다른 버킷의 버킷별 건수가 적용 전과 같아야 하고, 합계는 적용 전에서 `mall-builder-private` 건수만큼 줄어야 한다(그사이 새로 기간이 지난 파일·cron이 지운 파일로 생긴 차이는 시각을 적어 구분).
  4. **어느 한쪽이라도 상한에 닿았으면 건수 비교를 하지 않는다.** 정렬이 없어 돌려주는 부분 집합이 달라지고, private가 빠진 자리를 다른 버킷 후보가 채우므로 **반환 건수·버킷별 건수의 차이만으로 실패로 판정하지 않는다.** 대신 두 가지를 따로 확인한다.
     - private 0: 위 2번(상한과 무관하게 성립해야 한다).
     - 비공개 외 버킷의 적격 조건 보존: 정의 대조로 확인한다 — 적용 뒤 `pg_get_functiondef` 결과가 적용 전 결과와 **`and o.bucket_id <> 'mall-builder-private'` 한 줄(주석 포함) 말고는 글자 그대로 같아야** 한다(`ext`·`cand`의 기간 계산·`workspace-files` 제외·마지막 `where`·`limit` 불변). 추가로 표본 확인: 적용 뒤 반환된 행 중 임의 몇 건이 `bucket_id`가 `workspace-files`·`mall-builder-private`가 아니고 `created_at`이 그 회원의 보관 기간보다 오래됐는지 본다(적격이 아닌 행이 섞이지 않았는지). 상한을 넉넉히 올려 미도달로 만들 수 있으면 올려서 3번으로 확인해도 된다.
  5. `select proacl from pg_proc where oid = 'public.member_storage_expired_files(integer)'::regprocedure;`가 적용 전과 같은지.
- **되돌리기**: `0073_storage_expired_skip_workspace_files.sql`의 함수 정의를 다시 실행(자료 변경 없음, 합성 시험에서 복귀 확인).

## 메인 사이트 저장공간 담당께 — 위젯에 「4K 약 몇 장 남음」 제안 (2026-11-23, [역할: sns] `CC-SNS-01`, 주인님 「진행해」, 제안·대기)

- 배경: AI 인플루언서가 원본을 1장 40MB까지 저장하고(`55de1180a`, 미배포), 4K는 남은 용량이 40MB 아래면 생성 전에 멈춘다. 회원이 막히기 전에 남은 장수를 볼 수 있어야 한다.
- 자리: `public/storage-widget.js`. 이미 받는 `/api/storage/me`의 `usedBytes`·`quotaBytes`로 계산되므로 새 API·DB가 필요 없다.
- 모든 프로그램에 4K 문구가 뜨지 않게, 스크립트 태그에 `data-image-bytes="41943040" data-image-label="4K"`가 있을 때만 표시한다.
- 계산: `floor(max(0, quotaBytes - usedBytes) / imageBytes)` → 「4K 최소 약 N장 남음」. 40MB는 보수값이라 실제로는 더 담길 수 있어 「최소」를 붙인다. 무제한 회원은 표시하지 않는다.
- 0장이면 기존 저장 구독 안내로 잇는다. 사용량은 80% 미만에서 바로 다시 세지 않으므로 어림값임을 밝힌다.
- 메인 사이트 빌드가 필요하므로 다음 메인 빌드 때 함께. 붙일 때 AI 인플루언서 쪽 태그 속성은 `CC-SNS-01`이 넣는다.
