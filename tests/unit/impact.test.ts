import { describe, expect, it } from "vitest";
import { computeBadges, computeImpact } from "@/lib/impact";

const cleanup = (id: string, spot_id: string, bags_collected: number | null) => ({ id, spot_id, bags_collected });

describe("computeImpact", () => {
  it("is all zeros for a new user", () => {
    expect(computeImpact(0, [])).toEqual({ spotsReported: 0, cleanupsAttended: 0, spotsCleaned: 0, bags: 0 });
  });

  it("counts each cleanup once, even when the user organized and joined it", () => {
    const impact = computeImpact(3, [cleanup("e1", "s1", 4), cleanup("e1", "s1", 4), cleanup("e2", "s2", 6)]);
    expect(impact).toEqual({ spotsReported: 3, cleanupsAttended: 2, spotsCleaned: 2, bags: 10 });
  });

  it("counts a spot cleaned twice once, and missing bag counts as 0", () => {
    const impact = computeImpact(0, [cleanup("e1", "s1", 2), cleanup("e2", "s1", null)]);
    expect(impact.cleanupsAttended).toBe(2);
    expect(impact.spotsCleaned).toBe(1);
    expect(impact.bags).toBe(2);
  });
});

describe("computeBadges", () => {
  const earned = (spotsReported: number, cleanupsAttended: number) =>
    computeBadges({ spotsReported, cleanupsAttended, spotsCleaned: 0, bags: 0 })
      .filter((b) => b.earned)
      .map((b) => b.id);

  it("earns no badges at first", () => {
    expect(earned(0, 0)).toEqual([]);
  });

  it("earns First report and First cleanup", () => {
    expect(earned(1, 0)).toEqual(["first-report"]);
    expect(earned(0, 1)).toEqual(["first-cleanup"]);
  });

  it("earns 5 and 10 cleanups at exactly 5 and 10", () => {
    expect(earned(0, 4)).toEqual(["first-cleanup"]);
    expect(earned(0, 5)).toEqual(["first-cleanup", "five-cleanups"]);
    expect(earned(2, 10)).toEqual(["first-report", "first-cleanup", "five-cleanups", "ten-cleanups"]);
  });

  it("shows progress toward the next badge, capped at the goal", () => {
    const badges = computeBadges({ spotsReported: 0, cleanupsAttended: 7, spotsCleaned: 0, bags: 0 });
    expect(badges.find((b) => b.id === "ten-cleanups")!.progress).toEqual({ value: 7, goal: 10 });
    expect(badges.find((b) => b.id === "five-cleanups")!.progress).toEqual({ value: 5, goal: 5 });
  });
});
