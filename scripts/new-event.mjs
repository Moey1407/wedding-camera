// Make a new wedding and print the couple's secret link. Usage:
//   node scripts/new-event.mjs <slug> "<Name A>" "<Name B>" "<Monogram>" "<develop at, ISO with offset>" [--remote]
import { execFileSync } from 'node:child_process';
import { webcrypto as crypto } from 'node:crypto';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [slug, a, b, mono, developAt, flag] = process.argv.slice(2);
if (!slug || !a || !b || !mono || !developAt) { console.error('usage: node scripts/new-event.mjs slug "Name A" "Name B" "N&M" 2027-03-14T09:00:00+02:00'); process.exit(1); }
if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug)) { console.error('slug: lowercase letters, digits and dashes'); process.exit(1); }
if (Number.isNaN(Date.parse(developAt))) { console.error('develop time must be ISO, e.g. 2027-03-14T09:00:00+02:00'); process.exit(1); }

// ADMIN_KEY lets a host keep the same couple link across restarts; otherwise make a new random one.
const key = process.env.ADMIN_KEY || Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))).toString('hex');
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const sql = `INSERT INTO events (id, name_a, name_b, monogram, develop_at, admin_hash) VALUES (${[slug, a, b, mono, developAt, hash].map(q).join(', ')});`;
const file = join(mkdtempSync(join(tmpdir(), 'wedcam-')), 'event.sql');
writeFileSync(file, sql);
execFileSync('npx', ['wrangler', 'd1', 'execute', 'wedcam', flag === '--remote' ? '--remote' : '--local', '--file', file], { stdio: 'inherit' });
console.log(`\nGuests: /e/${slug}\nCouple (keep secret): /e/${slug}/couple#${key}`);
