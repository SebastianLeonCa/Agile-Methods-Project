import { expect, type Page, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const user1 = { email: process.env.E2E_TEST_EMAIL, password: process.env.E2E_TEST_PASSWORD };
const user2 = { email: process.env.E2E_TEST_EMAIL_2, password: process.env.E2E_TEST_PASSWORD_2 };
const hasUsers = !!(user1.email && user1.password && user2.email && user2.password);
const cronSecret = process.env.CRON_SECRET;

// A 1×1 PNG for the "after" photo.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function client(user: { email?: string; password?: string }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await supabase.auth.signInWithPassword({ email: user.email!, password: user.password! });
  return { supabase, id: data.user!.id };
}

async function logIn(page: Page, user: { email?: string; password?: string }, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(user.email!);
  await page.getByLabel("Password").fill(user.password!);
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(next);
}

// Cleanup: spots (with their events) per owner, plus the notifications and reports the tests made.
const cleanup: (() => PromiseLike<unknown>)[] = [];
test.afterEach(async () => {
  for (const step of cleanup.reverse()) {
    try {
      await step();
    } catch {
      // keep cleaning up the rest
    }
  }
  cleanup.length = 0;
});

async function newSpot(owner: { supabase: SupabaseClient; id: string }, title: string, extra: object = {}) {
  const { data, error } = await owner.supabase
    .from("spots")
    .insert({ created_by: owner.id, title, lat: 40.4436, lng: -79.9440, ...extra })
    .select("id")
    .single();
  expect(error).toBeNull();
  cleanup.push(() => owner.supabase.from("spots").delete().eq("id", data!.id));
  return data!.id as string;
}

test("the reminder job is protected by CRON_SECRET", async ({ request }) => {
  expect((await request.get("/api/cron/reminders")).status()).toBe(401);
  expect((await request.get("/api/cron/reminders", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
});

test("a new spot near home shows up live in the bell", async ({ page }) => {
  test.skip(!hasUsers, "Needs both e2e test users");
  const [one, two] = [await client(user1), await client(user2)];

  // User 2 lives next to Carnegie Mellon (their old home is restored afterwards).
  const { data: before } = await two.supabase.from("profiles").select("home_lat, home_lng").eq("id", two.id).single();
  await two.supabase.from("profiles").update({ home_lat: 40.4433, home_lng: -79.9436 }).eq("id", two.id);
  cleanup.push(() => two.supabase.from("profiles").update(before!).eq("id", two.id));
  cleanup.push(() => two.supabase.from("notifications").delete().eq("user_id", two.id).eq("kind", "new_spot_near_me"));

  await logIn(page, user2, "/events");
  const bell = page.getByRole("button", { name: /^Notifications/ });
  await expect(bell).toBeVisible();
  await page.waitForTimeout(1500); // let the Realtime subscription connect

  // User 1 reports a spot nearby: user 2's bell updates without a reload.
  const title = `E2E near spot ${Date.now()}`;
  const spotId = await newSpot(one, title, { lat: 40.4473, lng: -79.9436 }); // ~0.4 km north
  await expect(bell).toHaveAccessibleName(/Notifications \(\d+ unread\)/);
  await bell.click();
  const panel = page.getByRole("region", { name: "Notifications" });
  const item = panel.getByRole("link", { name: new RegExp(title) });
  await expect(item).toContainText("New spot near you");
  await expect(item).toContainText(/0\.\d km from home/);

  // Opening it goes to the spot on the map and marks it read.
  await item.click();
  await expect(page).toHaveURL(`/map?spot=${spotId}`);
  await expect(page.getByRole("complementary", { name: "Spot details" }).getByRole("heading", { name: title })).toBeVisible();
  const { data: rows } = await two.supabase.from("notifications").select("read_at").eq("payload->>spot_id", spotId);
  expect(rows).toHaveLength(1);
  await expect.poll(async () => (await two.supabase.from("notifications").select("read_at").eq("payload->>spot_id", spotId)).data?.[0]?.read_at).not.toBeNull();
});

test("the reporter hears when their spot gets cleaned", async () => {
  test.skip(!hasUsers, "Needs both e2e test users");
  const [one, two] = [await client(user1), await client(user2)];
  const title = `E2E cleaned spot ${Date.now()}`;
  const spotId = await newSpot(one, title, { lat: 40.47, lng: -80.05 }); // far from anyone's home
  cleanup.push(() => one.supabase.from("notifications").delete().eq("payload->>spot_id", spotId));

  // User 2 organizes a cleanup there and posts the results.
  const { data: event } = await two.supabase
    .from("events")
    .insert({ spot_id: spotId, organizer_id: two.id, title: "E2E cleanup", meeting_point: "Here", starts_at: new Date(Date.now() + 864e5).toISOString() })
    .select("id")
    .single();
  const path = `${two.id}/e2e-after-${Date.now()}.png`;
  await two.supabase.storage.from("spot-photos").upload(path, PNG, { contentType: "image/png" });
  cleanup.push(() => two.supabase.storage.from("spot-photos").remove([path]));
  const url = two.supabase.storage.from("spot-photos").getPublicUrl(path).data.publicUrl;
  const { error } = await two.supabase.rpc("complete_event", { p_event_id: event!.id, p_bags: 2, p_after_photo_url: url });
  expect(error).toBeNull();

  const { data: notes } = await one.supabase.from("notifications").select("kind, payload").eq("payload->>spot_id", spotId);
  expect(notes).toEqual([{ kind: "spot_cleaned", payload: { spot_id: spotId, title } }]);
  // Notifications are private: user 2 can't read user 1's.
  const { data: peek } = await two.supabase.from("notifications").select("id").eq("user_id", one.id);
  expect(peek).toEqual([]);
});

test("event reminders go out once a day before, without duplicates", async ({ request }) => {
  test.skip(!hasUsers || !cronSecret, "Needs the e2e test users and CRON_SECRET");
  const one = await client(user1);
  const spotId = await newSpot(one, `E2E reminder spot ${Date.now()}`, { lat: 40.47, lng: -80.05 });
  const { data: event } = await one.supabase
    .from("events")
    .insert({ spot_id: spotId, organizer_id: one.id, title: "E2E tomorrow cleanup", meeting_point: "Here", starts_at: new Date(Date.now() + 20 * 3600e3).toISOString() })
    .select("id")
    .single();
  cleanup.push(() => one.supabase.from("notifications").delete().eq("payload->>event_id", event!.id));

  const auth = { authorization: `Bearer ${cronSecret}` };
  for (let run = 0; run < 2; run++) {
    const response = await request.get("/api/cron/reminders", { headers: auth });
    expect(response.status()).toBe(200);
  }
  const { data: notes } = await one.supabase.from("notifications").select("kind").eq("payload->>event_id", event!.id);
  expect(notes).toEqual([{ kind: "event_reminder" }]); // the organizer, once
});

test("users flag dangerous waste, report content, and see safety tips before joining", async ({ page }) => {
  test.skip(!hasUsers, "Needs both e2e test users");
  const [one, two] = [await client(user1), await client(user2)];
  const title = `E2E safety spot ${Date.now()}`;
  const spotId = await newSpot(two, title, { lat: 40.4425, lng: -79.9445 });
  const { data: event } = await two.supabase
    .from("events")
    .insert({ spot_id: spotId, organizer_id: two.id, title: "E2E safety cleanup", meeting_point: "Gate", starts_at: new Date(Date.now() + 3 * 864e5).toISOString() })
    .select("id")
    .single();
  cleanup.push(() => one.supabase.from("content_reports").delete().eq("target_id", spotId));

  await logIn(page, user1, `/map?spot=${spotId}`);
  const details = page.getByRole("complementary", { name: "Spot details" });

  // Flag dangerous waste: warning on the details and a badge on the pin.
  await details.getByRole("button", { name: "Flag dangerous waste" }).click();
  await expect(details.getByRole("alert")).toContainText("Don't touch it");
  await expect(page.locator(`.spot-pin[title="${title}"] .pin-danger`)).toBeVisible();

  // Report the spot as fake.
  await details.getByRole("button", { name: "Report this spot" }).click();
  const dialog = page.getByRole("dialog", { name: "Report this spot" });
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(dialog.getByText("Choose a reason.")).toBeVisible();
  await dialog.getByText("Fake or wrong").click();
  await dialog.getByRole("textbox", { name: "Details (optional)" }).fill("Automated test report");
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("dialog", { name: "Thanks for letting us know" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  const { data: reports } = await one.supabase.from("content_reports").select("target_type, reason").eq("target_id", spotId);
  expect(reports).toEqual([{ target_type: "spot", reason: "Fake or wrong: Automated test report" }]);

  // Joining the cleanup there: safety tips first, with the dangerous waste warning.
  await page.goto(`/events/${event!.id}`);
  await page.getByRole("button", { name: "I'm going" }).click();
  const tips = page.getByRole("dialog", { name: "Before you go: stay safe" });
  await expect(tips.getByRole("list", { name: "Safety tips" }).getByRole("listitem")).toHaveCount(6);
  await expect(tips.getByRole("alert")).toContainText("Dangerous waste was reported here");
  await tips.getByRole("button", { name: "Got it, I'm going" }).click();
  await expect(page.getByText("You’re going")).toBeVisible();
  await expect(tips).toHaveCount(0);
});
