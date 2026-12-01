# CleanUp Map — project guide

Community cleanup organizer: report dirty spots on a map, organize cleanup events, show before & after.
Slogan: *See it. Map it. Clean it. Together.* Full product spec and sprint plan: `PROMPT.md`.

@AGENTS.md

## Stack (all free tiers)

- **Next.js 16 (App Router) + TypeScript + React 19**, `src/` dir, import alias `@/*` → `src/*`
- **Tailwind CSS v4** (configured in `src/app/globals.css`, no `tailwind.config`), **lucide-react** icons,
  **Inter** + **Plus Jakarta Sans** (headings) via `next/font`
- **Leaflet + react-leaflet** with OpenStreetMap tiles softened by the `.map-tiles` CSS filter
  (CARTO now needs an API key, so it is not used)
- **Supabase** (Postgres, Auth, Storage, Realtime) via `@supabase/supabase-js` + `@supabase/ssr`
- **Vercel** Hobby hosting (auto-deploys `main`), **GitHub Actions** CI
- **Vitest + React Testing Library** (unit), **Playwright** Chromium only (e2e)

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm run start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates Next route types, then `tsc --noEmit` |
| `npm run test` | Vitest unit tests (`tests/unit`) |
| `npm run test:e2e` | Playwright e2e (`tests/e2e`) against the production build; run `npm run build` first. First time: `npx playwright install chromium` |

## Folder structure

```
.github/workflows/ci.yml   CI: lint → typecheck → test → build → e2e
supabase/migrations/       numbered SQL files (0001_spots.sql, ...), applied by hand in Supabase SQL Editor
supabase/seed.sql          sample data
src/app/                   routes (App Router): page.tsx = landing, map/ = the map, events/, dashboard/ (My impact), groups/, friends/, auth/, login/, signup/, profile/
src/components/            UI components; ui.tsx = shared buttons, fields, cards, badges
src/lib/map.ts             tile settings, pin HTML (`pinHtml`), Web Mercator `project()`
src/lib/geocode.ts         Nominatim reverse geocoding (`reverseGeocode`) + `formatAddress()`
src/app/map/actions.ts     server actions: `reportSpot`, `confirmSpot`
src/app/events/            /events (near you + My events), new/ (?spot=), [id]/ (details, join), [id]/edit/
src/app/events/actions.ts  server actions: create/update/cancel/join/leave event, `postResults`
src/lib/events.ts          pure event helpers: `isEventFull`, `sortEventsByDistance`, Eastern-time date conversion
src/lib/community.ts       pure helpers: `friendState`, `groupFriendships`, `mergeComment` (chat), `timeAgo`
src/lib/notifications.ts   `describeNotification()`, unread badge, safety tips, report reasons
src/app/api/cron/reminders/route.ts  daily event reminders (Vercel Cron in vercel.json, `CRON_SECRET`, service-role key)
src/app/safety/actions.ts  server actions: `reportContent`, `flagDangerousWaste`
src/lib/impact.ts          pure `computeImpact()` / `computeBadges()` for the dashboard (no badges table)
src/proxy.ts               Next 16's renamed middleware: refreshes the Supabase session, guards protected pages
src/lib/supabase/          client.ts (browser), server.ts (server), middleware.ts (session refresh, used by proxy.ts)
src/lib/auth.ts            getCurrentProfile() for server components
src/lib/validation.ts      form validation (shared by server actions and unit tests)
src/lib/image.ts           browser-side image compression before upload
src/lib/types.ts           TS types matching the DB
tests/unit/                Vitest tests (*.test.ts[x])
tests/e2e/                 Playwright tests (*.spec.ts), run at desktop + 375px mobile viewport
docs/screenshots/          screenshots per sprint (desktop + 375px)
```

Folders are created in the sprint that first needs them.

## Conventions

- Work one sprint at a time (see `PROMPT.md`).
- Branch per feature: `feature/<short-name>`; commits `feat:`, `fix:`, `test:`, `chore:`, `docs:`; open PR with `gh pr create`; merge only after CI is green and the user says OK.
- Secrets only in `.env.local` (git-ignored) and Vercel env vars. Keep `.env.example` with names only.
  `SUPABASE_SERVICE_ROLE_KEY` is server-only, never import it in client code.
- Every table has RLS enabled with explicit policies. Migrations are written here, then the user runs them.
- Cache Components is on (`next.config.ts`): server components that read Supabase/cookies must sit inside
  `<Suspense>` (see `src/app/map/page.tsx`). Use `@/lib/supabase/server` on the server, `@/lib/supabase/client` in the browser.
- Next keeps up to 3 visited pages alive (hidden, via React `<Activity>`) and restores their state:
  - Leaflet maps must render only while shown: wrap with `useShownOnly()` (otherwise "Map container is being reused").
  - Reset transient UI (dialogs, dropdowns, toasts) in a `useLayoutEffect` cleanup (see `SpotExplorer`, `AvatarMenu`).
  - Hidden pages stay in the DOM: forms used on both a "new" and an "edit" page need ids unique per mode
    (see `EventForm`, `GroupForm`), and e2e tests should use `getByRole` (skips hidden elements), not `getByLabel`/`getByText`.
- Panels and bottom sheets use `overflow-clip`, not `overflow-hidden`: the browser scrolls hidden-overflow boxes
  when it brings a focused field into view, which pushed the mobile report form's header off screen.
- Map: `LitterMap` is loaded via `next/dynamic` with `ssr: false` from a client component (`SpotExplorer`).
  Pins are `L.divIcon` with `pinHtml(pinVariant(spot))`; style only the inner `.pin`, never `transform` on
  `.spot-pin` (Leaflet positions it with transform).
- Design system: colors are tokens in `globals.css` `@theme` (`brand`, `ink`, `muted`, `line`, `surface`, `low`,
  `medium`, `high`, `clean`). Use them (`bg-brand`, `text-ink`…) instead of raw hex. `rounded-2xl` cards, soft shadows,
  lucide icons (no emoji in UI), transitions 150–250ms (disabled by `prefers-reduced-motion`). Light theme only.
- Actions that need an account: for visitors, open `AuthPromptModal` ("Log in to …") with `next` set to the current page.
  After login / email confirmation the default destination is `/map` (`HOME_AFTER_LOGIN`).
- Auth: Supabase email + password. Forms use Server Actions + `useActionState` (`src/app/auth/actions.ts`).
  Email confirmation lands on `/auth/confirm` (handles the default `?code=` link and `?token_hash=`).
  Protected paths are listed in `isProtectedPath()` (`src/lib/utils.ts`); pages also re-check the user.
- Storage: bucket `spot-photos`, path `<user_id>/<uuid>.jpg`; compress with `compressImage()` before upload.
- Report flow: "Report a spot" → tap map → draggable pin + `ReportSpotForm`; address from Nominatim (debounced 700ms,
  stops once the user edits it). Filters are pure (`filterSpots()` in `utils.ts`). Spots have no update policy yet
  (status changes come with events / after photos).
- Events: created from the spot panel ("Organize a cleanup" → `/events/new?spot=<id>`). DB triggers (0004) keep
  the spot "planned" while it has a scheduled event (back to "dirty" when all are cancelled), and block joining a
  full / cancelled / started event; their error names are mapped to messages in `events/actions.ts`.
  Event times are entered and shown in `EVENT_TIME_ZONE` (America/New_York) so server (UTC) and browser match.
  `/map?spot=<id>` opens a spot's details.
- Event results: organizers post an after photo + bags; `complete_event()` (0005, security definer RPC) marks the
  event completed and the spot clean in one step. Organizers can post results any time (demo-friendly).
  Clean spots show `BeforeAfterSlider` and `ShareButton` (Web Share API, falls back to copying the link).
- Dashboard: a cleanup counts when the user organized or joined a completed event; each event counts once.
- Community (0006): group owners are added as members by a trigger and can't leave (they delete the group);
  group cleanups need membership (insert policy + trigger when the group changes). Friendships: one row per pair
  (`user_id` asked `friend_id`), visible only to the two. `EventChat` subscribes to `event_comments` via Realtime
  (inserts filtered by event; deletes unfiltered) and dedupes with `mergeComment`.
- Notifications (0007): rows are only created by DB triggers (new spot within 5 km of home, spot cleaned) and by
  `send_event_reminders()` (service role only, called by the cron route; a unique index stops duplicate reminders).
  Deleting a spot/event deletes its notifications, so e2e test spots don't linger in real users' bells.
  `NotificationBell` must call `supabase.realtime.setAuth(token)` before subscribing: notifications are private
  (RLS), and a channel that connects before the session loads is anonymous and gets nothing.
- Safety: `SafetyTipsModal` before every "I'm going"; `dangerous_waste` adds `.pin-danger` to the pin and a warning;
  `ReportButton` writes `content_reports` (only moderators see others' reports, in the Supabase dashboard).
- Dialogs use `Modal` (portal to <body>, Escape handled in the capture phase so it doesn't also close the map panel).
- Ids from the browser that go into PostgREST filters (`.or(...)`) are checked with `isUuid()`.
- Supabase embeds: `events` ↔ `profiles` has two paths (organizer_id and event_attendees), so name the FK:
  `organizer:profiles!organizer_id(...)`.
- Stop local servers by port (`lsof -ti tcp:<port> | xargs kill`): killing `next start` leaves `next-server` running
  with the old build.
- E2E map tests open a seeded pin by title (`SEED_PIN`) with `dispatchEvent("click")`, not a positional click: the map
  fits all spots, so user-reported spots change the zoom and pins can overlap or sit under the floating bar.
- Server-only env vars: `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` (also set in Vercel for the cron job).
- Local Node must be ≥ 22.22 for the jsdom unit tests (CI uses the latest Node 22).
- Free Supabase email sends only a few emails/hour: create test users in the dashboard with "Auto Confirm".
  For live demos, sign-ups can be paused in Supabase ("Allow new users to sign up" off): `signupErrorMessage()` shows a
  friendly "Sign-ups are paused" message for `signup_disabled`.
  The logged-in e2e test needs `E2E_TEST_EMAIL` / `E2E_TEST_PASSWORD` (`.env.local` locally, GitHub secrets in CI).
  Friends and "non-owner" e2e tests also need a second user: `E2E_TEST_EMAIL_2` / `E2E_TEST_PASSWORD_2` (skipped without).
- Mobile first: everything must work at 375px wide and on desktop.
- Simple, readable code; few files, few libraries.
- Definition of Done: works on the Vercel URL; lint, typecheck, test, build pass; has a test; CI green.
