import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { MemoryListingRepo } from '../shared/listings/memoryRepo';
import { NotOwnerError } from '../shared/listings/repo';

/**
 * Walkthrough-only backend: the in-memory listing repo behind HTTP, plus the built portal.
 * Not for real businesses (no real sign-in; listings vanish when it stops). Supabase replaces it.
 */
const PORTAL_DIST = join(__dirname, '..', 'portal', 'dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  });
}

export function startDemoServer(port: number): Promise<Server & { close(): Promise<void> }> {
  const repo = new MemoryListingRepo();

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'content-type, x-owner');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    const url = new URL(req.url ?? '/', 'http://x');
    const owner = String(req.headers['x-owner'] ?? '');
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    };
    try {
      const m = url.pathname.match(/^\/listings\/([^/]+)(?:\/(publish|pause|resume))?$/);
      if (req.method === 'GET' && url.pathname === '/live') return send(200, await repo.liveListings());
      if (req.method === 'GET' && url.pathname === '/mine') return send(200, await repo.listMine(owner));
      if (req.method === 'POST' && url.pathname === '/listings') return send(200, await repo.create(owner, (await readBody(req)) as never));
      if (req.method === 'POST' && m && !m[2]) return send(200, await repo.update(owner, m[1], (await readBody(req)) as never));
      if (req.method === 'POST' && m && m[2]) return send(200, await repo[m[2] as 'publish' | 'pause' | 'resume'](owner, m[1]));
      if (req.method === 'GET') {
        // Serve like Netlify does in production: a folder's index.html (/privacy, /terms), and any other page
        // address without a file extension (/delete-account) gets the portal app, which picks the page itself.
        const rel = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[/\\])+/, '');
        const asked = join(PORTAL_DIST, rel);
        const candidates = [asked, join(asked, 'index.html'), ...(extname(rel) ? [] : [join(PORTAL_DIST, 'index.html')])];
        const file = candidates.find((f) => f.startsWith(PORTAL_DIST) && existsSync(f) && statSync(f).isFile());
        if (file) {
          res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
          createReadStream(file).pipe(res);
          return;
        }
      }
      send(404, { error: 'not found' });
    } catch (e) {
      if (e instanceof NotOwnerError) return send(403, { error: e.message });
      send(400, { error: String(e) });
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      const s = server as Server & { close(): Promise<void> };
      const raw = server.close.bind(server);
      s.close = () => new Promise<void>((r) => raw(() => r())) as never;
      resolve(s);
    });
  });
}
