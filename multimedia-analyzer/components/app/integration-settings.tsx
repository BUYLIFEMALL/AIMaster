import { AdminGenerationCredentials, AdminIntegrationCredentials } from "@/components/admin/admin-integration-credentials";
import styles from "@/components/admin/admin-platform-integrations.module.css";
import { YouTubeSettingsCard } from "@/components/admin/admin-youtube-settings";
import { SETTINGS_LABEL } from "@/lib/app-paths";
import { GuideLink } from "./guide-link";
import { CLAUDE_CONSOLE, PLATFORM_GUIDES } from "./integration-guides";
import s from "./pages.module.css";

const NEEDS = [
  { emoji: "✅", title: "꼭 필요해요", text: "Google Gemini — 이미지·오디오·영상 분석에 모두 써요." },
  { emoji: "🔎", title: "쇼츠 검색에 필요해요", text: "YouTube Data — 키워드로 쇼츠를 찾을 때 써요." },
  { emoji: "🎨", title: "원할 때만 등록해요", text: "Claude·OpenAI·fal·Replicate — 이미지 분석 AI를 바꾸거나 결과 테스트 모델을 늘릴 때 써요." },
];

export function IntegrationSettings() {
  return <div className={s.page}>
    <header className={s.heading}>
      <h1>{SETTINGS_LABEL}</h1>
      <p>회원님 본인 키만 사용해요. AIMaster의 다른 프로그램에서 이미 등록한 키는 자동으로 불러오고, 여기서 바꾸면 다른 프로그램에도 함께 반영돼요.</p>
    </header>
    <ul className={s.needs}>{NEEDS.map(item => <li key={item.title}><span aria-hidden="true">{item.emoji}</span><div><strong>{item.title}</strong><p>{item.text}</p></div></li>)}</ul>

    <div className={styles.vault}>
      <section className={styles.vaultSection} aria-labelledby="image-engine-title">
        <div className={styles.sectionHeader}><div><h2 id="image-engine-title">AI 분석 엔진</h2></div></div>
        <AdminIntegrationCredentials />
      </section>
      <section className={styles.vaultSection} aria-labelledby="youtube-data-title">
        <div className={styles.sectionHeader}>
          <div><h2 id="youtube-data-title">YouTube Data API v3 등록</h2><p>공개 쇼츠 검색에 사용해요.</p></div>
          <a className={styles.setupLink} href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">Google 키 발급</a>
        </div>
        <YouTubeSettingsCard />
      </section>
      <section className={styles.vaultSection} aria-labelledby="generation-title">
        <div className={styles.sectionHeader}><div><h2 id="generation-title">이미지 생성 API</h2><p>이미지 분석의 3단계 「결과 테스트」에 사용해요.</p></div></div>
        <AdminGenerationCredentials />
      </section>
    </div>

    <section className={s.card} aria-labelledby="setting-guides">
      <h2 id="setting-guides">📖 연동 매뉴얼</h2>
      <p>키를 처음 발급한다면 아래 글을 작은 창으로 열어 두고 그대로 따라 하세요.</p>
      <div className={s.actions}>
        {PLATFORM_GUIDES.map(guide => <GuideLink key={guide.id} {...guide} />)}
        <a className={s.secondary} href={CLAUDE_CONSOLE} target="_blank" rel="noreferrer">🔗 Claude 키 발급 화면</a>
      </div>
    </section>
  </div>;
}
