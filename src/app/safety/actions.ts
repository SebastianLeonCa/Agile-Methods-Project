"use server";

import { revalidatePath } from "next/cache";
import { REPORT_REASONS, reportReason } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";
import { REPORT_TARGETS, type ReportTarget } from "@/lib/types";
import { isUuid } from "@/lib/utils";

type Result = { message?: string; done?: boolean };

/** "Report fake/offensive content": one report per person per item. */
export async function reportContent(target: ReportTarget, targetId: string, reason: string, details: string): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { message: "Please log in to report content." };
  if (!REPORT_TARGETS.includes(target) || !isUuid(targetId)) return { message: "Unknown item." };
  if (!(REPORT_REASONS as readonly string[]).includes(reason)) return { message: "Choose a reason." };
  if (details.length > 400) return { message: "Details must be 400 characters or less." };

  const { error } = await supabase.from("content_reports").insert({
    reporter_id: userId,
    target_type: target,
    target_id: targetId,
    reason: reportReason(reason, details),
  });
  // 23505: this person already reported it, which is fine.
  if (error && error.code !== "23505") return { message: "Could not send the report. Please try again." };
  return { done: true };
}

/** Mark a spot as having dangerous waste (needles, chemicals…). flag_dangerous_waste() is in 0007. */
export async function flagDangerousWaste(spotId: string): Promise<Result> {
  if (!isUuid(spotId)) return { message: "Unknown spot." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("flag_dangerous_waste", { p_spot_id: spotId });
  if (error) return { message: error.message === "not_logged_in" ? "Please log in to flag a spot." : "Could not flag the spot." };

  revalidatePath("/map");
  return { done: true };
}
