export type CalendarViewMode = "month" | "week";

export type CalendarPostInput = {
  id: string;
  body: string;
  status: string;
  account_id: string;
  scheduled_at: string | null;
  published_at?: string | null;
  permalink?: string | null;
  error_message: string | null;
  media?: unknown[];
};

export type CalendarPostItem = {
  id: string;
  body: string;
  status: string;
  accountId: string;
  dateKey: string;
  timeLabel: string;
  timestampMs: number;
  mediaCount: number;
  errorMessage: string | null;
  permalink: string | null;
};

export type CalendarDayCell = {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  inCurrentMonth: boolean;
};

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

export function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function toKstDateParts(input: Date | string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dayOfWeek: number;
  dateKey: string;
  timeLabel: string;
  timestampMs: number;
} | null {
  const date = input instanceof Date ? input : new Date(input);
  const timestampMs = date.getTime();
  if (Number.isNaN(timestampMs)) return null;
  const shifted = new Date(timestampMs + KST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const dayOfWeek = shifted.getUTCDay();
  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek,
    dateKey: formatDateKey(year, month, day),
    timeLabel: `${pad2(hour)}:${pad2(minute)}`,
    timestampMs,
  };
}

export function toKstDateKey(input: Date | string): string | null {
  return toKstDateParts(input)?.dateKey ?? null;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day) + deltaDays * DAY_MS);
  return formatDateKey(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

export function shiftMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function buildMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstUtc = Date.UTC(year, month - 1, 1);
  const firstDow = new Date(firstUtc).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const totalCells = firstDow + daysInMonth > 35 ? 42 : 35;
  const startUtc = firstUtc - firstDow * DAY_MS;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(startUtc + i * DAY_MS);
    const cellYear = d.getUTCFullYear();
    const cellMonth = d.getUTCMonth() + 1;
    const cellDay = d.getUTCDate();
    cells.push({
      dateKey: formatDateKey(cellYear, cellMonth, cellDay),
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      dayOfWeek: d.getUTCDay(),
      inCurrentMonth: cellYear === year && cellMonth === month,
    });
  }
  return cells;
}

export function buildWeekGrid(anchorDateKey: string): CalendarDayCell[] {
  const parsed = parseDateKey(anchorDateKey);
  if (!parsed) return [];
  const anchorUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const dow = new Date(anchorUtc).getUTCDay();
  const sundayUtc = anchorUtc - dow * DAY_MS;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sundayUtc + i * DAY_MS);
    const cellYear = d.getUTCFullYear();
    const cellMonth = d.getUTCMonth() + 1;
    const cellDay = d.getUTCDate();
    cells.push({
      dateKey: formatDateKey(cellYear, cellMonth, cellDay),
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      dayOfWeek: d.getUTCDay(),
      inCurrentMonth: cellYear === parsed.year && cellMonth === parsed.month,
    });
  }
  return cells;
}

export function groupCalendarPosts(
  posts: CalendarPostInput[],
  options: { includePublished?: boolean } = {},
): Record<string, CalendarPostItem[]> {
  const includePublished = options.includePublished ?? true;
  const grouped: Record<string, CalendarPostItem[]> = {};

  for (const post of posts) {
    let rawDate: string | null = null;
    if (post.status === "scheduled" || post.status === "publishing") {
      rawDate = post.scheduled_at;
    } else if (post.status === "published") {
      if (!includePublished) continue;
      rawDate = post.published_at ?? post.scheduled_at;
    } else if (post.status === "failed") {
      rawDate = post.scheduled_at;
    } else {
      continue;
    }

    if (!rawDate) continue;
    const parts = toKstDateParts(rawDate);
    if (!parts) continue;

    const item: CalendarPostItem = {
      id: post.id,
      body: post.body,
      status: post.status,
      accountId: post.account_id,
      dateKey: parts.dateKey,
      timeLabel: parts.timeLabel,
      timestampMs: parts.timestampMs,
      mediaCount: Array.isArray(post.media) ? post.media.length : 0,
      errorMessage: post.error_message,
      permalink: post.permalink ?? null,
    };
    if (!grouped[parts.dateKey]) grouped[parts.dateKey] = [];
    grouped[parts.dateKey].push(item);
  }

  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id));
  }

  return grouped;
}

export const WEEKDAY_LABELS_KO = ["일", "월", "화", "수", "목", "금", "토"] as const;
