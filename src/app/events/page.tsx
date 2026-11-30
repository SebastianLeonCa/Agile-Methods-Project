import { CalendarClock, CalendarDays, House, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, buttonClass } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { formatEventDate, formatMiles, goingLabel, isEventFull, sortEventsByDistance } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import type { EventListItem } from "@/lib/types";

export const metadata: Metadata = { title: "Cleanup events · CleanUp Map" };

export default function EventsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Cleanup events</h2>
      <p className="mt-1 text-sm text-muted">Join neighbors cleaning up the places you care about.</p>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading events…</p>}>
        <EventsLoader />
      </Suspense>
    </main>
  );
}

async function EventsLoader() {
  const supabase = await createClient();
  const [profile, { data, error }] = await Promise.all([
    getCurrentProfile(),
    supabase
      .from("events")
      .select("*, spot:spots(id, title, lat, lng, address, before_photo_url, urgency, type), event_attendees(user_id)")
      .eq("status", "scheduled")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at"),
  ]);
  if (error) return <p className="mt-8 text-center text-red-700">Could not load events. Please try again later.</p>;

  const home = profile?.home_lat != null && profile.home_lng != null ? { lat: profile.home_lat, lng: profile.home_lng } : null;
  const events = sortEventsByDistance(data as EventListItem[], home);
  const userId = profile?.id ?? null;
  const mine = events
    .filter((e) => e.organizer_id === userId || e.event_attendees.some((a) => a.user_id === userId))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <div className="mt-8 space-y-10">
      {profile && (
        <section aria-labelledby="my-events-title" id="mine" className="scroll-mt-20 space-y-3">
          <h3 id="my-events-title" className="flex items-center gap-2 text-lg font-bold">
            <CalendarDays className="size-5 text-brand" aria-hidden /> My upcoming events
          </h3>
          {mine.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">
              You haven&rsquo;t joined any cleanups yet. Pick one below, or organize one from a spot on the map.
            </p>
          ) : (
            <EventList events={mine} userId={userId} />
          )}
        </section>
      )}

      <section aria-labelledby="near-you-title" className="space-y-3">
        <h3 id="near-you-title" className="flex items-center gap-2 text-lg font-bold">
          <MapPin className="size-5 text-brand" aria-hidden /> {home ? "Cleanups near you" : "Upcoming cleanups"}
        </h3>
        {!home && (
          <p className="flex items-start gap-2 rounded-xl bg-surface p-3.5 text-sm text-muted">
            <House className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span>
              {profile ? (
                <>
                  <Link href="/profile" className="font-medium text-brand hover:text-brand-dark">
                    Set your home location
                  </Link>{" "}
                  to see the nearest cleanups first.
                </>
              ) : (
                <>
                  <Link href="/login?next=/events" className="font-medium text-brand hover:text-brand-dark">
                    Log in
                  </Link>{" "}
                  and set your home location to see the nearest cleanups first.
                </>
              )}
            </span>
          </p>
        )}
        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-8 text-center">
            <p className="text-sm text-muted">No cleanups planned yet. Open a spot on the map and organize the first one.</p>
            <Link href="/map" className={`${buttonClass} mt-4`}>
              Go to the map
            </Link>
          </div>
        ) : (
          <EventList events={events} userId={userId} />
        )}
      </section>
    </div>
  );
}

function EventList({ events, userId }: { events: (EventListItem & { distance: number | null })[]; userId: string | null }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {events.map((e) => {
        const going = e.event_attendees.length;
        const role =
          e.organizer_id === userId ? "Organizer" : e.event_attendees.some((a) => a.user_id === userId) ? "Going" : null;
        return (
          <li key={e.id}>
            <Link
              href={`/events/${e.id}`}
              className="flex h-full gap-3 rounded-2xl border border-line bg-white p-3 shadow-sm transition-shadow duration-150 hover:shadow-md"
            >
              {e.spot.before_photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.spot.before_photo_url} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <MapPin className="size-6" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="line-clamp-2 font-semibold leading-snug text-ink">{e.title}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <CalendarClock className="size-3.5 shrink-0" aria-hidden /> {formatEventDate(e.starts_at)}
                </p>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                  <MapPin className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">
                    {e.distance !== null && <span className="font-medium text-ink">{formatMiles(e.distance)} · </span>}
                    {e.spot.address ?? e.spot.title}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Badge className="bg-surface px-2 py-0.5 text-slate-700">
                    <Users className="size-3" aria-hidden />
                    {goingLabel(going, e.max_volunteers)}
                  </Badge>
                  {isEventFull(going, e.max_volunteers) && <Badge className="bg-amber-50 px-2 py-0.5 text-amber-800">Full</Badge>}
                  {role && <Badge className="bg-brand-soft px-2 py-0.5 text-green-800">{role}</Badge>}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
