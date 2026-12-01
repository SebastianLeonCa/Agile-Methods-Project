import { expect, test } from "@playwright/test";

// A seeded spot (supabase/seed.sql). The map fits all spots, so where pins land (and which ones overlap or sit
// under the floating bar on a phone) depends on what people have reported since. Tests therefore click the pin
// element itself (`dispatchEvent`), which Leaflet handles like a tap, instead of clicking at its screen position.
const SEED_PIN = '.spot-pin[title="Overflowing bins at Forbes & Craig"]';

test("map shows pins, legend and attribution, and opens details for a clicked pin", async ({ page }) => {
  await page.goto("/map");

  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap contributors");
  await expect(page.getByRole("group", { name: "Map legend" })).toBeVisible();

  const pin = page.locator(SEED_PIN);
  await expect(pin).toBeVisible();
  const title = await pin.getAttribute("title");
  expect(title).toBeTruthy();

  await pin.dispatchEvent("click");
  const details = page.getByRole("complementary", { name: "Spot details" });
  await expect(details).toBeVisible();
  await expect(details.getByRole("heading", { name: title! })).toBeVisible();

  await details.getByRole("button", { name: "Close details" }).click();
  await expect(details).toBeHidden();
});

test("visitors get a login prompt when they try to report a spot", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "Report a spot" }).click();

  const dialog = page.getByRole("dialog", { name: "Log in to report a spot" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login?next=%2Fmap");
  await expect(dialog.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup?next=%2Fmap");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

// Regression: Next keeps visited pages alive and shows them again, which used to crash the map
// with "This page couldn't load" (Leaflet: "Map container is being reused by another instance").
test("going back and forth between pages keeps the map working", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/map");
  await expect(page.locator(".spot-pin").first()).toBeVisible();

  for (let i = 0; i < 2; i++) {
    await page.getByRole("link", { name: "CleanUp Map home" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "CleanUp Map" })).toBeVisible();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Map" }).click();
    await expect(page).toHaveURL("/map");
    await expect(page.locator(".spot-pin").first()).toBeVisible();
  }

  await page.locator(SEED_PIN).dispatchEvent("click");
  await expect(page.getByRole("complementary", { name: "Spot details" })).toBeVisible();
  await expect(page.getByText("couldn’t load")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("visitors can filter the map by status, urgency and type", async ({ page }) => {
  await page.goto("/map");
  const pins = page.locator(".spot-pin");
  await expect(pins.first()).toBeVisible();
  const total = await pins.count();

  await page.getByRole("button", { name: "Filters" }).click();
  const menu = page.getByRole("group", { name: "Filter spots" });
  await menu.getByRole("button", { name: "Clean", exact: true }).click();
  await expect(page.getByRole("button", { name: "Filters (1 on)" })).toBeVisible();

  // Only clean (blue check) pins are left, and the count matches.
  await expect(pins.locator(".pin:not(.pin-clean)")).toHaveCount(0);
  const clean = await pins.count();
  expect(clean).toBeGreaterThan(0);
  expect(clean).toBeLessThan(total);
  await expect(menu.getByRole("status")).toHaveText(`Showing ${clean} of ${total} spots`);

  // Urgency + type narrow it further; "Clear all" brings every pin back.
  await menu.getByRole("button", { name: "Clean", exact: true }).click();
  await menu.getByRole("button", { name: "High" }).click();
  await expect(pins.locator(".pin:not(.pin-high)")).toHaveCount(0);
  await menu.getByRole("button", { name: "Beach" }).click();
  await expect(menu.getByRole("status")).toHaveText(new RegExp(`^Showing \\d+ of ${total} spots$`));

  await menu.getByRole("button", { name: "Clear all" }).click();
  await expect(pins).toHaveCount(total);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("visitors get a login prompt when they confirm a spot is still dirty", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("group", { name: "Filter spots" }).getByRole("button", { name: "Needs cleanup" }).click();
  await page.keyboard.press("Escape");

  await page.locator(SEED_PIN).dispatchEvent("click");
  const details = page.getByRole("complementary", { name: "Spot details" });
  await details.getByRole("button", { name: "Confirm still dirty" }).click();
  await expect(page.getByRole("dialog", { name: "Log in to confirm a spot" })).toBeVisible();
});
