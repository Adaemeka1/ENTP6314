-- NemaGo: Secondary Approval Gate (post-diagnosis repair quote and scheduling).
-- Run this once in the Supabase SQL Editor (it is safe to run again).
-- Run it AFTER booking.sql. Run it before deploying the repair quote screens.
--
-- How it works (approve first, pay after the repair):
--   1. On a diagnosis job, after the mechanic records the diagnosis (job 'diagnosed')
--      they send ONE repair quote: summary, description, photo, parts total, labor
--      total, and a proposed repair date and time window. Net balance due =
--          parts total + labor total - $80.00 diagnostic credit.
--   2. "Approve Repair Quote": the driver approves. Nothing is charged. The quote is
--      'approved' and the job moves to 'in_progress'. Parts are ordered. From here the
--      job can't be cancelled or closed without the repair being paid.
--      "Decline Repair" closes the job instead (the mechanic keeps the 90% of the $80
--      they were already paid when they arrived).
--   3. "Mark Repair Complete": the mechanic finishes the work (quote 'balance_due').
--   4. "Pay Final Balance": the driver pays the balance in Stripe Checkout. When
--      Stripe confirms it, the quote and the job are 'completed' and the mechanic is
--      paid automatically:
--          parts total            100% NemaGo
--          labor total - $80      90% mechanic / 10% NemaGo
--      (The first $80 of labor was already split 90/10 as the diagnosis fee.)
--   Quote status 'paid' only exists on repairs approved AND paid under the earlier
--   flow; the mechanic still finishes those with "Mark repair complete".

-- ---------------------------------------------------------------------
-- 1. Constants
-- ---------------------------------------------------------------------
create or replace function public.diagnostic_credit_cents()
returns integer
language sql
immutable
set search_path = ''
as $$ select 8000 $$;

-- ---------------------------------------------------------------------
-- 1b. The job status 'in_progress' (quote approved, repair not yet paid for)
-- ---------------------------------------------------------------------
alter table public.dispatch_requests
  drop constraint if exists dispatch_requests_status_check;
alter table public.dispatch_requests
  add constraint dispatch_requests_status_check
  check (status in ('awaiting_payment', 'open', 'accepted', 'arrived', 'diagnosed', 'in_progress', 'completed', 'cancelled'));

-- A repair in progress still counts as the driver's one active request.
drop index if exists public.one_active_request_per_driver;
create unique index one_active_request_per_driver
  on public.dispatch_requests (driver_id)
  where status in ('awaiting_payment', 'open', 'accepted', 'arrived', 'diagnosed', 'in_progress');

-- ---------------------------------------------------------------------
-- 2. repair_quotes: one quote per job
-- ---------------------------------------------------------------------
create table if not exists public.repair_quotes (
  request_id uuid primary key references public.dispatch_requests (id) on delete cascade,
  driver_id uuid not null references public.drivers (id) on delete cascade,
  mechanic_id uuid not null references public.mechanics (id) on delete cascade,
  issue_summary text not null check (char_length(issue_summary) between 3 and 300),
  repair_description text not null check (char_length(repair_description) between 3 and 1000),
  -- A demo photo for now: real photo upload needs a consent and storage flow first.
  photo_id text not null
    check (photo_id in ('under_hood', 'brake_pads', 'battery_terminal', 'coolant_leak', 'worn_belt', 'tire_damage')),
  -- The money buckets, in cents.
  parts_cents integer not null check (parts_cents between 0 and 500000),
  labor_cents integer not null check (labor_cents between 8000 and 500000),
  credit_cents integer not null check (credit_cents = 8000),
  net_due_cents integer not null check (net_due_cents >= 100),
  -- How the labor still to be collected (labor - credit) is shared.
  mechanic_payout_cents integer not null check (mechanic_payout_cents >= 0),
  nemago_labor_cut_cents integer not null check (nemago_labor_cut_cents >= 0),
  repair_date date not null,
  window_start time not null check (window_start in ('08:00', '10:00', '12:00', '14:00', '16:00')),
  window_end time not null,
  status text not null default 'sent'
    check (status in ('sent', 'approved', 'balance_due', 'paid', 'completed', 'declined', 'withdrawn', 'cancelled')),
  payout_status text not null default 'none'
    check (payout_status in ('none', 'pending', 'paid_out', 'failed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  paid_at timestamptz,
  completed_at timestamptz,
  check (net_due_cents = parts_cents + labor_cents - credit_cents),
  check (mechanic_payout_cents + nemago_labor_cut_cents = labor_cents - credit_cents)
);

-- If this file was run before, the photo list there is shorter: widen it (safe to repeat).
alter table public.repair_quotes drop constraint if exists repair_quotes_photo_id_check;
alter table public.repair_quotes add constraint repair_quotes_photo_id_check
  check (photo_id in ('under_hood', 'brake_pads', 'battery_terminal', 'coolant_leak', 'worn_belt', 'tire_damage'));

-- The approve-first flow: new quote statuses and two timestamps (safe to repeat).
alter table public.repair_quotes drop constraint if exists repair_quotes_status_check;
alter table public.repair_quotes add constraint repair_quotes_status_check
  check (status in ('sent', 'approved', 'balance_due', 'paid', 'completed', 'declined', 'withdrawn', 'cancelled'));
alter table public.repair_quotes
  add column if not exists approved_at timestamptz,
  add column if not exists repaired_at timestamptz;

-- Tidy-up: a quote paid under the very first version of this file left its job open.
update public.dispatch_requests r
  set status = 'completed', completed_at = coalesce(r.completed_at, now())
  from public.repair_quotes q
  where q.request_id = r.id and q.status = 'paid' and r.status = 'diagnosed';

alter table public.repair_quotes enable row level security;
revoke all on public.repair_quotes from anon, authenticated;
grant select on public.repair_quotes to authenticated;
-- No insert, update or delete for users: quotes are changed by the functions below only.

drop policy if exists "Drivers read own repair quotes" on public.repair_quotes;
create policy "Drivers read own repair quotes"
  on public.repair_quotes for select
  using (driver_id = auth.uid());

drop policy if exists "Mechanics read their repair quotes" on public.repair_quotes;
create policy "Mechanics read their repair quotes"
  on public.repair_quotes for select
  using (public.is_verified_mechanic() and mechanic_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. repair_payments: private Stripe records (no policies, no grants)
-- ---------------------------------------------------------------------
create table if not exists public.repair_payments (
  checkout_session_id text primary key,
  request_id uuid not null references public.dispatch_requests (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  payment_intent_id text,
  paid_at timestamptz,
  used boolean not null default false,
  transfer_id text,
  refund_id text,
  created_at timestamptz not null default now()
);

create index if not exists repair_payments_request_idx on public.repair_payments (request_id);

alter table public.repair_payments enable row level security;
revoke all on public.repair_payments from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Mechanic: send the repair quote (once, after recording the diagnosis)
-- ---------------------------------------------------------------------
create or replace function public.submit_repair_quote(
  p_request_id uuid,
  p_issue_summary text,
  p_repair_description text,
  p_photo_id text,
  p_parts_cents integer,
  p_labor_cents integer,
  p_repair_date date,
  p_window_start text
)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
  v_summary text := btrim(coalesce(p_issue_summary, ''));
  v_desc text := btrim(coalesce(p_repair_description, ''));
  v_today date := (now() at time zone 'America/Chicago')::date;
  v_start time;
  v_credit integer := public.diagnostic_credit_cents();
  v_labor_net integer;
  v_mech integer;
begin
  if not public.is_verified_mechanic() then
    raise exception 'not_verified';
  end if;

  select * into v_req from public.dispatch_requests
    where id = p_request_id and mechanic_id = auth.uid() for update;
  if not found or v_req.booking_type <> 'diagnosis' or v_req.status <> 'diagnosed' then
    raise exception 'cannot_quote';
  end if;
  if exists (select 1 from public.repair_quotes where request_id = p_request_id) then
    raise exception 'quote_exists';
  end if;

  if char_length(v_summary) not between 3 and 300
     or char_length(v_desc) not between 3 and 1000
     or p_photo_id is null
     or p_parts_cents is null or p_parts_cents not between 0 and 500000
     or p_labor_cents is null or p_labor_cents not between v_credit and 500000
     or p_parts_cents + p_labor_cents - v_credit < 100
     or p_repair_date is null or p_repair_date not between v_today and v_today + 30
     or p_window_start is null or p_window_start not in ('08:00', '10:00', '12:00', '14:00', '16:00') then
    raise exception 'invalid_quote';
  end if;
  v_start := p_window_start::time;

  -- The first $80 of labor was already paid and split 90/10 as the diagnosis fee,
  -- so only labor above it is split now.
  v_labor_net := p_labor_cents - v_credit;
  v_mech := floor((v_labor_net * public.mechanic_percent() + 50) / 100.0);

  insert into public.repair_quotes (
    request_id, driver_id, mechanic_id, issue_summary, repair_description, photo_id,
    parts_cents, labor_cents, credit_cents, net_due_cents,
    mechanic_payout_cents, nemago_labor_cut_cents,
    repair_date, window_start, window_end
  ) values (
    p_request_id, v_req.driver_id, v_req.mechanic_id, v_summary, v_desc, p_photo_id,
    p_parts_cents, p_labor_cents, v_credit, p_parts_cents + v_labor_net,
    v_mech, v_labor_net - v_mech,
    p_repair_date, v_start, v_start + interval '2 hours'
  );

  return 'sent';
end;
$$;

revoke all on function public.submit_repair_quote(uuid, text, text, text, integer, integer, date, text) from public, anon;
grant execute on function public.submit_repair_quote(uuid, text, text, text, integer, integer, date, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Driver: decline the repair (closes the job; the diagnosis fee is not refunded)
-- ---------------------------------------------------------------------
create or replace function public.decline_repair_quote(p_request_id uuid)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
begin
  select * into v_req from public.dispatch_requests
    where id = p_request_id and driver_id = auth.uid() for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_req.status <> 'diagnosed' then
    raise exception 'cannot_decline';
  end if;

  update public.repair_quotes set status = 'declined', decided_at = now()
    where request_id = p_request_id and status = 'sent';
  if not found then
    raise exception 'cannot_decline';
  end if;

  -- Closed cleanly. The mechanic keeps what they were paid on arrival (90% of the $80).
  update public.dispatch_requests set status = 'completed', completed_at = now()
    where id = p_request_id;
  return 'declined';
end;
$$;

revoke all on function public.decline_repair_quote(uuid) from public, anon;
grant execute on function public.decline_repair_quote(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5b. Driver: approve the quote. Nothing is charged; the repair can now start.
-- ---------------------------------------------------------------------
create or replace function public.approve_repair_quote(p_request_id uuid)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
  v_q public.repair_quotes;
begin
  select * into v_req from public.dispatch_requests
    where id = p_request_id and driver_id = auth.uid() for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_req.status <> 'diagnosed' then
    raise exception 'cannot_approve';
  end if;

  update public.repair_quotes set status = 'approved', decided_at = now(), approved_at = now()
    where request_id = p_request_id and status = 'sent'
    returning * into v_q;
  if not found then
    raise exception 'cannot_approve';
  end if;

  update public.dispatch_requests set status = 'in_progress' where id = p_request_id;

  -- NemaGo buys the parts before the repair, so the mechanic's parts card gets an order now.
  if v_q.parts_cents > 0 then
    insert into public.parts_orders (request_id) values (p_request_id)
      on conflict (request_id) do nothing;
  end if;
  return 'approved';
end;
$$;

revoke all on function public.approve_repair_quote(uuid) from public, anon;
grant execute on function public.approve_repair_quote(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5c. Mechanic: the repair is finished, so the driver can pay the balance
-- ---------------------------------------------------------------------
create or replace function public.mark_repair_complete(p_request_id uuid)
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
  select * into v_req from public.dispatch_requests
    where id = p_request_id and mechanic_id = auth.uid() for update;
  if not found or v_req.status <> 'in_progress' then
    raise exception 'cannot_finish_repair';
  end if;

  update public.repair_quotes set status = 'balance_due', repaired_at = now()
    where request_id = p_request_id and status = 'approved';
  if not found then
    raise exception 'cannot_finish_repair';
  end if;
  return 'balance_due';
end;
$$;

revoke all on function public.mark_repair_complete(uuid) from public, anon;
grant execute on function public.mark_repair_complete(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Guard: an unanswered quote is withdrawn if the job is closed another way
--    (the mechanic completes the job without a repair, or the driver cancels).
--    A quote that was approved, paid or declined is left alone.
-- ---------------------------------------------------------------------
create or replace function public.repair_guard_status()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.repair_quotes set status = 'withdrawn', decided_at = now()
    where request_id = new.id and status = 'sent';
  return new;
end;
$$;

drop trigger if exists repair_guard_status on public.dispatch_requests;
create trigger repair_guard_status
  before update of status on public.dispatch_requests
  for each row
  when (old.status = 'diagnosed' and new.status in ('completed', 'cancelled'))
  execute function public.repair_guard_status();

-- ---------------------------------------------------------------------
-- 7. Server-only money functions
-- ---------------------------------------------------------------------

-- The driver wants to pay the final balance (only after the repair is finished).
-- Returns what to charge (never taken from the browser).
create or replace function public.admin_begin_repair_checkout(p_request_id uuid, p_driver_id uuid)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
  v_q public.repair_quotes;
begin
  select * into v_req from public.dispatch_requests
    where id = p_request_id and driver_id = p_driver_id for update;
  select * into v_q from public.repair_quotes where request_id = p_request_id for update;
  if v_req.id is null or v_q.request_id is null
     or v_req.status <> 'in_progress' or v_q.status <> 'balance_due' then
    raise exception 'cannot_pay';
  end if;
  return jsonb_build_object(
    'parts_cents', v_q.parts_cents,
    'labor_net_cents', v_q.labor_cents - v_q.credit_cents,
    'net_due_cents', v_q.net_due_cents
  );
end;
$$;

-- The server made a Stripe Checkout for the balance. Remember it.
create or replace function public.admin_set_repair_checkout(
  p_request_id uuid, p_driver_id uuid, p_session_id text
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_q public.repair_quotes;
begin
  select * into v_q from public.repair_quotes
    where request_id = p_request_id and driver_id = p_driver_id for update;
  if not found or v_q.status <> 'balance_due' then
    raise exception 'cannot_pay';
  end if;
  insert into public.repair_payments (checkout_session_id, request_id, amount_cents)
    values (p_session_id, p_request_id, v_q.net_due_cents)
    on conflict (checkout_session_id) do nothing;
end;
$$;

-- Stripe says a repair checkout was paid. Returns:
--   paid              the balance is paid: the quote and the job are now completed
--   already_processed this exact payment was already recorded (a retry)
--   needs_refund      the money should go back (repair not finished, a second
--                     payment, or a wrong amount)
--   unknown_session   we have no record of it (refund too)
create or replace function public.admin_mark_repair_paid(
  p_session_id text, p_payment_intent_id text, p_amount_cents integer
)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_pay public.repair_payments;
  v_req public.dispatch_requests;
  v_q public.repair_quotes;
begin
  select * into v_pay from public.repair_payments
    where checkout_session_id = p_session_id for update;
  if not found then
    return 'unknown_session';
  end if;
  if v_pay.paid_at is not null then
    -- A payment we couldn't use and haven't refunded yet: ask for the refund again.
    if not v_pay.used and v_pay.refund_id is null then
      return 'needs_refund';
    end if;
    return 'already_processed';
  end if;

  select * into v_req from public.dispatch_requests where id = v_pay.request_id for update;
  select * into v_q from public.repair_quotes where request_id = v_pay.request_id for update;

  update public.repair_payments
    set paid_at = now(), payment_intent_id = p_payment_intent_id
    where checkout_session_id = p_session_id;

  if v_req.status is distinct from 'in_progress' or v_q.status is distinct from 'balance_due'
     or v_q.net_due_cents is distinct from p_amount_cents
     or v_pay.amount_cents is distinct from p_amount_cents then
    return 'needs_refund';
  end if;

  update public.repair_payments set used = true where checkout_session_id = p_session_id;
  update public.repair_quotes
    set status = 'completed', paid_at = now(), completed_at = now(),
        payout_status = case when v_q.mechanic_payout_cents = 0 then 'paid_out' else 'pending' end
    where request_id = v_pay.request_id;

  -- Paid in full: the job is complete, so the receipt, review and tip card appear.
  update public.dispatch_requests set status = 'completed', completed_at = now()
    where id = v_pay.request_id;
  return 'paid';
end;
$$;

-- After a paid balance: what to send the mechanic, or null if nothing is due.
-- Safe to call again; the transfer itself can never be made twice.
create or replace function public.admin_repair_payout_due(p_session_id text)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_pay public.repair_payments;
  v_q public.repair_quotes;
  v_acct text;
begin
  select * into v_pay from public.repair_payments
    where checkout_session_id = p_session_id and used and refund_id is null;
  if not found then
    return null;
  end if;
  select * into v_q from public.repair_quotes where request_id = v_pay.request_id for update;
  if v_q.status is distinct from 'completed' or v_q.payout_status not in ('pending', 'failed') then
    return null;
  end if;

  select stripe_account_id into v_acct from public.mechanics
    where id = v_q.mechanic_id and payouts_enabled;
  if v_acct is null then
    -- The mechanic can retry from their screen once payouts are set up.
    update public.repair_quotes set payout_status = 'failed' where request_id = v_pay.request_id;
    return null;
  end if;

  update public.repair_quotes set payout_status = 'pending' where request_id = v_pay.request_id;
  return jsonb_build_object(
    'request_id', v_pay.request_id,
    'amount_cents', v_q.mechanic_payout_cents,
    'payment_intent_id', v_pay.payment_intent_id,
    'session_id', v_pay.checkout_session_id,
    'stripe_account_id', v_acct
  );
end;
$$;

create or replace function public.admin_record_repair_refund(p_session_id text, p_refund_id text)
returns void
language sql
security definer set search_path = ''
as $$
  update public.repair_payments set refund_id = p_refund_id where checkout_session_id = p_session_id;
$$;

-- Retries a repair payout that failed (and finishes repairs paid under the earlier
-- flow, status 'paid'). Returns what to pay the mechanic: 90% of (labor - $80).
-- Parts are 100% NemaGo's. Safe to call again; it can never pay twice.
create or replace function public.admin_begin_repair_completion(p_request_id uuid, p_mechanic_id uuid)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_req public.dispatch_requests;
  v_q public.repair_quotes;
  v_pay public.repair_payments;
  v_acct text;
begin
  select * into v_req from public.dispatch_requests
    where id = p_request_id and mechanic_id = p_mechanic_id for update;
  select * into v_q from public.repair_quotes where request_id = p_request_id for update;
  if v_req.id is null or v_q.request_id is null then
    raise exception 'cannot_complete';
  end if;

  if not (
    v_q.status = 'paid'
    or (v_q.status = 'completed' and v_q.payout_status in ('pending', 'failed'))
  ) then
    raise exception 'cannot_complete';
  end if;

  select * into v_pay from public.repair_payments
    where request_id = p_request_id and used and refund_id is null;
  if not found then
    raise exception 'not_paid';
  end if;

  if v_q.mechanic_payout_cents = 0 then
    -- Nothing to transfer (labor was exactly the $80 credit).
    update public.repair_quotes set status = 'completed', payout_status = 'paid_out',
      completed_at = coalesce(completed_at, now()) where request_id = p_request_id;
    return jsonb_build_object('payout', null);
  end if;

  select stripe_account_id into v_acct from public.mechanics
    where id = p_mechanic_id and payouts_enabled;
  if v_acct is null then
    raise exception 'payouts_not_set_up';
  end if;

  if v_q.status = 'paid' then
    update public.repair_quotes set status = 'completed', payout_status = 'pending', completed_at = now()
      where request_id = p_request_id;
  else
    update public.repair_quotes set payout_status = 'pending' where request_id = p_request_id;
  end if;

  return jsonb_build_object('payout', jsonb_build_object(
    'amount_cents', v_q.mechanic_payout_cents,
    'payment_intent_id', v_pay.payment_intent_id,
    'session_id', v_pay.checkout_session_id,
    'stripe_account_id', v_acct
  ));
end;
$$;

create or replace function public.admin_finish_repair_payout(
  p_request_id uuid, p_session_id text, p_transfer_id text, p_ok boolean
)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if p_ok then
    update public.repair_payments set transfer_id = p_transfer_id where checkout_session_id = p_session_id;
    update public.repair_quotes set payout_status = 'paid_out' where request_id = p_request_id;
  else
    update public.repair_quotes set payout_status = 'failed'
      where request_id = p_request_id and payout_status <> 'paid_out';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Lock the server-only functions to the server's secret key
-- ---------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_begin_repair_checkout(uuid, uuid)',
    'admin_set_repair_checkout(uuid, uuid, text)',
    'admin_mark_repair_paid(text, text, integer)',
    'admin_repair_payout_due(text)',
    'admin_record_repair_refund(text, text)',
    'admin_begin_repair_completion(uuid, uuid)',
    'admin_finish_repair_payout(uuid, text, text, boolean)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
