-- NemaGo: the technician can close an approved repair they can't complete.
-- Run once in the Supabase SQL Editor, AFTER repair.sql. Safe to run again.
-- The job becomes 'cancelled', nothing is charged for the repair, the parts order is
-- cancelled (booking.sql's trigger) and the car owner can book again.

alter table public.repair_quotes drop constraint if exists repair_quotes_status_check;
alter table public.repair_quotes add constraint repair_quotes_status_check
  check (status in ('sent', 'approved', 'balance_due', 'paid', 'completed', 'declined', 'withdrawn', 'cancelled'));

alter table public.repair_quotes
  add column if not exists cancel_reason text,
  add column if not exists cancelled_at timestamptz;
alter table public.repair_quotes drop constraint if exists repair_quotes_cancel_reason_check;
alter table public.repair_quotes add constraint repair_quotes_cancel_reason_check
  check (cancel_reason is null
         or cancel_reason in ('owner_canceled', 'part_unavailable', 'needs_shop_lift', 'other'));

-- Only the assigned technician, and only before the repair is marked complete.
create or replace function public.cancel_repair(p_request_id uuid, p_reason text)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
begin
  if not public.is_verified_mechanic() then
    raise exception 'not_verified';
  end if;
  if p_reason is null
     or p_reason not in ('owner_canceled', 'part_unavailable', 'needs_shop_lift', 'other') then
    raise exception 'invalid_input';
  end if;

  select * into v_req from public.dispatch_requests
    where id = p_request_id and mechanic_id = auth.uid() for update;
  if not found or v_req.status <> 'in_progress' then
    raise exception 'cannot_cancel_repair';
  end if;

  update public.repair_quotes
    set status = 'cancelled', cancel_reason = p_reason, cancelled_at = now()
    where request_id = p_request_id and status = 'approved';
  if not found then
    raise exception 'cannot_cancel_repair';
  end if;

  update public.dispatch_requests set status = 'cancelled', problem = null where id = p_request_id;
  return 'cancelled';
end;
$$;

revoke all on function public.cancel_repair(uuid, text) from public, anon;
grant execute on function public.cancel_repair(uuid, text) to authenticated;

notify pgrst, 'reload schema';
