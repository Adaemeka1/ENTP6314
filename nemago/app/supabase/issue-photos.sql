-- NemaGo: the driver's issue photo, shown to the technician before they arrive.
-- Run this once in the Supabase SQL Editor (it is safe to run again).
-- Run it AFTER booking.sql. Run it before deploying the issue-photo screens.
--
-- How it works:
--   1. The driver adds a photo while booking and ticks a consent box. After the
--      booking is saved, the browser uploads the photo to a PRIVATE Storage bucket
--      ('issue-photos') at  <request id>/issue.jpg  and calls attach_issue_photo().
--   2. attach_issue_photo() records it in job_photos (with the time of consent).
--   3. Verified technicians can see the photo only while the job is open (anyone
--      verified can see open jobs) or assigned to them. Drivers see their own.
--   4. When the job closes (completed or cancelled) a trigger marks the photo as
--      closed: technicians lose access at once. The server then deletes the file
--      from Storage (right after the job closes, and again once a day as a safety net)
--      and marks it deleted.
--   The photo is never public. No location or other data is kept with it: the
--   browser re-saves the picture as a plain JPEG, which strips any GPS tags.

-- ---------------------------------------------------------------------
-- 1. The private Storage bucket (JPEG only, 3 MB at most)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('issue-photos', 'issue-photos', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- 2. job_photos: one issue photo per job
-- ---------------------------------------------------------------------
create table if not exists public.job_photos (
  request_id uuid primary key references public.dispatch_requests (id) on delete cascade,
  driver_id uuid not null references public.drivers (id) on delete cascade,
  storage_path text not null unique,
  -- When the driver agreed to NemaGo storing the photo.
  consented_at timestamptz not null,
  created_at timestamptz not null default now(),
  -- The job closed: the photo is hidden from technicians and waits to be deleted.
  closed_at timestamptz,
  -- The file was removed from Storage.
  deleted_at timestamptz
);

alter table public.job_photos enable row level security;
revoke all on public.job_photos from anon, authenticated;
grant select on public.job_photos to authenticated;
-- No insert, update or delete for users: rows are written by attach_issue_photo() and
-- the server-only functions below.

drop policy if exists "Drivers read own job photos" on public.job_photos;
create policy "Drivers read own job photos"
  on public.job_photos for select
  using (driver_id = auth.uid() and deleted_at is null);

drop policy if exists "Technicians read photos of jobs they can see" on public.job_photos;
create policy "Technicians read photos of jobs they can see"
  on public.job_photos for select
  using (
    public.is_verified_mechanic()
    and closed_at is null
    and deleted_at is null
    and exists (
      select 1 from public.dispatch_requests r
      where r.id = job_photos.request_id
        and (r.status = 'open' or r.mechanic_id = auth.uid())
    )
  );

-- ---------------------------------------------------------------------
-- 3. Storage access rules (who may put in, read and remove files)
-- ---------------------------------------------------------------------
-- A driver may add or remove a file only in the folder of one of their own jobs.
drop policy if exists "Drivers upload their issue photo" on storage.objects;
create policy "Drivers upload their issue photo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'issue-photos'
    and exists (
      select 1 from public.dispatch_requests r
      where r.id::text = (storage.foldername(name))[1] and r.driver_id = auth.uid()
    )
  );

drop policy if exists "Drivers read their issue photo" on storage.objects;
create policy "Drivers read their issue photo"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'issue-photos'
    and exists (
      select 1 from public.dispatch_requests r
      where r.id::text = (storage.foldername(name))[1] and r.driver_id = auth.uid()
    )
  );

drop policy if exists "Drivers remove their issue photo" on storage.objects;
create policy "Drivers remove their issue photo"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'issue-photos'
    and exists (
      select 1 from public.dispatch_requests r
      where r.id::text = (storage.foldername(name))[1] and r.driver_id = auth.uid()
    )
  );

-- A technician may read a file only if job_photos lets them see that job's photo
-- (the job_photos rules above apply inside this check).
drop policy if exists "Technicians read issue photos" on storage.objects;
create policy "Technicians read issue photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'issue-photos'
    and exists (
      select 1 from public.job_photos jp
      where jp.request_id::text = (storage.foldername(name))[1]
    )
  );

-- ---------------------------------------------------------------------
-- 4. The driver attaches the uploaded photo to their booking (with consent)
-- ---------------------------------------------------------------------
create or replace function public.attach_issue_photo(p_request_id uuid, p_consent boolean)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
  v_path text;
begin
  select * into v_req from public.dispatch_requests
    where id = p_request_id and driver_id = auth.uid() for update;
  if not found then
    raise exception 'not_found';
  end if;
  if p_consent is distinct from true then
    raise exception 'consent_required';
  end if;
  -- Only while the booking is still being paid for or waiting for a technician.
  if v_req.status not in ('awaiting_payment', 'open') then
    raise exception 'photo_not_allowed';
  end if;
  if exists (select 1 from public.job_photos where request_id = p_request_id) then
    raise exception 'photo_exists';
  end if;

  -- The path is worked out here, never taken from the browser.
  v_path := p_request_id::text || '/issue.jpg';
  if not exists (
    select 1 from storage.objects where bucket_id = 'issue-photos' and name = v_path
  ) then
    raise exception 'photo_missing';
  end if;

  insert into public.job_photos (request_id, driver_id, storage_path, consented_at)
    values (p_request_id, v_req.driver_id, v_path, now());
  return 'saved';
end;
$$;

revoke all on function public.attach_issue_photo(uuid, boolean) from public, anon;
grant execute on function public.attach_issue_photo(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 5. When the job closes, the photo is closed too (technicians lose access)
-- ---------------------------------------------------------------------
create or replace function public.photo_mark_closed()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.job_photos set closed_at = now()
    where request_id = new.id and closed_at is null;
  return new;
end;
$$;

drop trigger if exists photo_mark_closed on public.dispatch_requests;
create trigger photo_mark_closed
  after update of status on public.dispatch_requests
  for each row
  when (new.status in ('completed', 'cancelled') and old.status is distinct from new.status)
  execute function public.photo_mark_closed();

-- ---------------------------------------------------------------------
-- 6. Server-only: delete the files of closed jobs
-- ---------------------------------------------------------------------
-- Lists the files of closed jobs that still need deleting (at most p_limit).
create or replace function public.admin_photos_to_delete(p_limit integer default 50)
returns text[]
language sql
security definer set search_path = ''
as $$
  select coalesce(array_agg(storage_path), '{}')
  from (
    select storage_path from public.job_photos
    where closed_at is not null and deleted_at is null
    order by closed_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) s;
$$;

-- Records that those files were removed from Storage.
create or replace function public.admin_photos_mark_deleted(p_paths text[])
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.job_photos set deleted_at = now()
    where storage_path = any(coalesce(p_paths, '{}'))
      and closed_at is not null and deleted_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_photos_to_delete(integer)',
    'admin_photos_mark_deleted(text[])'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
