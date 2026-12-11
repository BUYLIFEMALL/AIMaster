# marketFees priceForMargin D1·D2 검토 (Claud-ebiz, 2026-12-10, 후보만, 제품 수정·커밋·배포 없음)

기준: AutoMall 교차검수 .ai/results/MALL-SUBM-20261210-113/RESULT.md 의 D1·D2.

## 대상(공용 사본 대조)
- shop-order-report/src/lib/marketFees.ts 와 trending-product-finder/lib/marketFees.ts 는 같은 내용(git blob c3d30960c48e 동일). priceForMargin 호출: shop-order-report 내부(compareMarkets), trending-product-finder MarginCalculatorPanel.tsx(손익분기·목표가 2곳). 다른 앱 사본은 없음.

## 재현(수정 전)
- D1: 수수료를 원 단위로 반올림하므로 식으로 올림한 가격의 실제 이익률이 목표에 모자람. 격자 768가지(수수료 8·목표 8·배송 3·원가 4) 중 122건 부족(전부 1원 부족, 올리면 해소).
- D2: 수수료+목표=100%일 때 소수 오차로 분모가 8.7e-18 같은 양수가 되어 99%+1% → 1.2e21원, 70%+30% → 1.9e20원이 나옴(60+40·90+10·50+50은 정확히 0이라 null).

## 최소 수정(marketfees-priceformargin-d1d2.patch, 2파일 같은 변경)
1. 분모 검사 `denom <= 0` → `denom <= 1e-9`(불가능 처리).
2. 올림한 가격에서 calcMarketMargin과 같은 반올림으로 이익을 계산해 목표 미달이면 1원씩 올림(최대 10회).

## 회귀(격리 사본, node 직접 실행, repro.mjs)
- 격자 768건: 수정 전 부족 122 → 수정 후 0, 값이 바뀐 건 122건(전부 +1원), 수정 후가 수정 전보다 낮은 경우 0.
- D2 99+1, 70+30 → null. 기존 시험 단언(손익분기 8735 불변·profit≥0, be−2는 손실, 20% 목표 12238 불변·이익률 20±0.1, 수수료 90% null) 동일.
- git apply --check 통과(master HEAD).

## 남은 일 / 주의
- 표시 이익률 반올림(0.1%) 때문에 화면 숫자는 거의 안 바뀜. 금액이 최대 +1원 오르는 정도라 운영 영향은 작음.
- 수정 후 두 앱 자체 시험(shop-order-report report.test.mjs, trending-product-finder compareFees·sourcingResults) 전체 실행은 devtest 독립 검수 몫(제 쪽은 앱 의존성 설치 안 함). 신규 시험은 repro.mjs 격자·D2 값을 report.test.mjs에 옮기면 됨(제안).
- 두 사본은 같이 고쳐야 함(사본 규칙). automall은 이미 같은 방식이라 변경 불필요.

## v2 (상한 보강, 2026-12-10, devtest 지적 반영)
- marketfees-priceformargin-d1d2-v2.patch (3902B): 보정 루프 상한을 고정 10 대신 `min(2000, ceil(1/denom)+10)`로 변경. 기존 v1 패치(3470B, 12c160fc986f)는 보존. 1e-9 null 규칙·안전 정수는 그대로.
- 회귀(repro-v2.mjs, 무작위 분모 작은 입력 포함 250,009건): 목표 미달 0, 수정 전보다 낮아짐 0, 안전 정수 이탈 0, 최대 가격 333,110,002원. 올린 원 수 분포: 0원 154,304 / 1원 69,001 / 2~10원 25,929 / 11~100원 765 / 101~500원 10. 성능: 250k건 총 282ms, 호출 1건 최대 2ms. 루프 최대 2000회.

## v3 (미달값 반환 금지, 2026-12-10, Codex 보완 요청 반영)
- marketfees-priceformargin-d1d2-v3.patch (4470B): v2(상한 min(2000, ceil(1/denom)+10)) + 루프를 끝내고도 목표 미달이거나 안전 정수 밖이면 값을 돌려주지 않고 null(불가능). 최악 비용은 호출당 최대 2000회 고정. v1·v2는 보존.
- 회귀: 일반 무작위 250,009건 미달 0·낮아짐 0·안전 정수 이탈 0. 분모 1e-4 이하 극단 입력 299,986건: 값 반환 149,834(목표 위반 0), null 150,152. 즉 반환된 값은 전부 목표를 만족.

## 인수 기록 (2026-12-10)
- 수락: Codex-master msg_6036d8fd34d7. v3(sha256 5c01fc02062f335460cf22a6cd01cb61fecf72a88656533144d72fb61d6dd088, 4470B)를 shop-order-report·trending-product-finder 차기 반영 후보로 수락, v1 제외 유지, v2는 v3로 대체(참고용 보존). 운영 반영은 앱별 승인·순번 대조 뒤 진행(이 문서의 범위 밖).
- 검수 근거(Devtest msg_4f1603f8fd32, mf 하네스, master 2dfdac3e9efc 사본): 무작위 300,000건 값 반환 220,537건 전부 목표 충족(미달 89→0)·낮아짐 0·정상값 null 0, 고수수료 경계 1,440가지 미달 0(10→0), 극단 입력(분모 1e-4 이하) 300,000건 반환 298,527건 전부 충족, AutoMall 11,550가지 높음 0, compareMarkets 270행·마진 계산기 90가지 회귀 이상 없음, 두 앱 tsc 0·shop-order-report 시험 50/50·두 앱 build 0.
- 형제 앱 fixture 환경 차이: Devtest 사본에 shop-detail-page가 없어 trending-product-finder의 test:fixtures 1건(0 !== 5)과 registerHelper 1건(shop-detail-page/lib/searchTags.ts 없음)이 패치 적용 전 기준에서도 똑같이 실패. 패치와 무관한 사본 한계이며 전체 저장소 환경에서 재실행하면 해소될 것으로 봄.
- 정상 입력 상한 정책: 기존 그대로(상한 없음). 참고로 수수료 99.9999%·손익분기는 약 76억 원(안전 정수 범위)을 값으로 돌려줌. 현실 입력 아님, 필요 시 10억 원 초과 null을 별도 후보로 붙일 수 있음.
