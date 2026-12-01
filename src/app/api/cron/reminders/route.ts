import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

/**
 * Daily event reminders (Vercel Cron, see vercel.json). Vercel sends `Authorization: Bearer $CRON_SECRET`.
 * Uses the service-role key, server only, because send_event_reminders() (0007) may only run as service_role.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("send_event_reminders");
  if (error) {
    console.error("send_event_reminders failed", error.message);
    return Response.json({ error: "Could not send reminders" }, { status: 500 });
  }
  return Response.json({ sent: data ?? 0 });
}
