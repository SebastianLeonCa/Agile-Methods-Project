import { Award, CalendarCheck, Flag, Lock, MapPinned, Medal, ShoppingBag, Sparkles, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonClass, secondaryButtonClass } from "@/components/ui";
import { type Badge, type Cleanup, computeBadges, computeImpact } from "@/lib/impact";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My impact · CleanUp Map" };

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">My impact</h2>
      <p className="mt-1 text-sm text-muted">Every report and every cleanup makes your neighborhood better.</p>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading your impact…</p>}>
        <DashboardLoader />
      </Suspense>
    </main>
  );
}

async function DashboardLoader() {
  // src/proxy.ts already redirects logged-out users; this is a second guard.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect("/login?next=/dashboard");

  const [reported, organized, joined] = await Promise.all([
    supabase.from("spots").select("id", { count: "exact", head: true }).eq("created_by", userId),
    supabase.from("events").select("id, spot_id, bags_collected").eq("organizer_id", userId).eq("status", "completed"),
    supabase
      .from("event_attendees")
      .select("event:events!inner(id, spot_id, bags_collected)")
      .eq("user_id", userId)
      .eq("event.status", "completed"),
  ]);
  if (reported.error || organized.error || joined.error) {
    return <p className="mt-8 text-center text-red-700">Could not load your impact. Please try again later.</p>;
  }

  const cleanups = [
    ...((organized.data ?? []) as Cleanup[]),
    ...((joined.data ?? []) as unknown as { event: Cleanup }[]).map((row) => row.event),
  ];
  const impact = computeImpact(reported.count ?? 0, cleanups);
  const badges = computeBadges(impact);

  const stats = [
    { label: "Spots reported", value: impact.spotsReported, icon: Flag },
    { label: "Cleanups attended", value: impact.cleanupsAttended, icon: CalendarCheck },
    { label: "Spots cleaned", value: impact.spotsCleaned, icon: Sparkles },
    { label: "Bags collected", value: impact.bags, icon: ShoppingBag },
  ];

  return (
    <div className="mt-8 space-y-10">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <Icon className="size-5 text-brand" aria-hidden />
            <dd className="mt-3 font-display text-3xl font-bold tracking-tight text-ink">{value}</dd>
            <dt className="text-sm font-medium text-muted">{label}</dt>
          </div>
        ))}
      </dl>

      <section aria-labelledby="badges-title" className="space-y-3">
        <h3 id="badges-title" className="flex items-center gap-2 text-lg font-bold">
          <Award className="size-5 text-brand" aria-hidden /> Badges
          <span className="text-sm font-medium text-muted">
            {badges.filter((b) => b.earned).length} of {badges.length}
          </span>
        </h3>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {badges.map((badge) => (
            <BadgeCard key={badge.id} badge={badge} />
          ))}
        </ul>
      </section>

      {impact.spotsReported + impact.cleanupsAttended === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-6 text-center">
          <p className="text-sm text-muted">Get started: report a dirty spot, or join a cleanup near you.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/map" className={buttonClass}>
              Report a spot
            </Link>
            <Link href="/events" className={secondaryButtonClass}>
              Find a cleanup
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

const BADGE_ICON: Record<Badge["id"], typeof Award> = {
  "first-report": MapPinned,
  "first-cleanup": Sparkles,
  "five-cleanups": Medal,
  "ten-cleanups": Trophy,
};

function BadgeCard({ badge }: { badge: Badge }) {
  const Icon = badge.earned ? BADGE_ICON[badge.id] : Lock;
  const { value, goal } = badge.progress;
  return (
    <li
      aria-label={`${badge.label}: ${badge.earned ? "earned" : `locked, ${value} of ${goal}`}`}
      className={cn(
        "flex flex-col items-center rounded-2xl border p-4 text-center",
        badge.earned ? "border-brand/30 bg-brand-soft" : "border-line bg-white",
      )}
    >
      <span
        className={cn(
          "flex size-12 items-center justify-center rounded-full",
          badge.earned ? "bg-brand text-white shadow-sm" : "bg-surface text-muted",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <p className={cn("mt-3 text-sm font-semibold", badge.earned ? "text-green-900" : "text-ink")}>{badge.label}</p>
      <p className="mt-0.5 text-xs text-muted">{badge.description}</p>
      {!badge.earned && goal > 1 && (
        <div className="mt-3 w-full" aria-hidden>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(value / goal) * 100}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-muted">
            {value} / {goal}
          </p>
        </div>
      )}
    </li>
  );
}
