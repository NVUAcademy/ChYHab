import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID, randomBytes} from 'node:crypto';
import {serve} from '../cloud/api.mjs';
import {Room,IDLE_MS,ROOM_MS} from '../cloud/room.mjs';
import engine from '../match.cjs';
import {vocab} from '../duel.cjs';

const game=engine.makeGame(vocab);
const origin='https://example.test';
const ids=['school','music','advice'];
const hostKey=randomBytes(24).toString('base64url');
const memberKey=randomBytes(24).toString('base64url');

function storage() {
  let snapshot;
  return {
    kv:{get:()=>structuredClone(snapshot),put:(_,value)=>{snapshot=structuredClone(value);}},
    async setAlarm(at) {this.alarm=at;},
    async deleteAll() {snapshot=undefined;}
  };
}

function fixture() {
  const rooms=new Map();
  const allow={limit:async()=>({success:true})};
  const env={METEOR_KEYS:[hostKey,memberKey].join(','),PLAY_LIMIT:allow,ROOM_LIMIT:allow,
    ROOMS:{getByName(code) {
      if(!rooms.has(code)) rooms.set(code,new Room(storage(),game));
      return {match:(body,key)=>rooms.get(code).handle(body,key)};
    }}
  };
  async function post(body,key=hostKey,from=origin) {
    const req=new Request(origin+'/duel',{method:'POST',headers:{
      'Content-Type':'application/json',Origin:from,Authorization:'Bearer '+key
    },body:JSON.stringify(body)});
    const response=await serve(req,env);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    return {status:response.status,...await response.json()};
  }
  return {post,rooms,env};
}

test('hosted service fails closed and checks origin, rate, body and action',async()=>{
  const {post,rooms,env}=fixture();
  const start={action:'create',ids};
  assert.equal((await post(start,hostKey,'https://unrelated.test')).status,403);
  assert.equal((await post(start,randomUUID())).status,403);
  assert.equal((await post({action:'coach'})).status,400);
  assert.equal((await post({action:'join',code:123456,ids})).status,400);
  assert.equal((await post({...start,extra:'x'.repeat(17000)})).status,413);
  env.ROOM_LIMIT={limit:async()=>({success:false})};
  assert.equal((await post(start)).status,429);
  delete env.METEOR_KEYS;
  assert.equal((await post(start)).status,403);
  assert.equal(rooms.size,0);
  assert.equal((await serve(new Request(origin+'/health'),env)).status,503);
  for(const path of ['/coach','/local.cjs','/.git/config','/js/data.js','/js/buddy.js']) {
    assert.equal((await serve(new Request(origin+path),env)).status,404);
  }
});

test('room link cannot create games, access another room, or act as host',async()=>{
  const {post}=fixture();
  const a=await post({action:'create',ids});
  const b=await post({action:'create',ids},memberKey);
  assert.equal(a.status,200);
  assert.match(a.code,/^\d{6}$/);
  assert.notEqual(a.invite,hostKey);
  assert.notEqual(a.invite,b.invite);
  const join={action:'join',code:a.code,ids,joinId:randomUUID()};
  assert.equal((await post({action:'create',ids},a.invite)).status,403);
  assert.equal((await post(join,b.invite)).status,403);
  assert.equal((await post({action:'status',code:a.code,token:a.token},a.invite)).status,403);
  assert.equal((await post({...join,ids:['book']},a.invite)).error,'No shared words');
  const guest=await post(join,a.invite);
  assert.equal(guest.status,200);
  assert.equal(guest.invite,undefined);
  assert.deepEqual(await post(join,a.invite),guest);
  assert.equal((await post({...join,joinId:randomUUID()},memberKey)).status,400);
  const deck=await post({...guest,action:'start'},a.invite);
  assert.ok(deck.deck.every(q=>!q.answer&&!q.entry.word));
  assert.equal(deck.token,undefined);
  assert.equal(deck.invite,undefined);
  assert.deepEqual(deck.deck,(await post({...a,action:'start'})).deck);
  assert.equal((await post({action:'join',code:b.code,ids},hostKey)).status,200);
});

test('only one competing guest gets a seat',async()=>{
  const {post}=fixture();
  const {code,invite}=await post({action:'create',ids});
  const results=await Promise.all([1,2,3].map(()=>post({action:'join',code,ids,joinId:randomUUID()},invite)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400,400]);
});

test('a lost room creation response does not create two rooms',async()=>{
  const {post,rooms}=fixture();
  const request={action:'create',ids,joinId:randomUUID()};
  const first=await post(request);
  const retry=await post(request);
  assert.equal(first.status,200);
  assert.deepEqual(retry,first);
  assert.equal(rooms.size,1);
  assert.notEqual((await post({...request,joinId:randomUUID()})).code,first.code);
});

test('room resumes from a cold start with hearts, score, index and safe retries',async()=>{
  const store=storage();
  let room=new Room(store,game);
  const base=5000;
  const code='888888';
  const a=(await room.handle({action:'create',code,ids},null,base)).data;
  const b=(await room.handle({action:'join',code,ids},a.invite,base+1)).data;
  const good={...a,action:'answer',index:0,attempt:randomUUID(),answer:'school'};
  const bad={...a,action:'answer',index:1,attempt:randomUUID(),answer:'my private answer'};
  assert.equal((await room.handle(good,null,base+2)).data.score,1);
  const state=await room.handle(bad,null,base+3);
  assert.equal(state.data.feedback.correct,false);
  assert.ok(!JSON.stringify(store.kv.get('room')).includes('my private answer'));
  room=new Room(store,game);
  assert.deepEqual(await room.handle(bad,null,base+4),state);
  const resumed=(await room.handle({...a,action:'start'},null,base+5)).data;
  assert.equal(resumed.index,2);
  assert.equal(resumed.score,1);
  assert.equal(resumed.misses.length,1);
  assert.equal(resumed.deck.length,3);
  assert.equal((await room.handle({...b,action:'start'},a.invite,base+6)).data.misses.length,0);
  assert.equal((await room.handle({...b,action:'status'},a.invite,base+IDLE_MS+100)).data.closed,true);
});

test('alarms respect later activity and remove abandoned room state',async()=>{
  const store=storage();
  const room=new Room(store,game);
  const first=(await room.handle({action:'create',code:'123456',ids},null,0)).data;
  await room.handle({action:'join',ids},first.invite,4000);
  assert.equal(store.alarm,4000+ROOM_MS);
  await room.expire(ROOM_MS);
  assert.ok(store.kv.get('room'));
  await room.expire(ROOM_MS+4000);
  assert.equal(store.kv.get('room'),undefined);
  assert.equal((await room.handle({...first,action:'status'},null,ROOM_MS+4001)).status,400);
});

test('rematch requires both votes, resets score and rejects old answers',async()=>{
  const {post}=fixture();
  const a=await post({action:'create',ids:['book']});
  const b=await post({action:'join',ids:['book'],code:a.code},memberKey);
  const answer={action:'answer',round:1,index:0,answer:'book',attempt:randomUUID()};
  assert.equal((await post({...a,action:'rematch'})).status,400);
  assert.equal((await post({...a,...answer})).score,1);
  assert.equal((await post({...b,...answer,answer:'wrong'},memberKey)).finished,true);
  assert.equal((await post({...a,action:'rematch',round:1})).round,1);
  assert.equal((await post({...a,action:'rematch',round:1})).round,1);
  assert.equal((await post({...b,action:'status'},memberKey)).rivalAgain,true);
  assert.equal((await post({...b,action:'rematch',round:1},memberKey)).round,2);
  assert.equal((await post({...a,...answer})).status,400);
  const start=await post({...a,action:'start'});
  assert.equal(start.score,0);
  assert.equal(start.index,0);
  assert.equal(start.rival,0);
  assert.equal((await post({...a,...answer,round:2})).score,1);
});
