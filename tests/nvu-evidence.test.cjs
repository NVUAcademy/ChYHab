const {test} = require('node:test');
const assert = require('node:assert/strict');
const evidence = require('../js/nvu-evidence.js');
const stamp='2026-12-20T01:02:03.456Z';
const id=(n,p)=>p+n.toString(16).padStart(32,'0');
function row(n,actor, kind='active',extra={}) {
  return {schema:1,event_id:id(n,'e_'),actor_id:id(actor,'p_'),ts:stamp,source:'demo',consent:false,actor_type:'learner',kind,...extra};
}
function memory() {
  const m=new Map();
  return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
test('valid exact event; direct PII/extra fields and malformed IDs/timestamps rejected',()=>{
  assert.equal(evidence.validateEvent(row(1,1)),true);
  for(const x of [{...row(1,1),name:'synthetic-name'},{...row(1,1),actor_id:'name@example.invalid'},{...row(1,1),ts:'2026-02-31T00:00:00.000Z'},{...row(1,1),consent:'yes'},{...row(1,1),source:'other'}])assert.equal(evidence.validateEvent(x),false);
});
test('assessment needs score and stage within bounds',()=>{
  assert.equal(evidence.validateEvent(row(1,1,'assessment',{assessment_type:'retention',score:80})),true);
  for(const score of [-1,101,0.5,true,'80'])assert.equal(evidence.validateEvent(row(1,1,'assessment',{assessment_type:'retention',score})),false);
  assert.equal(evidence.validateEvent(row(1,1,'assessment')),false);
});
test('teacher pulse suppresses small cohort without returning IDs or exact counts',()=>{
  const r=evidence.teacherPulse([row(1,1),row(2,2)],{minCount:5});
  assert.equal(r.status,'suppressed');assert.equal('unique' in r,false);assert.equal(JSON.stringify(r).includes(id(1,'p_')),false);
});
test('teacher pulse suppresses small cell and complement, cannot lower threshold below 5',()=>{
  const rows=Array.from({length:10},(_,i)=>row(i+1,i+1));
  rows.push(row(100,1,'completed'));
  assert.equal(evidence.teacherPulse(rows,{minCount:5}).status,'suppressed');
  const allButOne=rows.slice(0,10).concat(Array.from({length:9},(_,i)=>row(i+100,i+1,'completed')));
  assert.equal(evidence.teacherPulse(allButOne,{minCount:5}).status,'suppressed');
  assert.equal(evidence.teacherPulse(rows,{minCount:1}).status,'suppressed');
});
test('teacher pulse counts real distinct pseudonyms not events and excludes bot/internal, source mix',()=>{
  const rows=Array.from({length:10},(_,i)=>row(i+1,i+1,'active'));
  rows.push(...Array.from({length:5},(_,i)=>row(i+100,i+1,'completed')));
  rows.push(row(200,99,'active',{actor_type:'bot'}),row(201,99),row(202,98,'active',{actor_type:'internal'}),row(203,98),row(204,97,'active',{source:'synthetic'}), rows[0]);
  const r=evidence.teacherPulse(rows,{minCount:5,source:'demo'});
  assert.deepEqual(r,{status:'aggregate',scope:'whole-cohort',source:'demo',minCount:5,unique:10,active:10,completed:5});
});
test('research actor lacking consent on any accepted-source row excluded, conflicting ID dropped',()=>{
  const rows=Array.from({length:5},(_,i)=>row(i+1,i+1,'active',{source:'research',consent:true}));
  rows.push(row(100,6,'active',{source:'research',consent:true}), row(101,6,'active',{source:'research',consent:false}));
  rows.push(row(102,8,'active',{source:'research',consent:true}),row(102,8,'completed',{source:'research',consent:true}));
  assert.equal(evidence.teacherPulse(rows,{source:'research',minCount:5}).unique,5);
});
test('passport is local-only, no write on construction; records timestamps, exports copy and deletes',()=>{
  const storage=memory(), p=evidence.createPassport({storage,clock:()=>stamp});
  assert.equal(storage.getItem(evidence.storageKey),null);
  const e=p.record('active');
  assert.equal(e.ts,stamp);assert.match(e.actor_id,/^p_[a-f0-9]{32}$/);
  p.record('assessment',{assessment_type:'baseline',score:70});
  const x=p.exportPassport();assert.equal(x.events.length,2);assert.equal(x.scope,'local-export');assert.equal(x.exported_at,stamp);
  x.events[0].kind='completed';assert.equal(p.exportPassport().events[0].kind,'active');
  assert.equal(p.deletePassport(),true);assert.equal(p.exportPassport().events.length,0);
});
test('passport rejects free text, research lacks explicit consent, and cross-source reuse',()=>{
  const storage=memory(), p=evidence.createPassport({storage,clock:()=>stamp});
  assert.throws(()=>p.record('active',{comment:'bad'}));
  assert.throws(()=>evidence.createPassport({storage,source:'research',consent:'true'}));
  p.record('active');
  const r=evidence.createPassport({storage,source:'research',consent:true,clock:()=>stamp});
  assert.throws(()=>r.record('active'));
  p.deletePassport();assert.equal(r.record('active').consent,true);
});
test('corrupt storage does not overwrite or silently reset existing data',()=>{
  const storage=memory();storage.setItem(evidence.storageKey,'{invalid');
  const p=evidence.createPassport({storage,clock:()=>stamp});
  assert.throws(()=>p.record('active'));assert.equal(storage.getItem(evidence.storageKey),'{invalid');
});
test('feedback allowlist has timestamp and no user or free-text field',()=>{
  const data={category:'bug',severity:'medium',page:'practice',release:'1.2.3'};
  const r=evidence.feedbackMetadata(data,()=>stamp);
  assert.equal(r.ts,stamp);assert.equal(r.category,'bug');assert.equal('actor_id' in r,false);
  assert.throws(()=>evidence.feedbackMetadata({...data,freeText:'synthetic note'}));
  assert.throws(()=>evidence.feedbackMetadata({...data,release:'me@example.invalid'}));
});
test('malformed options fail closed without returning counts',()=>{
  assert.equal(evidence.teacherPulse([],null).status,'suppressed');
  assert.equal(evidence.teacherPulse([],{source:''}).status,'suppressed');
  assert.throws(()=>evidence.createPassport(null));
});
test('malformed research assessment, unlabelled row, sparse row and missing consent suppress whole cohort',()=>{
  const rows=Array.from({length:10},(_,i)=>row(i+1,i+1,'active',{source:'research',consent:true}));
  const mal=row(100,100,'assessment',{source:'research',consent:true,assessment_type:'retention',score:999});
  const missingConsent=row(101,101,'active',{source:'research',consent:true}); delete missingConsent.consent;
  const missingSource=row(102,102,'active',{source:'research',consent:true}); delete missingSource.source;
  assert.equal(evidence.teacherPulse(rows,{source:'research'}).status,'aggregate');
  const sparse=Array(11); for(let i=0;i<10;i++) sparse[i]=rows[i];
  for(const dirty of [rows.concat(mal),rows.concat(missingConsent),rows.concat(missingSource),sparse,rows.concat(null)]){
    const r=evidence.teacherPulse(dirty,{source:'research'});
    assert.equal(r.status,'suppressed');
    assert.equal('unique' in r,false);
  }
});
