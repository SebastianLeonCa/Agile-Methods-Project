import { type Browser, expect, type Page, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const user1 = { email: process.env.E2E_TEST_EMAIL, password: process.env.E2E_TEST_PASSWORD };
// A second test user, for "someone else" checks (non-owner, friend requests).
const user2 = { email: process.env.E2E_TEST_EMAIL_2, password: process.env.E2E_TEST_PASSWORD_2 };
const hasUser1 = !!(user1.email && user1.password);
const hasUser2 = !!(user2.email && user2.password);

async function client(user?: { email?: string; password?: string }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  if (user) await supabase.auth.signInWithPassword({ email: user.email!, password: user.password! });
  return supabase;
}

async function logIn(page: Page, user: { email?: string; password?: string }, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(user.email!);
  await page.getByLabel("Password").fill(user.password!);
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(next);
}

/** A fresh, logged-in page in its own browser context (separate cookies). */
async function pageFor(browser: Browser, user: { email?: string; password?: string }, next: string) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  await logIn(page, user, next);
  return page;
}

// Rows the tests create, removed afterwards by their owner (the test user).
let groupIds: string[] = [];
let spotIds: string[] = [];

test.afterEach(async () => {
  if (!groupIds.length && !spotIds.length) return;
  const supabase = await client(user1);
  if (groupIds.length) await supabase.from("groups").delete().in("id", groupIds);
  if (spotIds.length) await supabase.from("spots").delete().in("id", spotIds);
  groupIds = [];
  spotIds = [];
});

test("visitors can browse groups but must log in to create one or see friends", async ({ page }) => {
  await page.goto("/groups");
  await expect(page.getByRole("heading", { name: "Groups", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My groups" })).toHaveCount(0);
  await page.goto("/groups/new");
  await expect(page).toHaveURL(/\/login\?next=%2Fgroups%2Fnew/);
  await page.goto("/friends");
  await expect(page).toHaveURL(/\/login\?next=%2Ffriends/);
});

test("test user can create, edit and delete a group, and organize a group cleanup", async ({ page }) => {
  test.skip(!hasUser1, "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const name = `E2E Green Team ${Date.now()}`;

  await logIn(page, user1, "/groups/new");
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page.getByText("Name must be 3–60 characters.")).toBeVisible();
  await page.getByRole("textbox", { name: "Group name" }).fill(name);
  await page.getByRole("textbox", { name: "Description (optional)" }).fill("Saturday cleanups around Oakland.");
  await page.getByRole("button", { name: "Create group" }).click();

  // The group page: the creator is the owner member and can't "leave".
  await expect(page).toHaveURL(/\/groups\/[0-9a-f-]{36}$/);
  groupIds.push(page.url().split("/").pop()!);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("1 member", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Owner" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Leave group" })).toHaveCount(0);

  await page.getByRole("link", { name: "Edit group" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(`${name} (Oakland)`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: `${name} (Oakland)` })).toBeVisible();

  // A group cleanup: the event form offers the group; the group page lists the event.
  const supabase = await client(user1);
  const { data: auth } = await supabase.auth.getUser();
  const { data: spot } = await supabase
    .from("spots")
    .insert({ created_by: auth.user!.id, title: `E2E group spot ${Date.now()}`, lat: 40.4402, lng: -79.9431 })
    .select("id")
    .single();
  spotIds.push(spot!.id);
  await page.goto(`/events/new?spot=${spot!.id}&group=${groupIds[0]}`);
  await expect(page.getByRole("combobox", { name: "Group (optional)" })).toHaveValue(groupIds[0]);
  await page.getByRole("textbox", { name: "Date and time" }).fill(`${new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)}T09:00`);
  await page.getByRole("textbox", { name: "Meeting point" }).fill("Corner of Forbes and Craig");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByRole("link", { name: `${name} (Oakland)` })).toBeVisible(); // group badge on the event
  await page.getByRole("link", { name: `${name} (Oakland)` }).click();
  await expect(page.getByRole("region", { name: "Upcoming group cleanups" }).getByRole("link", { name: /E2E group spot/ })).toHaveCount(1);

  // Delete the group.
  await page.getByRole("button", { name: "Delete group" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL("/groups");
  await expect(page.getByRole("heading", { name: "My groups" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(0); // role locators skip hidden kept-alive pages
  groupIds = [];
  expect(errors).toEqual([]);
});

test("non-owners cannot edit or delete a group (RLS)", async ({ browser }) => {
  test.skip(!hasUser1, "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run");
  const owner = await client(user1);
  const { data: auth } = await owner.auth.getUser();
  const name = `E2E RLS group ${Date.now()}`;
  const { data: group } = await owner.from("groups").insert({ name, owner_id: auth.user!.id }).select("id").single();
  groupIds.push(group!.id);

  // Straight to the database, past the UI: a visitor and (if set up) another user change nothing.
  const outsiders = [await client(), ...(hasUser2 ? [await client(user2)] : [])];
  for (const outsider of outsiders) {
    const { data: updated } = await outsider.from("groups").update({ name: "Hacked" }).eq("id", group!.id).select("id");
    expect(updated ?? []).toEqual([]);
    const { data: deleted } = await outsider.from("groups").delete().eq("id", group!.id).select("id");
    expect(deleted ?? []).toEqual([]);
  }
  const { data: still } = await owner.from("groups").select("name").eq("id", group!.id).single();
  expect(still!.name).toBe(name);

  // In the app, another user can join and leave but gets no Edit / Delete.
  test.skip(!hasUser2, "Set E2E_TEST_EMAIL_2 and E2E_TEST_PASSWORD_2 for the second-user part");
  const page = await pageFor(browser, user2, `/groups/${group!.id}`);
  await expect(page.getByRole("link", { name: "Edit group" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete group" })).toHaveCount(0);
  await page.getByRole("button", { name: "Join group" }).click();
  await expect(page.getByText("2 members", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Leave group" }).click();
  await expect(page.getByText("1 member", { exact: true })).toBeVisible();
  await page.goto(`/groups/${group!.id}/edit`);
  await expect(page.getByText("Only the owner can edit this group.")).toBeVisible();
  await page.context().close();
});

test("event chat updates live for other viewers", async ({ page, browser }) => {
  test.skip(!hasUser1, "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run");
  const supabase = await client(user1);
  const { data: auth } = await supabase.auth.getUser();
  const { data: spot } = await supabase
    .from("spots")
    .insert({ created_by: auth.user!.id, title: `E2E chat spot ${Date.now()}`, lat: 40.4398, lng: -79.9452 })
    .select("id")
    .single();
  spotIds.push(spot!.id);
  const { data: event } = await supabase
    .from("events")
    .insert({
      spot_id: spot!.id,
      organizer_id: auth.user!.id,
      title: "E2E chat cleanup",
      starts_at: new Date(Date.now() + 3 * 864e5).toISOString(),
      meeting_point: "Fountain",
    })
    .select("id")
    .single();

  // A visitor watches the event page; it shows the chat live, read-only.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/events/${event!.id}`);
  const visitorChat = visitor.getByRole("region", { name: /Comments & chat/ });
  await expect(visitorChat.getByText("Live")).toBeVisible();
  await expect(visitorChat.getByRole("button", { name: "Log in to join the chat" })).toBeVisible();

  // The test user sends a message; the visitor sees it without reloading.
  await logIn(page, user1, `/events/${event!.id}`);
  const chat = page.getByRole("region", { name: /Comments & chat/ });
  await expect(chat.getByText("Live")).toBeVisible();
  const text = `Bring gloves! ${Date.now()}`;
  await chat.getByRole("textbox", { name: "Message" }).fill(text);
  await chat.getByRole("button", { name: "Send message" }).click();
  await expect(chat.getByText(text)).toBeVisible();
  await expect(chat.getByRole("textbox", { name: "Message" })).toHaveValue("");
  await expect(visitorChat.getByText(text)).toBeVisible();

  // Deleting it removes it for the visitor too.
  await chat.getByRole("button", { name: "Delete message" }).click();
  await expect(chat.getByText(text)).toHaveCount(0);
  await expect(visitorChat.getByText(text)).toHaveCount(0);
  await visitor.context().close();
});

test("two users become friends (send, then accept)", async ({ page, browser }) => {
  test.skip(!hasUser1 || !hasUser2, "Set E2E_TEST_EMAIL(_2) and E2E_TEST_PASSWORD(_2) to run");
  const [one, two] = [await client(user1), await client(user2)];
  const [{ data: a }, { data: b }] = [await one.auth.getUser(), await two.auth.getUser()];
  const { data: profile2 } = await two.from("profiles").select("username").eq("id", b.user!.id).single();
  const { data: profile1 } = await one.from("profiles").select("username").eq("id", a.user!.id).single();
  // Start clean, whichever way an old request went.
  await one.from("friendships").delete().or(`user_id.eq.${b.user!.id},friend_id.eq.${b.user!.id}`);

  try {
    // User 1 finds user 2 and sends a request.
    await logIn(page, user1, "/friends");
    await page.getByRole("searchbox", { name: "Search people by username" }).fill(profile2!.username);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    const results = page.getByRole("region", { name: "Search results" });
    await results.getByRole("button", { name: "Add friend" }).click();
    await expect(page.getByRole("region", { name: "Sent requests" }).getByText(profile2!.username)).toBeVisible();

    // User 2 accepts it.
    const page2 = await pageFor(browser, user2, "/friends");
    const requests = page2.getByRole("region", { name: "Friend requests" });
    await requests.getByRole("button", { name: `Accept ${profile1!.username}` }).click();
    await expect(page2.getByRole("region", { name: "My friends" }).getByText(profile1!.username)).toBeVisible();
    await page2.context().close();

    // Now they're friends for user 1 too.
    await page.reload();
    await expect(page.getByRole("region", { name: "My friends" }).getByText(profile2!.username)).toBeVisible();
  } finally {
    await one.from("friendships").delete().or(`user_id.eq.${b.user!.id},friend_id.eq.${b.user!.id}`);
  }
});
