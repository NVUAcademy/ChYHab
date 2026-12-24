const test=require('node:test');
const assert=require('node:assert/strict');
const {makeServer}=require('../online.cjs');
const {duel}=require('../duel.cjs');
const {randomUUID}=require('node:crypto');

test('public server exposes Meteor only and checks the invitation and origin',async t=>{
  const key=randomUUID();
  const origin='https://game.example';
  const server=makeServer(key,origin);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  for(const route of ['/coach','/js/data.js','/js/app.js','/js/buddy.js','/local.cjs','/.git/config']) {
    assert.equal((await fetch(base+route)).status,404);
  }
  const post=(route,source,token)=>fetch(base+route,{
    method:'POST',headers:{origin:source,authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({action:'create',ids:['book']})
  });
  assert.equal((await post('/coach',origin,key)).status,404);
  assert.equal((await post('/duel',origin,'missing')).status,403);
  assert.equal((await post('/duel','https://other.example',key)).status,403);
  assert.equal((await post('/duel',origin,key)).status,200);
});

test('retry after lost response does not change score; both players see tie',()=>{
  const ids=['book','school'];
  const a=duel({action:'create',ids});
  const b=duel({action:'join',ids,code:a.code});
  for(const player of [a,b]) {
    const {deck}=duel({...player,action:'start'});
    assert.ok(deck.every(q=>!q.answer&&!q.entry.word));
    for(const [index,answer] of ['book','school'].entries()) {
      const request={...player,index,answer,attempt:randomUUID(),action:'answer'};
      const state=duel(request);
      assert.equal(state.score,index+1);
      assert.deepEqual(duel(request),state);
    }
  }
  for(const player of [a,b]) {
    const state=duel({...player,action:'status'});
    assert.ok(state.finished);
    assert.equal(state.score,state.rival);
  }
});

test('idle rooms expire, active matches cannot resume after timeout',()=>{
  const ids=['book'];
  const a=duel({action:'create',ids},1000);
  const b=duel({action:'join',ids,code:a.code},1100);
  assert.equal(duel({...b,action:'status'},62500).closed,true);
  assert.equal(duel({...a,action:'status'},62600).closed,true);
});
