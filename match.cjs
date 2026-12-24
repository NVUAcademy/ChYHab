'use strict';
// Shared by the local server, temporary tunnel and one durable instance per cloud room.
const {gameCatalog,buildRound}=require('./js/game-pool');
function validRequestId(id) {
  return typeof id==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
}

function makeGame(vocab) {
  const catalog=new Map(gameCatalog(vocab).map(w=>[w.id,w]));
  function newPlayer(ids,now) {
    if(!Array.isArray(ids)||ids.length>Math.max(512,catalog.size)) throw Error('Invalid set');
    const words=[...new Set(ids.filter(id=>catalog.has(id)))];
    if(!words.length) throw Error('No words');
    return {token:crypto.randomUUID(),words,seen:now,score:0,misses:[],index:0,done:false};
  }
  function create(ids,now) {
    return {players:[newPlayer(ids,now)],round:1};
  }
  function solo(ids,now) {
    const me=newPlayer(ids,now);
    const deck=buildRound(me.words.map(id=>catalog.get(id)));
    delete me.words;
    return {solo:true,players:[me],round:1,deck};
  }
  function join(room,{ids,joinId},now,idle=60000) {
    if(!room||room.closed||now-room.players[0].seen>idle) throw Error('Room unavailable');
    if(room.players.length===2) {
      // A lost join response can be retried by the same browser.
      if(joinId && room.joinId===joinId) return room.players[1].token;
      throw Error('Room unavailable');
    }
    const player=newPlayer(ids,now);
    const shared=room.players[0].words.filter(id=>player.words.includes(id));
    if(!shared.length) throw Error('No shared words');
    room.deck=buildRound(shared.map(id=>catalog.get(id)));
    room.shared=shared;
    delete room.players[0].words;
    delete player.words;
    if(validRequestId(joinId)) room.joinId=joinId;
    room.players.push(player);
    return player.token;
  }
  function act(room,{action,token,index,answer,attempt,round=1},now,idle=60000) {
    const me=room?.players.find(p=>p.token===token);
    if(!me) throw Error('Room unavailable');
    const rival=room.players.find(p=>p!==me);
    const complete=me.done && (room.solo || rival?.done);
    if(action==='leave') {
      if(complete) room.ended=true;
      else room.closed=true;
      return {};
    }
    if(room.closed || (!complete && rival && now-rival.seen>idle)) {
      room.closed=true;
      return {closed:true};
    }
    me.seen=now;
    if(!rival && !room.solo) return {waiting:true};
    if(action==='rematch') {
      if(room.solo) throw Error('Start a new game');
      if(room.ended) return {closed:true};
      if(round===room.round) {
        if(!complete) throw Error('Match in progress');
        me.again=true;
        if(rival.again) {
          room.round++;
          // Keep exactly the intersection of the two selected sets.
          const offset=((room.round-1)*20)%room.shared.length;
          const next=room.shared.slice(offset).concat(room.shared.slice(0,offset));
          room.deck=buildRound(next.map(id=>catalog.get(id)));
          for(const player of room.players) {
            Object.assign(player,{score:0,misses:[],index:0,done:false,again:false,seen:now});
            delete player.last;
          }
        }
      }
    }
    let feedback;
    if(action==='answer') {
      if(round!==room.round) throw Error('Question expired');
      if(attempt && (typeof attempt!=='string'||attempt.length>80)) throw Error('Invalid attempt');
      if(attempt && me.last?.attempt===attempt) return me.last.state;
      if(typeof answer!=='string'||answer.length>150) throw Error('Invalid answer');
      if(me.done||index!==me.index) throw Error('Question expired');
      const q=room.deck[index];
      const correct=q.answer===answer || (q.mode==='gap'&&q.answer.slice(1)===answer);
      feedback={correct,answer:q.answer,word:q.entry.word,meaning:q.entry.meaning};
      if(correct) me.score++;
      else me.misses.push({word:q.entry.word,meaning:q.entry.meaning});
      me.index++;
      me.done=me.misses.length===3||me.index===room.deck.length;
    }
    const state={score:me.score,rival:rival?.score??null,done:me.done,finished:me.done&&!!(room.solo||rival.done),
      round:room.round,index:me.index,total:room.deck.length};
    if(feedback) {
      state.feedback=feedback;
      if(attempt) me.last={attempt,state};
    }
    if(action==='start') {
      state.deck=room.deck.map(q=>({
        mode:q.mode,prompt:q.prompt,options:q.options,entry:q.mode==='gap'?{meaning:q.entry.meaning}:{}
      }));
      state.misses=me.misses.slice();
    }
    if(state.finished) {
      state.ended=!!room.ended;
      state.again=!!me.again;
      state.rivalAgain=!!rival?.again;
    }
    return state;
  }
  return {create,join,act,solo};
}
module.exports={makeGame,validRequestId};
