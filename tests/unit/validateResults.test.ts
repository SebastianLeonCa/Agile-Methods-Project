import { describe, expect, it } from "vitest";
import { validateResults } from "@/lib/validation";

const FOLDER = "https://x.supabase.co/storage/v1/object/public/spot-photos/user-1/";
const photo = `${FOLDER}after.jpg`;

describe("validateResults", () => {
  it("accepts a photo from the organizer's folder and a bag count (0 is fine)", () => {
    expect(validateResults({ bags: "12", photoUrl: photo }, FOLDER)).toEqual({});
    expect(validateResults({ bags: "0", photoUrl: photo }, FOLDER)).toEqual({});
  });

  it("requires a whole, non-negative number of bags", () => {
    for (const bags of ["", "-1", "2.5", "lots", "10001"]) {
      expect(validateResults({ bags, photoUrl: photo }, FOLDER).bags).toBeDefined();
    }
  });

  it("requires an after photo uploaded to the organizer's own folder", () => {
    expect(validateResults({ bags: "3", photoUrl: "" }, FOLDER).photo).toBe("Add an “after” photo.");
    expect(validateResults({ bags: "3", photoUrl: "https://evil.com/x.jpg" }, FOLDER).photo).toBeDefined();
    expect(validateResults({ bags: "3", photoUrl: `${FOLDER}../user-2/x.jpg` }, FOLDER).photo).toBeDefined();
  });
});
