/* NVU ChYHab progression prototype: no network, wallet, credentials, or storage IO. */
(function(root,factory){
  var api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.NVUGameProgression=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CAP=1000, MAX_QUEUE=100, SYNC_COOLDOWN_MS=3000, MAX_BACKOFF_MS=60000;
  const ACTIVITIES=['practice','duel','class-quest'];
  const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
  const exact=(o,k)=>plain(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.prototype.hasOwnProperty.call(o,x));
  const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x);
  const nat=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
  const unique=a=>new Set(a).size===a.length;
  const check=(v,msg)=>{if(!v)throw new Error(msg);};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const result=(state,extra={})=>({state:clone(state),...extra});
  const list=(a,cap,p)=>Array.isArray(a)&&a.length<=cap&&a.every(p);
  const literalVerify=(verify,payload)=>typeof verify==='function'&&verify(clone(payload))===true;
  // 8: Earned garden progression is strictly local practice; no transferable rewards.
  function createPracticeState(){return {version:1,practiceXp:0,completed:[],mode:'local-practice-only'};}
  function validatePractice(s){
    check(exact(s,['version','practiceXp','completed','mode'])&&s.version===1&&s.mode==='local-practice-only'&&nat(s.practiceXp,CAP*6)&&list(s.completed,CAP,id)&&unique(s.completed)&&s.practiceXp>=s.completed.length&&s.practiceXp<=6*s.completed.length,'invalid practice state');
  }
  function recordPractice(state,event){
    validatePractice(state);
    check(exact(event,['id','completedItems','correctItems'])&&id(event.id)&&nat(event.completedItems,100)&&event.completedItems>=1&&nat(event.correctItems,event.completedItems),'invalid practice completion');
    if(state.completed.includes(event.id)) return result(state,{status:'duplicate',earnedPracticeXp:0});
    if(state.completed.length>=CAP)return result(state,{status:'full',earnedPracticeXp:0});
    // Encourage completion and correctness, bounded to six local XP per session.
    const earned=1+Math.min(5,Math.floor(event.correctItems/event.completedItems*5));
    const next={...state,practiceXp:state.practiceXp+earned,completed:[...state.completed,event.id]};
    return result(next,{status:'recorded',earnedPracticeXp:earned});
  }
  function gardenProgress(state){
    validatePractice(state);
    const plants=[{name:'Seed',xp:0},{name:'Sprout',xp:12},{name:'Fern',xp:30},{name:'Bloom',xp:60},{name:'Orchard',xp:100},{name:'Garden',xp:180}];
    const unlocked=plants.filter(p=>state.practiceXp>=p.xp), next=plants[unlocked.length]||null;
    return {mode:'local-practice-only',practiceXp:state.practiceXp,level:unlocked.length,unlocked:unlocked.map(p=>p.name),next:next?{name:next.name,remainingXp:next.xp-state.practiceXp}:null,spendableReward:0};
  }
  // 9: Fair duel: only server-verified profiles are considered; no client skill claim accepted.
  function validDuelProfile(p){
    return exact(p,['playerId','level','learnedPool','profileRevision'])&&id(p.playerId)&&nat(p.level,100)&&p.level>=1&&id(p.profileRevision)&&list(p.learnedPool,300,id)&&unique(p.learnedPool);
  }
  function fairDuel(left,right,verifyProfile){
    if(!validDuelProfile(left)||!validDuelProfile(right))return {eligible:false,reason:'invalid-profile',reward:0};
    if(left.playerId===right.playerId)return {eligible:false,reason:'same-player',reward:0};
    if(!literalVerify(verifyProfile,left)||!literalVerify(verifyProfile,right))return {eligible:false,reason:'server-verification-required',reward:0};
    if(Math.abs(left.level-right.level)>1)return {eligible:false,reason:'level-gap',reward:0};
    const rightSet=new Set(right.learnedPool), shared=left.learnedPool.filter(x=>rightSet.has(x)).sort();
    if(shared.length<3)return {eligible:false,reason:'shared-learned-pool-insufficient',reward:0};
    return {eligible:true,reason:'matched',questionPool:shared.slice(0,30),reward:0,mode:'server-verified-match-candidate'};
  }
  // 10: Class Quest synthetic local group contribution, aggregate only, no individual rankings.
  function validQuest(s){
    if(!(exact(s,['version','questId','goal','events','mode'])&&s.version===1&&s.mode==='synthetic-local-only'&&id(s.questId)&&nat(s.goal,100000)&&s.goal>0&&list(s.events,CAP,e=>exact(e,['eventId','participant','units'])&&id(e.eventId)&&id(e.participant)&&nat(e.units,10)&&e.units>0)&&unique(s.events.map(e=>e.eventId))))return false;
    const totals=new Map();
    for(const e of s.events){
      const amount=(totals.get(e.participant)||0)+e.units;
      if(amount>20)return false;
      totals.set(e.participant,amount);
    }
    return true;
  }
  function createClassQuest(questId,goal){
    check(id(questId)&&nat(goal,100000)&&goal>0,'invalid quest');
    return {version:1,questId,goal,events:[],mode:'synthetic-local-only'};
  }
  function addClassQuestContribution(state,event){
    check(validQuest(state),'invalid quest state');
    check(exact(event,['eventId','participant','units'])&&id(event.eventId)&&id(event.participant)&&nat(event.units,10)&&event.units>0,'invalid quest event');
    if(state.events.some(e=>e.eventId===event.eventId)) return result(state,{status:'duplicate'});
    if(state.events.length>=CAP)return result(state,{status:'full'});
    const prior=state.events.filter(e=>e.participant===event.participant).reduce((sum,e)=>sum+e.units,0);
    if(prior+event.units>20)return result(state,{status:'participant-cap'});
    return result({...state,events:[...state.events,clone(event)]},{status:'recorded'});
  }
  function classQuestSummary(state){
    check(validQuest(state),'invalid quest state');
    const count=new Set(state.events.map(e=>e.participant)).size;
    // No participant IDs, scores, or rankings exported; hide exact group progress for tiny groups.
    if(count<3)return {mode:'synthetic-local-only',goal:state.goal,status:'awaiting-group',progress:null,complete:false};
    const units=state.events.reduce((n,e)=>n+e.units,0);
    return {mode:'synthetic-local-only',goal:state.goal,status:'group-progress',progress:Math.min(state.goal,units),complete:units>=state.goal};
  }
  // 11: Offline queue, explicit attempt cooldown, deterministic dedup and verified receipts.
  // This queue never awards currency. Real ledger is external and server-authoritative.
  function validAction(a){
    return exact(a,['actionId','kind','referenceId','createdAt'])&&id(a.actionId)&&ACTIVITIES.includes(a.kind)&&id(a.referenceId)&&nat(a.createdAt);
  }
  function createSyncState(accountScope){
    check(id(accountScope),'invalid opaque account scope');
    return {version:1,accountScope,pending:[],resolved:[],lastAttemptAt:null,mode:'offline-intent-only'};
  }
  function receiptSchema(r){
    return exact(r,['version','receiptId','accountScope','actionId','kind','referenceId','status','rewardUnits','issuedAt'])&&r.version===1&&id(r.receiptId)&&id(r.accountScope)&&id(r.actionId)&&ACTIVITIES.includes(r.kind)&&id(r.referenceId)&&['accepted','rejected'].includes(r.status)&&nat(r.rewardUnits,10000)&&(r.status==='accepted'||r.rewardUnits===0)&&nat(r.issuedAt);
  }
  function validateSync(s){
    check(exact(s,['version','accountScope','pending','resolved','lastAttemptAt','mode'])&&s.version===1&&s.mode==='offline-intent-only'&&id(s.accountScope)&&(s.lastAttemptAt===null||nat(s.lastAttemptAt))&&
      list(s.pending,MAX_QUEUE,x=>exact(x,['action','attempts','nextAttemptAt'])&&validAction(x.action)&&nat(x.attempts,100000)&&nat(x.nextAttemptAt))&&
      list(s.resolved,CAP,x=>exact(x,['actionId','receiptId','status'])&&id(x.actionId)&&id(x.receiptId)&&['accepted','rejected'].includes(x.status))&&unique(s.pending.map(x=>x.action.actionId).concat(s.resolved.map(x=>x.actionId)))&&unique(s.resolved.map(x=>x.receiptId))&&s.pending.length+s.resolved.length<=CAP,'invalid sync state');
  }
  function enqueueOfflineAction(state,action){
    validateSync(state);check(validAction(action),'invalid offline action');
    const prior=state.pending.find(x=>x.action.actionId===action.actionId);
    if(prior){
      const a=prior.action;
      return result(state,{status:a.kind===action.kind&&a.referenceId===action.referenceId&&a.createdAt===action.createdAt?'duplicate':'id-conflict'});
    }
    if(state.resolved.some(x=>x.actionId===action.actionId))return result(state,{status:'already-resolved'});
    if(state.pending.length>=MAX_QUEUE||state.pending.length+state.resolved.length>=CAP)return result(state,{status:'full'});
    return result({...state,pending:[...state.pending,{action:clone(action),attempts:0,nextAttemptAt:action.createdAt}]},{status:'queued'});
  }
  function nextSyncBatch(state,now,limit=10){
    validateSync(state);check(nat(now)&&nat(limit,20)&&limit>=1,'invalid sync time or limit');
    if(state.lastAttemptAt!==null&&(now<state.lastAttemptAt||now-state.lastAttemptAt<SYNC_COOLDOWN_MS))return [];
    return state.pending.filter(x=>x.nextAttemptAt<=now&&x.attempts<100000).slice(0,limit).map(x=>clone(x.action));
  }
  function markSyncAttempt(state,actionIds,now){
    validateSync(state);check(list(actionIds,20,id)&&actionIds.length>0&&unique(actionIds)&&nat(now,Number.MAX_SAFE_INTEGER-MAX_BACKOFF_MS),'invalid attempt');
    const allowed=new Set(nextSyncBatch(state,now,20).map(a=>a.actionId));
    if(actionIds.some(x=>!allowed.has(x)))return result(state,{status:'cooldown-or-not-ready'});
    const picked=new Set(actionIds);
    const pending=state.pending.map(x=>picked.has(x.action.actionId)?{...x,attempts:x.attempts+1,nextAttemptAt:now+Math.min(MAX_BACKOFF_MS,SYNC_COOLDOWN_MS*Math.pow(2,Math.min(5,x.attempts)))}:x);
    return result({...state,pending,lastAttemptAt:now},{status:'attempt-recorded'});
  }
  function applyServerReceipt(state,receipt,verifyReceipt){
    validateSync(state);
    if(!receiptSchema(receipt)||receipt.accountScope!==state.accountScope)return result(state,{status:'invalid-receipt',rewardMutation:false});
    // Callback must be a trusted server/cryptographic adapter, never a UI-supplied flag.
    if(!literalVerify(verifyReceipt,receipt))return result(state,{status:'verification-required',rewardMutation:false});
    const seen=state.resolved.find(x=>x.receiptId===receipt.receiptId||x.actionId===receipt.actionId);
    if(seen)return result(state,{status:seen.actionId===receipt.actionId&&seen.receiptId===receipt.receiptId&&seen.status===receipt.status?'duplicate-receipt':'receipt-conflict',rewardMutation:false});
    const entry=state.pending.find(x=>x.action.actionId===receipt.actionId);
    if(!entry||entry.attempts===0||entry.action.kind!==receipt.kind||entry.action.referenceId!==receipt.referenceId||receipt.issuedAt<entry.action.createdAt)return result(state,{status:'unbound-receipt',rewardMutation:false});
    const next={...state,pending:state.pending.filter(x=>x.action.actionId!==receipt.actionId),resolved:[...state.resolved,{actionId:receipt.actionId,receiptId:receipt.receiptId,status:receipt.status}]};
    // Do not add rewardUnits to local state. A verified receipt is an acknowledgement only.
    return result(next,{status:'receipt-acknowledged',serverStatus:receipt.status,verifiedReceipt:{receiptId:receipt.receiptId,rewardUnits:receipt.rewardUnits},rewardMutation:false});
  }
  return Object.freeze({createPracticeState,recordPractice,gardenProgress,fairDuel,createClassQuest,addClassQuestContribution,classQuestSummary,createSyncState,enqueueOfflineAction,nextSyncBatch,markSyncAttempt,applyServerReceipt,SYNC_COOLDOWN_MS});
});
