import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const W='/Users/petrstastny/Documents/Projekty/hry/postcard-trail/.worktrees/dv2',S='/private/tmp/claude-501/s/589985524449/scratchpad/r3';
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const [b,p]=u.startsWith('/_s/')?[S,u.slice(4)]:[W,u];
const f=path.join(b,p);if(!f.startsWith(b)){r.writeHead(403).end();return}
fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'}).end(d)})}).listen(43541,'127.0.0.1');
