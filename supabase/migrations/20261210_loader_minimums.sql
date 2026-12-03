-- Monthly refresh: each chain loads only from a run where its collector found at least this many stores
-- (about 70% of a full list), looking back up to 6 weekly runs. A partial list would hide deals near missing stores.
select cron.schedule('waypoint-stores-kohls',    '5 9 2 * *',  $$select private.call_loader('job=stores&brand=kohls&spider=kohls_us&min=800')$$);
select cron.schedule('waypoint-stores-ross',     '15 9 2 * *', $$select private.call_loader('job=stores&brand=ross&spider=ross_dress_for_less_us&min=1400')$$);
select cron.schedule('waypoint-stores-michaels', '25 9 2 * *', $$select private.call_loader('job=stores&brand=michaels&spider=michaels&min=800')$$);
select cron.schedule('waypoint-stores-dennys',   '35 9 2 * *', $$select private.call_loader('job=stores&brand=dennys&spider=dennys_us&min=850')$$);
select cron.schedule('waypoint-stores-amc',      '45 9 2 * *', $$select private.call_loader('job=stores&brand=amc&spider=amc_theatres_us&min=360')$$);

-- Which chains have a store list: a deal marked "in store once listed" switches from nationwide to real stores
-- as soon as its chain's stores load, with no app change.
create or replace function public.chains_with_stores() returns setof text
language sql stable set search_path = public as $$ select distinct brand_id from chain_stores order by 1 $$;
grant execute on function public.chains_with_stores() to anon, authenticated;
