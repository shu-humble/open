// Local UI preview only; no API or production data access.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
  if(name==='favicon.ico'){res.writeHead(204);return res.end();}
  if(!['MusicTheory.html','Schedule.html'].includes(name)){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');
  res.end(fs.readFileSync(path.join(root,name)));
}).listen(8092,'127.0.0.1',()=>console.log('Music practice preview: http://127.0.0.1:8092/MusicTheory.html'));
