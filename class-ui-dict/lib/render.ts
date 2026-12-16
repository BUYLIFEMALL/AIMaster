// © BUYLIFE (buylife.xyz). 로그인·이용 권한을 확인한 회원에게만 화면을 만듭니다.
import { requireProgramAccess } from "@/lib/access";
import { composePage, type View } from "@/lib/compose";

export async function renderPage(view: View, status = 200) {
  const user = await requireProgramAccess();
  const email = (user as { email?: string }).email ?? "";
  const page = await composePage(view, email);
  return new Response(page, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
