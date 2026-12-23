import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PORT = Number(process.env.PORT || 8088);
const ROOT = import.meta.dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  const names = Object.keys(nets).sort((a, b) => {
    const score = (n) => (n === 'en0' ? 0 : n === 'en1' ? 1 : n.startsWith('en') ? 2 : 3);
    return score(a) - score(b);
  });
  for (const name of names) {
    for (const iface of nets[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('198.18.')) {
        urls.push(`http://${iface.address}:${port}`);
      }
    }
  }
  return urls;
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (reqUrl.pathname === '/api/network-info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        port: PORT,
        localUrl: `http://localhost:${PORT}`,
        lanUrls: getLanUrls(PORT),
      })
    );
    return;
  }

  let relPath = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(ROOT, relPath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const lans = getLanUrls(PORT);
  console.log(`Server listening on http://localhost:${PORT}`);
  if (lans.length > 0) {
    console.log(`LAN mobile URL: ${lans[0]}`);
  }
});
