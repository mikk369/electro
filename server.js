/**
 * Production server for Electro (for pm2 on zone.ee or any Node host).
 *
 *   npx expo export -p web           # builds dist/
 *   PORT=3456 node server.js         # or: pm2 start ecosystem.config.js
 *
 * Serves static files from dist/client and pages + /api routes from dist/server.
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/http');

const PORT = Number(process.env.PORT) || 3456;
const HOST = process.env.HOST || '0.0.0.0';
const CLIENT_DIR = path.join(__dirname, 'dist', 'client');
const SERVER_DIR = path.join(__dirname, 'dist', 'server');

if (!fs.existsSync(SERVER_DIR)) {
  console.error('dist/server is missing. Run "npx expo export -p web" first.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const expoHandler = createRequestHandler({ build: SERVER_DIR, environment: 'production' });

/** Serve a file from dist/client if it exists. Returns true when handled. */
function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return false;
  }
  const file = path.join(CLIENT_DIR, pathname);
  if (!file.startsWith(CLIENT_DIR + path.sep)) return false; // block ../ tricks
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;

  const headers = {
    'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'content-length': stat.size,
    // Hashed bundles never change; the service worker must always be fresh.
    'cache-control': pathname.startsWith('/_expo/static/')
      ? 'public, max-age=31536000, immutable'
      : pathname === '/sw.js'
        ? 'no-cache'
        : 'public, max-age=3600',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(file).pipe(res);
  return true;
}

const server = http.createServer((req, res) => {
  if (serveStatic(req, res)) return;
  expoHandler(req, res, (err) => {
    if (err) console.error(err);
    if (!res.headersSent) res.writeHead(err ? 500 : 404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(err ? 'Internal Server Error' : 'Not Found');
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Electro running on http://${HOST}:${PORT}`);
});
