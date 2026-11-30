import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const email = process.env.E2E_TEST_EMAIL;
const password = process.env.E2E_TEST_PASSWORD;

// A 1×1 PNG, enough for the browser to compress and upload as the "after" photo.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("visitors are sent to log in for the impact dashboard", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
});

function testUserClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

// The test user's spot (with its event) is deleted after the test, along with the uploaded after photo.
let spotId = "";

test.afterEach(async () => {
  if (!spotId) return;
  const supabase = testUserClient();
  await supabase.auth.signInWithPassword({ email: email!, password: password! });
  const { data } = await supabase.from("spots").delete().eq("id", spotId).select("after_photo_url");
  const photo = data?.[0]?.after_photo_url?.split("/spot-photos/")[1];
  if (photo) await supabase.storage.from("spot-photos").remove([photo]);
  spotId = "";
});

test("organizer posts results: the spot turns clean with a before & after, and the dashboard counts it", async ({ page }) => {
  test.skip(!email || !password, "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // A spot with a before photo and a cleanup event organized (and joined) by the test user.
  const supabase = testUserClient();
  const { data: auth } = await supabase.auth.signInWithPassword({ email: email!, password: password! });
  const userId = auth.user!.id;
  const title = `E2E results spot ${Date.now()}`;
  const { data: spot } = await supabase
    .from("spots")
    .insert({
      created_by: userId,
      title,
      lat: 40.4405,
      lng: -79.9445,
      before_photo_url: "https://picsum.photos/seed/e2e-before/800/600",
    })
    .select("id")
    .single();
  spotId = spot!.id;
  const { data: event, error } = await supabase
    .from("events")
    .insert({
      spot_id: spotId,
      organizer_id: userId,
      title: `Cleanup: ${title}`,
      starts_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      meeting_point: "By the big oak",
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  await supabase.from("event_attendees").insert({ event_id: event!.id, user_id: userId });

  await page.goto(`/login?next=${encodeURIComponent(`/events/${event!.id}`)}`);
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(`/events/${event!.id}`);

  // Post results: both fields are required.
  const results = page.getByRole("region", { name: "Post results" });
  await results.getByRole("button", { name: "Post results and mark spot clean" }).click();
  await expect(results.getByText("Add an “after” photo.")).toBeVisible();
  await expect(results.getByText(/Enter how many bags/)).toBeVisible();

  await results.getByLabel("After photo").setInputFiles({ name: "after.png", mimeType: "image/png", buffer: PNG });
  await expect(results.getByRole("img", { name: "After photo preview" })).toBeVisible();
  await results.getByLabel("Bags collected").fill("7");
  await results.getByRole("button", { name: "Post results and mark spot clean" }).click();

  // The event is completed, with the before & after and a share button.
  await expect(page.getByText("Cleanup completed · 7 bags collected")).toBeVisible();
  await expect(page.getByRole("slider", { name: "Compare before and after" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Post results" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Who took part (1)" })).toBeVisible();

  // On the map the spot is clean: blue pin, slider, share.
  await page.goto(`/map?spot=${spotId}`);
  const details = page.getByRole("complementary", { name: "Spot details" });
  await expect(details.getByText("Clean", { exact: true })).toBeVisible();
  await expect(page.locator(`.spot-pin[title="${title}"] .pin-clean`)).toBeVisible();
  const slider = details.getByRole("slider", { name: "Compare before and after" });
  await slider.fill("90");
  await expect(details.getByRole("img", { name: `Before photo of ${title}` })).toHaveCSS("clip-path", "inset(0px 10% 0px 0px)");
  await expect(details.getByRole("button", { name: "Organize a cleanup" })).toHaveCount(0);

  // My impact: the cleanup and the report count, and the badges are earned.
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "My impact" })).toBeVisible();
  await expect(page.getByRole("listitem", { name: "First report: earned" })).toBeVisible();
  await expect(page.getByRole("listitem", { name: "First cleanup: earned" })).toBeVisible();
  expect(errors).toEqual([]);
});
