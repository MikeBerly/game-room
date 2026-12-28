// Serves the app on this computer only, with syncing turned off (so tests never touch the family's records).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url).pathname;
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', webp: 'image/webp', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
export async function serve() {
  const s = createServer(async (req, res) => {
    const f = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    if (f === 'firebase-config.js') {
      res.writeHead(200, { 'content-type': TYPES.js });
      return res.end("export const firebaseConfig = null; export const FAMILY_ID = 'family';");
    }
    try {
      if (f.includes('..')) throw 0;
      const body = await readFile(root + f);
      res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
