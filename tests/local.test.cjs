const test=require('node:test');
const assert=require('node:assert/strict');
const {duel}=require('../local.cjs');
const {gameCatalog,gamePool}=require('../js/game-pool');

test('all 24 school units have words and respect progress',()=>{
  const bank=gameCatalog([]).filter(w=>w.grade);
  assert.equal(new Set(bank.map(w=>w.id)).size,bank.length);
  for(const grade of [7,8]) for(let unit=1;unit<=12;unit++) {
    const words=gamePool(bank,{track:'gs',grade,unit});
    assert.ok(words.some(w=>w.unit===unit));
    assert.ok(words.every(w=>w.grade===grade&&w.unit<=unit&&w.meaning&&w.word===w.word.trim()));
  }
});

test('duel rejects empty intersections, stale answers, third player and wrong token',()=>{
  const a=duel({action:'create',ids:['advice','school']});
  const join={action:'join',code:a.code};
  assert.throws(()=>duel({...join,ids:['project']}));
  const b=duel({...join,ids:['school','friend']});
  assert.throws(()=>duel({...join,ids:['school']}));
  assert.throws(()=>duel({...a,action:'start',token:'other'}));
  const {deck}=duel({...b,action:'start'});
  assert.equal(deck.length,1);
  assert.equal(deck[0].prompt,'s_____');
  assert.equal(deck[0].answer,undefined);
  assert.deepEqual(deck,duel({...a,action:'start'}).deck);
  const attempt={...a,action:'answer',index:0,answer:'chool'};
  assert.equal(duel(attempt).score,1);
  assert.throws(()=>duel(attempt));
  assert.equal(duel({...b,action:'answer',index:0,answer:'wrong'}).finished,true);
  assert.equal(duel({...a,action:'status'}).rival,0);
});
test('a player cannot continue after three misses and leaving closes the room',()=>{
  const ids=['advice','school','project','music'];
  const a=duel({action:'create',ids});
  const b=duel({action:'join',code:a.code,ids});
  for(let index=0;index<3;index++) duel({...a,action:'answer',index,answer:'wrong'});
  assert.throws(()=>duel({...a,action:'answer',index:3,answer:'wrong'}));
  duel({...b,action:'leave'});
  assert.ok(duel({...a,action:'status'}).closed);
});
