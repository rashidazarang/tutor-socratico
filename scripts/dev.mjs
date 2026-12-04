import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import tutor from '../api/tutor.js';
const base = fileURLToPath(new URL('../public', import.meta.url));
const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
const port = Number(process.env.PORT || 4177);
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.ico':'image/x-icon' };
const server = http.createServer(async (req, res) => {
  for (const {key,value} of config.headers[0].headers) res.setHeader(key,value);
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/api/tutor') {
      await tutor(req,res);
      return;
    }
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    const file = resolve(base, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(base + sep) || !(await stat(file)).isFile()) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.end(req.method === 'HEAD' ? undefined : await readFile(file));
  } catch { if (!res.headersSent) res.statusCode=404; res.end(); }
});
server.listen(port, '127.0.0.1', () => console.log('Tutor socrático en http://127.0.0.1:' + server.address().port));
