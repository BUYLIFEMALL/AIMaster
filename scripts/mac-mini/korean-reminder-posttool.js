// 도구를 쓸 때마다 한국어 진행 표시 규칙을 짧게 상기시킨다(2026-10-19 주인님 「한글로 설명하도록 다시 명시해」).
// 2026-10-20 보강(주인님 「이 세션은 왜 영어로 설명하지」): 코드·diff를 길게 읽은 뒤 "Now I'll…", "The …", "Next, …", "I need to…"처럼
// 영어로 시작하는 진행 설명이 반복됨 → 금지 시작어와 자기 점검 문장을 넣었다.
// 2026-11-29 보강(주인님 「원인파악후 조치한 후에 재발방지 지침 등록해」): 이 훅이 PostToolUse(성공)에만 걸려 있어
// 도구가 실패한 직후(영어 오류 원문만 보이는 순간)에는 상기 문구가 뜨지 않았다 → 영어 보고 51줄 사고.
// 이제 PostToolUseFailure에도 같은 스크립트를 걸고, 들어온 사건 이름을 그대로 돌려준다(이름이 다르면 훅 출력이 무시됨).
// PostToolUse 훅은 JSON의 additionalContext만 Claude 맥락에 들어간다. 되돌리기: settings.json에서 이 훅 삭제(이전 문구 .before-failure-20261129).
let eventName = "PostToolUse";
try {
  const input = JSON.parse(require("fs").readFileSync(0, "utf8") || "{}");
  if (input && typeof input.hook_event_name === "string" && input.hook_event_name) eventName = input.hook_event_name;
} catch {}
const base =
  "[한국어 규칙] 다음 안내 문장은 첫 단어부터 한국어로 쓴다(예: \"확인했습니다.\", \"다음은 …입니다.\"). 영어 문장 금지. " +
  "코드·diff·로그를 읽은 직후일수록 영어로 흐른다 — \"Now/I'll/The/Next/Let me/I need/Card news/Page\"로 시작하면 지우고 「~하겠습니다.」「~했습니다. 다음은 ~입니다.」로 다시 쓴다.";
const failure =
  " [도구 실패 직후] 오류 원문이 영어여도 첫 문장은 「오류가 났습니다. 원인은 ~입니다. ~하겠습니다.」처럼 한국어로 쓴다(2026-11-29 실패 직후 영어 보고 사고).";
process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: eventName,
    additionalContext: eventName === "PostToolUseFailure" ? base + failure : base,
  },
}));
