import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const email = process.env.E2E_TEST_EMAIL;
const password = process.env.E2E_TEST_PASSWORD;

test("visitors can browse events but must log in to organize one", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByRole("heading", { name: "Cleanup events" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Upcoming cleanups" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My upcoming events" })).toHaveCount(0);

  await page.goto("/events/new?spot=00000000-0000-4000-8000-000000000000");
  await expect(page).toHaveURL(/\/login\?next=/);
});

// The test user's own spot, created before and deleted after the test (its events and attendees go with it).
let spotId = "";

function testUserClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

test.afterEach(async () => {
  if (!spotId) return;
  const supabase = testUserClient();
  await supabase.auth.signInWithPassword({ email: email!, password: password! });
  await supabase.from("spots").delete().eq("id", spotId);
  spotId = "";
});

/** "2026-12-07T10:00" a week from now, for the datetime-local input. */
function nextWeek(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return `${d.toISOString().slice(0, 10)}T10:00`;
}

test("test user can organize, join, edit and cancel a cleanup", async ({ page }) => {
  test.skip(!email || !password, "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const supabase = testUserClient();
  const { data: auth } = await supabase.auth.signInWithPassword({ email: email!, password: password! });
  const spotTitle = `E2E event spot ${Date.now()}`;
  const { data: spot, error } = await supabase
    .from("spots")
    .insert({
      created_by: auth.user!.id,
      title: spotTitle,
      type: "park",
      urgency: "medium",
      lat: 40.4401,
      lng: -79.9425,
      address: "Flagstaff Hill, Schenley Park, Pittsburgh, PA 15213",
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  spotId = spot!.id;

  await page.goto(`/login?next=${encodeURIComponent(`/map?spot=${spotId}`)}`);
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();

  // The map opens with the spot selected → Organize a cleanup.
  const details = page.getByRole("complementary", { name: "Spot details" });
  await expect(details.getByRole("heading", { name: spotTitle })).toBeVisible();
  await details.getByRole("button", { name: "Organize a cleanup" }).click();
  await expect(page).toHaveURL(`/events/new?spot=${spotId}`);

  // Title and meeting point come from the spot; the date is required.
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(`Cleanup: ${spotTitle}`);
  await expect(page.getByRole("textbox", { name: "Meeting point" })).toHaveValue("Flagstaff Hill, Schenley Park, Pittsburgh, PA 15213");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Choose a date and time.")).toBeVisible();

  await page.getByRole("textbox", { name: "Date and time" }).fill(nextWeek());
  await page.getByRole("spinbutton", { name: "Max volunteers (optional)" }).fill("1");
  await page.getByText("Grabbers", { exact: true }).click();
  await page.getByRole("textbox", { name: "Other supplies" }).fill("Buckets");
  await page.getByRole("button", { name: "Create event" }).click();

  // The event page.
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: `Cleanup: ${spotTitle}` })).toBeVisible();
  await expect(page.getByText("10:00 AM")).toBeVisible();
  const supplies = page.getByRole("region", { name: "Supplies" });
  for (const item of ["Trash bags", "Gloves", "Grabbers", "Buckets"]) {
    await expect(supplies.getByText(item, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("0 / 1 going")).toBeVisible();

  // Join: the only place is taken.
  await page.getByRole("button", { name: "I'm going" }).click();
  await page.getByRole("dialog", { name: "Before you go: stay safe" }).getByRole("button", { name: "Got it, I'm going" }).click();
  await expect(page.getByText("You’re going")).toBeVisible();
  await expect(page.getByText("1 / 1 going")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who’s going (1)" })).toBeVisible();

  // Edit the title.
  await page.getByRole("link", { name: "Edit event" }).click();
  await expect(page.getByRole("textbox", { name: "Date and time" })).toHaveValue(nextWeek());
  await page.getByRole("textbox", { name: "Title" }).fill(`Big cleanup ${spotTitle}`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: `Big cleanup ${spotTitle}` })).toBeVisible();

  // It shows in My upcoming events, and the spot is now "Cleanup planned" with a link to the event.
  await page.goto("/events");
  const mine = page.getByRole("region", { name: "My upcoming events" });
  await expect(mine.getByRole("link", { name: new RegExp(`Big cleanup ${spotTitle}`) })).toBeVisible();
  await page.goto(`/map?spot=${spotId}`);
  await expect(details.getByText("Cleanup planned")).toBeVisible();
  await details.getByRole("link", { name: new RegExp(`Big cleanup ${spotTitle}`) }).click();

  // Cancel: the spot needs a cleanup again.
  await page.getByRole("button", { name: "Cancel event" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText("This event was cancelled.")).toBeVisible();
  await expect(page.getByRole("button", { name: "I'm going" })).toHaveCount(0);
  await page.goto(`/map?spot=${spotId}`);
  await expect(details.getByText("Needs cleanup")).toBeVisible();
  await expect(details.getByRole("button", { name: "Organize a cleanup" })).toBeVisible();
  expect(errors).toEqual([]);
});
