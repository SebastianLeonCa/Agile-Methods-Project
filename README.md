# CleanUp Map

*See it. Map it. Clean it. Together.*

A web app where communities report dirty places on a map, organize cleanup events, and share the before & after.
Built with Next.js, Supabase, Leaflet/OpenStreetMap and deployed on Vercel.

**Live app:** https://agile-methods-project.vercel.app

![Map with a spot open](docs/screenshots/sprint-5/03-map-before-after-desktop.png)

## What users can do

| Area | Features |
|---|---|
| **Litter map** | See dirty spots around Carnegie Mellon, colored by urgency; filter by type, urgency and status; open a spot's details |
| **Report a spot** | Drop a draggable pin, address fills in automatically, add a "before" photo, type, urgency and description; confirm a spot is still dirty |
| **Cleanup events** | Organize a cleanup from a spot (date, meeting point, max volunteers, supplies, donation link); join with "I'm going"; edit or cancel; `/events` sorted by distance from home |
| **Before & after** | Organizers post an "after" photo and bags collected: the spot turns clean; drag slider to compare; share the result |
| **My impact** | `/dashboard`: spots reported, cleanups attended, spots cleaned, bags collected, badges |
| **Community** | Groups (create, join, leave, edit, delete, group cleanups), friends (send / accept requests), live event chat |
| **Notifications & safety** | Live notification bell (new spot near home, your spot got cleaned, reminder the day before), safety tips before joining, flag dangerous waste, report fake or offensive content |

Everything works on a phone (375px) and on desktop.

## Class demo (about 8 minutes)

**Before class**
- Have **two accounts** ready: yours in a normal window, and a second one in an **incognito window**
  (e.g. the e2e test users). Create accounts in Supabase → Authentication → Add user → "Auto Confirm User".
- In both accounts, open **Profile** and set the **home location** near Carnegie Mellon (tap the map, Save).
- Use the desktop window for the main demo; resize it (or use the phone) to show the mobile layout.
- **Pause sign-ups** if the audience will open the app: Supabase → Authentication → Sign In / Providers →
  turn off **Allow new users to sign up** → Save. The free email service only sends a few confirmation emails
  per hour, so many people signing up at once would fail, and pausing also keeps joke accounts and fake spots
  off the map. Visitors can still browse everything; anyone trying to sign up sees
  *"Sign-ups are paused right now…"*. Existing accounts can log in as usual.
- The audience can follow along **without an account**: map, events, groups, live chat (read-only) and before & after.

**After class**
- Turn **Allow new users to sign up** back on.

**1. See it: the map** (Sprints 1–2)
1. Open the [live app](https://agile-methods-project.vercel.app): landing page with live impact numbers → **Explore the map**.
2. Pins are colored by urgency (green / orange / red, blue ✓ = clean). Click a pin to open its details.
3. Open **Filters** and pick *High* under urgency to show filtering, then clear it.

**2. Map it: report a spot** (Sprint 3)
1. Logged out, click **Report a spot**: the app asks you to log in. Log in (account A).
2. **Report a spot** → tap the map → drag the green pin. The address fills in by itself.
3. Add a title, pick *Park* and *High*, tick **Dangerous waste**, add a photo → **Report spot**.
4. The new pin has a yellow warning badge, and the details show the "don't touch it, call 311" notice.
5. *Meanwhile, in the incognito window (account B), the notification bell lights up live:* "New spot near you".
   Open it: it jumps to the spot. Click **Confirm still dirty** as account B.

**3. Clean it: organize a cleanup** (Sprint 4)
1. Account A, in the spot panel → **Organize a cleanup**. Title and meeting point are filled in from the spot.
2. Pick a date, set *Max volunteers* to 5, tick some supplies → **Create event**.
3. Account B opens the event (header **Events** → *Cleanups near you*, sorted by distance) → **I'm going**:
   the **safety tips** appear first, with the dangerous waste warning → **Got it, I'm going**. "1 / 5 going".
4. Back on the map, the spot now says **Cleanup planned** and links to the event.

**4. Together: community** (Sprint 6)
1. Keep the event open in both windows. Type a message in the **chat** as A: it appears for B instantly.
2. Header **Groups** → **Create group**, then show how B can **Join group**.
3. Avatar menu → **Friends**: A searches for B's username → **Add friend**; B accepts in their Friends page.

**5. Before & after** (Sprint 5)
1. Account A, on the event page → *Cleanup done? Post the results* → add an "after" photo, 6 bags → **Post results**.
2. "Cleanup completed · 6 bags collected": drag the **before & after slider**, click **Share**.
3. On the map the pin is now blue with a ✓.
4. Avatar menu → **My impact**: the numbers went up and *First report* / *First cleanup* badges are earned.

**6. Safety & moderation** (Sprint 7)
1. As B, open A's spot → **Report this spot** → pick a reason → **Send report** (stored for moderators).
2. Mention the **daily reminder**: Vercel Cron calls `/api/cron/reminders` every day and notifies everyone going
   to a cleanup in the next 24 hours.

**Behind the scenes (if asked)**
- Every table has Row Level Security: e.g. only the owner can edit a group, notifications are private.
- GitHub Actions runs lint, typecheck, unit tests (Vitest), build and end-to-end tests (Playwright, desktop + 375px)
  on every pull request; Vercel deploys `main` automatically.
- One sprint per pull request, each with screenshots in [`docs/screenshots/`](docs/screenshots).

## Screenshots

| | Desktop | Phone |
|---|---|---|
| Map and spot details | [desktop](docs/screenshots/sprint-2/03-spot-details-desktop.png) | [phone](docs/screenshots/sprint-2/03-spot-details-mobile.png) |
| Report a spot | [desktop](docs/screenshots/sprint-3/03-report-form-desktop.png) | [phone](docs/screenshots/sprint-3/03-report-form-mobile.png) |
| Cleanup event | [desktop](docs/screenshots/sprint-4/03-event-details-desktop.png) | [phone](docs/screenshots/sprint-4/03-event-details-mobile.png) |
| Before & after | [desktop](docs/screenshots/sprint-5/02-event-completed-desktop.png) | [phone](docs/screenshots/sprint-5/03-map-before-after-mobile.png) |
| My impact | [desktop](docs/screenshots/sprint-5/04-my-impact-desktop.png) | [phone](docs/screenshots/sprint-5/04-my-impact-mobile.png) |
| Group and live chat | [desktop](docs/screenshots/sprint-6/02-group-desktop.png) | [phone](docs/screenshots/sprint-6/03-event-chat-mobile.png) |
| Notifications | [desktop](docs/screenshots/sprint-7/01-notifications-desktop.png) | [phone](docs/screenshots/sprint-7/01-notifications-mobile.png) |
| Safety tips | [desktop](docs/screenshots/sprint-7/04-safety-tips-desktop.png) | [phone](docs/screenshots/sprint-7/04-safety-tips-mobile.png) |

## Tech stack (all free tiers)

Next.js 16 (App Router) + React 19 + TypeScript · Tailwind CSS v4 · Leaflet + OpenStreetMap ·
Supabase (Postgres, Auth, Storage, Realtime) · Vercel (hosting + Cron) · GitHub Actions ·
Vitest + React Testing Library · Playwright

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in your Supabase values
npm run dev                  # http://localhost:3000
```

Database changes are the numbered SQL files in `supabase/migrations/`, run in order in the Supabase SQL Editor
(`supabase/seed.sql` adds sample spots). See [`CLAUDE.md`](CLAUDE.md) for scripts, folder structure and conventions,
and [`PROMPT.md`](PROMPT.md) for the product spec and sprint plan.
