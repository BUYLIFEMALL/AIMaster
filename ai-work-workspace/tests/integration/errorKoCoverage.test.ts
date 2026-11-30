// 서버 영어 고정 오류 문구의 한국어 누락 감시(WS-SERVER-ERROR-KO-GAP-A). DB·네트워크 없이 src 소스를 읽는다.
// 새 `new ApiError('<영어>')`를 넣고 사전을 빠뜨리면 실패한다. 틀(템플릿)·변수 문구는 대상이 아니다.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import literals from '../../src/litpage/web/features/shell/i18n.literals.ko-KR.json';
import serverErrors from '../../src/server/errorMessagesKo.json';
import { koErrorBody, koErrorMessage } from '@/server/errorKo';

/** 이번에 사전에 넣은 17개 */
const TARGETS: Record<string, string> = {
  'This page changed while it was being restored. Try again.': '되살리는 동안 페이지가 바뀌었습니다. 다시 시도해 주세요.',
  'Invalid overrides': '바꿀 값이 올바르지 않습니다.',
  'Overrides can only change the rows being duplicated': '복제하는 행만 바꿀 수 있습니다.',
  'Only date properties can be changed while duplicating': '복제할 때는 날짜 속성만 바꿀 수 있습니다.',
  'Invalid date': '날짜가 올바르지 않습니다.',
  'You can’t edit that property': '그 속성은 편집할 수 없습니다.',
  'Import job not found': '가져오기 작업을 찾을 수 없습니다.',
  'A large ZIP is imported on its own': '큰 ZIP 파일은 따로 하나씩 가져와 주세요.',
  'lecture commit key missing': '강의 일정 저장 설정이 아직 준비되지 않았습니다.',
  'You are already a member of this workspace.': '이미 이 워크스페이스의 멤버입니다.',
  'This page is nested too deeply to decide here. Move it higher and try again.': '페이지가 너무 깊이 들어 있어 여기서 결정할 수 없습니다. 위쪽으로 옮긴 뒤 다시 시도해 주세요.',
  'This page moved or its sharing changed. Refresh and try again.': '페이지가 옮겨졌거나 공유 설정이 바뀌었습니다. 새로 고친 뒤 다시 시도해 주세요.',
  'Choose a valid role.': '올바른 권한을 골라 주세요.',
  'This request changed. Refresh and try again.': '요청이 바뀌었습니다. 새로 고친 뒤 다시 시도해 주세요.',
  'Invalid request.': '요청이 올바르지 않습니다.',
  'not expired': '아직 만료되지 않았습니다.',
  'Bad request': '요청이 올바르지 않습니다.',
};

/** 아직 번역하지 않은 문구(이번 범위 밖, 2026-11-30 재대조). 번역을 사전에 넣으면 여기서도 지운다. */
const PENDING = [
  'That backup code was not accepted. Try it again or use another code.',
  'That code was not accepted. Enter it again.',
  'This email is already on your account.',
  'You don’t have permission to use this agent',
  'You need Full access to this agent to do that',
  'You need edit access to this agent to do that',
  'You need Full access to this agent to share it',
  'Restricted members cannot join custom agents',
  'Guests cannot join custom agents',
  'Agent access cannot exceed your own access level.',
  'You need full access to do this',
  'Only page owners may verify this page',
];

const HANGUL = /[가-힣]/;
const translated = (m: string) => Object.hasOwn(serverErrors, m) || Object.hasOwn(literals, m);

/** 소스 한 개에서 `new ApiError(...)` 첫 인자의 고정 문구(괄호·삼항·??·|| 가지 포함) */
function fixedMessages(file: string, text: string): string[] {
  const out: string[] = [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const take = (node: ts.Expression) => {
    if (ts.isStringLiteralLike(node)) out.push(node.text);
    else if (ts.isParenthesizedExpression(node)) take(node.expression);
    else if (ts.isConditionalExpression(node)) {
      take(node.whenTrue);
      take(node.whenFalse);
    } else if (ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) {
      take(node.left);
      take(node.right);
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'ApiError' && node.arguments?.[0]) take(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sourceFiles(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));

const all = sourceFiles(fileURLToPath(new URL('../../src/', import.meta.url))).flatMap((f) => fixedMessages(f, readFileSync(f, 'utf8')));
const english = [...new Set(all.filter((m) => !HANGUL.test(m)))];

describe('서버 고정 오류 문구 번역 범위', () => {
  it('문구 수집기는 가짜 소스의 삼항·??·괄호 문구를 모으고 틀·변수·다른 오류 종류는 뺀다', () => {
    const fake = [
      "throw new ApiError('Fake plain', 404);",
      "throw new ApiError(flag ? 'Fake yes' : ('Fake no'));",
      "throw new ApiError(problem ?? 'Fake fallback');",
      'throw new ApiError(`Fake ${name} template`);',
      'throw new ApiError(error.message);',
      "throw new PublicApiError('fake_code', 'Fake public');",
    ].join('\n');
    expect(fixedMessages('fake.ts', fake)).toEqual(['Fake plain', 'Fake yes', 'Fake no', 'Fake fallback']);
  });

  it('소스를 실제로 읽었고 이번 17개는 모두 소스에서 쓰는 문구다', () => {
    expect(all.length).toBeGreaterThan(500);
    expect(Object.keys(TARGETS)).toHaveLength(17);
    expect(Object.keys(TARGETS).filter((m) => !english.includes(m))).toEqual([]);
  });

  it.each(Object.entries(TARGETS))('번역: %s', (en, ko) => {
    expect(ko).toMatch(HANGUL);
    expect(koErrorMessage(en)).toBe(ko);
  });

  it('남은 영어 누락은 기록한 목록과 정확히 같다', () => {
    expect(english.filter((m) => !translated(m)).sort()).toEqual([...PENDING].sort());
  });

  it('가짜 오류 응답은 message만 바뀌고, 모르는 문구는 그대로다', () => {
    const fake = { name: 'FakeError', message: 'This page moved or its sharing changed. Refresh and try again.', extra: { id: 'fake' } };
    expect(koErrorBody(409, fake)).toEqual({ ...fake, message: TARGETS[fake.message] });
    expect(koErrorBody(400, { message: 'Bad request' })).toEqual({ message: '요청이 올바르지 않습니다.' });
    const unknown = { message: 'Fake message that is in no dictionary $& .*' };
    expect(koErrorBody(500, unknown)).toBe(unknown);
  });
});
