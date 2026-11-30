-- 0005: organizers post event results (after photo + bags collected); the spot becomes clean.
-- Run once in Supabase → SQL Editor.

-- One call does it all, so the event and its spot never disagree. Runs as the table owner because users
-- can't update spots, and the events update policy doesn't allow "completed".
create function complete_event(p_event_id uuid, p_bags int, p_after_photo_url text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  ev events%rowtype;
begin
  select * into ev from events where id = p_event_id for update;
  if not found or ev.organizer_id is distinct from auth.uid() then
    raise exception 'not_organizer';
  end if;
  if ev.status <> 'scheduled' then
    raise exception 'event_not_open';
  end if;
  if p_bags is null or p_bags < 0 or p_bags > 10000 then
    raise exception 'invalid_bags';
  end if;
  -- Only a photo the organizer uploaded to their own folder in the spot-photos bucket.
  if p_after_photo_url is null
     or p_after_photo_url not like '%/storage/v1/object/public/spot-photos/' || auth.uid()::text || '/%'
     or p_after_photo_url like '%..%' then
    raise exception 'invalid_photo';
  end if;

  update events set status = 'completed', bags_collected = p_bags where id = p_event_id;
  update spots set status = 'clean', after_photo_url = p_after_photo_url, updated_at = now() where id = ev.spot_id;
end;
$$;

revoke execute on function complete_event(uuid, int, text) from public, anon;
grant execute on function complete_event(uuid, int, text) to authenticated;
