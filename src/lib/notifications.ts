// Pure helpers for notifications and safety content (shared by components and unit tests).
import { formatEventDate } from "@/lib/events";
import type { AppNotification } from "@/lib/types";

export type NotificationView = { title: string; body: string; href: string };

/** What a notification says and where it leads. */
export function describeNotification(n: Pick<AppNotification, "kind" | "payload">): NotificationView {
  const { spot_id, event_id, title = "a spot", distance_km, starts_at } = n.payload;
  switch (n.kind) {
    case "new_spot_near_me":
      return {
        title: "New spot near you",
        body: `“${title}” was reported${distance_km !== undefined ? ` ${distance_km} km from home` : " near your home"}.`,
        href: `/map?spot=${spot_id}`,
      };
    case "spot_cleaned":
      return {
        title: "Your reported spot got cleaned!",
        body: `“${title}” is clean now. See the before & after.`,
        href: `/map?spot=${spot_id}`,
      };
    case "event_reminder":
      return {
        title: "Cleanup tomorrow",
        body: `“${title}”${starts_at ? ` starts ${formatEventDate(starts_at)}` : " is coming up"}. Don't forget gloves!`,
        href: `/events/${event_id}`,
      };
  }
}

export function unreadCount(notifications: Pick<AppNotification, "read_at">[]): number {
  return notifications.filter((n) => !n.read_at).length;
}

/** Badge text: "9+" past 9 so the bell stays small. */
export function badgeLabel(count: number): string {
  return count > 9 ? "9+" : String(count);
}

/** Shown before joining any cleanup (static content). */
export const SAFETY_TIPS = [
  "Wear sturdy shoes and thick gloves. Never pick up litter with bare hands.",
  "Don't touch needles, syringes, broken glass or chemical containers. Mark the spot and tell the organizer.",
  "Stay away from traffic, steep banks and fast-moving water.",
  "Bring water and sun protection, and take breaks.",
  "Stay with the group and tell someone where you're going.",
  "Wash your hands well when you're done.",
];

export const DANGEROUS_WASTE_TIP =
  "Dangerous waste was reported here (e.g. needles or chemicals). Don't touch it. In Pittsburgh, call 311 to have it removed safely.";

export const REPORT_REASONS = ["Fake or wrong", "Offensive", "Spam", "Other"] as const;

/** The text stored in content_reports.reason: the chosen reason plus optional details. */
export function reportReason(reason: string, details: string): string {
  const extra = details.trim();
  return extra ? `${reason}: ${extra}` : reason;
}
