import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/engine.mjs', ['engine.mjs', 'text/javascript']],
  ['/catalog.json', ['catalog.json', 'application/json']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']],
]);
const port = Number(process.env.PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');

createServer(async (req, res) => {
  const selected = files.get(req.url?.split('?')[0]);
  if (req.method !== 'GET' || !selected) {
    res.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(`../docs/${selected[0]}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': `${selected[1]}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff' }).end(body);
  } catch {
    res.writeHead(503).end('Demo assets are not available.');
  }
}).listen(port, '127.0.0.1', () => console.log(`Builder demo: http://127.0.0.1:${port}/`));
