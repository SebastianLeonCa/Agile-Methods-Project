-- 0006: groups, friends and event comments (live chat).
-- Run once in Supabase → SQL Editor.

-- ─── Groups ──────────────────────────────────────────────────────────────────
create table groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 3 and 60),
  description text check (char_length(description) <= 500),
  owner_id    uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table group_members (
  group_id  uuid references groups(id) on delete cascade,
  user_id   uuid references profiles(id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_id_idx on group_members (user_id);

alter table groups enable row level security;
alter table group_members enable row level security;

create policy "Anyone can read groups"
  on groups for select
  to anon, authenticated
  using (true);

create policy "Users can create groups"
  on groups for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "Owners can edit their groups"
  on groups for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "Owners can delete their groups"
  on groups for delete
  to authenticated
  using (owner_id = auth.uid());

create policy "Anyone can read group members"
  on group_members for select
  to anon, authenticated
  using (true);

-- Join as a plain member; the owner row is added by the trigger below.
create policy "Users can join groups"
  on group_members for insert
  to authenticated
  with check (user_id = auth.uid() and role = 'member');

-- Owners can't leave (they delete the group instead).
create policy "Members can leave groups"
  on group_members for delete
  to authenticated
  using (user_id = auth.uid() and role = 'member');

-- The creator becomes the group's owner member.
create function add_group_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into group_members (group_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger groups_add_owner
  after insert on groups
  for each row execute function add_group_owner();

-- ─── Group cleanup events ────────────────────────────────────────────────────
alter table events
  add constraint events_group_id_fkey foreign key (group_id) references groups(id) on delete set null;

create index events_group_id_idx on events (group_id);

-- Only members can organize a cleanup for a group (replaces the 0004 insert policy: same rules plus the group check).
drop policy "Users can organize events" on events;
create policy "Users can organize events"
  on events for insert
  to authenticated
  with check (
    organizer_id = auth.uid() and status = 'scheduled'
    and (group_id is null or exists (
      select 1 from group_members m where m.group_id = events.group_id and m.user_id = auth.uid()
    ))
  );

-- Moving an event to another group also needs membership (checked only when the group changes, so an
-- organizer who left the group can still edit or cancel their event).
create function check_event_group_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.group_id is not null and new.group_id is distinct from old.group_id
     and not exists (select 1 from group_members where group_id = new.group_id and user_id = auth.uid()) then
    raise exception 'not_group_member';
  end if;
  return new;
end;
$$;

create trigger events_check_group_change
  before update of group_id on events
  for each row execute function check_event_group_change();

-- ─── Friends ─────────────────────────────────────────────────────────────────
-- user_id sent the request to friend_id; friend_id accepts it.
create table friendships (
  user_id    uuid references profiles(id) on delete cascade,
  friend_id  uuid references profiles(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- One friendship per pair, whoever asked first.
create unique index friendships_pair_idx on friendships (least(user_id, friend_id), greatest(user_id, friend_id));
create index friendships_friend_id_idx on friendships (friend_id);

alter table friendships enable row level security;

-- Friend lists are private: only the two people involved see a row.
create policy "Users see their own friendships"
  on friendships for select
  to authenticated
  using (auth.uid() in (user_id, friend_id));

create policy "Users can send friend requests"
  on friendships for insert
  to authenticated
  with check (user_id = auth.uid() and status = 'pending');

create policy "Users can accept requests sent to them"
  on friendships for update
  to authenticated
  using (friend_id = auth.uid())
  with check (friend_id = auth.uid() and status = 'accepted');

-- Decline, cancel or unfriend: either person.
create policy "Users can remove their friendships"
  on friendships for delete
  to authenticated
  using (auth.uid() in (user_id, friend_id));

-- ─── Event comments (comments + live chat) ──────────────────────────────────
create table event_comments (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index event_comments_event_id_idx on event_comments (event_id, created_at);

alter table event_comments enable row level security;

create policy "Anyone can read comments"
  on event_comments for select
  to anon, authenticated
  using (true);

create policy "Users can comment as themselves"
  on event_comments for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Users can delete their comments"
  on event_comments for delete
  to authenticated
  using (user_id = auth.uid());

-- Live chat: send inserts and deletes to subscribed browsers (Realtime still applies the select policy).
alter publication supabase_realtime add table event_comments;
