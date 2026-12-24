const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const g=require('../js/nvu-game-progression.js');
const practice=(id,correctItems=10)=>({id,completedItems:10,correctItems});
test('Bloomville earns local practice XP and unlocks milestone; no wallet reward',()=>{
 let s=g.createPracticeState();s=g.recordPractice(s,practice('p1')).state;s=g.recordPractice(s,practice('p2')).state;
 const r=g.gardenProgress(s);assert.equal(r.practiceXp,12);assert.deepEqual(r.unlocked,['Seed','Sprout']);assert.equal(r.spendableReward,0);assert.equal(r.mode,'local-practice-only');
});
test('duplicate and invalid practice sessions cannot inflate points',()=>{
 const s=g.recordPractice(g.createPracticeState(),practice('p1')).state;
 assert.equal(g.recordPractice(s,practice('p1')).earnedPracticeXp,0);assert.throws(()=>g.recordPractice(s,practice('p2',11)),/invalid/);
});
test('practice validates score, unknown fields and state; original immutable',()=>{
 const s=g.createPracticeState();assert.throws(()=>g.recordPractice(s,practice('p',11)),/invalid/);
 assert.throws(()=>g.recordPractice(s,{...practice('p'),coins:100}),/invalid/);assert.equal(s.practiceXp,0);
 const r=g.recordPractice(s,practice('p'));assert.equal(s.practiceXp,0);assert.equal(r.state.practiceXp,6);
});
const profile=(playerId,extra={})=>({playerId,level:4,learnedPool:['a','b','c','d'],profileRevision:'r1',...extra});
test('fair duel verified close level and common learned pool; reward zero',()=>{
 const r=g.fairDuel(profile('a'),profile('b',{level:5,learnedPool:['x','a','b','c']}),()=>true);
 assert.equal(r.eligible,true);assert.deepEqual(r.questionPool,['a','b','c']);assert.equal(r.reward,0);
});
test('duel rejects spoof flag, level gaps, tiny shared pool and same player',()=>{
 assert.equal(g.fairDuel(profile('a'),profile('b'),()=>1).eligible,false);
 assert.equal(g.fairDuel(profile('a'),profile('b',{level:6}),()=>true).reason,'level-gap');
 assert.equal(g.fairDuel(profile('a'),profile('b',{learnedPool:['x','a']}),()=>true).eligible,false);
 assert.equal(g.fairDuel(profile('a'),profile('a'),()=>true).reason,'same-player');
 assert.equal(g.fairDuel({...profile('a'),verified:true},profile('b'),()=>true).eligible,false);
});
test('class quest only aggregate for at least three pseudonymous contributors',()=>{
 let s=g.createClassQuest('q',18);s=g.addClassQuestContribution(s,{eventId:'e1',participant:'p1',units:6}).state;
 assert.equal(g.classQuestSummary(s).progress,null);
 s=g.addClassQuestContribution(s,{eventId:'e2',participant:'p2',units:6}).state;
 s=g.addClassQuestContribution(s,{eventId:'e3',participant:'p3',units:6}).state;
 const r=g.classQuestSummary(s);assert.equal(r.complete,true);assert.equal(r.progress,18);assert.equal(JSON.stringify(r).includes('p1'),false);
});
test('quest cap and dedup are deterministic',()=>{
 let s=g.createClassQuest('q',30);const e={eventId:'e1',participant:'p',units:10};s=g.addClassQuestContribution(s,e).state;
 assert.equal(g.addClassQuestContribution(s,e).status,'duplicate');s=g.addClassQuestContribution(s,{...e,eventId:'e2'}).state;
 assert.equal(g.addClassQuestContribution(s,{...e,eventId:'e3'}).status,'participant-cap');assert.throws(()=>g.addClassQuestContribution(s,{...e,eventId:'e4',units:11}),/invalid/);
});
const action=(actionId='a1')=>({actionId,kind:'practice',referenceId:'r1',createdAt:100});
const receipt=(extra={})=>({version:1,receiptId:'rc1',accountScope:'scope1',actionId:'a1',kind:'practice',referenceId:'r1',status:'accepted',rewardUnits:5,issuedAt:120,...extra});
function queued(){return g.enqueueOfflineAction(g.createSyncState('scope1'),action()).state;}
function attempted(){return g.markSyncAttempt(queued(),['a1'],100).state;}
test('offline queue idempotent, detects conflicting identifiers, forbids client rewards',()=>{
 const s=queued();assert.equal(g.enqueueOfflineAction(s,action()).status,'duplicate');
 assert.equal(g.enqueueOfflineAction(s,{...action(),referenceId:'other'}).status,'id-conflict');
 assert.throws(()=>g.enqueueOfflineAction(s,{...action('a2'),rewardUnits:50}),/invalid/);assert.equal(g.nextSyncBatch(s,99).length,0);
});
test('explicit sync attempt cooldown and exponential retry; immutable intent',()=>{
 const s=queued();assert.equal(g.nextSyncBatch(s,100).length,1);const a=g.markSyncAttempt(s,['a1'],100).state;
 assert.equal(s.pending[0].attempts,0);assert.equal(g.nextSyncBatch(a,3099).length,0);assert.equal(g.markSyncAttempt(a,['a1'],3099).status,'cooldown-or-not-ready');
 assert.equal(g.nextSyncBatch(a,3100).length,1);const b=g.markSyncAttempt(a,['a1'],3100).state;assert.equal(b.pending[0].nextAttemptAt,9100);
});
test('offline receipt verifier must be actual strict callback, unknown and mismatched receipts fail',()=>{
 const s=attempted();assert.equal(g.applyServerReceipt(s,receipt(),()=>false).status,'verification-required');
 assert.equal(g.applyServerReceipt(s,receipt(),()=>({verified:true})).status,'verification-required');
 assert.equal(g.applyServerReceipt(s,receipt({accountScope:'other'}),()=>true).status,'invalid-receipt');
 assert.equal(g.applyServerReceipt(s,receipt({referenceId:'other'}),()=>true).status,'unbound-receipt');
 assert.equal(g.applyServerReceipt(queued(),receipt(),()=>true).status,'unbound-receipt');
});
test('verified receipt acknowledgement dedup, conflict, no local wallet mutation',()=>{
 const s=attempted(),r=g.applyServerReceipt(s,receipt(),()=>true);assert.equal(r.status,'receipt-acknowledged');assert.equal(r.rewardMutation,false);
 assert.equal(r.state.pending.length,0);assert.equal(r.state.resolved.length,1);assert.equal(Object.hasOwn(r.state,'rewardUnits'),false);
 assert.equal(g.applyServerReceipt(r.state,receipt(),()=>true).status,'duplicate-receipt');
 assert.equal(g.applyServerReceipt(r.state,receipt({receiptId:'rc2'}),()=>true).status,'receipt-conflict');
 assert.equal(g.enqueueOfflineAction(r.state,action()).status,'already-resolved');
});
test('rejected receipts settle intent with zero reward only',()=>{
 const s=attempted();assert.equal(g.applyServerReceipt(s,receipt({status:'rejected'}),()=>true).status,'invalid-receipt');
 const r=g.applyServerReceipt(s,receipt({status:'rejected',rewardUnits:0}),()=>true);assert.equal(r.serverStatus,'rejected');assert.equal(r.rewardMutation,false);
});
test('UMD browser global is available without Node-specific APIs',()=>{
 const context={};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../js/nvu-game-progression.js'),'utf8'),context);
 assert.equal(typeof context.NVUGameProgression.createPracticeState,'function');
 assert.equal(context.NVUGameProgression.createPracticeState().practiceXp,0);
});


test('forged garden progress with impossible XP-to-completion relation fails closed',()=>{
 const empty=g.createPracticeState();
 assert.throws(()=>g.gardenProgress({...empty,practiceXp:6000}),/invalid practice state/);
 assert.throws(()=>g.gardenProgress({...empty,completed:['p1'],practiceXp:7}),/invalid practice state/);
 assert.throws(()=>g.gardenProgress({...empty,completed:['p1'],practiceXp:0}),/invalid practice state/);
 assert.throws(()=>g.gardenProgress({...empty,completed:['p1','p1'],practiceXp:2}),/invalid practice state/);
 assert.equal(g.gardenProgress({...empty,completed:['p1'],practiceXp:6}).practiceXp,6);
});
test('forged quest state with more than twenty units per participant fails closed',()=>{
 const initial=g.createClassQuest('q',30);
 const events=[{eventId:'e1',participant:'p1',units:10},{eventId:'e2',participant:'p1',units:10},{eventId:'e3',participant:'p1',units:1},{eventId:'e4',participant:'p2',units:10},{eventId:'e5',participant:'p3',units:10}];
 const forged={...initial,events};
 assert.throws(()=>g.classQuestSummary(forged),/invalid quest state/);
 assert.throws(()=>g.addClassQuestContribution(forged,{eventId:'e6',participant:'p3',units:1}),/invalid quest state/);
 assert.equal(g.classQuestSummary({...initial,events:events.filter(e=>e.eventId!=='e3')}).complete,true);
});
test('a server receipt predating the pending action is rejected even if verifier says true',()=>{
 const s=g.markSyncAttempt(g.enqueueOfflineAction(g.createSyncState('scope1'),{...action(),createdAt:1000}).state,['a1'],1000).state;
 const r=g.applyServerReceipt(s,receipt({issuedAt:1}),()=>true);
 assert.equal(r.status,'unbound-receipt');assert.deepEqual(r.state,s);assert.equal(r.rewardMutation,false);
 assert.equal(g.applyServerReceipt(s,receipt({issuedAt:1000}),()=>true).status,'receipt-acknowledged');
});
