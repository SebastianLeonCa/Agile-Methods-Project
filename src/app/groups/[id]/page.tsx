import { CalendarClock, Crown, Map as MapIcon, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import GroupActions from "@/components/GroupActions";
import { Badge, secondaryButtonClass } from "@/components/ui";
import { formatEventDate } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import type { CleanupEvent, Group, GroupRole, PublicProfile } from "@/lib/types";

export const metadata: Metadata = { title: "Group · CleanUp Map" };

type GroupPageData = Group & {
  group_members: { user_id: string; role: GroupRole; profile: PublicProfile | null }[];
  events: Pick<CleanupEvent, "id" | "title" | "starts_at" | "status">[];
};

export default function GroupPage({ params }: PageProps<"/groups/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted">Loading group…</p>}>
        <GroupLoader params={params} />
      </Suspense>
    </main>
  );
}

async function GroupLoader({ params }: Pick<PageProps<"/groups/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase
      .from("groups")
      .select("*, group_members(user_id, role, profile:profiles(username, avatar_url)), events(id, title, starts_at, status)")
      .eq("id", id)
      .order("joined_at", { referencedTable: "group_members" })
      .eq("events.status", "scheduled")
      .gte("events.starts_at", new Date().toISOString())
      .order("starts_at", { referencedTable: "events" })
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (error || !data) notFound();

  const group = data as GroupPageData;
  const userId = auth?.claims?.sub ?? null;
  const role = group.group_members.find((m) => m.user_id === userId)?.role ?? null;
  const members = group.group_members.length;

  return (
    <article className="space-y-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
      <header className="flex items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft font-display text-2xl font-bold text-brand-dark uppercase">
          {group.name[0]}
        </span>
        <div className="min-w-0 space-y-2">
          <h2 className="text-2xl leading-tight font-bold tracking-tight break-words">{group.name}</h2>
          <Badge className="bg-surface text-slate-700">
            <Users className="size-3.5" aria-hidden />
            {members} {members === 1 ? "member" : "members"}
          </Badge>
        </div>
      </header>

      {group.description && <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{group.description}</p>}

      <GroupActions groupId={group.id} userId={userId} role={role} />

      <section aria-labelledby="group-events-title" className="space-y-3 border-t border-line pt-6">
        <h3 id="group-events-title" className="text-sm font-semibold">
          Upcoming group cleanups
        </h3>
        {group.events.length === 0 ? (
          <p className="text-sm text-muted">No group cleanups planned yet.</p>
        ) : (
          <ul className="space-y-2">
            {group.events.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}`}
                  className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm transition-colors duration-150 hover:bg-surface"
                >
                  <CalendarClock className="size-5 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{e.title}</span>
                    <span className="block text-muted">{formatEventDate(e.starts_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {role && (
          <div className="flex flex-col gap-3 rounded-xl bg-surface p-3.5 text-sm text-muted sm:flex-row sm:items-center">
            <p className="flex-1">
              To organize a group cleanup, open a spot on the map, tap <span className="font-medium text-ink">Organize a cleanup</span>{" "}
              and choose this group.
            </p>
            <Link href="/map" className={`${secondaryButtonClass} shrink-0`}>
              <MapIcon className="size-4" aria-hidden /> Go to the map
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="members-title" className="space-y-3 border-t border-line pt-6">
        <h3 id="members-title" className="text-sm font-semibold">
          Members ({members})
        </h3>
        <ul className="flex flex-wrap gap-2">
          {group.group_members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-2 rounded-full bg-surface py-1 pr-3 pl-1 text-sm">
              {m.profile && <Avatar profile={m.profile} size={26} />}
              {m.profile?.username ?? "Member"}
              {m.role === "owner" && <Crown className="size-3.5 text-medium" aria-label="Owner" />}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
