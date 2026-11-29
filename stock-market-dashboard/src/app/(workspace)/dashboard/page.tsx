import { APP_NAME } from "@/lib/version";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 합성 안내 화면(뼈대 1단계). 실제 종목·시세·키·DB를 쓰지 않는다.
// 업종 트리맵(S3)·조건 레이더(S1)·시황 초안(S4) 합성 미리보기는 public/ 그대로 두고, 이 앱으로 옮기는 일은 별도 단계에서 한다.
export default function DashboardPage() {
  return (
    <div className="stack">
      <p className="banner" role="note">합성 데이터 — 실제 종목·시세가 아닙니다</p>
      <div className="card">
        <p className="eyebrow">준비 중</p>
        <h1>{APP_NAME}</h1>
        <p>업종 트리맵, 관심종목 조건 레이더, 시황 카드뉴스·블로그 초안 화면을 이곳으로 옮기고 있습니다. 지금은 화면 틀만 있고 자료를 불러오지 않습니다.</p>
        <ul className="plain-list">
          <li>업종 트리맵 — 업종별 등락을 한눈에</li>
          <li>조건 레이더 — 관심종목이 정한 조건(이동평균 교차·거래대금 급증 등)을 충족했는지</li>
          <li>시황 초안 — 그날 사실을 카드뉴스·블로그 초안으로</li>
        </ul>
      </div>
      <p className="subtle">사실만 보여 줍니다. 매수·매도 판정, 목표가는 제공하지 않습니다. 장 마감 기준이며 투자 판단 책임은 본인에게 있습니다.</p>
    </div>
  );
}
