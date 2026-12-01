import { CalendarClock, ExternalLink, HandHeart, MapPin, Package, Sparkles, TriangleAlert, Users, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import EventActions from "@/components/EventActions";
import EventChat, { type ChatMessage } from "@/components/EventChat";
import EventResultsForm from "@/components/EventResultsForm";
import ReportButton from "@/components/ReportButton";
import ShareButton from "@/components/ShareButton";
import { Badge } from "@/components/ui";
import { formatEventDate, goingLabel, isEventFull } from "@/lib/events";
import { DANGEROUS_WASTE_TIP } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";
import type { CleanupEvent, PublicProfile, Spot } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Cleanup event · CleanUp Map" };

type EventPageData = CleanupEvent & {
  spot: Pick<Spot, "id" | "title" | "address" | "before_photo_url" | "after_photo_url" | "dangerous_waste">;
  organizer: PublicProfile | null;
  group: { id: string; name: string } | null;
  event_attendees: { user_id: string; profile: PublicProfile | null }[];
};

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted">Loading event…</p>}>
        <EventLoader params={params} />
      </Suspense>
    </main>
  );
}

async function EventLoader({ params }: Pick<PageProps<"/events/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data, error }, { data: auth }, { data: comments }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "*, spot:spots(id, title, address, before_photo_url, after_photo_url, dangerous_waste), organizer:profiles!organizer_id(username, avatar_url), group:groups(id, name), event_attendees(user_id, profile:profiles(username, avatar_url))",
      )
      .eq("id", id)
      .order("joined_at", { referencedTable: "event_attendees" })
      .maybeSingle(),
    supabase.auth.getClaims(),
    supabase
      .from("event_comments")
      .select("*, profile:profiles(username, avatar_url)")
      .eq("event_id", id)
      .order("created_at")
      .limit(200),
  ]);
  if (error || !data) notFound();

  const event = data as EventPageData;
  const userId = auth?.claims?.sub ?? null;
  const going = event.event_attendees.length;
  const past = new Date(event.starts_at) < new Date();
  const open = event.status === "scheduled" && !past;
  const completed = event.status === "completed";
  const { before_photo_url: before, after_photo_url: after } = event.spot;

  return (
    <article className="overflow-clip rounded-2xl border border-line bg-white shadow-sm">
      {completed && before && after ? (
        <BeforeAfterSlider before={before} after={after} title={event.spot.title} className="rounded-none" />
      ) : (
        before && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={before} alt={`Photo of ${event.spot.title}`} className="aspect-[21/9] w-full object-cover" />
        )
      )}

      <div className="space-y-6 p-5 sm:p-8">
        {event.status === "cancelled" && <Banner tone="red">This event was cancelled.</Banner>}
        {event.spot.dangerous_waste && !completed && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-medium" aria-hidden />
            {DANGEROUS_WASTE_TIP}
          </p>
        )}
        {completed && (
          <div className="flex flex-col gap-3 rounded-xl bg-blue-50 p-3.5 sm:flex-row sm:items-center">
            <p role="status" className="flex flex-1 items-center gap-2 text-sm font-medium text-blue-900">
              <Sparkles className="size-4.5 shrink-0 text-clean" aria-hidden />
              Cleanup completed · {event.bags_collected ?? 0} {event.bags_collected === 1 ? "bag" : "bags"} collected
            </p>
            <ShareButton
              title={`${event.title}: done!`}
              text={`We collected ${event.bags_collected ?? 0} bags of litter. See the before & after on CleanUp Map:`}
              path={`/events/${event.id}`}
              className="shrink-0"
            />
          </div>
        )}
        {event.status === "scheduled" && past && <Banner tone="slate">This event has already started.</Banner>}

        <header className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-brand-soft text-green-800">Cleanup event</Badge>
            {event.group && (
              <Link href={`/groups/${event.group.id}`} className="rounded-full">
                <Badge className="bg-surface text-ink hover:bg-slate-100">
                  <UsersRound className="size-3.5 text-brand" aria-hidden /> {event.group.name}
                </Badge>
              </Link>
            )}
          </div>
          <h2 className="text-2xl leading-tight font-bold tracking-tight">{event.title}</h2>
          {event.organizer && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Avatar profile={event.organizer} size={24} />
              Organized by <span className="font-medium text-ink">{event.organizer.username}</span>
            </p>
          )}
          {userId !== event.organizer_id && (
            <ReportButton target="event" targetId={event.id} userId={userId} next={`/events/${event.id}`} />
          )}
        </header>

        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <Info icon={CalendarClock} label="When">
            {formatEventDate(event.starts_at)} <span className="text-muted">ET</span>
          </Info>
          <Info icon={MapPin} label="Meeting point">
            {event.meeting_point}
          </Info>
          <Info icon={Users} label="Volunteers">
            {goingLabel(going, event.max_volunteers)}
            {open && isEventFull(going, event.max_volunteers) && <span className="text-muted"> · full</span>}
          </Info>
          <Info icon={MapPin} label="Spot">
            <Link href={`/map?spot=${event.spot.id}`} className="font-medium text-brand hover:text-brand-dark">
              {event.spot.title}
            </Link>
            {event.spot.address && <span className="block text-muted">{event.spot.address}</span>}
          </Info>
        </dl>

        {event.description && <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{event.description}</p>}

        {event.supplies.length > 0 && (
          <section aria-label="Supplies" className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Package className="size-4 text-brand" aria-hidden /> What to bring
            </h3>
            <ul className="flex flex-wrap gap-2">
              {event.supplies.map((item) => (
                <li key={item}>
                  <Badge className="bg-surface text-ink">{item}</Badge>
                </li>
              ))}
            </ul>
          </section>
        )}

        {event.donation_url && (
          <a
            href={event.donation_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-dark"
          >
            <HandHeart className="size-4" aria-hidden /> Support this cleanup (external donation link)
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}

        <EventActions
          eventId={event.id}
          userId={userId}
          isOrganizer={userId === event.organizer_id}
          going={event.event_attendees.some((a) => a.user_id === userId)}
          full={isEventFull(going, event.max_volunteers)}
          open={open}
          editable={event.status === "scheduled"}
          dangerous={event.spot.dangerous_waste}
        />

        {userId && userId === event.organizer_id && event.status === "scheduled" && (
          <EventResultsForm eventId={event.id} userId={userId} />
        )}

        <section aria-label="Who's going" className="space-y-3 border-t border-line pt-6">
          <h3 className="text-sm font-semibold">
            {completed ? "Who took part" : "Who’s going"} ({going})
          </h3>
          {going === 0 ? (
            <p className="text-sm text-muted">No one yet. Be the first!</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {event.event_attendees.map((a) => (
                <li key={a.user_id} className="flex items-center gap-2 rounded-full bg-surface py-1 pr-3 pl-1 text-sm">
                  {a.profile && <Avatar profile={a.profile} size={26} />}
                  {a.profile?.username ?? "Volunteer"}
                </li>
              ))}
            </ul>
          )}
        </section>

        <EventChat eventId={event.id} userId={userId} initial={(comments ?? []) as ChatMessage[]} />
      </div>
    </article>
  );
}

function Banner({ tone, children }: { tone: "red" | "slate"; children: React.ReactNode }) {
  return (
    <p
      role="status"
      className={cn(
        "rounded-xl px-3.5 py-3 text-sm font-medium",
        tone === "red" ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700",
      )}
    >
      {children}
    </p>
  );
}

function Info({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4.5 shrink-0 text-brand" aria-hidden />
      <div>
        <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
        <dd className="mt-0.5 text-ink">{children}</dd>
      </div>
    </div>
  );
}
