import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { serve } from '../cloud/word-flip/api.mjs';
import engine from '../flip-room.cjs';

test('Public Word Flip accepts only its own room API and bounds room requests', async () => {
  const run = engine.local(new Set(['book']));
  const accept = {limit:async () => ({success:true})};
  const deny = {limit:async () => ({success:false})};
  const env = {ROOM_LIMIT:accept, PLAY_LIMIT:accept, ROOMS:{getByName:() => ({play:run})}};
  const origin = 'https://word.example';
  const body = {action:'create', code:'AB012345EF99', token:randomUUID(), ids:['book']};
  const post = (data, route='/word-room', sender=origin, type='application/json') =>
    serve(new Request(origin+route, {method:'POST', headers:{'Content-Type':type, Origin:sender},
      body:JSON.stringify(data)}),env);
  for (const path of ['/coach','/duel','/']) assert.equal((await post(body,path)).status,404);
  assert.equal((await post(body,'/word-room','https://other.example')).status,403);
  assert.equal((await post(body,'/word-room',origin,'text/plain')).status,403);
  assert.equal((await post({...body,ids:['x'.repeat(8192)]})).status,413);
  assert.equal((await post({...body,action:'unknown'})).status,400);
  assert.equal((await post({...body,code:'bad'})).status,400);
  env.PLAY_LIMIT = deny;
  assert.equal((await post(body)).status,429);
  env.PLAY_LIMIT = accept;
  env.ROOM_LIMIT = deny;
  assert.equal((await post(body)).status,429);
  env.ROOM_LIMIT = accept;
  const response = await post(body);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((await response.json()).waiting,true);
  const guest = await post({...body,action:'join',token:randomUUID()});
  const state = await guest.json();
  assert.equal(state.board.spec.pairs,1);
  assert.ok(!JSON.stringify(state).includes(body.token));
});
