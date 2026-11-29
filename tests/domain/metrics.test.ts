import { describe, expect, it } from "vitest";
import {
  attachDropOffTimes,
  completedPerWeek,
  duplicateClaimsBlocked,
  fulfilledByMoreThanOneHelper,
  medianHoursToHandover,
  openRequestsByAge,
  type RequestMetricRow,
} from "@/lib/domain/metrics";

const now = new Date("2026-11-22T12:00:00.000Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

function row(overrides: Partial<RequestMetricRow> = {}): RequestMetricRow {
  return {
    id: "r1",
    state: "VERIFIED",
    submittedAt: ago(1),
    verifiedAt: ago(1),
    dropOffAt: null,
    closedAt: null,
    handoverMode: "PICKUP_POINT" as const,
    deliveredAt: null,
    ...overrides,
  };
}

describe("metrics", () => {
  it("buckets open requests by age", () => {
    expect(
      openRequestsByAge(
        [row({ id: "a" }), row({ id: "b", submittedAt: ago(18) }), row({ id: "c", submittedAt: ago(30) })],
        now,
      ),
    ).toEqual({ under12h: 1, over12h: 2, over24h: 1 });
  });

  it("attaches drop-off times from claims", () => {
    const result = attachDropOffTimes(
      [row({ id: "a" }), row({ id: "b" })],
      [
        { requestId: "b", droppedOffAt: ago(3) },
        { requestId: "b", droppedOffAt: ago(1) },
      ],
    );
    expect(result[0].dropOffAt).toBeNull();
    expect(result[1].dropOffAt).toEqual(ago(3));
  });

  it("computes the median handover time from SUBMITTED to first handover", () => {
    // PRD §7: median hours from SUBMITTED to HANDED_OVER (pickup) or
    // DELIVERED (door mode), not from VERIFIED to drop-off.
    expect(
      medianHoursToHandover([
        row({ submittedAt: ago(12), verifiedAt: ago(10), dropOffAt: ago(8) }),
        row({ submittedAt: ago(10), verifiedAt: ago(9), dropOffAt: ago(4) }),
        row({ submittedAt: ago(8), verifiedAt: ago(7), dropOffAt: ago(2) }),
      ]),
    ).toBe(6);
    expect(
      medianHoursToHandover([
        row({ submittedAt: ago(6), dropOffAt: ago(5) }),
        row({
          submittedAt: ago(9),
          handoverMode: "DOOR_DELIVERY",
          dropOffAt: ago(8),
          deliveredAt: ago(3),
        }),
      ]),
    ).toBe(3.5);
    // A door-mode request is not handed over at the drop-off point.
    expect(
      medianHoursToHandover([row({ submittedAt: ago(8), handoverMode: "DOOR_DELIVERY", dropOffAt: ago(2) })]),
    ).toBeNull();
    expect(medianHoursToHandover([row()])).toBeNull();
  });

  it("counts closed requests by week", () => {
    const result = completedPerWeek(
      [row({ state: "CLOSED", closedAt: ago(10) }), row({ state: "CLOSED", closedAt: ago(200) })],
      now,
    );
    expect(result.oldestToNewest).toEqual([0, 0, 1, 1]);
  });

  it("counts blocked duplicates and multi-helper closures", () => {
    expect(
      duplicateClaimsBlocked([
        { type: "CLAIM_BLOCKED_DUPLICATE" },
        { type: "CLAIM_CREATED" },
        { type: "CLAIM_BLOCKED_DUPLICATE" },
      ]),
    ).toBe(2);
    expect(
      fulfilledByMoreThanOneHelper([
        { requestId: "a", status: "COMPLETED" },
        { requestId: "a", status: "COMPLETED" },
        { requestId: "b", status: "COMPLETED" },
      ]),
    ).toBe(1);
  });
});
