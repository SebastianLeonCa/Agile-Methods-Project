import { describe, expect, it } from "vitest";
import {
  distanceMiles,
  formatEventDate,
  formatMiles,
  goingLabel,
  isEventFull,
  isoToLocalInput,
  localInputToIso,
  parseSupplies,
  sortEventsByDistance,
} from "@/lib/events";

describe("isEventFull", () => {
  it("is never full without a limit", () => {
    expect(isEventFull(0, null)).toBe(false);
    expect(isEventFull(1000, null)).toBe(false);
  });

  it("is full once as many people as the limit are going", () => {
    expect(isEventFull(9, 10)).toBe(false);
    expect(isEventFull(10, 10)).toBe(true);
    expect(isEventFull(11, 10)).toBe(true);
  });

  it("labels how many are going", () => {
    expect(goingLabel(3, 10)).toBe("3 / 10 going");
    expect(goingLabel(3, null)).toBe("3 going");
  });
});

// Carnegie Mellon, and two spots around it.
const CMU = { lat: 40.4433, lng: -79.9436 };
const SCHENLEY = { lat: 40.4357, lng: -79.9462 }; // about 0.5 mi away
const DOWNTOWN = { lat: 40.4406, lng: -79.9959 }; // about 2.7 mi away

describe("distanceMiles", () => {
  it("is 0 for the same point and symmetric", () => {
    expect(distanceMiles(CMU, CMU)).toBe(0);
    expect(distanceMiles(CMU, DOWNTOWN)).toBeCloseTo(distanceMiles(DOWNTOWN, CMU), 10);
  });

  it("matches known distances", () => {
    expect(distanceMiles(CMU, SCHENLEY)).toBeCloseTo(0.54, 1);
    expect(distanceMiles(CMU, DOWNTOWN)).toBeCloseTo(2.75, 1);
    // Pittsburgh → Philadelphia is about 258 miles in a straight line.
    expect(distanceMiles(CMU, { lat: 39.9526, lng: -75.1652 })).toBeGreaterThan(250);
  });

  it("formats miles", () => {
    expect(formatMiles(0.04)).toBe("< 0.1 mi");
    expect(formatMiles(2.749)).toBe("2.7 mi");
    expect(formatMiles(258.3)).toBe("258 mi");
  });
});

describe("sortEventsByDistance", () => {
  const events = [
    { id: "downtown", starts_at: "2026-12-01T15:00:00Z", spot: DOWNTOWN },
    { id: "schenley-late", starts_at: "2026-12-09T15:00:00Z", spot: SCHENLEY },
    { id: "schenley-early", starts_at: "2026-12-02T15:00:00Z", spot: SCHENLEY },
  ];

  it("puts the nearest first, then the soonest", () => {
    const sorted = sortEventsByDistance(events, CMU);
    expect(sorted.map((e) => e.id)).toEqual(["schenley-early", "schenley-late", "downtown"]);
    expect(sorted[0].distance).toBeCloseTo(0.54, 1);
  });

  it("sorts by date without a home location", () => {
    const sorted = sortEventsByDistance(events, null);
    expect(sorted.map((e) => e.id)).toEqual(["downtown", "schenley-early", "schenley-late"]);
    expect(sorted.every((e) => e.distance === null)).toBe(true);
  });

  it("does not change the original list", () => {
    sortEventsByDistance(events, CMU);
    expect(events[0].id).toBe("downtown");
  });
});

describe("event times (Pittsburgh time)", () => {
  it("reads the date/time input as Eastern time, in winter and summer", () => {
    expect(localInputToIso("2026-12-05T10:00")).toBe("2026-12-05T15:00:00.000Z"); // EST, UTC-5
    expect(localInputToIso("2026-07-04T09:30")).toBe("2026-07-04T13:30:00.000Z"); // EDT, UTC-4
  });

  it("rejects values that are not a date and time", () => {
    expect(localInputToIso("")).toBeNull();
    expect(localInputToIso("tomorrow")).toBeNull();
    expect(localInputToIso("2026-02-31T10:00")).toBeNull();
  });

  it("round-trips back to the input value", () => {
    expect(isoToLocalInput("2026-12-05T15:00:00+00:00")).toBe("2026-12-05T10:00");
    expect(isoToLocalInput("2026-07-04T13:30:00.000Z")).toBe("2026-07-04T09:30");
  });

  it("shows the date in Eastern time", () => {
    expect(formatEventDate("2026-12-05T15:00:00Z")).toBe("Sat, Dec 5, 10:00 AM");
  });
});

describe("parseSupplies", () => {
  it("combines checkboxes and the comma-separated field, without blanks or duplicates", () => {
    expect(parseSupplies(["Trash bags", "Gloves"], " rake, , gloves,Buckets ")).toEqual(["Trash bags", "Gloves", "rake", "Buckets"]);
    expect(parseSupplies([], "")).toEqual([]);
  });
});
