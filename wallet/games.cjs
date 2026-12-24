'use strict';

const {check,Problem}=require('./ledger.cjs');
const {gameCatalog}=require('../js/game-pool.js');
const rewards=require('../js/game-rewards.js');
const flip=require('../js/flip-rules.js');
const flipRoom=require('../flip-room.cjs');
const {makeGame,validRequestId}=require('../match.cjs');

const KEEP=30*60_000, END=3*60_000;
const actions={
  meteor:['create','join','status','start','leave','answer','rematch'],
  'meteor-solo':['create','start','leave','answer','status'],
  flip:['create','join','status','leave','pair','next','rematch'],
  'flip-solo':['create','status','leave','pair','next','rematch'],
  quick:['create','status','finish','leave']
};

function games(db,vocab) {
  const {all,one,wallet,post}=db;
  const engine=makeGame(vocab);
  const catalog=new Set(gameCatalog(vocab).map(w=>w.id));

  function selection(ids) {
    check(Array.isArray(ids) && ids.length && ids.length<=catalog.size && ids.every(id=>catalog.has(id)),400,'Invalid word set');
    return [...new Set(ids)];
  }
  function codeFor(kind) {
    const bytes=new Uint32Array(1);
    let code;
    do {
      code=kind==='meteor'?String(100000+crypto.getRandomValues(bytes)[0]%900000):
        crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
    } while(one('SELECT id FROM matches WHERE kind=? AND code=?',kind,code));
    return code;
  }
  function create(owner,body,now) {
    const {kind,joinId}=body;
    check(validRequestId(joinId),400,'Missing request ID');
    const previous=one('SELECT * FROM matches WHERE host=? AND request=?',owner,joinId);
    if(previous) {
      check(previous.kind===kind,409,'Event already used');
      return read(previous);
    }
    const ids=selection(body.ids);
    const code=codeFor(kind);
    let room;
    if(kind==='meteor') room=engine.create(ids,now);
    else if(kind==='meteor-solo') room=engine.solo(ids,now);
    else if(kind==='flip') {
      room=flipRoom.handle(undefined,{action:'create',ids,code,token:crypto.randomUUID()},catalog,now).room;
    } else if(kind==='quick') {
      const shuffled=flip.create(ids,2,now);
      room={ids:shuffled.ids,deck:shuffled.deck};
    } else {
      room={ids,game:1};
      deal(room,1,now);
    }
    const id=crypto.randomUUID();
    const expires=now+KEEP;
    all(`INSERT INTO matches(id,kind,code,host,request,state,expires)
      VALUES(?,?,?,?,?,?,?)`,id,kind,code,owner,joinId,JSON.stringify(room),expires);
    return {id,kind,code,host:owner,guest:null,room,expires};
  }
  function read(row) {
    check(row,404,'Room unavailable');
    return {...row,room:JSON.parse(row.state)};
  }
  function deal(room,round,now) {
    room.board=flip.create(room.ids,round,now,500);
    room.ids.push(...room.ids.splice(0,room.board.ids.length));
    room.me=flip.player(room.board);
    room.timeout=false;
  }
  function outcome(row) {
    const {room,kind}=row;
    if(kind==='quick') {
      if(room.done) return [1,1,room.ids.length===4,[['win',20]]];
    } else if(kind==='meteor-solo'||kind==='meteor') {
      const [a,b]=room.players;
      if(!a.done || (kind==='meteor' && !b?.done)) return;
      const result=room.solo ? (a.misses.length===3?'loss':'win') :
        a.score===b.score?'draw':a.score>b.score?'win':'loss';
      const other=result==='win'?'loss':result==='loss'?'win':'draw';
      return [room.round,1,room.deck.length===20,
        (room.solo?[result]:[result,other]).map(r=>[r,rewards.meteor(!room.solo,r)])];
    } else if(kind==='flip-solo') {
      const {round,pairs,target}=room.board.spec;
      if(flip.complete(room.board,room.me))
        return [room.game,round,pairs===target,[['complete',rewards.wordFlip(round).bonus]]];
      if(room.timeout) return [room.game,round,pairs===target,[['timeout',0]]];
    } else if(room.board && room.result!==null) {
      const {round,pairs,target}=room.board.spec;
      const rule=rewards.wordFlip(round);
      return [room.game,round,pairs===target,[0,1].map(i=>room.result==='draw'?['draw',0]:
        room.result===i?['win',rule.win]:['loss',rule.loss])];
    }
  }
  function save(row,now) {
    const {id,kind,host,guest,room}=row;
    const result=outcome(row);
    if(result) {
      const [game,stage,full,awards]=result;
      const ref=id+':'+game+':'+stage;
      if(room.paid?.ref!==ref) {
        const entries=awards.map(([label,amount],seat)=>full?
          post(seat?guest:host,ref,kind,label,stage,amount,now):{practice:true,delta:0,nominal:amount});
        room.paid={ref,entries};
        row.expires=now+(kind==='flip-solo' && !room.timeout ? KEEP : END);
      }
    } else delete room.paid;
    if(room.closed) row.expires=now+END;
    const due=kind==='flip' && !room.closed && room.board && room.result===null ?
      Math.min(...room.players.filter(p=>!flip.complete(room.board,p)).map(p=>p.end)):null;
    if(kind==='flip') room.expires=row.expires;
    all('UPDATE matches SET state=?,guest=?,expires=?,due=? WHERE id=?',
      JSON.stringify(room),guest,row.expires,Number.isFinite(due)?due:null,id);
  }
  function playFlip(row,seat,body,now) {
    const {action,a,b,game,round}=body;
    const token=row.room.tokens[seat]||crypto.randomUUID();
    const args={action,a,b,game,round,token,code:row.code};
    if(action==='join') args.ids=selection(body.ids);
    // Keep a settled result visible to the slower client when its opponent exits.
    if(row.room.board && row.room.result!==null && (row.room.ended || action==='leave')) {
      row.room.ended=true;
      args.action='status';
    }
    const out=flipRoom.handle(row.room,args,catalog,now);
    check(out.status===200,out.status,out.status===422?'No shared words':'Room unavailable');
    row.room=out.room;
    row.expires=out.room.expires;
    return row.room.ended?{...out.data,ended:true}:out.data;
  }
  function playSolo(row,body,now) {
    const r=row.room;
    const stage=r.board.spec.round;
    if(flip.phase(r.board,r.me,now)==='timeout') r.timeout=true;
    if(body.action==='leave') r.closed=true;
    if(!r.closed && body.game===r.game && body.round===stage) {
      if(body.action==='pair' && flip.match(r.board,r.me,body.a,body.b,now)) row.expires=now+KEEP;
      if(body.action==='next' && flip.complete(r.board,r.me)) {
        deal(r,stage+1,now);
        row.expires=now+KEEP;
      }
      if(body.action==='rematch' && r.timeout) {
        r.game++;
        deal(r,1,now);
        row.expires=now+KEEP;
      }
    }
    return r.closed?{closed:true}:{board:r.board,me:r.me,now,game:r.game,solo:true,result:r.timeout?'timeout':null};
  }
  function playQuick(row,body) {
    const r=row.room;
    if(body.action==='leave') r.closed=true;
    if(body.action==='finish'&&!r.done) {
      const pairs=body.pairs;
      check(Array.isArray(pairs) && pairs.length===r.ids.length,400,'Finish every pair');
      const positions=new Set();
      for(const pair of pairs) {
        check(Array.isArray(pair) && pair.length===2 &&
          pair.every(i=>Number.isInteger(i)&&i>=0&&i<r.deck.length) &&
          (r.deck[pair[0]]^1)===r.deck[pair[1]],400,'Invalid pair');
        positions.add(pair[0]).add(pair[1]);
      }
      check(positions.size===r.deck.length,400,'Duplicate pair');
      r.done=true;
    }
    return {ids:r.ids,deck:r.deck,done:!!r.done};
  }
  function act(owner,body,now) {
    let {kind,action,code}=body;
    check(typeof kind==='string' && Object.hasOwn(actions,kind) && actions[kind].includes(action),400,'Invalid action');
    check(action==='create'||(typeof code==='string' &&
      (kind==='meteor'?/^\d{6}$/:/^[A-F0-9]{12}$/).test(code)),400,'Invalid code');
    const row=action==='create'?create(owner,body,now):read(one('SELECT * FROM matches WHERE kind=? AND code=?',kind,code));
    const r=row.room;
    check(!r.closed&&row.expires>now,410,'Room unavailable');
    const seat=owner===row.host?0:1;
    if(action==='join') {
      check(seat===1,409,'Use two different accounts');
      check(!row.guest||row.guest===owner,409,'Room full');
      if(!row.guest) {
        if(kind==='meteor') {
          try {engine.join(r,{ids:selection(body.ids)},now,KEEP);}
          catch(error) {throw error.message==='No shared words'?new Problem(422,'No shared words'):new Problem(400,'Room unavailable');}
        }
        row.guest=owner;
      }
    } else if(action!=='create') {
      check((seat?row.guest:row.host)===owner && body.token===row.id,403,'Wrong player');
    }

    let data;
    if(kind==='meteor'||kind==='meteor-solo') {
      if(action==='create'||action==='join') data={};
      else {
        try {
          data=engine.act(r,{action,token:r.players[seat].token,round:body.round,index:body.index,
            answer:body.answer,attempt:body.attempt},now,KEEP);
        } catch {throw new Problem(400,'Question or room unavailable');}
      }
      if(!r.paid || (action==='rematch' && !r.ended && r.round!==body.round)) row.expires=now+KEEP;
    } else if(kind==='flip') {
      data=playFlip(row,seat,action==='create'?{action:'status'}:body,now);
    } else if(kind==='flip-solo') data=playSolo(row,body,now);
    else data=playQuick(row,body);
    // Keep a waiting room alive without rewriting a full deck for every heartbeat.
    if ((action==='status'||action==='start') && row.state && !r.closed && r.players?.[seat]?.seen===now) {
      const last=JSON.parse(row.state).players[seat].seen;
      if(now-last<30_000) r.players[seat].seen=last;
    }
    if(JSON.stringify(row.room)!==row.state || row.guest===owner && action==='join') save(row,now);
    const receipt=row.room.paid?.entries[seat];
    // Never put an opponent's account, credentials, receipt or balance in the view.
    return {...data,code:row.code,token:row.id,...(receipt?{receipt,wallet:wallet(owner)}:{})};
  }
  function sweep(now) {
    // Settle clocks before pruning, even if both devices went offline.
    for(const record of all('SELECT * FROM matches WHERE due<=?',now)) {
      const row=read(record);
      const until=Math.min(now,row.expires-1);
      playFlip(row,0,{action:'status'},until);
      save(row,now);
    }
    all('DELETE FROM matches WHERE expires<=? AND due IS NULL',now);
    all('DELETE FROM sessions WHERE expires<=?',now);
    all('DELETE FROM pairing WHERE expires<=?',now);
  }
  return {act,sweep};
}
module.exports={games};
