import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Minimal stand-ins for what Supabase provides: the auth schema, auth.uid(), and the anon/authenticated roles. */
const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select jsonb_build_object('sub', current_setting('request.jwt.claim.sub', true),
         'is_anonymous', coalesce(current_setting('request.jwt.claim.is_anonymous', true), '') = 'true') $$;
  grant execute on function auth.jwt() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants everything on new tables, views and functions in public to these roles by default.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  -- Supabase Storage: buckets, objects (with row-level security) and its folder helper.
  create schema storage;
  grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
    name text not null, owner uuid default auth.uid());
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant execute on function storage.foldername(text) to anon, authenticated;
  -- pg_net and pg_cron stand-ins: record calls instead of making them.
  create schema net;
  create table net.calls (id bigserial primary key, url text, headers jsonb);
  create function net.http_get(url text, headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint
    language sql as $$ insert into net.calls (url, headers) values (url, headers) returning id $$;
  create schema cron;
  create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text);
  create function cron.schedule(name text, sched text, cmd text) returns bigint language sql as
    $$ insert into cron.job (jobname, schedule, command) values (name, sched, cmd)
       on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $$;
`;

export async function freshDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  const dir = join(__dirname, '..', 'supabase', 'migrations');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) 
    // Extensions come from the stand-ins above; PGlite cannot install them.
    await db.exec(readFileSync(join(dir, f), 'utf8').replace(/create extension[^;]*;/gi, ''));
  return db;
}

export const OWNER_A = '11111111-1111-1111-1111-111111111111';
export const OWNER_B = '22222222-2222-2222-2222-222222222222';

/** Act as a signed-in business (or a visitor with no sign-in when userId is null). Resets to superuser after. */
export async function as<T>(db: PGlite, userId: string | null, fn: () => Promise<T>, anonymousSignIn = false): Promise<T> {
  await db.exec(`set role ${userId ? 'authenticated' : 'anon'}`);
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ''}', false)`);
  await db.exec(`select set_config('request.jwt.claim.is_anonymous', '${anonymousSignIn}', false)`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claim.is_anonymous', '', false)`);
  }
}

/** Act as a shopper's phone: signed in anonymously (a hidden id, no email). */
export const asPhone = <T>(db: PGlite, userId: string, fn: () => Promise<T>) => as(db, userId, fn, true);
