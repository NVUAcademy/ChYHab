const test = require('node:test');
const assert = require('node:assert/strict');
const {gameCatalog,gamePool,buildRound} = require('../js/game-pool');
const catalog = gameCatalog([{word:'book',id:'book',level:'A1',meaning:'sách'},
  {word:'book',id:'verb',level:'B2',meaning:'đặt trước'}]);
const profile = {track:'gs',grade:8,unit:1,lower:true};
test('GS filters senses before sampling or picking distractors',()=>{
  const pool=gamePool(catalog,profile,['gs-8-2-0','gs-7-1-0']);
  assert.equal(pool[0].grade,7);
  assert.ok(pool.some(w=>w.grade===8));
  assert.ok(pool.every(w=>w.grade===7||w.grade===8&&w.unit===1));
  assert.ok(gamePool(catalog,{...profile,lower:false}).every(w=>w.grade===8));
  assert.ok(gamePool(catalog,{...profile,unit:2}).some(w=>w.unit===2));
  const round=buildRound(pool);
  for(const [mode,n] of Object.entries({gap:14,en:3,vi:3}))
    assert.equal(round.filter(q=>q.mode===mode).length,n);
  assert.ok(round.every(q=>(q.mode==='gap'?q.prompt.includes('_')&&q.answer===q.entry.word:q.options.includes(q.answer))&&!q.options.includes('gia súc')));
});
test('A2 includes A1 and learned A2 only, even when B2 sense is due',()=>{
  const pool=gamePool(catalog,{track:'cefr',level:'A2'},['book','verb'],['advice']);
  assert.deepEqual(pool.map(w=>w.id),['book','advice']);
  assert.equal(buildRound(pool).length,2);
  assert.deepEqual(gamePool(catalog,{}),[]);
});
