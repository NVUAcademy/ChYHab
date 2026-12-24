'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {service,handle}=require('../wallet/service.cjs');
const {openStore}=require('../wallet/node-store.cjs');
const {vocab,shop}=require('../duel.cjs');
const {gameCatalog,gamePool}=require('../js/game-pool.js');
const ids=gamePool(gameCatalog(vocab),{track:'gs',grade:8,unit:1,lower:true}).map(w=>w.id);
const uuid=()=>crypto.randomUUID();
function world(t,file=':memory:') {
  const w={now:Date.now(),origin:'https://example.test'};
  function open() {
    w.store=openStore(file);
    w.api=service(w.store,vocab,shop);
  }
  open();
  w.reopen=()=>{w.store.close();open();};
  t.after(()=>w.store.close());
  w.peer=()=>{
    const p={};
    p.call=async (path,action,body={},status=200)=>{
      const req=new Request(w.origin+path,{method:'POST',headers:{
        'Content-Type':'application/json',Origin:w.origin,Cookie:p.cookie||''},
      body:JSON.stringify({owner:p.id,action,...body})});
      const res=await handle(req,input=>w.api.execute(input,w.now));
      const data=await res.json();
      if(Array.isArray(status)) assert.ok(status.includes(res.status));
      else assert.equal(res.status,status,action+' '+(data.error||''));
      const cookie=res.headers.get('set-cookie');
      if(cookie) {
        assert.match(cookie,/^__Host-chyhab=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/);
        p.cookie=cookie.split(';')[0];
        p.id=data.wallet?.id;
      }
      return data;
    };
    p.account=(...args)=>p.call('/api/wallet',...args);
    p.play=(...args)=>p.call('/api/play',...args);
    p.create=async(kind,more={})=>p.play('create',{kind,ids,joinId:uuid(),...more});
    p.balance=async()=>(await p.account('me')).wallet.balance;
    return p;
  };
  w.user=async()=>{
    const p=w.peer();
    const data=await p.account('register',{balance:200000});
    assert.equal(data.wallet.balance,0);
    p.backup=data.backup;
    return p;
  };
  return w;
}
const ticket=(kind,{code,token})=>({kind,code,token});
const pairs=deck=>deck.map((card,i)=>[i,deck.indexOf(card^1)]).filter(([a,b])=>a<b);
async function moveAll(p,state,kind) {
  const auth=ticket(kind,state);
  for(const [a,b] of pairs(state.board.deck)) {
    state=await p.play('pair',{...auth,round:state.board.spec.round,game:state.game,a,b});
  }
  return state;
}

test('private sessions use single-use pairing, revocation and independent balances after restart',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'chyhab-qa-'));
  const file=join(dir,'wallet.sqlite');
  const w=world(t,file);
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=await w.user(),b=w.peer(),c=w.peer();
  const {code}=await a.account('pair');
  assert.equal((await b.account('login',{key:code})).wallet.id,a.id);
  await c.account('login',{key:code},401);
  const expired=(await a.account('pair')).code;
  w.now+=300001;
  await c.account('login',{key:expired},401);
  const raw=JSON.stringify(w.store.all('SELECT * FROM sessions').concat(w.store.all('SELECT * FROM accounts')));
  assert.ok(!raw.includes(a.backup)&&!raw.includes(a.cookie.split('=')[1]));
  const activity=await a.create('quick');
  const finish={...ticket('quick',activity),pairs:pairs(activity.deck),amount:1e6};
  const results=await Promise.all([a.play('finish',finish),b.play('finish',finish)]);
  assert.equal(results[0].receipt.seq,results[1].receipt.seq);
  assert.equal(await b.balance(),20);
  w.reopen();
  assert.equal(await a.balance(),20);
  assert.equal((await b.account('me')).history.length,1);
  const replacement=await a.account('rotate');
  assert.equal((await b.account('me')).wallet,null);
  await c.account('login',{key:a.backup},401);
  await c.account('login',{key:replacement.backup});
  assert.equal(await c.balance(),20);
  const other=await w.user();
  await other.play('finish',finish,403);
  await other.account('buy',{owner:a.id,item:'water_drop',request:uuid()},409);
  await a.account('logout');
  assert.equal((await a.account('me')).wallet,null);
  w.now+=31*86400000;
  assert.equal((await c.account('me')).wallet,null);
});

test('server prices, inventory, no overspend and irreversible history of verified purchases',async t=>{
  const w=world(t),p=await w.user();
  const buy={request:uuid(),item:'water_drop',price:0};
  await p.account('buy',buy,409);
  assert.deepEqual((await p.account('me')).items,[]);
  await p.account('credit',{amount:9999},400);
  await p.account('equip',{item:'pear_friend'},403);
  for(let i=0;i<31;i++) {
    const board=await p.create('quick');
    const auth=ticket('quick',board);
    await p.play('finish',{...auth,pairs:[[0,1]]},400);
    await p.play('finish',{...auth,pairs:pairs(board.deck)});
  }
  assert.equal(await p.balance(),620);
  const first=await p.account('buy',buy);
  const copy=await p.account('buy',buy);
  assert.equal(copy.receipt.seq,first.receipt.seq);
  assert.equal(first.wallet.balance,500);
  assert.equal(first.items[0].units,34);
  await p.account('buy',{...buy,item:'pear_friend'},409);
  const use={request:uuid()};
  await p.account('water',use);
  assert.equal((await p.account('water',use)).items[0].units,33);
  assert.equal((await p.account('me')).wallet.watered,1);
  const outcomes=await Promise.all(['pear_friend','orange_friend'].map(item=>
    p.account('buy',{item,request:uuid()},[200,409])));
  assert.equal(outcomes.filter(x=>x.receipt).length,1);
  assert.equal(outcomes.find(x=>x.error).error,'Insufficient coins');
  assert.equal(await p.balance(),0);
  const mascot=outcomes.find(x=>x.receipt).receipt.outcome;
  await p.account('buy',{item:mascot,request:uuid()},409);
  assert.equal((await p.account('equip',{item:mascot})).wallet.equipped,mascot);
  const list=(await p.account('me')).history;
  assert.equal(list.length,20);
  const rest=(await p.account('history',{before:list.at(-1).seq})).history;
  assert.equal(rest.length,14);
  assert.equal([...list,...rest].reduce((n,e)=>n+e.delta,0),0);
});

async function answer(p,auth,index,correct,round=1) {
  const records=p.w.store.all('SELECT state FROM matches WHERE id=?',auth.token);
  const q=JSON.parse(records[0].state).deck[index];
  return p.play('answer',{...auth,answer:correct?q.answer:'!',attempt:uuid(),round,index});
}
test('Meteor Single trusts server scoring only, clamps penalties, and does not repay a retried last answer',async t=>{
  const w=world(t),p=await w.user();p.w=w;
  const kind='meteor-solo',joinId=uuid();
  const auth=ticket(kind,await p.create(kind,{joinId}));
  assert.deepEqual(ticket(kind,await p.create(kind,{joinId})),auth);
  const {deck}=await p.play('start',auth);
  assert.equal(deck.length,20);
  assert.ok(deck.every(q=>!q.answer&&!q.entry.word));
  await p.play('answer',{...auth,index:19,answer:'!',score:20},400);
  const attempts=[uuid(),uuid(),uuid()];
  for(let i=0;i<3;i++) {
    const data=await p.play('answer',{...auth,index:i,attempt:attempts[i],answer:'!',score:20});
    if(i<2) assert.ok(!data.receipt);
    else assert.equal(data.receipt.nominal,-5);
  }
  const retry=await p.play('answer',{...auth,index:2,attempt:attempts[2],answer:'!'});
  assert.equal(retry.receipt.delta,0);
  assert.equal((await p.account('me')).history.length,1);
  const win=ticket(kind,await p.create(kind));
  for(let i=0;i<20;i++) await answer(p,win,i,true);
  assert.equal((await p.play('status',win)).receipt.delta,10);
  const loss=ticket(kind,await p.create(kind));
  for(let i=0;i<3;i++) await answer(p,loss,i,false);
  assert.equal(await p.balance(),5);
  const short=ticket(kind,await p.create(kind,{ids:ids.slice(0,1)}));
  assert.equal((await answer(p,short,0,true)).receipt.practice,true);
  assert.equal(await p.balance(),5);
});

test('Meteor 1v1 settles two accounts once, including rematch and draw without exposing either wallet',async t=>{
  const w=world(t),a=await w.user(),b=await w.user(),c=await w.user();a.w=b.w=w;
  const q=await b.create('quick');
  await b.play('finish',{...ticket('quick',q),pairs:pairs(q.deck)});
  const kind='meteor',host=ticket(kind,await a.create(kind));
  const join={code:host.code,kind,ids};
  await a.play('join',join,409);
  await b.play('join',{...join,ids:['advice']},422);
  const guest=ticket(kind,await b.play('join',join));
  await c.play('join',join,409);
  await c.play('start',guest,403);
  assert.deepEqual((await a.play('start',host)).deck,(await b.play('start',guest)).deck);
  await answer(a,host,0,true);
  for(let j=0;j<3;j++) await answer(a,host,j+1,false);
  assert.equal(await a.balance(),0);
  for(let j=0;j<3;j++) await answer(b,guest,j,false);
  const won=await a.play('status',host);
  assert.equal(won.receipt.delta,20);
  assert.equal((await b.play('status',guest)).receipt.delta,-10);
  assert.ok(!JSON.stringify(won).includes(b.id));
  await a.play('rematch',{...host,round:1});
  await b.play('rematch',{...guest,round:1});
  await a.play('answer',{...host,index:0,round:1,answer:'!'},400);
  for(let i=0;i<3;i++) {
    await answer(a,host,i,false,2);
    await answer(b,guest,i,false,2);
  }
  assert.equal((await a.play('status',host)).receipt.outcome,'draw');
  assert.equal(await a.balance(),20);
  assert.equal(await b.balance(),10);
});

test('Word Flip Single credits each completed board once, expired and short boards add nothing',async t=>{
  const w=world(t),p=await w.user();
  const kind='flip-solo';
  const initial=await p.create(kind);
  const auth=ticket(kind,initial);
  await p.play('pair',{...auth,round:1,game:1,a:0,b:1});
  assert.equal((await p.play('status',auth)).me.matched.length,0);
  w.now=initial.board.start+10;
  const done=await moveAll(p,initial,kind);
  assert.equal(done.receipt.delta,5);
  const next=await p.play('next',{...auth,round:1,game:1});
  w.now=next.board.start+10;
  assert.equal((await moveAll(p,next,kind)).receipt.delta,6);
  await p.play('next',{...auth,round:2,game:1});
  w.now+=100000;
  assert.equal((await p.play('status',auth)).receipt.delta,0);
  assert.equal(await p.balance(),11);
  const small=await p.create(kind,{ids:ids.slice(0,2)});
  w.now=small.board.start+1;
  assert.ok((await moveAll(p,small,kind)).receipt.practice);
  assert.equal(await p.balance(),11);
});

test('Word Flip 1v1 settles while disconnected, survives polling and excludes a second seat for one account',async t=>{
  const w=world(t),a=await w.user(),b=await w.user();
  const kind='flip',host=await a.create(kind);
  const ticketA=ticket(kind,host);
  const join={kind,ids,code:host.code};
  await a.play('join',join,409);
  let state=await b.play('join',join);
  const ticketB=ticket(kind,state);
  w.now=state.board.start+1;
  await moveAll(a,state,kind);
  await moveAll(b,state,kind);
  await a.play('next',{...ticketA,round:1,game:1});
  state=await b.play('next',{...ticketB,round:1,game:1});
  w.now=state.board.start+1;
  await moveAll(a,state,kind);
  w.now+=50000;
  w.api.sweep(w.now);
  assert.equal(await a.balance(),11);
  const lost=await b.play('status',ticketB);
  assert.equal(lost.receipt.nominal,-6);
  assert.equal(lost.receipt.delta,0);
  assert.equal((await a.play('status',ticketA)).receipt.delta,11);
  await a.play('rematch',{...ticketA,round:2,game:1});
  state=await b.play('rematch',{...ticketB,round:2,game:1});
  assert.equal(state.game,2);
  w.now+=90000;
  assert.equal((await b.play('status',ticketB)).result,'draw');
  await b.play('leave',ticketB);
  const last=await a.play('status',ticketA);
  assert.equal(last.ended,true);
  assert.equal(last.receipt.outcome,'draw');
  assert.equal(await a.balance(),11);
  w.now+=40*60_000;
  w.api.sweep(w.now);
  assert.equal(w.store.all('SELECT id FROM matches').length,0);
});
test('wallet HTTP endpoints require a same-origin JSON POST and ignore forged client balances',async t=>{
  const w=world(t);
  for(const [path,opts,expected] of [
    ['/api/wallet',{},404],
    ['/api/wallet',{origin:'https://another.test'},403],
    ['/api/wallet',{'content-type':'text/plain'},403],
    ['/api/wallet',{'sec-fetch-site':'cross-site'},403],
    ['/api/wallet',{body:'x'.repeat(65537)},413],
    ['/api/wallet',{body:'{}'},400],
    ['/api/coach',{origin:w.origin},404]
  ]) {
    const {body,...headers}=opts;
    const req=new Request(w.origin+path,Object.keys(opts).length?{method:'POST',
      headers:{origin:w.origin,'content-type':'application/json',...headers},body:body||'{}'}:{});
    const res=await handle(req,()=>assert.fail('rejected request reached database'));
    assert.equal(res.status,expected);
  }
  const p=w.peer();
  await p.play('create',{kind:'flip',ids,joinId:uuid()},401);
  await p.account('login',{key:'not a recovery key'},400);
});
