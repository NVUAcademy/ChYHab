'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {gameCatalog,gamePool,buildRound}=require('../js/game-pool.js');
const {vocab}=require('../duel.cjs');
const catalog=gameCatalog(vocab);
const select=(profile,due,known)=>gamePool(catalog,profile,due,known);
const gs=(grade,unit=1,lower=false)=>({track:'gs',grade,unit,lower});

test('both opening units support full rounds without pulling in a later sense or renumbering saved IDs',()=>{
  assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
  const anchors={'gs-7-1-0':'amazing','gs-7-1-9':'do judo','gs-8-1-9':'bracelet','gs-8-2-12':'vast'};
  for(const [id,word] of Object.entries(anchors)) assert.equal(catalog.find(w=>w.id===id).word,word);
  for(const grade of [7,8]) {
    for(let unit=1;unit<=12;unit++) {
      const pool=select(gs(grade,unit));
      assert.ok(pool.length>=20 && pool.some(w=>w.unit===unit));
      assert.ok(pool.every(w=>w.grade===grade && w.unit<=unit));
      const deck=buildRound(pool);
      assert.equal(deck.length,20);
      for(const q of deck) {
        const key=q.mode==='en'?'meaning':'word';
        assert.ok(q.options.every(x=>pool.some(w=>w[key]===x)));
      }
    }
  }
  const mixed=select(gs(8,1,true),['gs-8-2-0','gs-7-1-0'],['gs-8-1-1','gs-8-3-0']);
  assert.equal(mixed[0].word,'amazing');
  assert.equal(mixed[1].word,'knitting kit');
  assert.ok(mixed.every(w=>w.grade===7 || (w.grade===8 && w.unit===1)));
  assert.ok(!mixed.some(w=>w.meaning==='tin nhắn'));
  assert.equal(mixed.find(w=>w.word==='message').meaning,'nhắn tin');
  assert.deepEqual(select(gs(8,13,true)),[]);
  assert.deepEqual(select(gs(8,-1,true)),[]);
});

test('A1 and A2 never auto-enrol new vocabulary and keep the noun sense separate from school units',()=>{
  const a1={track:'cefr',level:'A1'};
  const a2={track:'cefr',level:'A2'};
  assert.deepEqual(select(a2),[]);
  const all=catalog.map(w=>w.id);
  assert.ok(select(a1,[],all).length>=20);
  const pool=select(a2,['curriculum','gs-8-1-11','message'],['invite','book','assignment']);
  assert.deepEqual(pool.map(w=>w.id),['message','book','invite']);
  assert.equal(pool[0].meaning,'tin nhắn');
  assert.ok(select(a2,[],all).every(w=>w.level==='A1'||w.level==='A2'));
});

test('manual review prioritizes the same word in small games and preserves the existing study queue',()=>{
  const appState={gameProfile:gs(8,1,true),srsDue:['curriculum','gs-8-2-0'],
    gameLearned:['gs-7-1-1','gs-8-1-1','gs-8-2-0'],gameReview:['gs-7-1-1','gs-8-2-0']};
  const ctx=vm.createContext({window:{CHYHAB_VOCAB:vocab},appState,location:{search:''},URLSearchParams,
    document:{querySelector:()=>({querySelector:()=>({})})}});
  for(const name of ['game-pool','practice']) vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),ctx);
  const pool=()=>Array.from(vm.runInContext('Practice.pool().map(w=>w.id)',ctx));
  assert.deepEqual(pool().slice(0,2),['gs-7-1-1','gs-8-1-1']);
  assert.ok(!pool().includes('gs-8-2-0'));
  appState.gameProfile={track:'cefr',level:'A2'};
  assert.deepEqual(pool(),[]);
  vm.runInContext("Practice.remember('book')",ctx);
  assert.deepEqual(pool(),['book']);
  assert.deepEqual(appState.srsDue,['curriculum','gs-8-2-0']);
});
