// 2026-11-23 (CC-BLOG-01): 참고 자료를 읽지 못했을 때 회원에게 보여 줄 안내.
// 붙여넣기를 아직 쓰지 않았으면 「원문 붙여넣기」 칸으로 바로 갈지 묻는다(확인 = 이 화면에 남기).

export type SourceWarningNotice = { message: string; offerPaste: boolean }

export function sourceWarningNotice(warnings: unknown, pasteUsed: boolean): SourceWarningNotice | null {
  const list = Array.isArray(warnings) ? warnings.filter((w): w is string => typeof w === 'string' && w.trim() !== '') : []
  if (list.length === 0) return null
  const head = `글은 만들었지만 일부 참고 자료를 읽지 못했습니다.\n\n${list.join('\n')}`
  if (pasteUsed) return { message: head, offerPaste: false }
  return {
    offerPaste: true,
    message:
      `${head}\n\n` +
      '읽지 못한 자료는 그 페이지의 본문을 복사해 「원문 붙여넣기」 칸에 넣으면 근거로 쓸 수 있습니다.\n' +
      '확인을 누르면 이 화면에 남아 붙여넣기 칸으로 이동합니다. 방금 만든 글은 보관함에 그대로 있고, 다시 만들면 새 글이 하나 더 생기며 AI 요금도 다시 듭니다.\n' +
      '취소를 누르면 방금 만든 글로 이동합니다.',
  }
}
