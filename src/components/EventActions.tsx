"use client";

import { CalendarX, CircleCheck, Pencil, UserMinus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useLayoutEffect, useState, useTransition } from "react";
import { cancelEvent, joinEvent, leaveEvent } from "@/app/events/actions";
import AuthPromptModal from "@/components/AuthPromptModal";
import SafetyTipsModal from "@/components/SafetyTipsModal";
import { Alert, buttonClass, secondaryButtonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

type Props = {
  eventId: string;
  userId: string | null;
  isOrganizer: boolean;
  /** The current user is going. */
  going: boolean;
  full: boolean;
  /** Scheduled and not started yet: people can join. */
  open: boolean;
  /** Scheduled: the organizer can still edit or cancel. */
  editable: boolean;
  /** The spot has dangerous waste: extra warning in the safety tips. */
  dangerous?: boolean;
};

/** "I'm going" / "Leave event" for everyone, plus Edit and Cancel for the organizer. */
export default function EventActions({ eventId, userId, isOrganizer, going, full, open, editable, dangerous = false }: Props) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [authPrompt, setAuthPrompt] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [safetyTips, setSafetyTips] = useState(false);
  const closeAuthPrompt = useCallback(() => setAuthPrompt(false), []);

  // Next keeps this page alive while hidden; don't bring back a stale prompt or message.
  useLayoutEffect(
    () => () => {
      setAuthPrompt(false);
      setConfirmCancel(false);
      setSafetyTips(false);
      setMessage("");
    },
    [],
  );

  function run(action: (id: string) => Promise<{ message?: string }>) {
    setMessage("");
    start(async () => {
      const result = await action(eventId);
      setMessage(result.message ?? "");
      setConfirmCancel(false);
      setSafetyTips(false);
    });
  }

  // Safety tips are shown before joining every cleanup.
  function onJoin() {
    if (!userId) return setAuthPrompt(true);
    setSafetyTips(true);
  }

  return (
    <div className="space-y-3">
      {message && <Alert kind="error">{message}</Alert>}

      {open && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {going ? (
            <>
              <p className="flex flex-1 items-center gap-2 text-sm font-medium text-green-800">
                <CircleCheck className="size-4.5 text-brand" aria-hidden /> You&rsquo;re going
              </p>
              <button type="button" onClick={() => run(leaveEvent)} disabled={pending} className={secondaryButtonClass}>
                <UserMinus className="size-4" aria-hidden /> {pending ? "Leaving…" : "Leave event"}
              </button>
            </>
          ) : (
            <button type="button" onClick={onJoin} disabled={pending || full} className={cn(buttonClass, "sm:px-6")}>
              <UserPlus className="size-4" aria-hidden />
              {full ? "Event is full" : pending ? "Joining…" : "I'm going"}
            </button>
          )}
        </div>
      )}

      {isOrganizer && editable && (
        <div className="flex flex-wrap gap-2 rounded-xl bg-surface p-3">
          <p className="w-full text-xs font-semibold tracking-wide text-muted uppercase">You&rsquo;re the organizer</p>
          <Link href={`/events/${eventId}/edit`} className={secondaryButtonClass}>
            <Pencil className="size-4" aria-hidden /> Edit event
          </Link>
          {confirmCancel ? (
            <div role="group" aria-label="Confirm cancel" className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink">Cancel this event for everyone?</span>
              <button
                type="button"
                onClick={() => run(cancelEvent)}
                disabled={pending}
                className={cn(secondaryButtonClass, "border-red-200 text-red-700 hover:bg-red-50")}
              >
                {pending ? "Cancelling…" : "Yes, cancel it"}
              </button>
              <button type="button" onClick={() => setConfirmCancel(false)} className={secondaryButtonClass}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmCancel(true)} className={secondaryButtonClass}>
              <CalendarX className="size-4" aria-hidden /> Cancel event
            </button>
          )}
        </div>
      )}

      {safetyTips && (
        <SafetyTipsModal dangerous={dangerous} pending={pending} onConfirm={() => run(joinEvent)} onClose={() => setSafetyTips(false)} />
      )}
      {authPrompt && <AuthPromptModal action="join this cleanup" next={`/events/${eventId}`} onClose={closeAuthPrompt} />}
    </div>
  );
}
