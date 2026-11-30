import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import EventForm from "@/components/EventForm";
import { Card } from "@/components/ui";
import { isoToLocalInput } from "@/lib/events";
import { getMyGroups } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { CleanupEvent } from "@/lib/types";

export const metadata: Metadata = { title: "Edit event · CleanUp Map" };

export default function EditEventPage({ params }: PageProps<"/events/[id]/edit">) {
  return (
    <Card title="Edit event" icon={<Pencil className="size-5" aria-hidden />} wide>
      <Suspense fallback={<p className="text-sm text-muted">Loading event…</p>}>
        <EditEventLoader params={params} />
      </Suspense>
    </Card>
  );
}

async function EditEventLoader({ params }: Pick<PageProps<"/events/[id]/edit">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect(`/login?next=/events/${id}/edit`);

  const [{ data }, groups] = await Promise.all([
    supabase.from("events").select("*, group:groups(id, name)").eq("id", id).maybeSingle(),
    getMyGroups(userId),
  ]);
  if (!data) notFound();
  const event = data as CleanupEvent & { group: { id: string; name: string } | null };
  // Keep the event's group selectable even if the organizer has left it, so saving doesn't drop it.
  if (event.group && !groups.some((g) => g.id === event.group!.id)) groups.push(event.group);

  if (event.organizer_id !== userId || event.status !== "scheduled") {
    return (
      <div className="space-y-4 text-sm text-muted">
        <p>
          {event.organizer_id !== userId
            ? "Only the organizer can edit this event."
            : "This event can't be edited anymore."}
        </p>
        <Link href={`/events/${id}`} className="font-semibold text-brand hover:text-brand-dark">
          Back to the event
        </Link>
      </div>
    );
  }

  return (
    <EventForm
      mode="edit"
      eventId={event.id}
      originalStartsAt={event.starts_at}
      cancelHref={`/events/${event.id}`}
      groups={groups}
      initial={{
        title: event.title,
        description: event.description ?? "",
        startsAt: isoToLocalInput(event.starts_at),
        meetingPoint: event.meeting_point,
        maxVolunteers: event.max_volunteers?.toString() ?? "",
        supplies: event.supplies,
        donationUrl: event.donation_url ?? "",
        groupId: event.group_id ?? "",
      }}
    />
  );
}
