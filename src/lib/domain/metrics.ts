const OPEN_STATES = ["SUBMITTED", "NEEDS_INFO", "VERIFIED", "CLAIMED", "HANDED_OVER", "DELIVERED"];

export type HandoverMode = "PICKUP_POINT" | "DOOR_DELIVERY";

export interface RequestMetricRow {
  id: string;
  state: string;
  submittedAt: Date;
  verifiedAt: Date | null;
  closedAt: Date | null;
  dropOffAt: Date | null;
  handoverMode: HandoverMode;
  deliveredAt: Date | null;
}

export interface ClaimMetricRow {
  requestId: string;
  status: string;
}

export interface ClaimHandoverRow {
  requestId: string;
  droppedOffAt: Date | null;
}

export function attachDropOffTimes(
  rows: RequestMetricRow[],
  claims: ClaimHandoverRow[],
): RequestMetricRow[] {
  const byRequest = new Map<string, Date>();
  for (const claim of claims) {
    if (claim.droppedOffAt && !byRequest.has(claim.requestId)) {
      byRequest.set(claim.requestId, claim.droppedOffAt);
    }
  }
  return rows.map((row) => ({ ...row, dropOffAt: byRequest.get(row.id) ?? null }));
}

export function openRequestsByAge(rows: RequestMetricRow[], now = new Date()) {
  const open = rows.filter((row) => OPEN_STATES.includes(row.state));
  const hours = (row: RequestMetricRow) =>
    (now.getTime() - row.submittedAt.getTime()) / 3_600_000;
  return {
    under12h: open.filter((row) => hours(row) < 12).length,
    over12h: open.filter((row) => hours(row) >= 12).length,
    over24h: open.filter((row) => hours(row) >= 24).length,
  };
}

// PRD §7 / ARCHITECTURE §9: median hours from SUBMITTED to the first handover
// moment — drop-off in pickup mode, delivery in door mode. Do not substitute
// verification latency or an average for this definition.
export function medianHoursToHandover(rows: RequestMetricRow[]): number | null {
  const durations = rows
    .map((row) => {
      const handoverAt = row.handoverMode === "DOOR_DELIVERY" ? row.deliveredAt : row.dropOffAt;
      return handoverAt
        ? (handoverAt.getTime() - row.submittedAt.getTime()) / 3_600_000
        : null;
    })
    .filter((hours): hours is number => hours !== null && hours >= 0)
    .sort((a, b) => a - b);
  if (durations.length === 0) return null;
  const middle = Math.floor(durations.length / 2);
  return durations.length % 2 === 0
    ? (durations[middle - 1] + durations[middle]) / 2
    : durations[middle];
}

export function completedPerWeek(rows: RequestMetricRow[], now = new Date()) {
  const weeks = [0, 0, 0, 0];
  for (const row of rows) {
    if (row.state !== "CLOSED" || !row.closedAt) continue;
    const ageWeeks = Math.floor((now.getTime() - row.closedAt.getTime()) / (7 * 86_400_000));
    if (ageWeeks >= 0 && ageWeeks < weeks.length) weeks[weeks.length - 1 - ageWeeks] += 1;
  }
  return { oldestToNewest: weeks };
}

export function duplicateClaimsBlocked(events: { type: string }[]): number {
  return events.filter((event) => event.type === "CLAIM_BLOCKED_DUPLICATE").length;
}

export function fulfilledByMoreThanOneHelper(claims: ClaimMetricRow[]): number {
  const counts = new Map<string, number>();
  for (const claim of claims) {
    if (claim.status !== "COMPLETED") continue;
    counts.set(claim.requestId, (counts.get(claim.requestId) ?? 0) + 1);
  }
  return [...counts.values()].filter((count) => count > 1).length;
}
