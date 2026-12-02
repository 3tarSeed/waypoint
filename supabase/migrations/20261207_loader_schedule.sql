-- How the loader is called, and its monthly refresh.
-- private.call_loader sends the private loader key with each request; only the database (and its owner) can run it.
create or replace function private.call_loader(p_query text) returns bigint language sql security definer
set search_path = private, public as $$
  select net.http_get(
    url := 'https://jdedulnhjbgeobvaqedj.supabase.co/functions/v1/waypoint-loader?' || p_query,
    headers := jsonb_build_object('x-loader-key', (select key from private.loader_key)),
    timeout_milliseconds := 300000)
$$;
revoke all on function private.call_loader(text) from public, anon, authenticated;

create extension if not exists pg_cron;

-- Monthly on the 2nd (UTC), one chain at a time: the loader runs out of room when chains overlap.
-- A broken or empty run never wipes a chain (the loader keeps the old list), so a bad month is harmless.
select cron.schedule('waypoint-stores-kohls',    '5 9 2 * *',  $$select private.call_loader('job=stores&brand=kohls&spider=kohls_us')$$);
select cron.schedule('waypoint-stores-ross',     '15 9 2 * *', $$select private.call_loader('job=stores&brand=ross&spider=ross_dress_for_less_us')$$);
select cron.schedule('waypoint-stores-michaels', '25 9 2 * *', $$select private.call_loader('job=stores&brand=michaels&spider=michaels')$$);
select cron.schedule('waypoint-stores-dennys',   '35 9 2 * *', $$select private.call_loader('job=stores&brand=dennys&spider=dennys_us')$$);
select cron.schedule('waypoint-stores-amc',      '45 9 2 * *', $$select private.call_loader('job=stores&brand=amc&spider=amc_theatres_us')$$);
-- ZIP centres change yearly; refresh on 2 January.
select cron.schedule('waypoint-zips', '55 9 2 1 *', $$select private.call_loader('job=zips')$$);
