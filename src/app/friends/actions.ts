"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

type Result = { message?: string };

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

export async function sendFriendRequest(otherId: string): Promise<Result> {
  if (!isUuid(otherId)) return { message: "Unknown user." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in to add friends." };
  if (otherId === userId) return { message: "You can't add yourself." };

  const { error } = await supabase.from("friendships").insert({ user_id: userId, friend_id: otherId });
  // 23505: a request between the two already exists (either direction).
  if (error) return { message: error.code === "23505" ? "There's already a request between you two." : "Could not send the request." };

  revalidatePath("/friends");
  return {};
}

/** Accept a request `otherId` sent me (RLS: only the receiver can accept). */
export async function acceptFriendRequest(otherId: string): Promise<Result> {
  if (!isUuid(otherId)) return { message: "Unknown user." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { data, error } = await supabase
    .from("friendships")
    .update({ status: "accepted" })
    .eq("user_id", otherId)
    .eq("friend_id", userId)
    .select("user_id");
  if (error || !data?.length) return { message: "Could not accept the request. Please try again." };

  revalidatePath("/friends");
  return {};
}

/** Decline, cancel a sent request, or unfriend. */
export async function removeFriendship(otherId: string): Promise<Result> {
  if (!isUuid(otherId)) return { message: "Unknown user." };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { error } = await supabase
    .from("friendships")
    .delete()
    .or(`and(user_id.eq.${userId},friend_id.eq.${otherId}),and(user_id.eq.${otherId},friend_id.eq.${userId})`);
  if (error) return { message: "Could not update your friends. Please try again." };

  revalidatePath("/friends");
  return {};
}
