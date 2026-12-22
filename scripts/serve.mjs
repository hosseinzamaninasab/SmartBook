import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, sep, extname} from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.SMARTBOOK_PORT || 8765);
const base = process.env.SMARTBOOK_BASE || '/SmartBook/';
if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(base)) throw new Error('Invalid SMARTBOOK_BASE');
const mime = {'.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html; charset=utf-8',
  '.css':'text/css', '.webmanifest':'application/manifest+json', '.png':'image/png', '.ttf':'font/ttf',
  '.wasm':'application/wasm', '.gz':'application/gzip'};

let ai;
if (process.env.BW_PROVIDER) {
  const {DatabaseSync} = await import('node:sqlite');
  const {aiService} = await import('../server/ai.mjs');
  ai = aiService(process.env,'http://127.0.0.1:'+port,new DatabaseSync('usage.sqlite'));
}
const server = createServer(async (req,res) => {
  const host = req.headers.host;
  if (!['127.0.0.1:', 'localhost:'].some(prefix => host === prefix + server.address().port)) {
    res.writeHead(403).end();
    return;
  }
  if (ai) {
    if (host !== '127.0.0.1:'+port) return res.writeHead(403).end();
    if (!ai.authorized(req.headers.authorization)) return res.writeHead(401,{
      'WWW-Authenticate':'Basic realm="Private Book Worm"', 'Cache-Control':'no-store'}).end();
    if(req.url===base+'api/translate') return ai.handle(req,res);
  }
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/' && base !== '/') { res.writeHead(302,{Location:base}).end(); return; }
    if (!path.startsWith(base)) throw new Error('Not found');
    const suffix = decodeURIComponent(path.slice(base.length)) || 'index.html';
    const target = resolve(dist, suffix);
    if (!target.startsWith(resolve(dist)+sep)) throw new Error('Not found');
    const info = await stat(target);
    if (!info.isFile()) throw new Error('Not found');
    if (ai && suffix==='index.html') {
      const html=(await readFile(target,'utf8')).replace('</head>', '<meta name="private-ai" content="'+ai.provider+'"></head>');
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html);
    }
    res.writeHead(200, {'Content-Type': mime[extname(target)] || 'application/octet-stream',
      'Content-Length': info.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options':'nosniff'});
    if (req.method === 'HEAD') res.end();
    else createReadStream(target).pipe(res);
  } catch { res.writeHead(404).end(); }
});
server.listen(port,'127.0.0.1',() => console.log('SmartBook at http://127.0.0.1:'+server.address().port+base));
