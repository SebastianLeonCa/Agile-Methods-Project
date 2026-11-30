"use client";

import { Bell, CalendarClock, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { timeAgo } from "@/lib/community";
import { badgeLabel, describeNotification, unreadCount } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICON: Record<NotificationKind, typeof Bell> = {
  new_spot_near_me: MapPin,
  spot_cleaned: Sparkles,
  event_reminder: CalendarClock,
};

const LIMIT = 20;

/** Bell with the unread count; new notifications arrive live through Supabase Realtime (see 0007). */
export default function NotificationBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = unreadCount(items);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(LIMIT)
      .then(({ data }) => data && setItems(data as AppNotification[]));

    // Notifications are private (RLS), so Realtime must know who we are before we subscribe:
    // otherwise the channel connects as anonymous and never receives our rows.
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel(`notifications-${userId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          (payload) => {
            const n = payload.new as AppNotification;
            setItems((current) => (current.some((c) => c.id === n.id) ? current : [n, ...current].slice(0, LIMIT)));
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId]);

  // Close when the page is hidden (Next keeps visited pages alive), on outside click and on Escape.
  useLayoutEffect(() => () => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    // Escape closes only the list, not the map panel behind it (that listener is on window).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((current) => current.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n)));
    await createClient().from("notifications").update({ read_at: now }).in("id", ids);
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unread ? `Notifications (${unread} unread)` : "Notifications"}
        className="relative inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-surface"
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-high px-1 text-[10px] font-bold text-white ring-2 ring-white"
          >
            {badgeLabel(unread)}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed inset-x-3 top-16 mt-1 overflow-hidden rounded-2xl border border-line bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead(items.filter((n) => !n.read_at).map((n) => n.id))}
                className="text-xs font-semibold text-brand hover:text-brand-dark"
              >
                Mark all as read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">
              No notifications yet. Set your home location in your profile to hear about spots near you.
            </p>
          ) : (
            <ul className="max-h-[60dvh] divide-y divide-line overflow-y-auto">
              {items.map((n) => {
                const view = describeNotification(n);
                const Icon = ICON[n.kind];
                return (
                  <li key={n.id}>
                    <Link
                      href={view.href}
                      onClick={() => {
                        setOpen(false);
                        if (!n.read_at) markRead([n.id]);
                      }}
                      className={cn("flex gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface", !n.read_at && "bg-brand-soft/40")}
                    >
                      <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">{view.title}</span>
                        <span className="block text-sm text-slate-700">{view.body}</span>
                        <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
