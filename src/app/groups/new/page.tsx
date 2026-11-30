import { UsersRound } from "lucide-react";
import type { Metadata } from "next";
import GroupForm from "@/components/GroupForm";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Create a group · CleanUp Map" };

// Logged-out visitors are redirected to login by src/proxy.ts; the server action re-checks the user.
export default function NewGroupPage() {
  return (
    <Card title="Create a group" subtitle="Invite neighbors to clean up together." icon={<UsersRound className="size-5" aria-hidden />} wide>
      <GroupForm mode="create" cancelHref="/groups" initial={{ name: "", description: "" }} />
    </Card>
  );
}
