import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Groups the user belongs to (for the event form's "Group" field), by name. */
export async function getMyGroups(userId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("group_members").select("group:groups(id, name)").eq("user_id", userId);
  const groups = ((data ?? []) as unknown as { group: { id: string; name: string } | null }[]).flatMap((r) => (r.group ? [r.group] : []));
  return groups.sort((a, b) => a.name.localeCompare(b.name));
}

/** The logged-in user's profile, or null when logged out. Call inside <Suspense> (reads cookies). */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).single();
  return profile as Profile | null;
}
