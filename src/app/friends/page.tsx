import { Search, UserRoundPlus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import FriendButton from "@/components/FriendButton";
import { inputClass, secondaryButtonClass } from "@/components/ui";
import { friendState, groupFriendships } from "@/lib/community";
import { createClient } from "@/lib/supabase/server";
import type { Friendship, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Friends · CleanUp Map" };

type Person = Pick<Profile, "id" | "username" | "avatar_url">;

export default function FriendsPage({ searchParams }: PageProps<"/friends">) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Friends</h2>
      <p className="mt-1 text-sm text-muted">Find people you clean up with and keep them close.</p>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading friends…</p>}>
        <FriendsLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function FriendsLoader({ searchParams }: Pick<PageProps<"/friends">, "searchParams">) {
  const { q } = await searchParams;
  // Usernames are a-z, 0-9 and _ only, so anything else can be dropped (also keeps the LIKE pattern safe).
  const query = (typeof q === "string" ? q : "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30);

  // src/proxy.ts already redirects logged-out users; this is a second guard.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) redirect("/login?next=/friends");

  const [{ data: rows }, { data: found }] = await Promise.all([
    supabase.from("friendships").select("*"), // RLS: only rows I'm part of
    query
      ? supabase
          .from("profiles")
          .select("id, username, avatar_url")
          .ilike("username", `%${query.replaceAll("_", "\\_")}%`)
          .neq("id", me)
          .order("username")
          .limit(10)
      : Promise.resolve({ data: [] as Person[] }),
  ]);
  const friendships = (rows ?? []) as Friendship[];
  const { friends, incoming, outgoing } = groupFriendships(friendships, me);

  const ids = [...friends, ...incoming, ...outgoing];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, username, avatar_url").in("id", ids)
    : { data: [] as Person[] };
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));
  const list = (list: string[]) => list.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));

  return (
    <div className="mt-8 space-y-8">
      <form role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search people by username
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="q" name="q" type="search" defaultValue={query} placeholder="Search by username" className={`${inputClass} pl-10`} />
        </div>
        <button type="submit" className={secondaryButtonClass}>
          Search
        </button>
      </form>

      {query && (
        <PeopleSection title="Search results" empty={`No one matches “${query}”.`}>
          {((found ?? []) as Person[]).map((p) => (
            <PersonRow key={p.id} person={p} state={friendState(friendships, me, p.id)} />
          ))}
        </PeopleSection>
      )}

      {incoming.length > 0 && (
        <PeopleSection title="Friend requests" icon={<UserRoundPlus className="size-5 text-brand" aria-hidden />}>
          {list(incoming).map((p) => (
            <PersonRow key={p.id} person={p} state="incoming" />
          ))}
        </PeopleSection>
      )}

      <PeopleSection
        title={`My friends (${friends.length})`}
        icon={<UsersRound className="size-5 text-brand" aria-hidden />}
        empty="No friends yet. Search for people you clean up with."
      >
        {list(friends).map((p) => (
          <PersonRow key={p.id} person={p} state="friends" />
        ))}
      </PeopleSection>

      {outgoing.length > 0 && (
        <PeopleSection title="Sent requests">
          {list(outgoing).map((p) => (
            <PersonRow key={p.id} person={p} state="outgoing" />
          ))}
        </PeopleSection>
      )}
    </div>
  );
}

function PeopleSection({
  title,
  icon,
  empty,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  empty?: string;
  children: React.ReactNode[];
}) {
  return (
    <section aria-label={title.replace(/ \(\d+\)$/, "")} className="space-y-3">
      <h3 className="flex items-center gap-2 text-lg font-bold">
        {icon} {title}
      </h3>
      {children.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white shadow-sm">{children}</ul>
      )}
    </section>
  );
}

function PersonRow({ person, state }: { person: Person; state: ReturnType<typeof friendState> }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar profile={person} size={36} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{person.username}</span>
      <FriendButton userId={person.id} username={person.username} state={state} />
    </li>
  );
}
