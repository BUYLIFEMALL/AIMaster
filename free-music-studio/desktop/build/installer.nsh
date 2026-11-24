; 새 버전 설치 때 「실행 중입니다. OK를 클릭하면 종료됩니다」 확인 창 없이 켜진 엔진을 끈다(2026-11-04 마스터PC 0.4.0 → 0.4.1).
; 엔진 실행 프로그램이 띄운 엔진(Node)·음악 엔진(파이썬)까지 함께(/T). 만들던 곡은 대기열에 「중단됨」으로 남고 [다시 하기]로 이어 만든다.
!macro customCheckAppRunning
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"'
  Sleep 2000
!macroend

; 2026-11-24 설치 창 제목·하단 문구만 표시명(2026-11-25 「AIMaster-MyPC-Engine」, 11-24 「AIMaster 내 PC 엔진」 대체)으로 — common.nsh의 Name·BrandingText(PRODUCT_NAME) 뒤에 다시 정한다.
; PRODUCT_NAME(=build.productName)은 맥 앱 번들·기본 앱 ID·자동 실행 값 이름과 이어져 있어 바꾸지 않는다. 한글은 파일에 쓰지 않고 SHORTCUT_NAME(nsis.shortcutName) 정의를 쓴다.
; 다시 정하면 makensis가 경고 6029(specified multiple times)를 내고, electron-builder는 경고를 오류(-WX)로 다룬다 → 이 두 줄에서만 끄고 바로 되돌린다.
!macro customHeader
  !pragma warning push
  !pragma warning disable 6029
  Name "${SHORTCUT_NAME}"
  BrandingText "${SHORTCUT_NAME} ${VERSION}"
  !pragma warning pop
!macroend
