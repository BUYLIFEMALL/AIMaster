// 2026-11-22 (CC-BLOG-01): 편집 화면 「코드 (HTML)」 모드 저장 깨짐 방지.
// 예전 편집 화면은 코드 모드 내용(실제로는 HTML)을 contentFormat 'markdown'으로 보내, 서버가 mdLiteToHtml로 한 번 더 바꾸면서
// 태그가 모두 글자(&lt;h2&gt;…)로 바뀐 채 저장됐다. 이제 코드 모드도 'html'로 저장한다. 서버는 이 함수로
// 「마크다운이라면서 본문이 블록 HTML 태그로 시작」하는 요청을 거절해, 옛 화면에서 와도 본문을 깨뜨리지 않는다.
const BLOCK_HTML_START = /^\s*<(?:h[1-6]|p|div|figure|ul|ol|li|blockquote|table|section|article|img|hr|pre|br)(?=[\s/>])/i

export function isHtmlBlockContent(content: unknown): boolean {
  return typeof content === 'string' && BLOCK_HTML_START.test(content)
}

export const HTML_AS_MARKDOWN_ERROR = '본문이 HTML인데 마크다운으로 저장하려 해 저장하지 않았습니다(본문이 깨지는 것을 막기 위함). 편집 화면을 새로고침한 뒤 다시 저장해 주세요.'
