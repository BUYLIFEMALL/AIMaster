export type TokenHealthLevel = "expired" | "critical" | "warning" | "healthy" | "unknown";

export type ThreadsTokenStatus = {
  level: TokenHealthLevel;
  badgeLabel: string;
  detailLabel: string;
  daysLeft: number | null;
  expiresAtLabel: string | null;
  actionRequired: boolean;
};

export type AccountTokenInput = {
  id: string;
  username: string | null;
  token_expires_at?: string | null;
};

export type AccountTokenSummary = {
  total: number;
  expiredCount: number;
  criticalCount: number;
  warningCount: number;
  healthyCount: number;
  unknownCount: number;
  needsAttentionCount: number;
  mostUrgent: {
    account: AccountTokenInput;
    status: ThreadsTokenStatus;
  } | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const LEVEL_PRIORITY: Record<TokenHealthLevel, number> = {
  expired: 0,
  critical: 1,
  warning: 2,
  unknown: 3,
  healthy: 4,
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatKstDateTime(input: Date | string): string | null {
  const date = input instanceof Date ? input : new Date(input);
  const ms = date.getTime();
  if (Number.isNaN(ms)) return null;
  const shifted = new Date(ms + KST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = pad2(shifted.getUTCMonth() + 1);
  const d = pad2(shifted.getUTCDate());
  const hh = pad2(shifted.getUTCHours());
  const mm = pad2(shifted.getUTCMinutes());
  return `${y}.${m}.${d} ${hh}:${mm} KST`;
}

export function getThreadsTokenStatus(
  tokenExpiresAt: string | null | undefined,
  now: Date = new Date(),
): ThreadsTokenStatus {
  if (!tokenExpiresAt) {
    return {
      level: "unknown",
      badgeLabel: "만료일 미확인",
      detailLabel: "토큰 만료일 정보가 없습니다. 연결 상태를 확인해 주세요.",
      daysLeft: null,
      expiresAtLabel: null,
      actionRequired: false,
    };
  }

  const expiresMs = new Date(tokenExpiresAt).getTime();
  if (Number.isNaN(expiresMs)) {
    return {
      level: "unknown",
      badgeLabel: "만료일 미확인",
      detailLabel: "토큰 만료일 형식을 읽지 못했습니다. 계정을 다시 연결해 주세요.",
      daysLeft: null,
      expiresAtLabel: null,
      actionRequired: false,
    };
  }

  const diffMs = expiresMs - now.getTime();
  const expiresAtLabel = formatKstDateTime(tokenExpiresAt);

  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / DAY_MS);
    return {
      level: "expired",
      badgeLabel: "토큰 만료됨",
      detailLabel: overdueDays > 0
        ? `만료 후 ${overdueDays}일 경과 (${expiresAtLabel}). 즉시 재연결이 필요합니다.`
        : `토큰이 만료되었습니다 (${expiresAtLabel}). 즉시 재연결이 필요합니다.`,
      daysLeft: 0,
      expiresAtLabel,
      actionRequired: true,
    };
  }

  const daysLeft = Math.max(1, Math.ceil(diffMs / DAY_MS));

  if (daysLeft <= 3) {
    return {
      level: "critical",
      badgeLabel: `만료 임박 · D-${daysLeft}`,
      detailLabel: `${daysLeft}일 뒤 토큰이 만료됩니다 (${expiresAtLabel}). 예약 발행 중단을 막으려면 지금 갱신하세요.`,
      daysLeft,
      expiresAtLabel,
      actionRequired: true,
    };
  }

  if (daysLeft <= 7) {
    return {
      level: "warning",
      badgeLabel: `갱신 권장 · D-${daysLeft}`,
      detailLabel: `${daysLeft}일 뒤 만료 예정입니다 (${expiresAtLabel}). 여유 있게 재연결해 두세요.`,
      daysLeft,
      expiresAtLabel,
      actionRequired: true,
    };
  }

  return {
    level: "healthy",
    badgeLabel: `토큰 정상 · D-${daysLeft}`,
    detailLabel: `만료 예정: ${expiresAtLabel} (${daysLeft}일 남음)`,
    daysLeft,
    expiresAtLabel,
    actionRequired: false,
  };
}

export function summarizeAccountsTokenStatus(
  accounts: AccountTokenInput[],
  now: Date = new Date(),
): AccountTokenSummary {
  const summary: AccountTokenSummary = {
    total: accounts.length,
    expiredCount: 0,
    criticalCount: 0,
    warningCount: 0,
    healthyCount: 0,
    unknownCount: 0,
    needsAttentionCount: 0,
    mostUrgent: null,
  };

  for (const account of accounts) {
    const status = getThreadsTokenStatus(account.token_expires_at, now);
    if (status.level === "expired") summary.expiredCount += 1;
    else if (status.level === "critical") summary.criticalCount += 1;
    else if (status.level === "warning") summary.warningCount += 1;
    else if (status.level === "healthy") summary.healthyCount += 1;
    else summary.unknownCount += 1;

    if (status.actionRequired) summary.needsAttentionCount += 1;

    if (!summary.mostUrgent) {
      summary.mostUrgent = { account, status };
      continue;
    }

    const curPrio = LEVEL_PRIORITY[status.level];
    const bestPrio = LEVEL_PRIORITY[summary.mostUrgent.status.level];
    if (curPrio < bestPrio) {
      summary.mostUrgent = { account, status };
    } else if (curPrio === bestPrio) {
      const curDays = status.daysLeft ?? Number.POSITIVE_INFINITY;
      const bestDays = summary.mostUrgent.status.daysLeft ?? Number.POSITIVE_INFINITY;
      if (curDays < bestDays) {
        summary.mostUrgent = { account, status };
      }
    }
  }

  return summary;
}
