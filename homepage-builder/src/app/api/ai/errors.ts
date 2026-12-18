import { NextResponse } from "next/server";
import { AiError } from "@/lib/ai/llm";
import { KeyMissingError } from "@/lib/keys";
import { QuotaError, STORAGE_PAGE } from "@/lib/userFiles";

/** AI·저장 오류를 화면이 알아듣는 응답으로 바꾼다(needKey: 키 등록 안내, needStorage: 저장공간 늘리기 안내). */
export function errorResponse(e: unknown) {
  if (e instanceof KeyMissingError) return NextResponse.json({ error: e.message, needKey: e.provider }, { status: 400 });
  if (e instanceof QuotaError) return NextResponse.json({ error: e.message, needStorage: STORAGE_PAGE }, { status: 413 });
  if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: e.status });
  return NextResponse.json({ error: e instanceof Error ? e.message : "처리하지 못했습니다." }, { status: 500 });
}
