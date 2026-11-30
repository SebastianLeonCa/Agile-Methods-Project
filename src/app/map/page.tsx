import type { Metadata } from "next";
import { Suspense } from "react";
import SpotExplorer, { MapLoading } from "@/components/SpotExplorer";
import { createClient } from "@/lib/supabase/server";
import type { MapSpot } from "@/lib/types";

export const metadata: Metadata = { title: "Map · CleanUp Map" };

export default function MapPage({ searchParams }: PageProps<"/map">) {
  return (
    <main className="relative h-full">
      {/* Spots and the login state are read fresh on every request. */}
      <Suspense fallback={<MapLoading />}>
        <MapData searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function MapData({ searchParams }: Pick<PageProps<"/map">, "searchParams">) {
  const { spot } = await searchParams; // /map?spot=<id> opens that spot (links from events)
  const supabase = await createClient();
  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase
      .from("spots")
      // Only each spot's upcoming scheduled events (filters on the embedded rows, not on the spots).
      .select("*, spot_confirmations(user_id), events(id, title, starts_at, status)")
      .eq("events.status", "scheduled")
      .gte("events.starts_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .order("starts_at", { referencedTable: "events" }),
    supabase.auth.getClaims(),
  ]);

  if (error) {
    return <p className="p-6 text-center text-red-700">Could not load litter spots. Please try again later.</p>;
  }
  const initialSpotId = typeof spot === "string" ? spot : null;
  // A new ?spot= opens a fresh explorer with that spot selected.
  return <SpotExplorer key={initialSpotId} spots={data as MapSpot[]} userId={auth?.claims?.sub ?? null} initialSpotId={initialSpotId} />;
}
