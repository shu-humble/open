const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const inline = source => source.replace(/<\/script/gi, '<\\/script');
const page = read('music/page.html')
  .replace('/* MUSIC_CORE */', () => inline(read('music/core.js')))
  .replace('/* MUSIC_APP */', () => inline(read('music/app.js')));
fs.writeFileSync(path.join(root, 'MusicTheory.html'), page, 'utf8');
console.log('Built standalone MusicTheory.html (' + Buffer.byteLength(page) + ' bytes)');
