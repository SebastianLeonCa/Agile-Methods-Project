// Pure helpers for cleanup events (shared by pages, server actions and unit tests).

/**
 * Events are shown and entered in the community's time zone, so the server and the browser
 * print the same time (Vercel runs in UTC).
 */
export const EVENT_TIME_ZONE = "America/New_York";

/** Suggested supplies, shown as checkboxes on the event form. */
export const COMMON_SUPPLIES = ["Trash bags", "Gloves", "Grabbers", "Water", "Sunscreen", "First aid kit"];

/** An event is full when it has a limit and that many people are going. */
export function isEventFull(goingCount: number, maxVolunteers: number | null): boolean {
  return maxVolunteers !== null && goingCount >= maxVolunteers;
}

/** "3 / 10 going", or "3 going" without a limit. */
export function goingLabel(goingCount: number, maxVolunteers: number | null): string {
  return maxVolunteers === null ? `${goingCount} going` : `${goingCount} / ${maxVolunteers} going`;
}

type Point = { lat: number; lng: number };

/** Great-circle distance in miles (haversine). */
export function distanceMiles(a: Point, b: Point): number {
  const R = 3958.8; // Earth radius in miles
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatMiles(miles: number): string {
  return miles < 0.1 ? "< 0.1 mi" : `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

/**
 * Nearest first from `home` (ties and no home: soonest first). Returns new objects with `distance` (miles, or null).
 */
export function sortEventsByDistance<T extends { starts_at: string; spot: Point }>(
  events: T[],
  home: Point | null,
): (T & { distance: number | null })[] {
  return events
    .map((e) => ({ ...e, distance: home ? distanceMiles(home, e.spot) : null }))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0) || a.starts_at.localeCompare(b.starts_at));
}

/** "Sat, Dec 6, 10:00 AM" in the event time zone. */
export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: EVENT_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Minutes the time zone is ahead of UTC at that instant (New York: -300 in winter, -240 in summer). */
function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** `<input type="datetime-local">` value ("2026-12-06T10:00") in the event time zone → ISO string, or null. */
export function localInputToIso(value: string, timeZone = EVENT_TIME_ZONE): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const wallClock = Date.UTC(y, mo - 1, d, h, mi);
  if (new Date(wallClock).getUTCDate() !== d) return null; // e.g. Feb 31
  // Guess with the offset at the wall-clock time, then correct once (daylight saving changes).
  let utc = wallClock - zoneOffsetMinutes(new Date(wallClock), timeZone) * 60000;
  utc = wallClock - zoneOffsetMinutes(new Date(utc), timeZone) * 60000;
  return new Date(utc).toISOString();
}

/** ISO string → `<input type="datetime-local">` value in the event time zone. */
export function isoToLocalInput(iso: string, timeZone = EVENT_TIME_ZONE): string {
  const date = new Date(iso);
  const local = new Date(date.getTime() + zoneOffsetMinutes(date, timeZone) * 60000);
  return local.toISOString().slice(0, 16);
}

/** Supplies from the checkboxes plus the comma-separated "other" field: trimmed, no duplicates. */
export function parseSupplies(checked: string[], other: string): string[] {
  const all = [...checked, ...other.split(",")].map((s) => s.trim()).filter(Boolean);
  const seen = new Set<string>();
  return all.filter((s) => {
    const key = s.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
