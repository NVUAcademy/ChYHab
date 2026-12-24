'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createExplain,createSpeech,PRIVACY_NOTICE}=require('../js/nvu-coach.js');
const options={prompt:'What is the past tense of go?',answer:'went',hints:['The answer is went','Think of an irregular verb.'],correctionReason:'Go has an irregular past form.',aliases:['WENT.']};
test('no answer or reason before genuine attempt; leaking hint omitted',()=>{
 const c=createExplain(options); assert.equal(c.getState().answer,null); assert.equal(c.getState().reason,null);
 assert.equal(c.hint().hint,'Think of an irregular verb.'); assert.equal(c.hint().answer,null);
 assert.equal(c.attempt('  ').attempted,false); assert.equal(c.attempt('!').answer,null);
 assert.equal(c.attempt('a'.repeat(401)).answer,null);
});
test('one correction reason then retry, no learner submission retained',()=>{
 const c=createExplain(options);const wrong=c.attempt('goed');
 assert.equal(wrong.correct,false);assert.equal(wrong.reason,options.correctionReason);assert.equal(wrong.answer,'went');assert.equal(wrong.canRetry,true);
 assert.equal(JSON.stringify(wrong).includes('goed'),false);assert.equal(c.attempt('went').attempts,1);
 const again=c.retry();assert.equal(again.answer,null);assert.equal(again.reason,null);assert.equal(again.attempted,false);
 const correct=c.attempt(' WENT. ');assert.equal(correct.correct,true);assert.equal(correct.reason,null);assert.equal(correct.attempts,2);assert.equal(correct.canRetry,false);
});
test('invalid and alias hints refused; deterministic normalization',()=>{
 assert.throws(()=>createExplain({prompt:'p',answer:'!'}),/Answer/);
 const c=createExplain({prompt:'Answer?',answer:'Paris',aliases:['City of Paris'],hints:['The answer is Paris','City of Paris please'],correctionReason:'Check the city.'});
 assert.ok(!String(c.hint().hint).toLowerCase().includes('paris'));assert.equal(c.attempt('CITY OF PARIS').correct,true);
});
function fakes(overrides={}) {
 let instances=[],events=[],states=[],timers=new Map(),seq=0;
 class Fake {
  constructor(){instances.push(this);this.processLocally=false;}
  start(){this.starts=(this.starts||0)+1;if(this.onstart)this.onstart();}
  stop(){this.stops=(this.stops||0)+1;}
  abort(){this.aborts=(this.aborts||0)+1;}
 }
 const env={SpeechRecognition:Fake,navigator:{userActivation:{isActive:true}},
   setTimeout(fn){timers.set(++seq,fn);return seq;},clearTimeout(id){timers.delete(id);},...overrides};
 const c=createSpeech({env,onTranscript:r=>events.push(r),onState:s=>states.push(s)});
 return {c,env,instances,events,states,timers};
}
const click={type:'click',isTrusted:true};
function finalResult(text){return {resultIndex:0,results:[{isFinal:true,0:{transcript:text,confidence:.98}}]};}
test('no constructor or permission prompt on init, untrusted click, or refusal',()=>{
 const {c,instances}=fakes();assert.equal(instances.length,0);assert.equal(c.getState().mode,'manual');
 assert.equal(c.startFromClick(click,{consent:false}).fallback,'manual-choice');
 c.startFromClick({type:'click',isTrusted:false},{consent:true});c.startFromClick(null,{consent:true});c.startFromClick({type:'change',isTrusted:true},{consent:true});
 assert.equal(instances.length,0);
});
test('requires active user activation when browser exposes it',()=>{
 const {c,instances}=fakes({navigator:{userActivation:{isActive:false}}});
 assert.equal(c.startFromClick(click,{consent:true}).fallback,'manual-choice');assert.equal(instances.length,0);
});
test('direct mock object fails native event constructor guard',()=>{
 const {c,instances}=fakes({Event:class NativeEvent{}});
 c.startFromClick(click,{consent:true});assert.equal(instances.length,0);
});
test('unsupported/no microphone offers manual input; no auto retry',()=>{
 const {c,instances,events}=fakes({SpeechRecognition:undefined});
 assert.equal(c.startFromClick(click,{consent:true}).fallback,'unsupported');
 assert.equal(instances.length,0);const result=c.manual('I went.');assert.equal(result.text,'I went.');assert.equal(result.source,'manual');assert.equal(result.pronunciationScore,null);
 assert.equal(events.length,1);assert.equal(JSON.stringify(c.getState()).includes('I went'),false);
});
test('explicit trusted click requests single recognizer with local preference and no interim result',()=>{
 const {c,instances,events,timers}=fakes();
 assert.match(c.getState().privacyNotice,/may process audio remotely/);
 assert.equal(c.startFromClick(click,{consent:true}).status,'listening');assert.equal(instances.length,1);
 const r=instances[0];assert.equal(r.lang,'en-US');assert.equal(r.processLocally,true);assert.equal(r.continuous,false);assert.equal(r.interimResults,false);
 c.startFromClick(click,{consent:true});assert.equal(instances.length,1);
 r.onresult({resultIndex:0,results:[{isFinal:false,0:{transcript:'interim'}}]});assert.equal(events.length,0);
 r.onresult(finalResult('I went yesterday.'));assert.equal(events.length,1);assert.equal(events[0].source,'speech-transcript');assert.equal(events[0].pronunciationScore,null);
 assert.equal(r.aborts,1);assert.equal(timers.size,0);assert.equal(c.getState().status,'transcribed');assert.equal(JSON.stringify(c.getState()).includes('I went'),false);
});
for(const [err,expected] of [['not-allowed','permission-denied'],['audio-capture','no-mic'],['network','speech-unavailable'],['no-speech','no-speech'],['language-not-supported','local-language-unavailable']])test('mic error '+err+' falls back and never retries',()=>{
 const {c,instances,timers,events}=fakes();c.startFromClick(click,{consent:true});const r=instances[0];r.onerror({error:err,message:'sensitive audio details'});
 assert.equal(c.getState().status,'fallback');assert.equal(c.getState().fallback,expected);assert.equal(instances.length,1);assert.equal(events.length,0);assert.equal(timers.size,0);assert.equal(r.aborts,1);
 assert.equal(JSON.stringify(c.getState()).includes('sensitive'),false);assert.equal(c.manual('manual retry').source,'manual');
});
test('timeout aborts, never auto-retries',()=>{
 const {c,instances,timers}=fakes();c.startFromClick(click,{consent:true});[...timers.values()][0]();
 assert.equal(c.getState().fallback,'timeout');assert.equal(instances[0].aborts,1);assert.equal(instances.length,1);
});
test('cancel ignores late callbacks and manual aborts in-progress mic',()=>{
 const {c,instances,events}=fakes();c.startFromClick(click,{consent:true});const late=instances[0].onresult;
 c.cancel();late(finalResult('private stale text'));assert.equal(events.length,0);
 c.startFromClick(click,{consent:true});c.manual('typed text');assert.equal(instances[1].aborts,1);assert.equal(events.length,1);
 const state=c.dispose();assert.equal(state.status,'closed');c.startFromClick(click,{consent:true});assert.equal(instances.length,2);assert.equal(c.manual('not allowed'),null);
});
test('stop allows final result; no-final end falls back',()=>{
 const {c,instances,events}=fakes();c.startFromClick(click,{consent:true});assert.equal(c.stop().status,'stopping');
 instances[0].onresult(finalResult('Hello.'));assert.equal(events.length,1);
 c.startFromClick(click,{consent:true});instances[1].onend();assert.equal(c.getState().fallback,'no-final-transcript');
});
test('throwing recognizer start handled; text remains available',()=>{
 const {c,events}=fakes({SpeechRecognition:class Bad{start(){throw Error('private provider details')}abort(){}}});
 assert.equal(c.startFromClick(click,{consent:true}).fallback,'start-failed');assert.equal(c.manual('typed').text,'typed');assert.equal(events.length,1);
 assert.match(PRIVACY_NOTICE,/not a pronunciation score/);
});
test('overlong native or typed input rejected instead of persisted',()=>{
 const {c,instances,events}=fakes();assert.equal(c.manual('x'.repeat(401)),null);c.startFromClick(click,{consent:true});
 instances[0].onresult(finalResult('x'.repeat(401)));assert.equal(events.length,0);c.cancel();
});
