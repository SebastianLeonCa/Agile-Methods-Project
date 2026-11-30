import { CalendarPlus, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import EventForm from "@/components/EventForm";
import { Card } from "@/components/ui";
import { getMyGroups } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Spot } from "@/lib/types";
import { isUuid } from "@/lib/utils";

export const metadata: Metadata = { title: "Organize a cleanup · CleanUp Map" };

export default function NewEventPage({ searchParams }: PageProps<"/events/new">) {
  return (
    <Card
      title="Organize a cleanup"
      subtitle="Pick a time, tell volunteers where to meet and what to bring."
      icon={<CalendarPlus className="size-5" aria-hidden />}
      wide
    >
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <NewEventLoader searchParams={searchParams} />
      </Suspense>
    </Card>
  );
}

async function NewEventLoader({ searchParams }: Pick<PageProps<"/events/new">, "searchParams">) {
  const { spot: spotParam, group: groupParam } = await searchParams;
  const spotId = typeof spotParam === "string" ? spotParam : "";

  // src/proxy.ts already redirects logged-out users; this is a second guard.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect(`/login?next=${encodeURIComponent(`/events/new?spot=${spotId}`)}`);

  const [{ data }, groups] = await Promise.all([
    isUuid(spotId)
      ? supabase.from("spots").select("id, title, address, status").eq("id", spotId).maybeSingle()
      : Promise.resolve({ data: null }),
    getMyGroups(userId),
  ]);
  const spot = data as Pick<Spot, "id" | "title" | "address" | "status"> | null;

  if (!spot || spot.status === "clean") {
    return (
      <div className="space-y-4 text-sm text-muted">
        <p>{spot ? "This spot is already clean, so it doesn't need a cleanup." : "Choose a spot on the map first, then tap “Organize a cleanup”."}</p>
        <Link href="/map" className="font-semibold text-brand hover:text-brand-dark">
          Go to the map
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-xl bg-surface p-3.5 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        <div>
          <p className="font-medium text-ink">{spot.title}</p>
          {spot.address && <p className="text-muted">{spot.address}</p>}
        </div>
      </div>
      <EventForm
        mode="create"
        spotId={spot.id}
        cancelHref="/map"
        groups={groups}
        initial={{
          title: `Cleanup: ${spot.title}`.slice(0, 100),
          description: "",
          startsAt: "",
          meetingPoint: spot.address ?? "",
          maxVolunteers: "",
          supplies: ["Trash bags", "Gloves"],
          donationUrl: "",
          groupId: groups.some((g) => g.id === groupParam) ? String(groupParam) : "",
        }}
      />
    </div>
  );
}
