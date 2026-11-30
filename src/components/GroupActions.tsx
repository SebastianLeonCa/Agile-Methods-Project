"use client";

import { LogOut, Pencil, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useLayoutEffect, useState, useTransition } from "react";
import { deleteGroup, joinGroup, leaveGroup } from "@/app/groups/actions";
import AuthPromptModal from "@/components/AuthPromptModal";
import { Alert, buttonClass, secondaryButtonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

type Props = { groupId: string; userId: string | null; role: "owner" | "member" | null };

/** Join / Leave for everyone, Edit and Delete for the owner. */
export default function GroupActions({ groupId, userId, role }: Props) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [authPrompt, setAuthPrompt] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeAuthPrompt = useCallback(() => setAuthPrompt(false), []);

  // Next keeps this page alive while hidden; don't bring back a stale prompt or message.
  useLayoutEffect(
    () => () => {
      setAuthPrompt(false);
      setConfirmDelete(false);
      setMessage("");
    },
    [],
  );

  function run(action: (id: string) => Promise<{ message?: string }>) {
    setMessage("");
    start(async () => {
      const result = await action(groupId);
      setMessage(result?.message ?? "");
      setConfirmDelete(false);
    });
  }

  return (
    <div className="space-y-3">
      {message && <Alert kind="error">{message}</Alert>}

      {role === null && (
        <button
          type="button"
          onClick={() => (userId ? run(joinGroup) : setAuthPrompt(true))}
          disabled={pending}
          className={cn(buttonClass, "w-full sm:w-auto sm:px-6")}
        >
          <UserPlus className="size-4" aria-hidden /> {pending ? "Joining…" : "Join group"}
        </button>
      )}
      {role === "member" && (
        <button type="button" onClick={() => run(leaveGroup)} disabled={pending} className={secondaryButtonClass}>
          <LogOut className="size-4" aria-hidden /> {pending ? "Leaving…" : "Leave group"}
        </button>
      )}

      {role === "owner" && (
        <div className="flex flex-wrap gap-2 rounded-xl bg-surface p-3">
          <p className="w-full text-xs font-semibold tracking-wide text-muted uppercase">You&rsquo;re the owner</p>
          <Link href={`/groups/${groupId}/edit`} className={secondaryButtonClass}>
            <Pencil className="size-4" aria-hidden /> Edit group
          </Link>
          {confirmDelete ? (
            <div role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink">Delete this group for everyone?</span>
              <button
                type="button"
                onClick={() => run(deleteGroup)}
                disabled={pending}
                className={cn(secondaryButtonClass, "border-red-200 text-red-700 hover:bg-red-50")}
              >
                {pending ? "Deleting…" : "Yes, delete it"}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={secondaryButtonClass}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className={secondaryButtonClass}>
              <Trash2 className="size-4" aria-hidden /> Delete group
            </button>
          )}
        </div>
      )}

      {authPrompt && <AuthPromptModal action="join this group" next={`/groups/${groupId}`} onClose={closeAuthPrompt} />}
    </div>
  );
}
