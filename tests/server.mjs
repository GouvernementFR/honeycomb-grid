// Serveur statique minimal pour les tests navigateur, sans dépendance.
// Certaines pages reçoivent une politique de sécurité de contenu (CSP) en en-tête HTTP, comme en production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const ALLOWED = ['dist', 'docs', join('tests', 'fixtures'), join('tests', 'react')];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png',
};
const CSP = {
  '/tests/fixtures/csp-nonce.html': "default-src 'self'; script-src 'self' 'nonce-test123'; style-src 'self' 'nonce-test123'",
  '/tests/fixtures/csp-external.html': "default-src 'self'; script-src 'self' 'nonce-test123'; style-src 'self'",
  '/tests/fixtures/trusted-types.html': "require-trusted-types-for 'script'; trusted-types 'none'",
  // react-dsfr injecte des styles en ligne et déclare ses propres politiques Trusted Types
  '/tests/react/index.html': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; require-trusted-types-for 'script'; trusted-types react-dsfr react-dsfr-asap",
};

createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (!ALLOWED.some((dir) => file.startsWith(join(ROOT, dir) + sep))) { res.writeHead(404).end(); return; }
  try {
    const body = await readFile(file);
    const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' };
    if (CSP[path]) headers['content-security-policy'] = CSP[path];
    res.writeHead(200, headers).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`));
