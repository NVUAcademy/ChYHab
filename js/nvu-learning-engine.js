(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NVULearningEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const VERSION = 1, DAY = 86400000, MAX_ATTEMPTS = 512, MAX_REVIEWS = 256, MAX_BANK = 5000;
  const INTERVALS = Object.freeze([1, 3, 7, 14]);
  const MODES = new Set(['recall', 'recognition', 'transfer']);
  const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const assert = (ok,msg) => { if (!ok) throw new TypeError(msg); };
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi,v));
  const integer = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
  const id = (v,label) => {assert(typeof v === 'string' && ID.test(v),'invalid '+label); return v;};
  const time = (v,label) => {assert(integer(v,0,8640000000000000-15*DAY),'invalid '+label);return v;};
  const difficulty = v => {assert(integer(v,1,5),'invalid difficulty');return v;};
  const ratio = xs => xs.length ? xs.filter(x=>x.correct).length / xs.length : null;
  function immutable(v) {
    if (v && typeof v === 'object' && !Object.isFrozen(v)) {
      Object.values(v).forEach(immutable); Object.freeze(v);
    }
    return v;
  }
  function normalizeAttempt(a) {
    assert(isObject(a),'invalid attempt');
    const itemId = id(a.itemId,'itemId'), skillId = id(a.skillId,'skillId');
    assert(MODES.has(a.mode),'invalid attempt mode');
    assert(typeof a.correct === 'boolean','correct must be a boolean from actual scoring');
    assert(a.responseMs === undefined || a.responseMs === null || integer(a.responseMs,0,600000),'invalid responseMs');
    return {itemId,skillId,mode:a.mode,correct:a.correct,responseMs:a.responseMs==null?null:a.responseMs,atMs:time(a.atMs,'atMs'),difficulty:a.difficulty===undefined?2:difficulty(a.difficulty)};
  }
  function normalizeReview(r) {
    assert(isObject(r),'invalid review');
    const itemId=id(r.itemId,'itemId'),skillId=id(r.skillId,'skillId');
    assert(integer(r.stage,0,3),'invalid stage');
    const lastAtMs=time(r.lastAtMs,'lastAtMs'), dueAtMs=time(r.dueAtMs,'dueAtMs');
    // A previous recall may be overdue after a later recognition exposure.
    assert(r.lastRecallAtMs===null || integer(r.lastRecallAtMs,0,lastAtMs),'invalid recall time');
    assert(typeof r.hasIndependentRecall==='boolean'&&r.hasIndependentRecall===(r.lastRecallAtMs!==null),'invalid recall evidence');
    assert(r.lastRecallCorrect===null&&!r.hasIndependentRecall||typeof r.lastRecallCorrect==='boolean'&&r.hasIndependentRecall,'invalid recall outcome');
    return {itemId,skillId,stage:r.stage,lastAtMs,dueAtMs,lastRecallAtMs:r.lastRecallAtMs,hasIndependentRecall:r.hasIndependentRecall,lastRecallCorrect:r.lastRecallCorrect};
  }
  function normalizeState(state) {
    assert(isObject(state) && state.version===VERSION && Array.isArray(state.attempts) && state.attempts.length<=MAX_ATTEMPTS &&
      Array.isArray(state.reviews)&&state.reviews.length<=MAX_REVIEWS,'invalid or oversized state');
    const attempts=state.attempts.map(normalizeAttempt),reviews=state.reviews.map(normalizeReview);
    const ids=new Map();
    for(const r of reviews) {assert(!ids.has(r.itemId),'duplicate review');ids.set(r.itemId,r.skillId);}
    let last=-1;
    for(const a of attempts) {
      assert(a.atMs>=last,'attempt order must be chronological');last=a.atMs;
      assert(!ids.has(a.itemId)||ids.get(a.itemId)===a.skillId,'conflicting item skill');
      ids.set(a.itemId,a.skillId);
    }
    return {version:VERSION,attempts,reviews};
  }
  /** Validate a persisted state and return a fresh, frozen allowlisted state; never export raw input. */
  function canonicalState(state){return immutable(normalizeState(state));}
  function createState(){return immutable({version:VERSION,attempts:[],reviews:[]});}
  // Only independent, actual recall advances the item's 1/3/7/14-day schedule.
  // Recognition and transfer are tracked as separate evidence; neither upgrades recall stage.
  function recordAttempt(state,input){
    const s=normalizeState(state),a=normalizeAttempt(input);
    assert(!s.attempts.length||a.atMs>=s.attempts[s.attempts.length-1].atMs,'out-of-order attempt');
    const previous=s.reviews.find(r=>r.itemId===a.itemId);
    const priorAttempt=s.attempts.find(r=>r.itemId===a.itemId);
    assert((!previous||previous.skillId===a.skillId)&&(!priorAttempt||priorAttempt.skillId===a.skillId),'item skill cannot change');
    assert(!previous||a.atMs>=previous.lastAtMs,'out-of-order review');
    let review;
    if(a.mode==='recall'){
      const stage=a.correct&&previous&&previous.lastRecallCorrect===true&&previous.lastRecallAtMs!==null&&a.atMs>=previous.dueAtMs?
        Math.min(3,previous.stage+1):a.correct&&previous&&previous.lastRecallCorrect===true?previous.stage:0;
      // Early correct recall preserves existing due date rather than advancing or indefinitely postponing it.
      const dueAtMs=a.correct&&previous&&previous.lastRecallCorrect===true&&a.atMs<previous.dueAtMs?
        previous.dueAtMs:a.atMs+INTERVALS[stage]*DAY;
      review={itemId:a.itemId,skillId:a.skillId,stage,lastAtMs:a.atMs,dueAtMs,lastRecallAtMs:a.atMs,hasIndependentRecall:true,lastRecallCorrect:a.correct};
    } else {
      // A first exposure can be scheduled for practice the next day, clearly not tested recall.
      // Later non-recall exposure does not change the recall schedule.
      review=previous?{...previous,lastAtMs:a.atMs}:
        {itemId:a.itemId,skillId:a.skillId,stage:0,lastAtMs:a.atMs,dueAtMs:a.atMs+DAY,lastRecallAtMs:null,hasIndependentRecall:false,lastRecallCorrect:null};
    }
    assert(review.dueAtMs<=8640000000000000-15*DAY,'scheduled date outside safe range');
    const reviews=s.reviews.filter(r=>r.itemId!==a.itemId).concat(review)
      .sort((x,y)=>y.lastAtMs-x.lastAtMs||cmp(x.itemId,y.itemId)).slice(0,MAX_REVIEWS);
    const attempts=s.attempts.concat(a).slice(-MAX_ATTEMPTS);
    return immutable({version:VERSION,attempts,reviews});
  }
  function dueItems(state,nowMs){
    const s=normalizeState(state);time(nowMs,'nowMs');
    return immutable(s.reviews.filter(r=>r.dueAtMs<=nowMs).sort((a,b)=>a.dueAtMs-b.dueAtMs||cmp(a.itemId,b.itemId))
      .map(r=>({itemId:r.itemId,skillId:r.skillId,dueAtMs:r.dueAtMs,stage:r.stage,hasIndependentRecall:r.hasIndependentRecall,overdueDays:Math.floor((nowMs-r.dueAtMs)/DAY)})));
  }
  function knowledgeDNA(state,skillIds=[]){
    const s=normalizeState(state);
    assert(Array.isArray(skillIds)&&skillIds.length<=MAX_BANK,'invalid skillIds');
    const all=new Set(skillIds.map(x=>id(x,'skillId')));s.attempts.forEach(a=>all.add(a.skillId));
    return immutable([...all].sort().map(skillId=>{
      const rows=s.attempts.filter(a=>a.skillId===skillId);
      const rec=rows.filter(a=>a.mode==='recall'),recog=rows.filter(a=>a.mode==='recognition'),transfer=rows.filter(a=>a.mode==='transfer');
      const distinctRecall=new Set(rec.map(a=>a.itemId)).size,accuracy=ratio(rec);
      // Evidence label, not a cognitive diagnosis or proficiency certification.
      const gap=rec.length===0?'not_assessed':distinctRecall<3?'limited_evidence':accuracy<0.6?'practice_candidate':accuracy>=0.8?'observed_strong_recall':'developing';
      return {skillId,gap,recall:{attempts:rec.length,distinctItems:distinctRecall,accuracy},recognition:{attempts:recog.length,accuracy:ratio(recog)},transfer:{attempts:transfer.length,accuracy:ratio(transfer)}};
    }));
  }
  function normalizeItems(items){
    assert(Array.isArray(items)&&items.length<=MAX_BANK,'invalid item bank');
    const seen=new Set();
    return items.map(x=>{
      assert(isObject(x),'invalid item');
      const itemId=id(x.id,'item id'),skillId=id(x.skillId,'skillId');
      assert(!seen.has(itemId),'duplicate item id');seen.add(itemId);
      assert(MODES.has(x.mode),'invalid item mode');
      const contextId=x.contextId===undefined||x.contextId===null?null:id(x.contextId,'contextId');
      return {id:itemId,skillId,mode:x.mode,difficulty:difficulty(x.difficulty),contextId};
    });
  }
  function selectDiagnostic(state,items,options={}){
    const bank=normalizeItems(items);
    assert(isObject(options),'invalid diagnostic options');
    const maxItems=options.maxItems===undefined?6:options.maxItems,suggestedMs=options.suggestedMs===undefined?90000:options.suggestedMs;
    assert(integer(maxItems,1,20)&&integer(suggestedMs,1000,600000),'invalid diagnostic bounds');
    const s=normalizeState(state),dna=new Map(knowledgeDNA(s,[...new Set(bank.map(x=>x.skillId))]).map(x=>[x.skillId,x]));
    const prior=new Set(s.attempts.map(x=>x.itemId));
    // No unfamiliar content is inferred mastered; prioritize unassessed or practice gaps and independent scoring.
    const weight={not_assessed:0,practice_candidate:1,limited_evidence:2,developing:3,observed_strong_recall:4};
    const ranked=bank.filter(x=>x.mode!=='transfer').sort((a,b)=>
      weight[dna.get(a.skillId).gap]-weight[dna.get(b.skillId).gap]||
      (a.mode==='recall'?0:1)-(b.mode==='recall'?0:1)||
      Number(prior.has(a.id))-Number(prior.has(b.id))||
      Math.abs(a.difficulty-2)-Math.abs(b.difficulty-2)||cmp(a.id,b.id));
    const chosen=[],skillSeen=new Set();
    for(const item of ranked) {
      if(chosen.length===maxItems)break;
      if(!skillSeen.has(item.skillId)){skillSeen.add(item.skillId);chosen.push(item);}
    }
    for(const item of ranked) {
      if(chosen.length===maxItems)break;
      if(!chosen.some(x=>x.id===item.id))chosen.push(item);
    }
    return immutable({suggestedMs,timerRequired:false,items:chosen});
  }
  function recommendDifficulty(state,skillId,currentLevel=2){
    const s=normalizeState(state);id(skillId,'skillId');difficulty(currentLevel);
    // Recognition is excluded. Keep response time a conservative positive signal only:
    // a slow accurate answer is never penalized; without timings hold level.
    const attempts=s.attempts.filter(x=>x.skillId===skillId&&x.mode!=='recognition'&&x.difficulty===currentLevel).slice(-8);
    const acc=ratio(attempts);
    const observed=attempts.filter(x=>x.responseMs!==null).map(x=>x.responseMs).sort((a,b)=>a-b);
    const median=observed.length?((observed[Math.floor((observed.length-1)/2)]+observed[Math.floor(observed.length/2)])/2):null;
    const distinct=new Set(attempts.map(x=>x.itemId)).size;
    let level=currentLevel,reason='insufficient_evidence';
    if(attempts.length>=4&&distinct>=3){
      reason='hold';
      if(acc<0.5){level=clamp(currentLevel-1,1,5);reason='recent_independent_accuracy_low';}
      else if(acc>=0.85&&observed.length>=3&&median<=15000){level=clamp(currentLevel+1,1,5);reason='accurate_and_timely_independent_answers';}
      else if(acc>=0.85){reason='high_accuracy_time_not_used_to_penalize';}
    }
    return immutable({level,reason,evidence:{attempts:attempts.length,distinctItems:distinct,accuracy:acc,medianResponseMs:median,timedAttempts:observed.length}});
  }
  function selectTransferTask(items,priorItem,options={}){
    const bank=normalizeItems(items);assert(isObject(priorItem)&&isObject(options),'invalid transfer options');
    const priorId=id(priorItem.id,'prior item id'),skillId=id(priorItem.skillId,'skillId');
    const priorContext=priorItem.contextId===null||priorItem.contextId===undefined?null:id(priorItem.contextId,'prior contextId');
    const level=options.targetDifficulty===undefined?(priorItem.difficulty===undefined?2:difficulty(priorItem.difficulty)):difficulty(options.targetDifficulty);
    const exclude=options.excludeIds===undefined?[]:options.excludeIds;
    assert(Array.isArray(exclude)&&exclude.length<=256,'invalid excludeIds');
    const seen=new Set(exclude.map(x=>id(x,'excludeId')));seen.add(priorId);
    // Without an explicit different context ID, a transfer task cannot be asserted distinct.
    if(priorContext===null)return null;
    const found=bank.filter(x=>x.mode==='transfer'&&x.skillId===skillId&&x.contextId!==null&&x.contextId!==priorContext&&!seen.has(x.id))
      .sort((a,b)=>Math.abs(a.difficulty-level)-Math.abs(b.difficulty-level)||cmp(a.id,b.id))[0];
    return found?immutable({...found}):null;
  }
  return Object.freeze({VERSION,DAY,MAX_ATTEMPTS,MAX_REVIEWS,INTERVALS,canonicalState,createState,recordAttempt,dueItems,knowledgeDNA,selectDiagnostic,recommendDifficulty,selectTransferTask});
});
