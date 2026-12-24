'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {vocab,shop:all}=require('../../duel.cjs');
const shop=all.filter(x=>x.category==='mascot'||x.id==='water_drop');
const out=path.join(__dirname,'.site');
const root=path.join(__dirname,'../..');
const files=new Map();
const dirs=new Set();
function add(name,file) {
  files.set(name,fs.readFileSync(file));
  for(let parent=path.posix.dirname(name);parent!=='.';parent=path.posix.dirname(parent)) dirs.add(parent);
}

// Ship only fixed public assets, the game catalog and the three supported products.
// No student profiles, account files, tutor connector, screenshots or developer tools.
for(const name of ['index.html','play.css','play.js','_headers']) add(name,path.join(__dirname,name));
add('sprout.svg',path.join(__dirname,'../chybuddy/sprout.svg'));
for(const name of [
  'js/arcade.js','js/game-pool.js','js/practice.js','js/game-rewards.js','js/wallet.js',
  'js/flip-rules.js','js/flip-online.js','js/word-flip-game.js','js/word-flip.js',
  'js/buddy-feedback.js','js/buddy.js',
  'css/arcade.css','css/meteor.css','css/buddy.css','css/word-flip.css','css/game-font.css',
  'css/practice.css','css/wallet.css',
  'assets/word-flip-cast.webp','assets/word-flip-garden.webp','assets/world.webp','assets/cast.webp',
  'assets/meteor-expressions.webp','assets/nunito-OFL.txt','assets/nunito-latin-wght-normal.woff2',
  'assets/nunito-vietnamese-wght-normal.woff2','assets/mascots/chy_waving.png',
  'assets/mascots/pear_friend.webp','assets/mascots/orange_friend.webp'
]) add(name,path.join(root,name));
files.set('words.js',`window.CHYHAB_VOCAB=${JSON.stringify(vocab)};\nwindow.CHYHAB_SHOP_ITEMS=${JSON.stringify(shop)};\n`);
fs.mkdirSync(out,{recursive:true});
if(fs.lstatSync(out).isSymbolicLink()) throw Error('Invalid public directory');
for(const entry of fs.readdirSync(out,{withFileTypes:true,recursive:true})) {
  const name=path.relative(out,path.join(entry.parentPath,entry.name)).split(path.sep).join('/');
  if(entry.isDirectory() && dirs.has(name)) continue;
  if(!entry.isFile()||!files.has(name)) throw Error('Unexpected file in public directory');
}
for(const dir of dirs) fs.mkdirSync(path.join(out,dir),{recursive:true});
for(const [name,data] of files) fs.writeFileSync(path.join(out,name),data);
const generated=path.join(__dirname,'.generated');
fs.mkdirSync(generated,{recursive:true});
fs.writeFileSync(path.join(generated,'catalog.json'),JSON.stringify({vocab,shop}));
