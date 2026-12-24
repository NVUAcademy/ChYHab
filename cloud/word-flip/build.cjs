'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../..');
const out=path.join(__dirname,'.site');
const {vocab}=require('../../duel.cjs');
const {gameCatalog}=require('../../js/game-pool.js');
const files=new Map();
for(const name of ['index.html','demo.css','demo.js','_headers']) {
  files.set(name,fs.readFileSync(path.join(__dirname,name)));
}
files.set('sprout.svg',fs.readFileSync(path.join(__dirname,'../chybuddy/sprout.svg')));
for(const name of ['js/game-pool.js','js/practice.js','js/word-flip.js','css/practice.css','css/game-font.css',
  'js/game-rewards.js','js/flip-rules.js','js/flip-online.js','js/word-flip-game.js','css/word-flip.css']) {
  files.set(path.basename(name),fs.readFileSync(path.join(root,name)));
}
for(const name of ['assets/word-flip-cast.webp','assets/word-flip-garden.webp','assets/nunito-OFL.txt',
  'assets/nunito-latin-wght-normal.woff2','assets/nunito-vietnamese-wght-normal.woff2']) {
  files.set(name,fs.readFileSync(path.join(root,name)));
}
files.set('words.js','window.CHYHAB_VOCAB='+JSON.stringify(vocab)+';');
fs.mkdirSync(path.join(out,'assets'),{recursive:true});
for(const entry of fs.readdirSync(out,{withFileTypes:true,recursive:true})) {
  const name=path.relative(out,path.join(entry.parentPath,entry.name)).split(path.sep).join('/');
  if(entry.isDirectory() && name==='assets') continue;
  if(!entry.isFile()||!files.has(name)) throw Error('Unexpected file in public directory');
}
for(const [name,data] of files) fs.writeFileSync(path.join(out,name),data);
const generated=path.join(__dirname,'.generated');
fs.mkdirSync(generated,{recursive:true});
fs.writeFileSync(path.join(generated,'ids.json'),JSON.stringify(gameCatalog(vocab).map(w=>w.id)));
