/*
 * Static server for a built dist/ that sends the production headers from
 * vercel.json (CSP included), so tests see what visitors see.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf' };

/** serve(root, { api: true }) also runs the Vercel functions in api/ (for local end-to-end runs). */
export async function serve(root = path.join(here, '../../dist'), { api = false } = {}) {
  const vc = JSON.parse(fs.readFileSync(path.join(here, '../../vercel.json'), 'utf8'));
  const headers = Object.fromEntries(vc.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));
  // Local http: drop the https-only upgrade and let a local Convex (if any) connect.
  headers['Content-Security-Policy'] = headers['Content-Security-Policy']
    .replace('connect-src', 'connect-src http://127.0.0.1:3210 ws://127.0.0.1:3210')
    .replace('; upgrade-insecure-requests', '');
  delete headers['Strict-Transport-Security'];
  const server = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u.startsWith('/api/')) {
      const name = u.slice(5).replace(/[^a-z-]/g, '');
      if (!api || !fs.existsSync(path.join(here, '../../api', `${name}.js`))) { s.writeHead(404); return s.end(); }
      return import(`../../api/${name}.js`).then(({ default: fn }) => fn(q, s)).catch(() => { s.statusCode = 500; s.end(); });
    }
    let f = path.join(root, u);
    if (!f.startsWith(root)) { s.writeHead(403); return s.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) f = path.join(root, 'app.html');
    const type = TYPES[path.extname(f)] || 'application/octet-stream';
    // Compress text like Vercel does, so sizes and timings match production.
    if (/text|javascript|json|svg|xml/.test(type) && /gzip/.test(q.headers['accept-encoding'] || '')) {
      s.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
      return fs.createReadStream(f).pipe(zlib.createGzip()).pipe(s);
    }
    s.writeHead(200, { ...headers, 'Content-Type': type });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
