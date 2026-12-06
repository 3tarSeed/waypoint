// Waypoint reference-data loader (Supabase Edge Function).
// - job=zips: loads every US ZIP Code Tabulation Area centre from the Census Bureau Gazetteer (public data).
// - job=list&match=<regex>: lists All the Places spider files whose names match (to find a chain's spider).
// - job=stores&…&match=<brand name>: only features whose brand is exactly that (for collectors covering several chains).
// - job=stores&…&skip=fuel,pharmacy: leaves out places with those amenity tags (a grocery's own gas station).
// - job=brands&spider=<spider file>[&min=]: how a collector file brands its stores (to pick a `match` value).
// - job=probe&spider=<spider file>: how many stores that spider found in each recent run (from the runs' stats).
// - job=stores&brand=<our brand id>&spider=<spider file>[&min=<stores>]: loads that chain's US stores from the newest
//   All the Places run (CC0 data) where the spider found at least `min` stores, looking back up to 6 weekly runs,
//   reading only that one file out of the run's large zip with HTTP range requests.
// - job=osm&brand=<our brand id>&qid=<Wikidata id> (or &brandname=<OSM brand tag>)&min=<stores>: that chain's US stores from OpenStreetMap.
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

/**
 * Streams one zip entry line by line without holding the whole file (All the Places writes one store per line).
 * Used for big collectors such as kroger_us, which are too large to read in one piece.
 */
async function zipLines(url: string, e: Entry, onLine: (line: string) => void): Promise<void> {
  if (e.comp === 0) return;
  const head = await range(url, e.local, e.local + 29);
  const start = e.local + 30 + u16(head, 26) + u16(head, 28);
  const r = await fetch(url, { headers: { Range: `bytes=${start}-${start + e.comp - 1}` } });
  if (r.status !== 206 || !r.body) throw new Error(`range ${r.status} for ${url}`);
  if (e.method !== 8 && e.method !== 0) throw new Error(`zip method ${e.method}`);
  const raw = e.method === 8 ? r.body.pipeThrough(new DecompressionStream('deflate-raw')) : r.body;
  const reader = raw.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, nl)); buf = buf.slice(nl + 1); }
  }
  if (buf) onLine(buf);
}

/** A store from one line of a collector file, or null for the file's opening and closing lines. */
function featureFromLine(line: string): Feature | null {
  const t = line.trim().replace(/,$/, '');
  if (!t.startsWith('{') || !t.includes('"Feature"')) return null;
  try {
    const f = JSON.parse(t) as Feature & { type?: string };
    return f.type === 'Feature' ? f : null;
  } catch {
    return null;
  }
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

type Run = { run_id: string; output_url: string };
const statsUrl = (run_id: string) => `https://alltheplaces-data.openaddresses.io/runs/${run_id}/stats/_results.json`;

/** The newest runs first: the latest, then earlier ones from the history (each with its download). */
async function recentRuns(): Promise<Run[]> {
  const latest = await latestRun();
  const r = await fetch(ATP_HISTORY);
  if (!r.ok) return [latest];
  const all = (await r.json()) as { run_id: string; output_url?: string }[];
  const older = all.filter((x): x is Run => !!x.output_url && x.run_id < latest.run_id)
    .sort((a, b) => (a.run_id < b.run_id ? 1 : -1));
  return [latest, ...older].slice(0, LOOK_BACK);
}

/**
 * How many stores a spider found in each recent run, from each run's small stats file (fast; no zip reading).
 * A spider that broke that week shows few or no features, and errors.
 */
async function probe(spider: string): Promise<(Run & { features: number; errors: number })[]> {
  return await Promise.all((await recentRuns()).map(async (run) => {
    try {
      const r = await fetch(statsUrl(run.run_id));
      const stats = r.ok ? ((await r.json()) as { results: { spider: string; features: number; errors: number }[] }) : { results: [] };
      const mine = stats.results.find((x) => x.spider === spider);
      return { ...run, features: mine?.features ?? 0, errors: mine?.errors ?? 0 };
    } catch {
      return { ...run, features: 0, errors: -1 };
    }
  }));
}

/**
 * A spider's stores from the newest run where it found at least `min` stores: some weeks a spider fails and its
 * file is empty, missing or partial, and a partial list would hide deals from shoppers near the missing stores.
 */
async function spiderFeatures(spider: string, min: number, match?: string): Promise<{ run: Run; features: Feature[]; skipped: string[] }> {
  const runs = await probe(spider);
  const usable = runs.filter((r) => r.features >= Math.max(min, 1));
  if (usable.length === 0) {
    const seen = runs.map((r) => `${r.run_id}: ${r.features}`).join(', ');
    throw new Error(`${spider}: no run in the last ${LOOK_BACK} found ${Math.max(min, 1)}+ stores (${seen}); kept the old list`);
  }
  const needle = match ? JSON.stringify(match) : null;
  // A collector covering several chains can succeed overall while one chain's site failed that week, so when a
  // brand is asked for, keep looking back until a run actually has it.
  for (const pick of match ? usable : usable.slice(0, 1)) {
    const entry = (await zipEntries(pick.output_url)).find((e) => e.name.replace(/^.*\//, '') === `${spider}.geojson`);
    if (!entry) continue;
    const features: Feature[] = [];
    await zipLines(pick.output_url, entry, (line) => {
      if (needle && !line.includes(needle)) return; // cheap skip before parsing other chains' stores
      const f = featureFromLine(line);
      if (f && (!match || f.properties.brand === match)) features.push(f);
    });
    if (features.length === 0 && !match && entry.comp < 5_000_000) {
      // A file not written one store per line: read it whole (only small files reach here).
      features.push(...(JSON.parse(await zipRead(pick.output_url, entry)) as { features: Feature[] }).features);
    }
    if (features.length > 0 || !match) {
      return { run: pick, features, skipped: runs.slice(0, runs.indexOf(pick)).map((r) => r.run_id) };
    }
  }
  throw new Error(`${spider}: no recent run has ${match} stores; kept the old list`);
}

/** What a collector file holds: line count, how its stores are branded, and the start of its first lines. */
async function brandsIn(spider: string, min: number, runId?: string) {
  const runs = await probe(spider);
  const pick = runs.find((r) => (runId ? r.run_id === runId : r.features >= Math.max(min, 1)));
  if (!pick) throw new Error(`${spider}: no run with ${min}+ stores`);
  const entry = (await zipEntries(pick.output_url)).find((e) => e.name.replace(/^.*\//, '') === `${spider}.geojson`);
  if (!entry) throw new Error(`no ${spider}.geojson in run ${pick.run_id}`);
  let lines = 0, parsed = 0;
  const first: string[] = [];
  const brands: Record<string, number> = {};
  await zipLines(pick.output_url, entry, (line) => {
    lines++;
    if (first.length < 3) first.push(line.slice(0, 300));
    const f = featureFromLine(line);
    if (!f) return;
    parsed++;
    const b = f.properties.brand ?? '(none)';
    brands[b] = (brands[b] ?? 0) + 1;
  });
  return { run: pick.run_id, lines, parsed, brands, first };
}

async function loadStores(brand: string, spider: string, min: number, match?: string, skip: string[] = []) {
  const { run, features, skipped } = await spiderFeatures(spider, min, match);
  const rows = features
    .filter((f) => f.geometry?.type === 'Point' && (f.properties['addr:country'] ?? 'US') === 'US')
    // Some collectors also list each store's gas station or pharmacy as its own place (skip=fuel,pharmacy).
    .filter((f) => !skip.includes(f.properties.amenity ?? ''))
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
  if (rows.length === 0) throw new Error(`${spider}${match ? ` (${match})` : ''}: no US stores in run ${run.run_id}; kept the old list`);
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

/**
 * A chain's US stores from OpenStreetMap (© OpenStreetMap contributors, ODbL), found by the chain's Wikidata id.
 * Used for chains All the Places doesn't collect reliably (Harris Teeter, Weis).
 */
async function loadOsm(brand: string, qid: string, brandName: string, min: number) {
  // By Wikidata id when known (most exact), else by the brand tag mappers use.
  if (qid && !/^Q\d+$/.test(qid)) throw new Error('qid must look like Q12345');
  if (!qid && !/^[\w '&.-]{2,40}$/.test(brandName)) throw new Error('give qid=Q… or a plain brandname=');
  const tag = qid ? `["brand:wikidata"="${qid}"]` : `["brand"="${brandName}"]`;
  // A box around the lower 48 states: far cheaper for Overpass than a nationwide area lookup.
  const query = `[out:json][timeout:150];nwr${tag}["shop"](24,-125,50,-66);out center tags;`;
  // Public Overpass servers come and go; try each until one answers.
  const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  const tried: string[] = [];
  type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
  let elements: El[] | null = null, server = '';
  for (const url of servers) {
    const host = new URL(url).host;
    try {
      const res = await fetch(url, {
        method: 'POST', body: new URLSearchParams({ data: query }),
        headers: { 'User-Agent': 'GoodDealAhead-store-loader/1.0 (+https://gooddealahead.com; adam@goudatech.com)', 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      const text = await res.text();
      if (!res.ok) { tried.push(`${host} ${res.status}: ${text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)}`); continue; }
      // A busy server can answer 200 with an XML error page, or JSON whose "remark" says the query timed out.
      let body: { elements?: El[]; remark?: string };
      try { body = JSON.parse(text); } catch { tried.push(`${host} not JSON: ${text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').replace(/^.*?(Error|error)/, '$1').slice(0, 160)}`); continue; }
      if (!Array.isArray(body.elements) || (body.remark && /error|timed out/i.test(body.remark))) { tried.push(`${host} ${body.remark ?? 'no elements'}`.slice(0, 160)); continue; }
      elements = body.elements; server = host; break;
    } catch (e) {
      tried.push(`${host} ${String(e instanceof Error ? e.message : e).slice(0, 60)}`);
    }
  }
  if (!elements) throw new Error(`OpenStreetMap unreachable: ${tried.join('; ')}`);
  const run = `osm-${new Date().toISOString().slice(0, 10)}`;
  const rows = elements.map((e) => {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat ?? NaN, lng = e.lon ?? e.center?.lon ?? NaN;
    return {
      id: `${brand}:osm-${e.type}-${e.id}`, brand_id: brand, name: t.name ?? t.brand ?? brand,
      street: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '),
      city: t['addr:city'] ?? '', state: t['addr:state'] ?? '', zip: (t['addr:postcode'] ?? '').slice(0, 5), lat, lng,
      phone: t.phone ?? t['contact:phone'] ?? '', source: 'openstreetmap', source_run: run,
    };
  }).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
  if (rows.length < Math.max(min, 1)) throw new Error(`${brand}: OpenStreetMap has only ${rows.length} stores (want ${min}+); kept the old list`);
  const { count } = await sb.from('chain_stores').select('id', { count: 'exact', head: true }).eq('brand_id', brand);
  if ((count ?? 0) > 20 && rows.length < (count ?? 0) * 0.6) throw new Error(`${brand}: only ${rows.length} stores vs ${count} before; kept the old list`);
  for (let i = 0; i < rows.length; i += 1000) {
    const { error } = await sb.from('chain_stores').upsert(rows.slice(i, i + 1000), { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
  const { error } = await sb.from('chain_stores').delete().eq('brand_id', brand).neq('source_run', run);
  if (error) throw new Error(error.message);
  return { brand, source: 'openstreetmap', server, stores: rows.length, ...(tried.length ? { tried } : {}) };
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
    if (job === 'stores') return json(await loadStores(q.get('brand')!, q.get('spider')!, Number(q.get('min') ?? 1) || 1, q.get('match') ?? undefined, (q.get('skip') ?? '').split(',').filter(Boolean)));
    if (job === 'brands') return json(await brandsIn(q.get('spider')!, Number(q.get('min') ?? 1) || 1, q.get('run') ?? undefined));
    if (job === 'osm') return json(await loadOsm(q.get('brand')!, q.get('qid') ?? '', q.get('brandname') ?? '', Number(q.get('min') ?? 1) || 1));
    if (job === 'probe') return json((await probe(q.get('spider')!)).map(({ run_id, features, errors }) => ({ run_id, features, errors })));
    return json({ error: 'unknown job' }, 400);
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
