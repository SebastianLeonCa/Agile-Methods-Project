import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import GroupForm from "@/components/GroupForm";
import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import type { Group } from "@/lib/types";

export const metadata: Metadata = { title: "Edit group · CleanUp Map" };

export default function EditGroupPage({ params }: PageProps<"/groups/[id]/edit">) {
  return (
    <Card title="Edit group" icon={<Pencil className="size-5" aria-hidden />} wide>
      <Suspense fallback={<p className="text-sm text-muted">Loading group…</p>}>
        <EditGroupLoader params={params} />
      </Suspense>
    </Card>
  );
}

async function EditGroupLoader({ params }: Pick<PageProps<"/groups/[id]/edit">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect(`/login?next=/groups/${id}/edit`);

  const { data } = await supabase.from("groups").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const group = data as Group;

  // The page check is for the UI; RLS is what really stops non-owners (covered by an e2e test).
  if (group.owner_id !== userId) {
    return (
      <div className="space-y-4 text-sm text-muted">
        <p>Only the owner can edit this group.</p>
        <Link href={`/groups/${id}`} className="font-semibold text-brand hover:text-brand-dark">
          Back to the group
        </Link>
      </div>
    );
  }

  return (
    <GroupForm
      mode="edit"
      groupId={group.id}
      cancelHref={`/groups/${group.id}`}
      initial={{ name: group.name, description: group.description ?? "" }}
    />
  );
}
