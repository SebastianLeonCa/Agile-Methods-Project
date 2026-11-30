import { Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, buttonClass } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import type { Group, GroupRole } from "@/lib/types";

export const metadata: Metadata = { title: "Groups · CleanUp Map" };

type GroupListItem = Group & { group_members: { user_id: string; role: GroupRole }[] };

export default function GroupsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Groups</h2>
          <p className="mt-1 text-sm text-muted">Clean up together with neighbors, classmates or coworkers.</p>
        </div>
        <Link href="/groups/new" className={buttonClass}>
          <Plus className="size-4" aria-hidden /> Create group
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading groups…</p>}>
        <GroupsLoader />
      </Suspense>
    </main>
  );
}

async function GroupsLoader() {
  const supabase = await createClient();
  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase.from("groups").select("*, group_members(user_id, role)").order("created_at", { ascending: false }),
    supabase.auth.getClaims(),
  ]);
  if (error) return <p className="mt-8 text-center text-red-700">Could not load groups. Please try again later.</p>;

  const userId = auth?.claims?.sub ?? null;
  const groups = data as GroupListItem[];
  const mine = groups.filter((g) => g.group_members.some((m) => m.user_id === userId));
  const others = groups.filter((g) => !mine.includes(g));

  return (
    <div className="mt-8 space-y-10">
      {userId && (
        <section aria-labelledby="my-groups-title" className="space-y-3">
          <h3 id="my-groups-title" className="text-lg font-bold">
            My groups
          </h3>
          {mine.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">
              You&rsquo;re not in any group yet. Join one below or create your own.
            </p>
          ) : (
            <GroupList groups={mine} userId={userId} />
          )}
        </section>
      )}
      <section aria-labelledby="all-groups-title" className="space-y-3">
        <h3 id="all-groups-title" className="text-lg font-bold">
          {userId ? "Other groups" : "All groups"}
        </h3>
        {others.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">No other groups yet.</p>
        ) : (
          <GroupList groups={others} userId={userId} />
        )}
      </section>
    </div>
  );
}

function GroupList({ groups, userId }: { groups: GroupListItem[]; userId: string | null }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {groups.map((g) => {
        const members = g.group_members.length;
        const owner = g.owner_id === userId;
        return (
          <li key={g.id}>
            <Link
              href={`/groups/${g.id}`}
              className="flex h-full gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm transition-shadow duration-150 hover:shadow-md"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-display text-lg font-bold text-brand-dark uppercase">
                {g.name[0]}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate font-semibold text-ink">{g.name}</p>
                {g.description && <p className="line-clamp-2 text-sm text-muted">{g.description}</p>}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <Badge className="bg-surface px-2 py-0.5 text-slate-700">
                    <Users className="size-3" aria-hidden />
                    {members} {members === 1 ? "member" : "members"}
                  </Badge>
                  {owner && <Badge className="bg-brand-soft px-2 py-0.5 text-green-800">Owner</Badge>}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
