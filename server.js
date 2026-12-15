// Local server for the site. Behaves like the Vercel setup: clean URLs, /api/*,
// headers from vercel.json and 404.html. No packages needed (Node 18+).
//   npm start  ->  http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

// Load .env.local then .env. Must run before api/*.js is loaded.
for (const file of ['.env.local', '.env']) {
  let text = '';
  try { text = fs.readFileSync(path.join(ROOT, file), 'utf8'); } catch (e) { continue; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};
// Project files that visitors must not be able to download
const PRIVATE = new Set(['server.js', 'update-avatars.js', 'package.json', 'package-lock.json', 'vercel.json']);

let config = {};
try { config = require('./vercel.json'); } catch (e) {}
const rules = (config.headers || []).map(r => ({ re: new RegExp('^' + r.source + '$'), headers: r.headers }));

const isFile = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };

function sendFile(req, res, file, status) {
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

function notFound(req, res) {
  const page = path.join(ROOT, '404.html');
  if (isFile(page)) return sendFile(req, res, page, 404);
  res.writeHead(404).end('Not found');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > 100 * 1024) return reject(new Error('too large'));
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleApi(req, res, name) {
  const file = path.join(ROOT, 'api', name + '.js');
  if (!/^[\w-]+$/.test(name) || !isFile(file)) return notFound(req, res);

  // The helpers Vercel adds to the response
  res.status = code => { res.statusCode = code; return res; };
  res.json = data => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
    return res;
  };

  try {
    const raw = await readBody(req);
    req.body = raw;
    if ((req.headers['content-type'] || '').includes('application/json')) {
      try { req.body = JSON.parse(raw); } catch (e) {}
    }
    if (!req.headers['x-forwarded-for']) req.headers['x-forwarded-for'] = req.socket.remoteAddress;
    await require(file)(req, res);
  } catch (e) {
    console.error('/api/' + name + ':', e.message);
    if (!res.headersSent) res.status(500).json({ ok: false, error: 'Server error' });
    else res.end();
  }
}

const server = http.createServer((req, res) => {
  let pathname, search;
  try {
    const url = new URL('http://localhost' + req.url);
    pathname = decodeURIComponent(url.pathname);
    search = url.search;
  } catch (e) {
    return res.writeHead(400).end('Bad request');
  }
  if (/[\0\\]/.test(pathname)) return res.writeHead(400).end('Bad request');

  for (const r of rules) {
    if (r.re.test(pathname)) r.headers.forEach(h => res.setHeader(h.key, h.value));
  }

  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname.slice(5));

  // Clean URLs: /about.html -> /about, /index -> /, /about/ -> /about
  let clean = pathname.replace(/\/{2,}/g, '/').replace(/\.html$/, '').replace(/\/index$/, '/');
  if (clean.length > 1) clean = clean.replace(/\/$/, '');
  clean = clean || '/';
  if (clean !== pathname) return res.writeHead(308, { Location: encodeURI(clean) + search }).end();

  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end('Method not allowed');

  const parts = pathname.split('/').filter(Boolean);
  if (parts.some(p => p.startsWith('.')) || parts[0] === 'api' || parts[0] === 'node_modules' ||
      (parts.length === 1 && PRIVATE.has(parts[0].toLowerCase()))) return notFound(req, res);

  let file = path.join(ROOT, ...(parts.length ? parts : ['index']));
  if (!path.extname(file)) file += '.html';
  if (!TYPES[path.extname(file).toLowerCase()] || !isFile(file)) return notFound(req, res);
  sendFile(req, res, file, 200);
});

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE'
    ? 'Port ' + PORT + ' is already in use. Close the other app, or set PORT=3001 in a .env file.'
    : e.message);
  process.exit(1);
});

// Download the team pictures on start and every 30 minutes
async function refreshAvatars() {
  try {
    const results = await require('./update-avatars').run();
    const failed = results.filter(r => r.status === 'failed');
    console.log('Team pictures: ' + (results.length - failed.length) + ' updated, ' + failed.length + ' failed' +
      (failed.length ? ' (' + failed[0].detail + ')' : ''));
  } catch (e) {
    console.log('Team pictures not updated:', e.message);
  }
}

server.listen(PORT, () => {
  console.log('Site running at http://localhost:' + PORT + '  (Ctrl+C to stop)');
  refreshAvatars();
  setInterval(refreshAvatars, 30 * 60 * 1000).unref();
});
