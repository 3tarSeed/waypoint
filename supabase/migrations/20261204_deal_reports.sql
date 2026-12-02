-- Shared "It worked / It didn't work" reports. Shoppers have no account: each phone signs in anonymously and
-- gets a hidden id, so the design's rules hold (each person counts once per deal, a daily limit, undo your own).
-- The raw table is private; everyone reads the public view, which shows a one-way code instead of the id.

create table public.deal_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  offer_id text not null check (char_length(offer_id) between 1 and 100),
  store_id text not null check (char_length(store_id) between 1 and 100),
  outcome text not null check (outcome in ('worked', 'didnt')),
  reason text check (reason in ('no_discount', 'wrong_days', 'store_closed', 'other')),
  created_at timestamptz not null default now(),
  check ((outcome = 'didnt') = (reason is not null))
);
create index deal_reports_user_day on public.deal_reports (user_id, created_at);
create index deal_reports_deal on public.deal_reports (offer_id, store_id, created_at);

alter table public.deal_reports enable row level security;
revoke all on public.deal_reports from public, anon, authenticated;
grant insert (offer_id, store_id, outcome, reason) on public.deal_reports to authenticated;
grant select (id, created_at), delete on public.deal_reports to authenticated;

create policy deal_reports_insert_own on public.deal_reports for insert to authenticated
  with check (user_id = auth.uid());
-- Needed so a shopper's own delete (Undo) can find the row; it exposes only their own reports' ids and times.
create policy deal_reports_read_own on public.deal_reports for select to authenticated
  using (user_id = auth.uid());
create policy deal_reports_delete_own on public.deal_reports for delete to authenticated
  using (user_id = auth.uid());

create function public.deal_reports_daily_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from deal_reports where user_id = new.user_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Report daily limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.deal_reports_daily_limit() from public, anon, authenticated;
create trigger deal_reports_daily_limit before insert on public.deal_reports
  for each row execute function public.deal_reports_daily_limit();

create view public.public_reports as
  select id, offer_id, store_id, outcome, reason, created_at,
         md5('waypoint-report:' || user_id::text) as reporter,
         coalesce(user_id = auth.uid(), false) as mine
  from public.deal_reports
  where created_at > now() - interval '180 days';
revoke all on public.public_reports from public, anon, authenticated;
grant select on public.public_reports to anon, authenticated;
