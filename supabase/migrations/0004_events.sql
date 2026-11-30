-- 0004: cleanup events and who is going.
-- Run once in Supabase → SQL Editor.

create type event_status as enum ('scheduled', 'cancelled', 'completed');

create table events (
  id              uuid primary key default gen_random_uuid(),
  spot_id         uuid not null references spots(id) on delete cascade,
  organizer_id    uuid not null references profiles(id) on delete cascade,
  group_id        uuid,                         -- FK added when the groups table exists (Sprint 6)
  title           text not null check (char_length(title) between 3 and 100),
  description     text check (char_length(description) <= 1000),
  starts_at       timestamptz not null,
  meeting_point   text not null check (char_length(meeting_point) between 3 and 200),
  max_volunteers  int check (max_volunteers between 1 and 500),
  supplies        text[] not null default '{}',
  donation_url    text check (donation_url ~ '^https?://'), -- external link only, we never process payments
  status          event_status not null default 'scheduled',
  bags_collected  int check (bags_collected >= 0),
  created_at      timestamptz not null default now()
);

create index events_spot_id_idx on events (spot_id);
create index events_starts_at_idx on events (starts_at);

create table event_attendees (
  event_id   uuid references events(id) on delete cascade,
  user_id    uuid references profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- RLS: anyone can see events and who is going.
alter table events enable row level security;
alter table event_attendees enable row level security;

create policy "Anyone can read events"
  on events for select
  to anon, authenticated
  using (true);

-- New events always start "scheduled"; "completed" comes with event results (Sprint 5).
create policy "Users can organize events"
  on events for insert
  to authenticated
  with check (organizer_id = auth.uid() and status = 'scheduled');

create policy "Organizers can edit or cancel their events"
  on events for update
  to authenticated
  using (organizer_id = auth.uid())
  with check (organizer_id = auth.uid() and status in ('scheduled', 'cancelled'));

create policy "Anyone can read attendees"
  on event_attendees for select
  to anon, authenticated
  using (true);

create policy "Users can join as themselves"
  on event_attendees for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Users can leave events"
  on event_attendees for delete
  to authenticated
  using (user_id = auth.uid());

-- Events can't be planned on clean spots, and an event stays on its spot.
create function check_event_spot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.spot_id <> old.spot_id then
    raise exception 'event_spot_fixed';
  end if;
  if tg_op = 'INSERT' and exists (select 1 from spots where id = new.spot_id and status = 'clean') then
    raise exception 'spot_already_clean';
  end if;
  return new;
end;
$$;

create trigger events_check_spot
  before insert or update on events
  for each row execute function check_event_spot();

-- A spot is "planned" while it has a scheduled event, "dirty" again when they are all cancelled.
-- Runs as the table owner because spots have no update policy for users.
create function sync_spot_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update spots s
  set status = case
      when exists (select 1 from events e where e.spot_id = s.id and e.status = 'scheduled')
      then 'planned'::spot_status else 'dirty'::spot_status
    end,
    updated_at = now()
  where s.id = new.spot_id and s.status <> 'clean';
  return null;
end;
$$;

create trigger events_sync_spot_status
  after insert or update of status on events
  for each row execute function sync_spot_status();

-- "I'm going": only for scheduled, upcoming events with free places.
-- Locks the event row so two people can't take the last place at the same time.
create function check_event_open() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ev events%rowtype;
begin
  select * into ev from events where id = new.event_id for update;
  if not found or ev.status <> 'scheduled' or ev.starts_at < now() then
    raise exception 'event_not_open';
  end if;
  if ev.max_volunteers is not null
     and (select count(*) from event_attendees where event_id = new.event_id) >= ev.max_volunteers then
    raise exception 'event_full';
  end if;
  return new;
end;
$$;

create trigger event_attendees_check_open
  before insert on event_attendees
  for each row execute function check_event_open();

-- Organizers can't lower the limit below the people already going.
create function check_event_capacity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.max_volunteers is not null
     and new.max_volunteers < (select count(*) from event_attendees where event_id = new.id) then
    raise exception 'max_below_attendees';
  end if;
  return new;
end;
$$;

create trigger events_check_capacity
  before update of max_volunteers on events
  for each row execute function check_event_capacity();
