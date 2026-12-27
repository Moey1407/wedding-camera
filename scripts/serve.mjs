// Light server for the free test host (512 MB).
// `wrangler pages dev` needs ~600 MB (its bundler, file watcher and two runtimes), so the test host ran out of memory.
// This runs the same pre-built Pages Functions bundle (dist/index.js) in one Workers runtime through Miniflare,
// and serves public/ itself with the same rewrites (_redirects) and headers (_headers) Cloudflare Pages applies.
// Data is shared with wrangler's local store, so `wrangler d1 migrations apply --local` still sets it up.
import { Miniflare, Response } from 'miniflare';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PUBLIC = join(ROOT, 'public');
const STATE = join(ROOT, '.wrangler/state/v3');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};

// _headers: only the "/*" block is used by this app, so every response gets those headers.
async function loadHeaders() {
  const text = await readFile(join(PUBLIC, '_headers'), 'utf8');
  const out = {};
  let on = false;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { on = line.trim() === '/*'; continue; }
    if (on) { const i = line.indexOf(':'); out[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  }
  return out;
}

// _redirects: "from to 200" rewrites with :name and * placeholders.
async function loadRewrites() {
  const text = await readFile(join(PUBLIC, '_redirects'), 'utf8');
  return text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const [from, to] = l.split(/\s+/);
    const re = new RegExp('^' + from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:\w+/g, '[^/]+').replace(/\*/g, '.*') + '$');
    return { re, to };
  });
}

const HEADERS = await loadHeaders();
const REWRITES = await loadRewrites();

const TEST = process.env.TEST_MODE === '1';
const SAMPLES = join(ROOT, 'testdata/samples');

// Finds the file Pages would serve: exact file, then name.html, then name/index.html.
async function findFile(path) {
  const clean = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  const base = join(PUBLIC, clean);
  if (!base.startsWith(PUBLIC)) return null;
  for (const p of [base, base + '.html', join(base, 'index.html')]) {
    try { const s = await stat(p); if (s.isFile()) return { p, s }; } catch {}
  }
  return null;
}

async function assets(request) {
  const url = new URL(request.url);
  let path = url.pathname;
  if (path === '/version') return new Response(`${process.env.RENDER_GIT_COMMIT || 'local'} on ${process.env.RENDER_INSTANCE_ID || 'local'}, up ${Math.round(process.uptime())} s\n`, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });   // which copy is answering
  if (path.startsWith('/_headers') || path.startsWith('/_redirects')) path = '/404';
  const sample = TEST && /^\/samples\/(\d\d\.jpg)$/.exec(path);   // sample photos exist on the test site only
  let file = sample ? await stat(join(SAMPLES, sample[1])).then(s => ({ p: join(SAMPLES, sample[1]), s }), () => null) : await findFile(path);
  if (!file) {
    const hit = REWRITES.find((r) => r.re.test(path));
    if (hit) file = await findFile(hit.to);
  }
  if (!file) return new Response('Not found', { status: 404, headers: { ...HEADERS, 'content-type': 'text/plain' } });
  const etag = `"${file.s.size.toString(16)}-${Math.floor(file.s.mtimeMs).toString(16)}"`;
  const headers = { ...HEADERS, 'content-type': TYPES[extname(file.p)] || 'application/octet-stream', etag, 'cache-control': 'public, max-age=0, must-revalidate' };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  if (request.method === 'HEAD') return new Response(null, { headers });
  return new Response(await readFile(file.p), { headers });
}

const mf = new Miniflare({
  host: '0.0.0.0',
  port: Number(process.env.PORT || 7860),
  resourcePersistencePath: STATE,
  resourceTmpPath: join(ROOT, '.wrangler/tmp'),
  enableDevRegistry: false,
  logRequests: false,
  workers: [{
    config: {
      name: 'wedcam',
      compatibilityDate: '2026-12-01',
      compatibilityFlags: [],
      manifest: {
        mainModule: 'index.js',
        modulesRoot: join(ROOT, 'dist'),
        modules: { 'index.js': { type: 'esm', contents: await readFile(join(ROOT, 'dist/index.js'), 'utf8') } },
      },
      env: {
        TEST_MODE: { type: 'text', value: process.env.TEST_MODE || '0' },
        DB: { type: 'd1', id: 'local-only-replace-on-deploy', dev: { remote: false } },
        PHOTOS: { type: 'r2', name: 'wedcam-photos', dev: { remote: false } },
        ASSETS: { type: 'fetcher', handler: assets },
      },
      exports: {},
    },
    dev: { rootPath: ROOT, unsafeRegisterWorker: false },
  }],
});
const url = await mf.ready;
console.log(`Ready on ${url}`);
if (TEST) {
  const { seed } = await import('./seed-test.mjs');
  seed({ port: process.env.PORT || 7860, slug: process.env.EVENT_SLUG, adminKey: process.env.ADMIN_KEY, dir: SAMPLES }).then(console.log, e => console.log(`seed failed: ${e.message}`));
}
// always gone within 5 s of being told to stop, so an old copy can't keep answering after a new one is up
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { console.log(`${sig}: stopping`); setTimeout(() => process.exit(0), 5000).unref(); mf.dispose().finally(() => process.exit(0)); });
