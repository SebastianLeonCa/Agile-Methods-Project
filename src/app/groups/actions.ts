"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { type FieldErrors, validateGroup } from "@/lib/validation";

export type GroupFormValues = { name: string; description: string };
export type GroupFormState = { errors?: FieldErrors; message?: string; values?: GroupFormValues };

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

function readGroupForm(formData: FormData): GroupFormValues {
  return {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
  };
}

export async function createGroup(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Your session expired. Please log in again." };

  const values = readGroupForm(formData);
  const errors = validateGroup(values);
  if (Object.keys(errors).length > 0) return { errors, values };

  // The 0006 trigger adds the creator as the owner member.
  const { data, error } = await supabase
    .from("groups")
    .insert({ name: values.name, description: values.description || null, owner_id: userId })
    .select("id")
    .single();
  if (error || !data) return { message: "Could not create the group. Please try again.", values };

  revalidatePath("/groups");
  redirect(`/groups/${data.id}`);
}

export async function updateGroup(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Your session expired. Please log in again." };

  const groupId = String(formData.get("groupId") ?? "");
  const values = readGroupForm(formData);
  const errors = validateGroup(values);
  if (Object.keys(errors).length > 0) return { errors, values };

  // RLS only lets the owner update; `.select()` returns no row otherwise.
  const { data, error } = await supabase
    .from("groups")
    .update({ name: values.name, description: values.description || null })
    .eq("id", groupId)
    .select("id");
  if (error) return { message: "Could not save the group. Please try again.", values };
  if (!data?.length) return { message: "Only the owner can edit this group.", values };

  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}

export async function deleteGroup(groupId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { data, error } = await supabase.from("groups").delete().eq("id", groupId).select("id");
  if (error || !data?.length) return { message: "Only the owner can delete this group." };

  revalidatePath("/groups");
  redirect("/groups");
}

/** Joining twice is not an error (the primary key keeps one row). */
export async function joinGroup(groupId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in to join this group." };

  const { error } = await supabase.from("group_members").insert({ group_id: groupId, user_id: userId });
  if (error && error.code !== "23505") return { message: "Could not join the group. Please try again." };

  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  return {};
}

export async function leaveGroup(groupId: string): Promise<{ message?: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { message: "Please log in again." };

  const { error } = await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId);
  if (error) return { message: "Could not leave the group. Please try again." };

  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  return {};
}
