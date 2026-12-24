'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const e=require('../js/nvu-learning-engine.js');
const DAY=e.DAY;
function a(itemId,mode,correct,atMs,responseMs=8000,skillId='grammar',difficulty=2){return {itemId,skillId,mode,correct,atMs,responseMs,difficulty};}
const items=[
{id:'r1',skillId:'grammar',mode:'recall',difficulty:2,contextId:'A'},
{id:'r2',skillId:'grammar',mode:'recall',difficulty:3,contextId:'B'},
{id:'c1',skillId:'vocab',mode:'recognition',difficulty:2,contextId:'B'},
{id:'r3',skillId:'vocab',mode:'recall',difficulty:2,contextId:'C'},
{id:'t1',skillId:'grammar',mode:'transfer',difficulty:2,contextId:'B'},
{id:'t2',skillId:'grammar',mode:'transfer',difficulty:2,contextId:'A'}];
function seq(events){return events.reduce(e.recordAttempt,e.createState());}
test('UMD works in browser context without node globals',()=>{
  const context=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/nvu-learning-engine.js'),'utf8'),context);
  assert.equal(context.NVULearningEngine.VERSION,1);
  assert.equal(context.NVULearningEngine.createState().attempts.length,0);
});
test('state pure, immutable, excludes arbitrary free text and personal fields',()=>{
  const initial=e.createState();const next=e.recordAttempt(initial,{...a('r1','recall',true,0),studentName:'not stored',answerText:'not stored'});
  assert.equal(initial.attempts.length,0);assert.equal(next.attempts.length,1);assert(Object.isFrozen(next.attempts[0]));
  assert(!JSON.stringify(next).includes('not stored'));
});
test('spaced schedule independent successes at due dates: 1/3/7/14 then max14',()=>{
  let state=e.createState(),now=0;
  for(const [i,days] of [1,3,7,14,14].entries()){
    state=e.recordAttempt(state,a('r1','recall',true,now));
    assert.equal(state.reviews[0].stage,Math.min(i,3));assert.equal(state.reviews[0].dueAtMs,now+days*DAY);
    assert.equal(e.dueItems(state,now+days*DAY-1).length,0);
    assert.equal(e.dueItems(state,now+days*DAY).length,1);
    now+=days*DAY;
  }
});
test('early recall does not advance or postpone and errors reset schedule',()=>{
  let s=seq([a('r1','recall',true,0),a('r1','recall',true,1000)]);
  assert.equal(s.reviews[0].dueAtMs,DAY);assert.equal(s.reviews[0].stage,0);
  s=e.recordAttempt(s,a('r1','recall',true,DAY));assert.equal(s.reviews[0].stage,1);
  s=e.recordAttempt(s,a('r1','recall',false,4*DAY));assert.equal(s.reviews[0].stage,0);assert.equal(s.reviews[0].dueAtMs,5*DAY);
  s=e.recordAttempt(s,a('r1','recall',true,5*DAY));assert.equal(s.reviews[0].stage,0);assert.equal(s.reviews[0].dueAtMs,6*DAY);
});
test('recognition & transfer never advance recall schedule',()=>{
  let s=seq([a('r1','recognition',true,0),a('r1','transfer',true,DAY)]);
  assert.equal(s.reviews[0].hasIndependentRecall,false);assert.equal(s.reviews[0].stage,0);
  s=e.recordAttempt(s,a('r1','recall',true,2*DAY));assert.equal(s.reviews[0].stage,0);
  const due=s.reviews[0].dueAtMs;
  s=e.recordAttempt(s,a('r1','recognition',true,4*DAY));
  assert.equal(s.reviews[0].dueAtMs,due);assert.equal(e.dueItems(s,4*DAY).length,1);
});
test('knowledge DNA distinguishes recognition and recall, unknown skill not assessed',()=>{
  const s=seq([a('r1','recognition',true,1),a('r1','transfer',true,2)]);
  const gaps=e.knowledgeDNA(s,['grammar','vocab']);
  assert.equal(gaps[0].gap,'not_assessed');assert.equal(gaps[0].recognition.accuracy,1);assert.equal(gaps[0].transfer.accuracy,1);
  assert.equal(gaps[0].recall.accuracy,null);
  assert.equal(gaps[1].gap,'not_assessed');
});
test('repeated recall of one item does not satisfy evidence breadth',()=>{
  const s=seq([a('r1','recall',true,0),a('r1','recall',true,1),a('r1','recall',true,2)]);
  const dna=e.knowledgeDNA(s)[0];assert.equal(dna.gap,'limited_evidence');assert.equal(dna.recall.distinctItems,1);
});
test('gap candidate with distinct incorrect recall items',()=>{
  const s=seq([a('r1','recall',false,0),a('r2','recall',false,1),a('r3','recall',true,2)]);
  assert.equal(e.knowledgeDNA(s)[0].gap,'practice_candidate');
});
test('diagnostic suggests 90 seconds, no required timer, varied skills, no transfer',()=>{
  const d=e.selectDiagnostic(e.createState(),items,{maxItems:2});
  assert.equal(d.suggestedMs,90000);assert.equal(d.timerRequired,false);
  assert.equal(new Set(d.items.map(x=>x.skillId)).size,2);assert.equal(d.items.length,2);
  assert(d.items.every(x=>x.mode==='recall'));
  assert.deepEqual(e.selectDiagnostic(e.createState(),items,{maxItems:2}),d);
});
test('high independent accuracy and valid timing can suggest one harder level',()=>{
  const s=seq([0,1,2,3].map(i=>a('r'+i,'recall',true,i,8000)));
  const p=e.recommendDifficulty(s,'grammar',2);assert.equal(p.level,3);
  assert.equal(p.evidence.medianResponseMs,8000);
});
test('slow or missing timing holds level rather than penalizes high accuracy',()=>{
  for(const rt of [45000,null]){
    const s=seq([0,1,2,3].map(i=>a('r'+i,'recall',true,i,rt)));
    assert.equal(e.recommendDifficulty(s,'grammar',2).level,2);
  }
});
test('low independent accuracy lowers difficulty; recognition alone cannot increase',()=>{
  const low=seq([0,1,2,3].map(i=>a('r'+i,'recall',false,i,8000)));
  assert.equal(e.recommendDifficulty(low,'grammar',2).level,1);
  const recog=seq([0,1,2,3].map(i=>a('r'+i,'recognition',true,i,1000)));
  assert.equal(e.recommendDifficulty(recog,'grammar',2).level,2);
});
test('transfer requires different item and context, same skill; no invented context',()=>{
  assert.equal(e.selectTransferTask(items,items[0]).id,'t1');
  assert.equal(e.selectTransferTask(items,items[0],{excludeIds:['t1']}),null);
  assert.equal(e.selectTransferTask(items,{id:'r1',skillId:'grammar'}),null);
});
test('bad state, item IDs, timings, timestamps, bank duplicates and explicit mode rejected',()=>{
  assert.throws(()=>e.recordAttempt(e.createState(),a('bad@','recall',true,0)));
  assert.throws(()=>e.recordAttempt(e.createState(),a('r','recall','yes',0)));
  assert.throws(()=>e.recordAttempt(e.createState(),a('r','unknown',true,0)));
  assert.throws(()=>e.recordAttempt(e.createState(),a('r','recall',true,-1)));
  assert.throws(()=>e.recordAttempt(e.createState(),a('r','recall',true,0,NaN)));
  assert.throws(()=>e.knowledgeDNA({version:0,attempts:[],reviews:[]}));
  assert.throws(()=>e.selectDiagnostic(e.createState(),[items[0],items[0]]));
  assert.throws(()=>e.recordAttempt(seq([a('r','recall',true,10)]),a('r','recall',true,9)));
  assert.throws(()=>e.recordAttempt(seq([a('r','recall',true,10)]),a('r','recall',true,11,8000,'vocab')));
});
test('bounded record storage: event history and review records never exceed caps',()=>{
  let s=e.createState();for(let i=0;i<e.MAX_ATTEMPTS+5;i++)s=e.recordAttempt(s,a('r'+i,'recall',true,i));
  assert.equal(s.attempts.length,e.MAX_ATTEMPTS);assert.equal(s.reviews.length,e.MAX_REVIEWS);
  assert.equal(s.attempts[0].atMs,5);
});

test('canonicalState strips extra top-level/event/review fields on reload and export, without mutation',()=>{
  const base=JSON.parse(JSON.stringify(seq([a('r1','recall',true,0)])));
  base.privateProfile='SYNTHETIC-PII';base.attempts[0].freeAnswer='SYNTHETIC-ANSWER';base.reviews[0].notes='SYNTHETIC-NOTES';
  const before=JSON.stringify(base),safe=e.canonicalState(base);
  assert.equal(JSON.stringify(base),before);
  assert(!JSON.stringify(safe).includes('SYNTHETIC'));
  assert.deepEqual(safe,seq([a('r1','recall',true,0)]));
  assert(Object.isFrozen(safe)&&Object.isFrozen(safe.attempts[0])&&Object.isFrozen(safe.reviews[0]));
  assert.throws(()=>e.canonicalState({...base,attempts:[{...base.attempts[0],itemId:'someone@example.invalid'}]}));
  // IDs are bounded content tokens, not proof of non-personal semantics:
  // production caller must restrict IDs to known approved item-bank entries.
  assert.throws(()=>e.canonicalState({...base,attempts:[{...base.attempts[0],skillId:'x'.repeat(97)}]}));
});
