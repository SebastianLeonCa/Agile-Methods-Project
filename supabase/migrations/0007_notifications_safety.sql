-- 0007: in-app notifications, event reminders, dangerous waste flag and content reports.
-- Run once in Supabase → SQL Editor.

-- ─── Notifications ───────────────────────────────────────────────────────────
-- kind: 'new_spot_near_me' | 'spot_cleaned' | 'event_reminder'; payload holds ids and titles for the message.
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  kind       text not null check (kind in ('new_spot_near_me', 'spot_cleaned', 'event_reminder')),
  payload    jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_id_idx on notifications (user_id, created_at desc);
-- One reminder per person per event, even if the daily job runs twice.
create unique index notifications_one_reminder_idx
  on notifications (user_id, (payload ->> 'event_id')) where kind = 'event_reminder';

alter table notifications enable row level security;

-- Users only see and update (mark as read) their own. No insert policy: rows come from the triggers
-- below and from the reminder job, which run as the table owner.
create policy "Users read their notifications"
  on notifications for select
  to authenticated
  using (user_id = auth.uid());

create policy "Users mark their notifications as read"
  on notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Users delete their notifications"
  on notifications for delete
  to authenticated
  using (user_id = auth.uid());

-- Live bell: send new rows to the browser (Realtime applies the select policy, so only the owner gets them).
alter publication supabase_realtime add table notifications;

-- Distance in km between two points (haversine), for "near me".
create function distance_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- "New spot near me": everyone whose home is within 5 km, except the reporter.
create function notify_new_spot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, kind, payload)
  select p.id, 'new_spot_near_me',
         jsonb_build_object('spot_id', new.id, 'title', new.title,
                            'distance_km', round(distance_km(p.home_lat, p.home_lng, new.lat, new.lng)::numeric, 1))
  from profiles p
  where p.home_lat is not null and p.home_lng is not null
    and p.id is distinct from new.created_by
    and distance_km(p.home_lat, p.home_lng, new.lat, new.lng) <= 5;
  return null;
end;
$$;

create trigger spots_notify_new
  after insert on spots
  for each row execute function notify_new_spot();

-- "Your reported spot got cleaned!": tell the reporter (unless they cleaned it up themselves).
create function notify_spot_cleaned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'clean' and old.status <> 'clean'
     and new.created_by is not null and new.created_by is distinct from auth.uid() then
    insert into notifications (user_id, kind, payload)
    values (new.created_by, 'spot_cleaned', jsonb_build_object('spot_id', new.id, 'title', new.title));
  end if;
  return null;
end;
$$;

create trigger spots_notify_cleaned
  after update of status on spots
  for each row execute function notify_spot_cleaned();

-- Deleted spots and events take their notifications with them (they would link to nothing).
-- This also keeps test spots, which are deleted right after each e2e run, from lingering in people's bells.
create function delete_spot_notifications() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from notifications where payload ->> 'spot_id' = old.id::text;
  return null;
end;
$$;

create trigger spots_delete_notifications
  after delete on spots
  for each row execute function delete_spot_notifications();

create function delete_event_notifications() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from notifications where payload ->> 'event_id' = old.id::text;
  return null;
end;
$$;

create trigger events_delete_notifications
  after delete on events
  for each row execute function delete_event_notifications();

-- Event reminders, called once a day by /api/cron/reminders with the service-role key:
-- everyone going (and the organizer) for scheduled events starting in the next 24 hours.
create function send_event_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare
  sent integer;
begin
  insert into notifications (user_id, kind, payload)
  select distinct on (people.user_id, e.id) people.user_id, 'event_reminder',
         jsonb_build_object('event_id', e.id, 'title', e.title, 'starts_at', e.starts_at)
  from events e
  cross join lateral (
    select a.user_id from event_attendees a where a.event_id = e.id
    union select e.organizer_id
  ) people
  where e.status = 'scheduled' and e.starts_at > now() and e.starts_at <= now() + interval '24 hours'
  on conflict (user_id, (payload ->> 'event_id')) where kind = 'event_reminder' do nothing;
  get diagnostics sent = row_count;
  return sent;
end;
$$;

revoke execute on function send_event_reminders() from public, anon, authenticated;
grant execute on function send_event_reminders() to service_role;

-- ─── Dangerous waste ─────────────────────────────────────────────────────────
-- Any logged-in user can flag a spot (needles, chemicals…). One way only: it can't be un-flagged by users.
create function flag_dangerous_waste(p_spot_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not_logged_in';
  end if;
  update spots set dangerous_waste = true, updated_at = now() where id = p_spot_id and status <> 'clean';
end;
$$;

revoke execute on function flag_dangerous_waste(uuid) from public, anon;
grant execute on function flag_dangerous_waste(uuid) to authenticated;

-- ─── Content reports (moderation) ────────────────────────────────────────────
create table content_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('spot', 'event', 'comment')),
  target_id   uuid not null,
  reason      text not null check (char_length(reason) between 3 and 500),
  created_at  timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

alter table content_reports enable row level security;

-- Users file reports as themselves and can see their own (to show "You reported this").
-- Everyone else's reports are only visible to moderators in the Supabase dashboard.
create policy "Users report content as themselves"
  on content_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "Users see their own reports"
  on content_reports for select
  to authenticated
  using (reporter_id = auth.uid());

create policy "Users can withdraw their reports"
  on content_reports for delete
  to authenticated
  using (reporter_id = auth.uid());
