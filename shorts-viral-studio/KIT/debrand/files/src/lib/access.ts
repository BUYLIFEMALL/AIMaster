import "server-only";
import { requireUser } from "@/lib/auth";

// 이용 권한: 로그인한 본인이면 사용할 수 있다.

/** 로그인을 확인하고, 안 했으면 로그인 화면으로 보낸다. */
export async function requireProgramAccess() {
  return requireUser();
}
