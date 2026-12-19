import { PATHS } from "@/lib/app-paths";

// 분석 컴포넌트의 '설정이 필요해요' 안내에서 여는 설정 위치. 기본값은 설정 화면이고,
// null을 넘기면 링크를 숨긴다.
export const ADMIN_SETTINGS_HREF: string = PATHS.settings;
export type SettingsHref = string | null;

export function SettingsLink({ href, className }: { href: SettingsHref; className?: string }) {
  return href ? <a className={className} href={href}>API키 등록하러 가기</a> : null;
}
