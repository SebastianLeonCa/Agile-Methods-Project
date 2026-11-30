import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import EventChat, { type ChatMessage } from "@/components/EventChat";

// A fake Supabase client: the Realtime channel just reports "SUBSCRIBED".
vi.mock("@/lib/supabase/client", () => {
  const channel = {
    on: () => channel,
    subscribe: (cb: (status: string) => void) => {
      cb("SUBSCRIBED");
      return channel;
    },
  };
  return { createClient: () => ({ channel: () => channel, removeChannel: () => {} }) };
});

const message = (id: string, user_id: string, username: string, body: string): ChatMessage => ({
  id,
  event_id: "e1",
  user_id,
  body,
  created_at: "2026-11-30T12:00:00Z",
  profile: { username, avatar_url: null },
});

describe("EventChat", () => {
  const initial = [message("m1", "u1", "ana", "Bring gloves!"), message("m2", "me", "sebas", "On my way")];

  it("shows the messages, marks the chat live and lets me delete only my own", () => {
    render(<EventChat eventId="e1" userId="me" initial={initial} />);
    expect(screen.getByText("Bring gloves!")).toBeInTheDocument();
    expect(screen.getByText("On my way")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Delete message" })).toHaveLength(1);
  });

  it("checks the message before sending", () => {
    render(<EventChat eventId="e1" userId="me" initial={[]} />);
    expect(screen.getByText(/No messages yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByText("Write a message first.")).toBeInTheDocument();
  });

  it("asks visitors to log in to chat", () => {
    render(<EventChat eventId="e1" userId={null} initial={initial} />);
    expect(screen.queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log in to join the chat" }));
    expect(screen.getByRole("dialog", { name: "Log in to join the chat" })).toBeInTheDocument();
  });
});
