// Pure helpers for friends and the event chat (shared by pages, components and unit tests).
import type { EventComment, Friendship } from "@/lib/types";

/** How `me` relates to `other`: no request, request sent, request received, or friends. */
export type FriendState = "none" | "outgoing" | "incoming" | "friends";

export function friendState(friendships: Friendship[], me: string, other: string): FriendState {
  const row = friendships.find(
    (f) => (f.user_id === me && f.friend_id === other) || (f.user_id === other && f.friend_id === me),
  );
  if (!row) return "none";
  if (row.status === "accepted") return "friends";
  return row.user_id === me ? "outgoing" : "incoming";
}

/** Split my friendship rows into friends, requests I received and requests I sent (ids of the other person). */
export function groupFriendships(friendships: Friendship[], me: string) {
  const other = (f: Friendship) => (f.user_id === me ? f.friend_id : f.user_id);
  return {
    friends: friendships.filter((f) => f.status === "accepted").map(other),
    incoming: friendships.filter((f) => f.status === "pending" && f.friend_id === me).map(other),
    outgoing: friendships.filter((f) => f.status === "pending" && f.user_id === me).map(other),
  };
}

/** Add a chat message once (Realtime can deliver our own message after we already added it), oldest first. */
export function mergeComment<T extends Pick<EventComment, "id" | "created_at">>(comments: T[], comment: T): T[] {
  if (comments.some((c) => c.id === comment.id)) return comments;
  return [...comments, comment].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** "Just now", "5 min ago", "3 h ago", or the date. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
