"use client";

import { LogIn, MessagesSquare, SendHorizontal, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import AuthPromptModal from "@/components/AuthPromptModal";
import Avatar from "@/components/Avatar";
import ReportButton from "@/components/ReportButton";
import { buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { mergeComment, timeAgo } from "@/lib/community";
import { createClient } from "@/lib/supabase/client";
import type { EventComment, PublicProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MAX_COMMENT, validateComment } from "@/lib/validation";

export type ChatMessage = EventComment & { profile: PublicProfile | null };

type Props = { eventId: string; userId: string | null; initial: ChatMessage[] };

/**
 * Comments that double as a live chat: new messages arrive through Supabase Realtime
 * (postgres_changes on event_comments, see 0006) without reloading the page.
 */
export default function EventChat({ eventId, userId, initial }: Props) {
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  // Usernames for messages from people we haven't seen yet.
  const profiles = useRef(new Map(initial.map((m) => [m.user_id, m.profile])));
  const closeAuthPrompt = useCallback(() => setAuthPrompt(false), []);

  useEffect(() => {
    const supabase = createClient();
    const withProfile = async (comment: EventComment): Promise<ChatMessage> => {
      if (!profiles.current.has(comment.user_id)) {
        const { data } = await supabase.from("profiles").select("username, avatar_url").eq("id", comment.user_id).maybeSingle();
        profiles.current.set(comment.user_id, data);
      }
      return { ...comment, profile: profiles.current.get(comment.user_id) ?? null };
    };

    const channel = supabase
      .channel(`event-chat-${eventId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "event_comments", filter: `event_id=eq.${eventId}` },
        async (payload) => {
          const message = await withProfile(payload.new as EventComment);
          setMessages((current) => mergeComment(current, message));
        },
      )
      // Delete events can't be filtered by event; ids from other events simply don't match.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "event_comments" }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        setMessages((current) => current.filter((m) => m.id !== id));
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  // Keep the newest message in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return setAuthPrompt(true);
    const problem = validateComment(draft);
    if (problem) return setError(problem);

    setSending(true);
    setError("");
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("event_comments")
      .insert({ event_id: eventId, user_id: userId, body: draft.trim() })
      .select("*, profile:profiles(username, avatar_url)")
      .single();
    setSending(false);
    if (insertError || !data) return setError("Could not send your message. Please try again.");
    profiles.current.set(userId, (data as ChatMessage).profile);
    setMessages((current) => mergeComment(current, data as ChatMessage));
    setDraft("");
  }

  async function onDelete(id: string) {
    const { error: deleteError } = await createClient().from("event_comments").delete().eq("id", id);
    if (deleteError) return setError("Could not delete the message.");
    setMessages((current) => current.filter((m) => m.id !== id));
  }

  return (
    <section aria-labelledby="chat-title" className="space-y-3 border-t border-line pt-6">
      <h3 id="chat-title" className="flex items-center gap-2 text-sm font-semibold">
        <MessagesSquare className="size-4.5 text-brand" aria-hidden /> Comments &amp; chat
        <span className={cn("ml-auto flex items-center gap-1.5 text-xs font-medium", live ? "text-green-800" : "text-muted")}>
          <span className={cn("size-2 rounded-full", live ? "animate-pulse bg-brand" : "bg-slate-300")} aria-hidden />
          {live ? "Live" : "Connecting…"}
        </span>
      </h3>

      {messages.length === 0 ? (
        <p className="rounded-xl bg-surface p-4 text-center text-sm text-muted">
          No messages yet. Ask a question or say you&rsquo;re coming!
        </p>
      ) : (
        <ol ref={listRef} aria-label="Messages" className="max-h-96 space-y-3 overflow-y-auto rounded-xl bg-surface p-3">
          {messages.map((m) => {
            const mine = m.user_id === userId;
            return (
              <li key={m.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
                {m.profile && <Avatar profile={m.profile} size={28} />}
                <div className={cn("group max-w-[80%] min-w-0", mine && "text-right")}>
                  <p className="text-xs text-muted">
                    <span className="font-medium text-ink">{m.profile?.username ?? "Someone"}</span> ·{" "}
                    <time dateTime={m.created_at} suppressHydrationWarning>
                      {timeAgo(m.created_at)}
                    </time>
                  </p>
                  <div className={cn("mt-1 flex items-center gap-1", mine && "flex-row-reverse")}>
                    <p
                      className={cn(
                        "rounded-2xl px-3 py-2 text-left text-sm break-words whitespace-pre-line",
                        mine ? "bg-brand text-white" : "bg-white text-ink shadow-sm",
                      )}
                    >
                      {m.body}
                    </p>
                    {!mine && <ReportButton target="comment" targetId={m.id} userId={userId} next={`/events/${eventId}`} compact />}
                    {mine && (
                      <button
                        type="button"
                        onClick={() => onDelete(m.id)}
                        aria-label="Delete message"
                        className="rounded-full p-1.5 text-muted opacity-60 transition-opacity duration-150 hover:bg-white hover:text-ink hover:opacity-100"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {userId ? (
        <form onSubmit={onSend} className="space-y-1.5">
          <div className="flex gap-2">
            <label htmlFor="chat-message" className="sr-only">
              Message
            </label>
            <input
              id="chat-message"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_COMMENT}
              placeholder="Write a message…"
              autoComplete="off"
              className={inputClass}
            />
            <button type="submit" disabled={sending} aria-label="Send message" className={cn(buttonClass, "shrink-0 px-3.5")}>
              <SendHorizontal className="size-4.5" aria-hidden />
            </button>
          </div>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </form>
      ) : (
        <button type="button" onClick={() => setAuthPrompt(true)} className={cn(secondaryButtonClass, "w-full")}>
          <LogIn className="size-4" aria-hidden /> Log in to join the chat
        </button>
      )}

      {authPrompt && <AuthPromptModal action="join the chat" next={`/events/${eventId}`} onClose={closeAuthPrompt} />}
    </section>
  );
}
