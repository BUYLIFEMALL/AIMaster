// Declarative block specs → record operations (block / collection / collection_view).
// Shared by the template gallery (seed), importers (Markdown / CSV / HTML / ZIP) and template duplication.
import { newId } from '#shared/ids.ts';
import type { Operation } from '#shared/ops.ts';
import type { BlockType, ParentTable, PropertySchema, PropertyType, SelectOption, ViewType } from '#shared/records.ts';
import type { DateValue, RichText } from '#shared/richtext.ts';
import { defaultStatusSchema } from '#shared/database/schema.ts';
import { canRestrictProperty, DEFAULT_ACCESS_OPTIONS, DYNAMIC_OVERRIDE_ROLE_OPTIONS, MAX_RESTRICTED_PROPERTIES, type PropertyPermissions, type PropertyRole } from '#shared/database/propertyAccess.ts';
import { encodeCheckbox, encodeDate, encodeNumber, encodeSelect, encodeText } from '#shared/database/values.ts';

export type RowValue = string | number | boolean | string[] | { date: string; end?: string; timeZone?: string } | null | undefined;

/**
 * 2026-11-17 WS-20261117-24 E3-3: 코드에 적은 템플릿만 붙일 수 있는 속성 접근 규칙 표지.
 * 기호(Symbol) 키라 JSON(가져오기·AI 도구가 넘기는 스키마)으로는 만들 수 없다 — 그쪽 경로는 지금처럼 규칙 없이 만든다.
 */
export const TEMPLATE_PROPERTY_ACCESS: unique symbol = Symbol('templatePropertyAccess');

export interface DbPropSpec {
  /** E3-3: 템플릿 속성 접근 규칙(검증을 통과한 알려진 모양만 복사, 틀리면 표 생성 전체 실패) */
  [TEMPLATE_PROPERTY_ACCESS]?: PropertyPermissions;
  name: string;
  type: PropertyType;
  /** select / multi_select / status option names (status: [optionName, group] pairs allowed via statusGroups) */
  options?: (string | { value: string; color?: string })[];
  number_format?: string;
  /** 2026-11-17 PLAN-20261117-01 E1: formula 속성의 식(prop("이름")으로 다른 속성 참조) */
  formula?: string;
}

export interface DbViewSpec {
  type: ViewType;
  name?: string;
  /** board / list grouping property id */
  groupBy?: string;
  /** visible properties (ids) besides title; default: all for tables, title (+ group) for others */
  visible?: string[];
  sort?: { property: string; direction: 'ascending' | 'descending' }[];
}

export interface DbRowSpec {
  values: Record<string, RowValue>;
  icon?: string;
  children?: Spec[];
}

export interface DbSpec {
  name: string;
  description?: string;
  schema: Record<string, DbPropSpec>;
  rows: DbRowSpec[];
  views: DbViewSpec[];
}

export interface Spec {
  type: BlockType;
  /** title / text (plain string or rich text) */
  text?: string | RichText;
  props?: Record<string, RichText>;
  format?: Record<string, unknown>;
  children?: Spec[];
  icon?: string;
  cover?: string;
  checked?: boolean;
  language?: string;
  /** simple table rows (cells as plain strings or rich text); first row is the header when tableHeader */
  table?: (string | RichText)[][];
  tableHeader?: boolean;
  /** image / bookmark / embed / file source */
  url?: string;
  /** database for collection_view (inline) / collection_view_page */
  db?: DbSpec;
  /** link_to_page / alias target (resolved by importers) */
  pageRef?: string;
  /** pre-assigned block id (importers resolve cross-page links before building) */
  id?: string;
}

export const rt = (v: string | RichText | undefined): RichText => (v === undefined ? [] : typeof v === 'string' ? (v ? [[v]] : []) : v);

const DEFAULT_TITLE_WIDTH = 280;
const DEFAULT_COLUMN_WIDTH = 200;
const COLORS = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];

/** Collects set-operations for new records; callers add the list insertion op(s) and apply them as one transaction. */
export class OpsBuilder {
  ops: Operation[] = [];
  readonly spaceId: string;
  readonly userId: string;
  readonly now: number;
  /** spec-local page keys (Spec.pageRef targets) → created block ids */
  pageIds = new Map<string, string>();
  blockCount = 0;

  constructor(spaceId: string, userId: string, now = Date.now()) {
    this.spaceId = spaceId;
    this.userId = userId;
    this.now = now;
  }

  private set(table: 'block' | 'collection' | 'collection_view', id: string, value: Record<string, unknown>) {
    this.ops.push({ pointer: { table, id, spaceId: this.spaceId }, path: [], command: 'set', args: value });
  }

  private meta() {
    return {
      space_id: this.spaceId, alive: true,
      created_time: this.now, created_by_id: this.userId, created_by_table: 'lit_user',
      last_edited_time: this.now, last_edited_by_id: this.userId, last_edited_by_table: 'lit_user',
    };
  }

  /** Create a block (and its subtree) under parent; returns the new id. */
  block(spec: Spec, parentId: string, parentTable: ParentTable, extra?: Record<string, unknown>): string {
    const id = (extra?.id as string) ?? spec.id ?? newId();
    this.blockCount++;
    const properties: Record<string, RichText> = { ...(spec.props ?? {}) };
    const format: Record<string, unknown> = { ...(spec.format ?? {}) };
    if (spec.text !== undefined && spec.type !== 'collection_view' && spec.type !== 'collection_view_page') properties.title = rt(spec.text);
    if (spec.type === 'to_do') properties.checked = [[spec.checked ? 'Yes' : 'No']];
    if (spec.type === 'code') properties.language = [[spec.language || 'Plain Text']];
    if (spec.icon) format.page_icon = spec.icon;
    if (spec.cover) {
      format.page_cover = spec.cover;
      format.page_cover_position = 0.5;
    }
    if (spec.url && ['image', 'video', 'audio', 'file', 'pdf', 'bookmark', 'embed'].includes(spec.type)) {
      properties.source = [[spec.url]];
      if (spec.type !== 'bookmark') format.display_source = spec.url;
      if (spec.type === 'bookmark') properties.link = [[spec.url]];
    }
    let content: string[] = [];
    const value: Record<string, unknown> = {
      type: spec.type, properties, format, parent_id: parentId, parent_table: parentTable, ...this.meta(), ...(extra ?? {}), id,
    };
    if (spec.type === 'table' && spec.table) {
      const cols = Array.from({ length: Math.max(1, ...spec.table.map((r) => r.length)) }, () => shortPropId());
      format.table_block_column_order = cols;
      format.table_block_column_header = spec.tableHeader !== false;
      format.table_block_row_header = false;
      for (const row of spec.table) {
        const rowId = newId();
        const props: Record<string, RichText> = {};
        cols.forEach((c, i) => {
          if (row[i] !== undefined) props[c] = rt(row[i]);
        });
        this.set('block', rowId, { id: rowId, type: 'table_row', properties: props, format: {}, parent_id: id, parent_table: 'block', ...this.meta() });
        content.push(rowId);
      }
    } else if ((spec.type === 'collection_view' || spec.type === 'collection_view_page') && spec.db) {
      const { collectionId, viewIds } = this.database(spec.db, id);
      value.collection_id = collectionId;
      value.view_ids = viewIds;
      delete (value.properties as Record<string, unknown>).title;
    } else {
      content = (spec.children ?? []).map((c) => this.block(c, id, 'block'));
    }
    if (content.length) value.content = content;
    if (!Object.keys(format).length) delete value.format;
    if (!Object.keys(properties).length) delete value.properties;
    if (spec.pageRef) this.pageIds.set(spec.pageRef, id);
    this.set('block', id, value);
    return id;
  }

  /** collection + views + rows for a database block. */
  database(db: DbSpec, blockId: string): { collectionId: string; viewIds: string[] } {
    const collectionId = newId();
    const schema: Record<string, PropertySchema> = {};
    for (const [pid, p] of Object.entries(db.schema)) schema[pid] = buildProperty(p);
    for (const [pid, rule] of templatePropertyAccess(db.schema, schema)) schema[pid].property_permissions = rule;
    const rowIds: string[] = [];
    for (const row of db.rows) {
      const rowId = newId();
      rowIds.push(rowId);
      const properties: Record<string, RichText> = {};
      for (const [pid, v] of Object.entries(row.values)) {
        const prop = schema[pid];
        if (!prop) continue;
        const enc = encodeRowValue(prop, v);
        if (enc) properties[pid] = enc;
      }
      const content = (row.children ?? []).map((c) => this.block(c, rowId, 'block'));
      this.blockCount++;
      this.set('block', rowId, {
        id: rowId, type: 'page', properties, ...(row.icon ? { format: { page_icon: row.icon } } : {}),
        ...(content.length ? { content } : {}), parent_id: collectionId, parent_table: 'collection', ...this.meta(),
      });
    }
    const ids = Object.keys(schema);
    const titleFirst = ['title', ...ids.filter((x) => x !== 'title')];
    this.set('collection', collectionId, {
      id: collectionId, name: db.name ? [[db.name]] : [], ...(db.description ? { description: [[db.description]] } : {}), schema,
      format: { collection_page_properties: titleFirst.filter((k) => k !== 'title').map((k) => ({ property: k, visible: true })) },
      parent_id: blockId, parent_table: 'block', alive: true, space_id: this.spaceId, template_pages: [],
    });
    const viewIds = (db.views.length ? db.views : [{ type: 'table' as ViewType }]).map((v) => {
      const vid = newId();
      this.set('collection_view', vid, {
        id: vid, type: v.type, name: v.name ?? VIEW_NAMES[v.type] ?? 'View', ...viewDefaults(v, schema, titleFirst),
        parent_id: blockId, parent_table: 'block', alive: true, space_id: this.spaceId, page_sort: rowIds,
      });
      return vid;
    });
    return { collectionId, viewIds };
  }
}

const VIEW_NAMES: Record<string, string> = { table: 'Table', board: 'Board', gallery: 'Gallery', list: 'List', calendar: 'Calendar', timeline: 'Timeline' };

function viewDefaults(v: DbViewSpec, schema: Record<string, PropertySchema>, titleFirst: string[]): { format: Record<string, unknown>; query2: Record<string, unknown> } {
  const visible = (p: string) => p === 'title' || (v.visible ? v.visible.includes(p) : v.type === 'table');
  const query2: Record<string, unknown> = {};
  if (v.sort?.length) query2.sort = v.sort;
  switch (v.type) {
    case 'table':
      return { format: { table_properties: titleFirst.map((p) => ({ property: p, visible: visible(p), width: p === 'title' ? DEFAULT_TITLE_WIDTH : DEFAULT_COLUMN_WIDTH })), table_wrap: true }, query2 };
    case 'board': {
      const gid = v.groupBy ?? titleFirst.find((p) => ['status', 'select'].includes(schema[p]?.type));
      const prop = gid ? schema[gid] : undefined;
      return {
        format: {
          ...(gid && prop
            ? {
                board_columns_by: {
                  type: prop.type, property: gid, hideEmptyGroups: false,
                  ...(prop.type === 'status' ? { groupBy: 'option', sort: { type: 'ascending' } } : { sort: { type: 'manual' } }),
                },
              }
            : {}),
          board_properties: titleFirst.map((p) => ({ property: p, visible: visible(p) })),
          board_cover: { type: 'page_cover' }, board_cover_size: 'medium', board_cover_aspect: 'cover', table_wrap: true,
        },
        query2: { ...query2, ...(gid ? { group_by: gid } : {}), aggregations: [{ aggregator: 'count', enforceMaxAggregationLimit: true }] },
      };
    }
    case 'gallery':
      return { format: { gallery_properties: titleFirst.map((p) => ({ property: p, visible: visible(p) })), gallery_cover: { type: 'page_content_first' }, gallery_cover_size: 'medium', gallery_cover_aspect: 'cover' }, query2 };
    case 'list':
      return { format: { list_properties: titleFirst.map((p) => ({ property: p, visible: visible(p) })) }, query2 };
    default:
      return { format: { [`${v.type}_properties`]: titleFirst.map((p) => ({ property: p, visible: visible(p) })) }, query2 };
  }
}

export function shortPropId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/** E3-3: 템플릿 속성 접근 규칙 검사 실패 — 조용히 버리지 않고 표 만들기를 멈춘다(fail closed) */
export class TemplatePropertyAccessError extends Error {}

const DEFAULT_ACCESS_IDS = new Set<string>(DEFAULT_ACCESS_OPTIONS.map((o) => o.id));
const DYNAMIC_ROLE_IDS = new Set<string>(DYNAMIC_OVERRIDE_ROLE_OPTIONS.map((o) => o.id));
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const onlyKeys = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).every((k) => keys.includes(k));

/**
 * E3-3: 템플릿 속성 접근 규칙을 알려진 모양만 새 객체로 옮긴다. 하나라도 틀리면 TemplatePropertyAccessError.
 * - default_access: 화면 목록 값만 / overrides: 「이 표의 사람 속성에 선택된 사람」·「페이지 만든 사람」 예외만
 *   (특정 회원·그룹 예외는 템플릿이 남의 회원 번호를 담게 되므로 받지 않음)
 * - property_info.property_id: 같은 표 schema에 있고 종류가 맞아야 함(person ↔ 사람 속성, created_by ↔ 'created_by' 또는 만든 사람 속성)
 * - 역할: 사람 속성 예외 목록 값만 / 규칙을 걸 수 없는 속성(제목 등)·데이터베이스당 최대 개수 초과는 거절
 */
export function templatePropertyAccess(spec: Record<string, DbPropSpec>, built: Record<string, PropertySchema>): [string, PropertyPermissions][] {
  const out: [string, PropertyPermissions][] = [];
  const fail = (pid: string, why: string): never => {
    throw new TemplatePropertyAccessError(`템플릿 속성 접근 규칙이 올바르지 않습니다(${pid}: ${why}).`);
  };
  for (const [pid, p] of Object.entries(spec)) {
    if (!Object.prototype.hasOwnProperty.call(p, TEMPLATE_PROPERTY_ACCESS)) continue;
    const raw: unknown = p[TEMPLATE_PROPERTY_ACCESS];
    if (!isPlain(raw) || !onlyKeys(raw, ['default_access', 'overrides'])) fail(pid, '모양');
    const r = raw as Record<string, unknown>;
    if (typeof r.default_access !== 'string' || !DEFAULT_ACCESS_IDS.has(r.default_access)) fail(pid, 'default_access');
    if (!canRestrictProperty(built[pid], pid)) fail(pid, '규칙을 걸 수 없는 속성');
    const list = r.overrides === undefined ? [] : r.overrides;
    if (!Array.isArray(list) || list.length > 10) fail(pid, 'overrides');
    const overrides = (list as unknown[]).map((o) => {
      if (!isPlain(o) || !onlyKeys(o, ['type', 'property_info', 'role'])) return fail(pid, '예외 모양');
      if (o.type !== 'collection_property_permission') return fail(pid, '예외 종류');
      if (typeof o.role !== 'string' || !DYNAMIC_ROLE_IDS.has(o.role)) return fail(pid, '예외 역할');
      const info = o.property_info;
      if (!isPlain(info) || !onlyKeys(info, ['property_id', 'type']) || typeof info.property_id !== 'string') return fail(pid, '예외 대상');
      const target = built[info.property_id];
      const ok = info.type === 'person' ? target?.type === 'person'
        : info.type === 'created_by' ? info.property_id === 'created_by' || target?.type === 'created_by'
          : false;
      if (!ok) return fail(pid, `예외 대상 ${info.property_id}`);
      return { type: 'collection_property_permission' as const, property_info: { property_id: info.property_id, type: info.type as 'person' | 'created_by' }, role: o.role as PropertyRole };
    });
    out.push([pid, { default_access: r.default_access as PropertyPermissions['default_access'], overrides }]);
  }
  if (out.length > MAX_RESTRICTED_PROPERTIES) throw new TemplatePropertyAccessError('템플릿 속성 접근 규칙이 너무 많습니다.');
  return out;
}

function buildProperty(p: DbPropSpec): PropertySchema {
  const out: PropertySchema = { name: p.name, type: p.type };
  if (p.type === 'status') {
    const s = defaultStatusSchema();
    if (p.options?.length) {
      // custom status options: map onto the three default groups by keyword (이식판: 한국어 선택지 단어 추가)
      const opts: SelectOption[] = p.options.map((o, i) => {
        const value = typeof o === 'string' ? o : o.value;
        const color = typeof o === 'string' ? (i === 0 ? 'default' : /done|complete|finished|launched|shipped|완료|출시|다 읽음/i.test(value) ? 'green' : 'blue') : o.color ?? 'default';
        return { id: newId(), value, color };
      });
      // 2026-11-17 WS-20261117-24 E3-1: 정확히 같은 문구만 먼저 판정(「승인 요청」이 「승인」으로 잘못 가지 않게), 그 밖은 기존 단어 판정 그대로
      const EXACT_GROUP: Record<string, number> = { '승인 요청': 1, 승인: 2, 반려: 2 };
      const groupOf = (v: string) => EXACT_GROUP[v.trim()] ?? (/done|complete|finished|launched|shipped|read$|완료|출시|다 읽음/i.test(v) ? 2 : /progress|doing|reading|active|review|planning|started|진행|기획|검토|읽는 중/i.test(v) && !/not started/i.test(v) ? 1 : 0);
      out.options = opts;
      out.groups = s.groups.map((g, gi) => ({ ...g, optionIds: opts.filter((o) => groupOf(o.value) === gi).map((o) => o.id) }));
      out.defaultOption = opts[0]?.value;
    } else {
      out.options = s.options;
      out.groups = s.groups;
      out.defaultOption = s.defaultOption;
    }
  } else if (p.type === 'formula') {
    out.formula = { expression: p.formula ?? '' };
  } else if (p.type === 'select' || p.type === 'multi_select') {
    out.options = (p.options ?? []).map((o, i) => (typeof o === 'string' ? { id: newId(), value: o, color: COLORS[(i + 1) % COLORS.length] } : { id: newId(), value: o.value, color: o.color ?? COLORS[(i + 1) % COLORS.length] }));
  } else if (p.type === 'number') {
    out.number_format = p.number_format ?? 'number';
  }
  return out;
}

export function encodeRowValue(prop: PropertySchema, v: RowValue): RichText | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  switch (prop.type) {
    case 'title':
    case 'text':
    case 'url':
    case 'email':
    case 'phone_number':
      return encodeText(String(v));
    case 'number':
      return encodeNumber(typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, '')));
    case 'checkbox':
      return encodeCheckbox(v === true || /^(yes|true|x|1|checked|✓|✅)$/i.test(String(v)));
    case 'select':
    case 'status':
      return encodeSelect([Array.isArray(v) ? String(v[0] ?? '') : String(v)]);
    case 'multi_select':
      return encodeSelect(Array.isArray(v) ? v.map(String) : String(v).split(',').map((s) => s.trim()));
    case 'date': {
      if (typeof v === 'object' && !Array.isArray(v)) {
        const d = v as { date: string; end?: string; time?: string; endTime?: string; timeZone?: string };
        // 이식판(2026-11-11): 시간이 있으면 시간 있는 날짜로(CSV 「2026-11-12 10:00」·구글 일정 가져오기)
        // 2026-11-17 E1: 시작·끝 시각이 다 있으면 시각 범위(작업 시간 기록 예시 행)
        const val: DateValue = d.end && d.time && d.endTime ? ({ type: 'datetimerange', start_date: d.date, start_time: d.time, end_date: d.end, end_time: d.endTime } as DateValue) : d.end ? { type: 'daterange', start_date: d.date, end_date: d.end } : d.time ? ({ type: 'datetime', start_date: d.date, start_time: d.time } as DateValue) : { type: 'date', start_date: d.date };
        // 원문에 시간대가 적혀 있었으면 시각과 함께 남긴다(화면의 벽시계 시각은 그대로)
        return encodeDate(d.timeZone && d.time ? { ...val, time_zone: d.timeZone } : val);
      }
      return encodeDate({ type: 'date', start_date: String(v) });
    }
    default:
      return encodeText(String(v));
  }
}

/** ISO date (YYYY-MM-DD) offset by n days from today (template sample data stays current). */
export function dayOffset(n: number, base = Date.now()): string {
  const d = new Date(base + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
