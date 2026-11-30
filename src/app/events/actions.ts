"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { localInputToIso, parseSupplies } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { type FieldErrors, validateEvent, validateResults } from "@/lib/validation";

export type EventFormValues = {
  title: string;
  description: string;
  startsAt: string; // datetime-local value
  meetingPoint: string;
  maxVolunteers: string;
  supplies: string[];
  donationUrl: string;
  groupId: string; // "" = not a group cleanup
};
export type EventFormState = { errors?: FieldErrors; message?: string; values?: EventFormValues };

/** Messages for the errors raised by the triggers in 0004_events.sql. */
const DB_MESSAGES: Record<string, string> = {
  spot_already_clean: "This spot is already clean.",
  event_not_open: "This event is no longer open.",
  event_full: "Sorry, this event is full.",
  max_below_attendees: "More people are already going than that limit.",
  not_group_member: "You can only organize cleanups for groups you're in.",
};

function dbMessage(error: { message: string }, fallback: string): string {
  return DB_MESSAGES[error.message] ?? fallback;
}

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

function readEventForm(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const values: EventFormValues = {
    title: text("title"),
    description: text("description"),
    startsAt: text("startsAt"),
    meetingPoint: text("meetingPoint"),
    maxVolunteers: text("maxVolunteers"),
    supplies: parseSupplies(formData.getAll("supplies").map(String), text("otherSupplies")),
    donationUrl: text("donationUrl"),
    groupId: isUuid(text("groupId")) ? text("groupId") : "",
  };
  const row = {
    title: values.title,
    description: values.description || null,
    starts_at: localInputToIso(values.startsAt),
    meeting_point: values.meetingPoint,
    max_volunteers: values.maxVolunteers === "" ? null : Number(values.maxVolunteers),
    supplies: values.supplies,
    donation_url: values.donationUrl || null,
    group_id: values.groupId || null,
  };
  return { values, row };
}

function revalidateEventPages(eventId?: string) {
  revalidatePath("/map");
  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
}

export async function createEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Your session expired. Please log in again." };

  const spotId = String(formData.get("spotId") ?? "");
  const { values, row } = readEventForm(formData);
  const errors = validateEvent({ ...values, startsAt: row.starts_at });
  if (Object.keys(errors).length > 0) return { errors, values };

  const { data: event, error } = await supabase
    .from("events")
    .insert({ ...row, spot_id: spotId, organizer_id: userId })
    .select("id")
    .single();
  if (error || !event) return { message: dbMessage(error ?? { message: "" }, "Could not create the event. Please try again."), values };

  revalidateEventPages();
  redirect(`/events/${event.id}`);
}

export async function updateEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Your session expired. Please log in again." };

  const eventId = String(formData.get("eventId") ?? "");
  const { values, row } = readEventForm(formData);
  // An unchanged date may be in the past (e.g. editing on the day); only a new date must be in the future.
  const original = new Date(String(formData.get("originalStartsAt") ?? "")).getTime();
  const unchanged = row.starts_at !== null && new Date(row.starts_at).getTime() === original;
  const errors = validateEvent({ ...values, startsAt: row.starts_at }, unchanged ? new Date(0) : new Date());
  if (Object.keys(errors).length > 0) return { errors, values };

  // RLS only lets the organizer update; `.select()` returns no row otherwise.
  const { data, error } = await supabase
    .from("events")
    .update(row)
    .eq("id", eventId)
    .eq("status", "scheduled")
    .select("id");
  if (error) return { message: dbMessage(error, "Could not save the event. Please try again."), values };
  if (!data?.length) return { message: "Only the organizer can edit a scheduled event.", values };

  revalidateEventPages(eventId);
  redirect(`/events/${eventId}`);
}

export async function cancelEvent(eventId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { data, error } = await supabase
    .from("events")
    .update({ status: "cancelled" })
    .eq("id", eventId)
    .eq("status", "scheduled")
    .select("id");
  if (error || !data?.length) return { message: "Could not cancel the event. Please try again." };

  revalidateEventPages(eventId);
  return {};
}

/** "I'm going". Joining twice is not an error (the primary key keeps one row). */
export async function joinEvent(eventId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in to join this event." };

  const { error } = await supabase.from("event_attendees").insert({ event_id: eventId, user_id: userId });
  if (error && error.code !== "23505") return { message: dbMessage(error, "Could not join the event. Please try again.") };

  revalidateEventPages(eventId);
  return {};
}

export async function leaveEvent(eventId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { error } = await supabase.from("event_attendees").delete().eq("event_id", eventId).eq("user_id", userId);
  if (error) return { message: "Could not leave the event. Please try again." };

  revalidateEventPages(eventId);
  return {};
}

export type ResultsState = { errors?: FieldErrors; message?: string };

/** Post results: after photo + bags. complete_event() (0005) marks the event completed and the spot clean. */
export async function postResults(_prev: ResultsState, formData: FormData): Promise<ResultsState> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Your session expired. Please log in again." };

  const eventId = String(formData.get("eventId") ?? "");
  const input = { bags: String(formData.get("bags") ?? "").trim(), photoUrl: String(formData.get("photoUrl") ?? "") };
  const photoFolder = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/spot-photos/${userId}/`;
  const errors = validateResults(input, photoFolder);
  if (Object.keys(errors).length > 0) return { errors };

  const { error } = await supabase.rpc("complete_event", {
    p_event_id: eventId,
    p_bags: Number(input.bags),
    p_after_photo_url: input.photoUrl,
  });
  if (error) {
    const known: Record<string, string> = {
      not_organizer: "Only the organizer can post results.",
      event_not_open: "Results were already posted, or the event was cancelled.",
    };
    return { message: known[error.message] ?? "Could not post the results. Please try again." };
  }

  revalidateEventPages(eventId);
  revalidatePath("/");
  revalidatePath("/dashboard");
  return {};
}
