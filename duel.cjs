'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomInt}=require('node:crypto');
const {makeGame,validRequestId}=require('./match.cjs');
const data={};
require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'js/data.js'),'utf8'),{window:data});
const vocab=data.CHYHAB_VOCAB.map(({id,word,meaning,level})=>({id,word,meaning,level}));
const shop=data.CHYHAB_SHOP_ITEMS.map(({id,category,name,price,img,emoji})=>({id,category,name,price,img,emoji}));
const game=makeGame(vocab);
const rooms=new Map();
function duel(body,now=Date.now()) {
  let {action,code}=body;
  if(action==='create') {
    if(validRequestId(body.joinId)) {
      for(const [existing,room] of rooms) {
        if(room.createId===body.joinId && !room.closed) return {code:existing,token:room.players[0].token};
      }
    }
    if(rooms.size>=256) throw Error('Room limit');
    do {code=String(randomInt(100000,1000000));} while(rooms.has(code));
    const room=game.create(body.ids,now);
    if(validRequestId(body.joinId)) room.createId=body.joinId;
    rooms.set(code,room);
    return {code,token:room.players[0].token};
  }
  const room=rooms.get(code);
  if(action==='join') return {code,token:game.join(room,body,now)};
  return game.act(room,body,now);
}
setInterval(()=>{
  for(const [code,r] of rooms) if(r.players.every(p=>Date.now()-p.seen>120000)) rooms.delete(code);
},30000).unref();
module.exports={duel,vocab,shop};
