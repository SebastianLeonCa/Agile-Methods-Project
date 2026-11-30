import { describe, expect, it } from "vitest";
import { validateEvent } from "@/lib/validation";

const NOW = new Date("2026-11-30T12:00:00Z");
const valid = {
  title: "Saturday lake cleanup",
  description: "",
  startsAt: "2026-12-05T15:00:00.000Z",
  meetingPoint: "Panther Hollow Lake bridge",
  maxVolunteers: "",
  supplies: ["Trash bags", "Gloves"],
  donationUrl: "",
};

describe("validateEvent", () => {
  it("accepts a valid event, with or without a volunteer limit", () => {
    expect(validateEvent(valid, NOW)).toEqual({});
    expect(validateEvent({ ...valid, maxVolunteers: "12", donationUrl: "https://gofund.me/abc" }, NOW)).toEqual({});
  });

  it("requires a title and a meeting point", () => {
    const errors = validateEvent({ ...valid, title: "ab", meetingPoint: "" }, NOW);
    expect(errors.title).toBe("Title must be 3–100 characters.");
    expect(errors.meetingPoint).toBe("Meeting point must be 3–200 characters.");
  });

  it("requires a date and time in the future", () => {
    expect(validateEvent({ ...valid, startsAt: null }, NOW).startsAt).toBe("Choose a date and time.");
    expect(validateEvent({ ...valid, startsAt: "2026-11-29T15:00:00Z" }, NOW).startsAt).toBe(
      "Choose a date and time in the future.",
    );
  });

  it("only allows whole numbers from 1 to 500 as the volunteer limit", () => {
    for (const bad of ["0", "-3", "2.5", "501", "ten"]) {
      expect(validateEvent({ ...valid, maxVolunteers: bad }, NOW).maxVolunteers).toBeDefined();
    }
    expect(validateEvent({ ...valid, maxVolunteers: "500" }, NOW).maxVolunteers).toBeUndefined();
  });

  it("only allows http(s) donation links", () => {
    for (const bad of ["gofund.me/abc", "javascript:alert(1)", "ftp://x.org"]) {
      expect(validateEvent({ ...valid, donationUrl: bad }, NOW).donationUrl).toBe("Enter a full link starting with https://");
    }
  });

  it("limits the supplies list", () => {
    expect(validateEvent({ ...valid, supplies: Array.from({ length: 21 }, (_, i) => `item ${i}`) }, NOW).supplies).toBeDefined();
    expect(validateEvent({ ...valid, supplies: ["x".repeat(51)] }, NOW).supplies).toBeDefined();
  });
});
