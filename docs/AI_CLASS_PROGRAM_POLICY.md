# AI Class 프로그램 생성·운영 규칙 및 `references` 구분 원칙

> **2026-12-16 주인님 확정 지시** (모든 CLI·세션·장비 공통)
> 1. 「앞으로 프로그램 폴더는 메인싸이트 밑에 `D:\AIMaster` 밑에 바로 등록하고, 폴더명은 프로그램마다 `class-프로그램명`으로 정해서 저장하게 하고, URL 생성 규칙도 `https://class-프로그램명`으로 생성 운영되게 AI Class 생성 운영규칙으로 지침에 추가, 메모리에 저장, 전체 세션에 공지해」
> 2. 「기존 작업되어 있는 폴더나 URL도 다시 수정해서 규칙에 맞추어 진행해. `references` 폴더와 URL 규칙은 레퍼런스 사이트에 등록되는 외부 개발·생성 프로젝트 프로그램을 레퍼런스로 가져와 복원하는 경우에만 적용되는 것이야. 이것도 지침에 추가, 메모리하고 다른 세션에 공지해. 우선 작업되어 있는 URL과 폴더 구조부터 바꾸고 다음 작업 진행해」

## 1. AI Class 프로그램 폴더·URL 규칙
- **폴더 위치**: 메인 사이트 저장소 루트(`D:\AIMaster\`) 바로 아래에 독립 프로그램 폴더로 생성·등록한다.
- **폴더명**: **`class-<프로그램명>`** (소문자 영문·숫자·하이픈, 예: `D:\AIMaster\class-feature-dict`, `D:\AIMaster\class-ui-dict`)
- **운영 URL**: **`https://class-<프로그램명>.buylife.xyz`** (`https://class-프로그램명` 규칙 준수, 폴더명과 1:1 일치)
- **노출 위치**: 메인 사이트 **AI Class(`/class`)** 카탈로그에만 등록·노출한다.

## 2. `references` 폴더·URL 적용 범위 (엄격 구분)
- **`references` 폴더(`app/(main)/references/...`, `lib/references/...`)와 `/references/...` URL은 레퍼런스 사이트(`/references`)에 등록되는 외부 개발·생성 프로젝트 프로그램을 레퍼런스로 가져와 복원하는 경우에만 적용한다.**
- BUYLIFE 자체 교육·실습·자동화용 AI Class 프로그램은 `references` 폴더나 `/references/...` URL을 사용하지 않는다.

## 3. 기존 AI Class 프로그램 이관 기준
- 기존 작업되어 있는 AI Class 프로그램도 본 규칙(`D:\AIMaster\class-<프로그램명>`, `https://class-<프로그램명>.buylife.xyz`)에 맞추어 폴더 구조와 URL을 이관한다.
  1. **프로그램 기능 사전**: 기존 `app/(main)/references/aimaster-class` (`https://www.buylife.xyz/references/aimaster-class`) → 새 독립 폴더 **`D:\AIMaster\class-feature-dict`** · 운영 URL **`https://class-feature-dict.buylife.xyz`**
  2. **바이브코딩 디자인/UI사전**: 기존 `D:\AIMaster\screen-word-note` (`https://screen-word-note.buylife.xyz`) → 새 폴더 **`D:\AIMaster\class-ui-dict`** · 운영 URL **`https://class-ui-dict.buylife.xyz`**
- 이관 시 기존 폴더 삭제·DB `programs.app_url` 변경·Vercel 프로젝트 생성/배포는 사전 승인·Master 순번을 거쳐 안전하게 전환하고, 전환 전 기존 운영 경로는 유지한다.

## 4. 공통 필수 항목 (새 AI Class 프로그램 생성 시)
- **0번 규칙 저작권·분석 금지 고지**: 생성 직후 `node scripts/apply-source-notice.mjs class-<프로그램명>` 및 `--check` 확인.
- **저장공간 위젯**: 웹 앱 레이아웃에 `<Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />` 포함.
- **배포·운영 순번**: 단독 빌드·직접 푸시 금지, AI Class 운영 총괄(`Codex-classmaster`) 및 Master 단일 순번을 따른다.

## 5. AI Class 명칭·디자인 2안·좌측메뉴·버전 표기 규칙 (2026-12-18 주인님 확정)
- **명칭 통일**: AI Class에 등록·운영하는 모든 프로그램의 이름은 `사전`/`프롬프트` 대신 **`… 바이블`**로 통일한다 (예: `바이브코딩 업무자동화 바이블`, `바이브코딩 디자인/UI 바이블`, `바이브코딩 애니메이션 바이블`).
- **디자인 2안 표준 (웜 페이퍼 · 샴페인 골드)**:
  - 메인 배경 `#FAF8F4`, 좌측 사이드바 `#FFFDF9` (`border-right: #E7E1D6`), 본문 잉크 `#1C1917`, 포인트 골드·앰버 `#B45309` / `#D97706` (`#FEF3C7` 활성 배지), 주요 CTA `#1C1917` 바탕 + `#FDE68A` 텍스트.
- **좌측 사이드바 헤더 2행 제목 + 우상단 버전 넘버링**:
  - 프로그램 제목 앞에 어울리는 이모티콘 배지를 두고, 제목은 문맥에 맞춰 **2행**으로 표시한다 (예: 1행 `바이브코딩`, 2행 `업무자동화 바이블`).
  - **우상단**에 버전 배지(`v1.01`)를 배치하며, 프로그램이 업데이트될 때마다 `v1.01 → v1.02 → …` 버전업 규칙을 적용하고 DB `programs.version`과 동기화한다.
  - **우측 상세페이지 제목 옆 버전 표시는 넣지 않는다** (버전은 좌측 사이드바 헤더 우상단에만 표시).
- **좌측 사이드바 구성 표준**:
  - `다른 AI Class 프로그램` 영역은 연한 배경 박스(`#F3EFE6`)로 묶어 아래 카테고리와 시각적으로 구분하고, 모든 항목은 현재 정해진 공식 `… 바이블` 프로그램명으로 표기한다.
  - 좌측 모든 메뉴·카테고리 항목 앞에 어울리는 이모티콘을 붙이고, 섹션 구분자로 구분하며, **⭐ 즐겨찾기** 기능을 함께 제공한다.
  - 하단 `로그인 계정` 카드는 마지막 메뉴 바로 아래 8~16px 간격으로 밀착한다.
  - 항목 상세는 팝업 대신 우측 메인 페이지 영역으로 깔끔하게 표시한다.
