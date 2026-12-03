// Waypoint reference-data loader (Supabase Edge Function).
// - job=zips: loads every US ZIP Code Tabulation Area centre from the Census Bureau Gazetteer (public data).
// - job=list&match=<regex>: lists All the Places spider files whose names match (to find a chain's spider).
// - job=probe&spider=<spider file>: that spider's file size in each recent run (to see which runs have data).
// - job=stores&brand=<our brand id>&spider=<spider file>: loads that chain's US stores from the newest
//   All the Places run (CC0 data) that has them, looking back up to 6 runs when a spider failed that week,
//   reading only that one file out of the run's large zip with HTTP range requests.
// Callers must send x-loader-key matching private.loader_key (checked by the database; never stored in code).
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CENSUS_ZCTA = 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_zcta_national.zip';
const ATP_LATEST = 'https://alltheplaces-data.openaddresses.io/runs/latest.json';
const ATP_HISTORY = 'https://alltheplaces-data.openaddresses.io/runs/history.json';
/** How many recent runs to look back through when the newest one is missing a chain. */
const LOOK_BACK = 6;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function range(url: string, start: number, end: number): Promise<Uint8Array> {
  const r = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (r.status !== 206 && r.status !== 200) throw new Error(`range ${r.status} for ${url}`);
  return new Uint8Array(await r.arrayBuffer());
}
async function size(url: string): Promise<number> {
  const h = await fetch(url, { method: 'HEAD' });
  const len = Number(h.headers.get('content-length'));
  if (h.ok && len > 0) return len;
  const r = await fetch(url, { headers: { Range: 'bytes=0-0' } });
  const cr = r.headers.get('content-range'); // bytes 0-0/12345
  await r.body?.cancel();
  if (!cr) throw new Error(`size unknown (HEAD ${h.status})`);
  return Number(cr.split('/')[1]);
}
const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 2 ** 24;
const u64 = (b: Uint8Array, o: number) => u32(b, o) + u32(b, o + 4) * 2 ** 32;

type Entry = { name: string; method: number; comp: number; local: number };

/** Reads a remote zip's directory (zip64 aware) without downloading the whole file. */
async function zipEntries(url: string): Promise<Entry[]> {
  const total = await size(url);
  const tailLen = Math.min(total, 70000);
  const tail = await range(url, total - tailLen, total - 1);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip end not found');
  let cdSize = u32(tail, eocd + 12), cdOff = u32(tail, eocd + 16);
  if (cdOff === 0xffffffff || cdSize === 0xffffffff) {
    const loc = eocd - 20;
    if (u32(tail, loc) !== 0x07064b50) throw new Error('zip64 locator missing');
    const z64 = u64(tail, loc + 8);
    const rec = await range(url, z64, z64 + 55);
    cdSize = u64(rec, 40); cdOff = u64(rec, 48);
  }
  const cd = await range(url, cdOff, cdOff + cdSize - 1);
  const out: Entry[] = [];
  for (let p = 0; p + 46 <= cd.length && u32(cd, p) === 0x02014b50;) {
    const method = u16(cd, p + 10);
    let comp = u32(cd, p + 20), uncomp = u32(cd, p + 24);
    const nLen = u16(cd, p + 28), xLen = u16(cd, p + 30), cLen = u16(cd, p + 32);
    let local = u32(cd, p + 42);
    const name = new TextDecoder().decode(cd.subarray(p + 46, p + 46 + nLen));
    // zip64 extra field: values that were 0xFFFFFFFF, in order uncompressed, compressed, local offset.
    for (let x = p + 46 + nLen; x + 4 <= p + 46 + nLen + xLen;) {
      const id = u16(cd, x), len = u16(cd, x + 2);
      if (id === 1) {
        let q = x + 4;
        if (uncomp === 0xffffffff) { uncomp = u64(cd, q); q += 8; }
        if (comp === 0xffffffff) { comp = u64(cd, q); q += 8; }
        if (local === 0xffffffff) { local = u64(cd, q); q += 8; }
      }
      x += 4 + len;
    }
    out.push({ name, method, comp, local });
    p += 46 + nLen + xLen + cLen;
  }
  return out;
}

async function zipRead(url: string, e: Entry): Promise<string> {
  if (e.comp === 0) return ''; // an empty file: this run found nothing for the spider
  const head = await range(url, e.local, e.local + 29);
  const start = e.local + 30 + u16(head, 26) + u16(head, 28);
  const data = await range(url, start, start + e.comp - 1);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error(`zip method ${e.method}`);
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

async function loadZips() {
  const entries = await zipEntries(CENSUS_ZCTA);
  const txt = await zipRead(CENSUS_ZCTA, entries.find((e) => e.name.endsWith('.txt'))!);
  const lines = txt.split(/\r?\n/).filter(Boolean);
  const sep = lines[0].includes('|') ? '|' : '\t'; // the Gazetteer moved from tabs to pipes
  const head = lines[0].split(sep).map((h) => h.trim());
  const gi = head.findIndex((h) => h.startsWith('GEOID')), la = head.findIndex((h) => h.startsWith('INTPTLAT')), lo = head.findIndex((h) => h.startsWith('INTPTLONG'));
  if (gi < 0 || la < 0 || lo < 0) throw new Error(`unexpected columns: ${head.join(',')}`);
  const rows = lines.slice(1).map((l) => l.split(sep)).map((c) => ({ zip: c[gi].trim(), lat: Number(c[la]), lng: Number(c[lo]) }))
    .filter((r) => /^\d{5}$/.test(r.zip) && Number.isFinite(r.lat) && Number.isFinite(r.lng));
  if (rows.length < 30000) throw new Error(`only ${rows.length} ZIPs read; not loading`);
  for (let i = 0; i < rows.length; i += 2000) {
    const { error } = await sb.from('zip_centroids').upsert(rows.slice(i, i + 2000), { onConflict: 'zip' });
    if (error) throw new Error(error.message);
  }
  return { zips: rows.length };
}

async function latestRun() {
  const r = await fetch(ATP_LATEST);
  if (!r.ok) throw new Error(`ATP latest ${r.status}`);
  return (await r.json()) as { run_id: string; output_url: string };
}

async function listSpiders(match: string) {
  const run = await latestRun();
  const re = new RegExp(match, 'i');
  return { run: run.run_id, files: (await zipEntries(run.output_url)).map((e) => e.name).filter((n) => re.test(n)) };
}

type Feature = { geometry?: { type: string; coordinates: [number, number] }; properties: Record<string, string | undefined> };

/** The newest runs first: the latest, then earlier ones from the history (each with its download). */
async function recentRuns(): Promise<{ run_id: string; output_url: string }[]> {
  const latest = await latestRun();
  const r = await fetch(ATP_HISTORY);
  if (!r.ok) return [latest];
  const all = (await r.json()) as { run_id: string; output_url?: string }[];
  const older = all.filter((x): x is { run_id: string; output_url: string } => !!x.output_url && x.run_id < latest.run_id)
    .sort((a, b) => (a.run_id < b.run_id ? 1 : -1));
  return [latest, ...older].slice(0, LOOK_BACK);
}

/** The size of a spider's file in each recent run, from the zip directories only (nothing is downloaded). */
async function probe(spider: string): Promise<{ run_id: string; output_url: string; bytes: number; entry?: Entry }[]> {
  // All runs at once: each needs only a few small range requests.
  return await Promise.all((await recentRuns()).map(async (run) => {
    const entry = (await zipEntries(run.output_url)).find((e) => e.name.replace(/^.*\//, '') === `${spider}.geojson`);
    return { ...run, bytes: entry?.comp ?? 0, entry };
  }));
}

/** A spider's stores from the newest run that has any: some weeks a spider fails and its file is empty or missing. */
async function spiderText(spider: string): Promise<{ run: { run_id: string }; text: string; skipped: string[] }> {
  const runs = await probe(spider);
  // An empty feature collection compresses to well under 200 bytes.
  const pick = runs.find((r) => r.entry && r.bytes > 200);
  if (!pick) throw new Error(`${spider}: no stores in the last ${LOOK_BACK} runs; kept the old list`);
  const skipped = runs.slice(0, runs.indexOf(pick)).map((r) => r.run_id);
  return { run: pick, text: await zipRead(pick.output_url, pick.entry!), skipped };
}

async function loadStores(brand: string, spider: string) {
  const { run, text, skipped } = await spiderText(spider);
  const fc = JSON.parse(text) as { features: Feature[] };
  const rows = fc.features
    .filter((f) => f.geometry?.type === 'Point' && (f.properties['addr:country'] ?? 'US') === 'US')
    .map((f) => {
      const p = f.properties;
      const [lng, lat] = f.geometry!.coordinates;
      const zip = (p['addr:postcode'] ?? '').slice(0, 5);
      return {
        id: `${brand}:${p.ref ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`, brand_id: brand, name: p.name ?? p.brand ?? brand,
        street: p['addr:street_address'] ?? [p['addr:housenumber'], p['addr:street']].filter(Boolean).join(' '),
        city: p['addr:city'] ?? '', state: p['addr:state'] ?? '', zip, lat, lng, phone: p.phone ?? '',
        source: 'alltheplaces', source_run: run.run_id,
      };
    })
    .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng) && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180);
  if (rows.length === 0) throw new Error(`${spider}: no US stores in run ${run.run_id}; kept the old list`);
  // Never wipe a chain because one run came back broken: replace only when the new list is a plausible size.
  const { count } = await sb.from('chain_stores').select('id', { count: 'exact', head: true }).eq('brand_id', brand);
  if ((count ?? 0) > 20 && rows.length < (count ?? 0) * 0.6) throw new Error(`${brand}: only ${rows.length} stores vs ${count} before; kept the old list`);
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  for (let i = 0; i < unique.length; i += 1000) {
    const { error } = await sb.from('chain_stores').upsert(unique.slice(i, i + 1000), { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
  const { error } = await sb.from('chain_stores').delete().eq('brand_id', brand).neq('source_run', run.run_id);
  if (error) throw new Error(error.message);
  return { brand, spider, run: run.run_id, stores: unique.length, ...(skipped.length ? { skippedEmptyRuns: skipped } : {}) };
}

Deno.serve(async (req) => {
  const key = req.headers.get('x-loader-key') ?? '';
  const { data: ok } = await sb.rpc('loader_key_ok', { p_key: key });
  if (ok !== true) return json({ error: 'not allowed' }, 403);
  const q = new URL(req.url).searchParams;
  try {
    const job = q.get('job');
    if (job === 'zips') return json(await loadZips());
    if (job === 'list') return json(await listSpiders(q.get('match') ?? '^$'));
    if (job === 'stores') return json(await loadStores(q.get('brand')!, q.get('spider')!));
    if (job === 'probe') return json((await probe(q.get('spider')!)).map(({ run_id, bytes }) => ({ run_id, bytes })));
    return json({ error: 'unknown job' }, 400);
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
