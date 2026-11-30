import { describe, expect, it } from "vitest";
import { friendState, groupFriendships, mergeComment, timeAgo } from "@/lib/community";
import type { Friendship } from "@/lib/types";
import { isUuid } from "@/lib/utils";
import { validateComment, validateGroup } from "@/lib/validation";

const row = (user_id: string, friend_id: string, status: Friendship["status"]): Friendship => ({
  user_id,
  friend_id,
  status,
  created_at: "2026-11-30T12:00:00Z",
});

describe("friendState", () => {
  const rows = [row("me", "ana", "pending"), row("bo", "me", "pending"), row("cy", "me", "accepted")];

  it("tells requests I sent from requests I received", () => {
    expect(friendState(rows, "me", "ana")).toBe("outgoing");
    expect(friendState(rows, "me", "bo")).toBe("incoming");
  });

  it("knows accepted friends (whoever asked) and strangers", () => {
    expect(friendState(rows, "me", "cy")).toBe("friends");
    expect(friendState(rows, "cy", "me")).toBe("friends");
    expect(friendState(rows, "me", "dee")).toBe("none");
  });

  it("groups my rows into friends, incoming and outgoing", () => {
    expect(groupFriendships(rows, "me")).toEqual({ friends: ["cy"], incoming: ["bo"], outgoing: ["ana"] });
  });
});

describe("mergeComment", () => {
  const a = { id: "a", created_at: "2026-11-30T12:00:00Z" };
  const b = { id: "b", created_at: "2026-11-30T12:05:00Z" };

  it("adds a message once, even if Realtime sends our own message back", () => {
    const once = mergeComment([a], b);
    expect(mergeComment(once, b)).toBe(once);
    expect(once.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("keeps messages oldest first when they arrive out of order", () => {
    expect(mergeComment([b], a).map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  it("says how long ago a message was sent", () => {
    expect(timeAgo("2026-11-30T11:59:40Z", now)).toBe("Just now");
    expect(timeAgo("2026-11-30T11:55:00Z", now)).toBe("5 min ago");
    expect(timeAgo("2026-11-30T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-11-20T09:00:00Z", now)).toBe("Nov 20");
  });
});

describe("validateGroup", () => {
  it("needs a 3–60 character name and a short description", () => {
    expect(validateGroup({ name: "CMU Green Team", description: "" })).toEqual({});
    expect(validateGroup({ name: "ab", description: "" }).name).toBe("Name must be 3–60 characters.");
    expect(validateGroup({ name: "x".repeat(61), description: "" }).name).toBeDefined();
    expect(validateGroup({ name: "Team", description: "x".repeat(501) }).description).toBeDefined();
  });
});

describe("validateComment", () => {
  it("rejects empty and too-long messages", () => {
    expect(validateComment("See you there!")).toBeUndefined();
    expect(validateComment("   ")).toBe("Write a message first.");
    expect(validateComment("x".repeat(1001))).toBe("Messages can be up to 1000 characters.");
  });
});

describe("isUuid", () => {
  it("only accepts real ids (they go into query filters)", () => {
    expect(isUuid("7a1f2239-3302-4da4-b603-23372940ccd3")).toBe(true);
    expect(isUuid("x),user_id.neq.null")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});
