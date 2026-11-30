"use client";

import { Check, Clock, UserMinus, UserPlus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { acceptFriendRequest, removeFriendship, sendFriendRequest } from "@/app/friends/actions";
import { buttonClass, secondaryButtonClass } from "@/components/ui";
import type { FriendState } from "@/lib/community";
import { cn } from "@/lib/utils";

const small = "px-3 py-1.5 text-xs";

/** The buttons next to a person: Add friend / Cancel request / Accept + Decline / Remove. */
export default function FriendButton({ userId, username, state }: { userId: string; username: string; state: FriendState }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");

  function run(action: (id: string) => Promise<{ message?: string }>) {
    setMessage("");
    start(async () => setMessage((await action(userId)).message ?? ""));
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-1.5">
        {state === "none" && (
          <button type="button" onClick={() => run(sendFriendRequest)} disabled={pending} className={cn(buttonClass, small)}>
            <UserPlus className="size-3.5" aria-hidden /> Add friend
          </button>
        )}
        {state === "outgoing" && (
          <button
            type="button"
            onClick={() => run(removeFriendship)}
            disabled={pending}
            aria-label={`Cancel request to ${username}`}
            className={cn(secondaryButtonClass, small)}
          >
            <Clock className="size-3.5" aria-hidden /> Requested · Cancel
          </button>
        )}
        {state === "incoming" && (
          <>
            <button
              type="button"
              onClick={() => run(acceptFriendRequest)}
              disabled={pending}
              aria-label={`Accept ${username}`}
              className={cn(buttonClass, small)}
            >
              <Check className="size-3.5" aria-hidden /> Accept
            </button>
            <button
              type="button"
              onClick={() => run(removeFriendship)}
              disabled={pending}
              aria-label={`Decline ${username}`}
              className={cn(secondaryButtonClass, small)}
            >
              <X className="size-3.5" aria-hidden /> Decline
            </button>
          </>
        )}
        {state === "friends" && (
          <button
            type="button"
            onClick={() => run(removeFriendship)}
            disabled={pending}
            aria-label={`Remove ${username} from friends`}
            className={cn(secondaryButtonClass, small)}
          >
            <UserMinus className="size-3.5" aria-hidden /> Remove
          </button>
        )}
      </div>
      {message && <p className="text-xs text-red-700">{message}</p>}
    </div>
  );
}
