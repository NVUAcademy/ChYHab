'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const rules = require('../js/flip-rules');
const reward = require('../js/game-rewards');
const {local} = require('../flip-room.cjs');
const {gameCatalog, gamePool, buildRound} = require('../js/game-pool');
const {vocab} = require('../duel.cjs');
const bank = gameCatalog(vocab);
const ids = gamePool(bank,{track:'gs', grade:8, unit:1, lower:true}).map(w => w.id);

test('Word Flip uses the full reference table and stays at level nine thereafter', () => {
  const table = [
    [3,2,30,3,2,36], [4,2,40,3,2,48], [4,3,60,4,2.5,75],
    [4,4,85,5,2.5,105], [5,4,105,6,3,135], [6,4,130,7,3,166],
    [6,5,165,8,3,210], [6,5,150,7,3,195], [6,5,140,6,3,185]
  ];
  for (let n = 1; n <= 12; n++) {
    const board = rules.create(ids,n,100);
    const {columns, rows, seconds, preview, bonus, max} = board.spec;
    assert.deepEqual([columns,rows,seconds,preview,bonus,max],table[Math.min(n,9)-1]);
    assert.equal(board.deck.length, columns*rows);
    assert.equal(new Set(board.deck).size, columns*rows);
    const p = rules.player(board);
    const play = (i,now) => rules.match(board,p,board.deck.indexOf(i),board.deck.indexOf(i+1),now);
    assert.equal(rules.phase(board,p,100),'preview');
    assert.equal(play(0,board.start-1),false);
    for (let i = 0; i < board.deck.length; i+=2) {
      assert.ok(play(i,board.start+i*100));
      assert.equal(play(i,board.start+i*100),false);
      assert.equal(p.end,board.start+(seconds+(i/2+1)*bonus)*1000);
    }
    assert.equal(p.end,board.start+max*1000);
    assert.equal(rules.phase(board,p,p.end+100),'complete');
  }
});

test('Preview values accumulate per round and Single timeout keeps only completed rounds', () => {
  const wins = [5,11,19,29,41,55,71,89,109,129,149,169];
  const losses = [-3,-6,-10,-15,-21,-28,-36,-45,-55,-65,-75,-85];
  wins.forEach((win,i) => {
    const kept = wins[i-1] || 0;
    assert.deepEqual(reward.wordFlip(i+1),{bonus:win-kept,win,loss:losses[i],kept});
  });
  assert.equal(reward.wordFlip(100).win,1929);
  assert.deepEqual([false,true].flatMap(duel => ['win','loss','draw'].map(r=>reward.meteor(duel,r))),
    [10,-5,0,20,-10,0]);
});

test('Only learned A1/A2 and due items are dealt, including short decks and no repeats', () => {
  const pool = gamePool(bank,{track:'cefr',level:'A2'},['book','curriculum'],['advice']);
  assert.deepEqual(pool.map(w=>w.id),['book','advice']);
  const board = rules.create([...pool.map(w=>w.id),'book'],9,0);
  assert.equal(board.spec.pairs,2);
  assert.deepEqual(board.ids,buildRound(pool).map(q=>q.entry.id));
  assert.throws(()=>rules.create([],1,0));
  const p = rules.player(board);
  for (const b of [1.5,null,'2',-1,0,100,board.deck.findIndex(x => (x>>1) !== (board.deck[0]>>1))]) {
    assert.ok(!rules.match(board,p,0,b,board.start+5));
  }
  assert.equal(rules.phase(board,p,p.end),'timeout');
  assert.equal(rules.match(board,p,0,board.deck.indexOf(board.deck[0]^1),p.end),false);
  assert.equal(p.matched.length,0);
});

function setup() {
  const server = local(new Set(bank.map(w=>w.id)));
  const [a,b,c] = [randomUUID(),randomUUID(),randomUUID()];
  const code = randomUUID().replaceAll('-','').toUpperCase().slice(0,12);
  const move = (action,token,now=0,extra={}) => server({action,code,token,...extra},now);
  const create = move('create',a,0,{ids});
  assert.equal(create.data.waiting,true);
  assert.equal(move('join',b,0,{ids:['advice']}).status,422);
  assert.equal(move('join',b,0,{ids:['non-word']}).status,400);
  const ready = move('join',b,1,{ids:ids.slice(1,40)});
  const board = ready.data.board;
  assert.equal(ready.status,200);
  assert.deepEqual(move('status',a,1).data.board,board);
  assert.equal(move('join',b,1,{ids}).status,200);
  assert.equal(move('join',c,1,{ids}).status,409);
  assert.equal(move('status',c,1).status,404);
  assert.ok(!JSON.stringify(ready.data).includes(a));
  assert.ok(!board.ids.includes(ids[0]));
  const pair = (who,i,now=board.start) => move('pair',who,now,{game:1, round:1,
    a:board.deck.indexOf(2*i), b:board.deck.indexOf(2*i+1)});
  return {move,a,b,board,pair};
}

test('A real room accepts unique moves once, restores a seat, advances with mutual consent and rejects stale moves', () => {
  const {move,a,b,board,pair} = setup();
  const round = {game:1,round:1};
  assert.equal(pair(a,0,board.start-1).data.me.matched.length,0);
  assert.equal(pair(a,0).data.me.matched.length,2);
  assert.equal(pair(a,0).data.me.matched.length,2);
  assert.equal(move('status',a,board.start+1).data.me.matched.length,2);
  assert.equal(move('status',b,board.start+1).data.rival.pairs,1);
  assert.equal(move('next',a,board.start+1,round).data.me.ready,false);
  for (const who of [a,b]) for (let i=0; i<3; i++) pair(who,i,board.start+2);
  const end = board.start + 120_000;
  assert.equal(move('next',a,end,round).data.result,null);
  const next = move('next',b,end+1,round).data;
  assert.equal(next.board.spec.round,2);
  assert.equal(pair(a,0,end+10000).data.me.matched.length,0);
  assert.equal(move('leave',a,end+11000).data.closed,true);
  assert.equal(move('status',b,end+11001).data.closed,true);
  assert.equal(move('status',a,end+200000).status,404);
});

test('Earlier timeout loses even after a network gap, equal timeouts draw, rematch needs both players', () => {
  const {move,a,b,board,pair} = setup();
  pair(a,0);
  const end = board.start + 35_000;
  assert.equal(move('status',a,end).data.result,'win');
  assert.equal(move('status',b,end).data.result,'loss');
  const rematch = {game:1,round:1};
  assert.equal(move('rematch',a,end,rematch).data.game,1);
  const next = move('rematch',b,end+1,rematch).data;
  assert.equal(next.game,2);
  assert.equal(next.me.matched.length,0);
  assert.equal(move('status',a,next.me.end).data.result,'draw');
  assert.equal(move('status',b,next.me.end).data.result,'draw');
  assert.equal(move('status',b,next.me.end+180001).status,404);
});
