/* Trial hub. All learner practice stays on this device; no research enrollment or wallet writes. */
(function(){
'use strict';
const E=window.NVULearningEngine,C=window.NVUCoach,G=window.NVUGameProgression,V=window.NVUEvidence;
const host=document.getElementById('nvu-beta-hub');
if(!host||!E||!C||!G||!V)return;
const KEY='chyhab_beta_journey_v1', GAME='chyhab_beta_garden_v1', VERSION='2.0.0';
const bank=[
{id:'v1',skillId:'vocab',mode:'recall',difficulty:1,contextId:'school',q:'I borrow books from the ___.',answer:'library',hint:'A place with books.'},
{id:'v2',skillId:'vocab',mode:'recall',difficulty:2,contextId:'travel',q:'A ticket to a place and back is a ___ ticket.',answer:'return',hint:'Think of coming back.'},
{id:'v3',skillId:'vocab',mode:'recognition',difficulty:3,contextId:'work',q:'Choose the word meaning to make something better.',answer:'improve',choices:['improve','ignore','remove']},
{id:'v4',skillId:'vocab',mode:'transfer',difficulty:2,contextId:'community',q:'Our community ___ has thousands of books for everyone.',answer:'library',hint:'Use vocabulary in a new context.'},
{id:'v5',skillId:'vocab',mode:'recall',difficulty:3,contextId:'study',q:'Complete: To make my English better, I want to ___ it.',answer:'improve',hint:'A verb meaning make better.'},
{id:'v6',skillId:'vocab',mode:'transfer',difficulty:3,contextId:'sport',q:'Regular training can ___ your tennis skills.',answer:'improve',hint:'Use the same verb in another context.'},
{id:'g1',skillId:'grammar',mode:'recall',difficulty:1,contextId:'routine',q:'She ___ to school every morning. (go)',answer:'goes',hint:'Third-person singular, present simple.'},
{id:'g2',skillId:'grammar',mode:'recall',difficulty:2,contextId:'yesterday',q:'Yesterday we ___ football. (play)',answer:'played',hint:'Past simple.'},
{id:'g3',skillId:'grammar',mode:'recognition',difficulty:3,contextId:'travel',q:'Choose the correct sentence.',answer:'She has finished.',choices:['She has finished.','She have finished.','She has finish.']},
{id:'g4',skillId:'grammar',mode:'transfer',difficulty:2,contextId:'museum',q:'Last Saturday, we ___ a museum. (visit)',answer:'visited',hint:'Use the past simple in a different situation.'},
{id:'g5',skillId:'grammar',mode:'recall',difficulty:3,contextId:'finished',q:'She ___ already finished her homework. (have)',answer:'has',hint:'Present perfect, third person.'},
{id:'g6',skillId:'grammar',mode:'transfer',difficulty:3,contextId:'library',q:'He ___ already returned the book. (have)',answer:'has',hint:'Apply the same present perfect rule.'},
{id:'c1',skillId:'communication',mode:'recall',difficulty:1,contextId:'cafe',q:'Complete: Could I have a glass of ___?',answer:'water',hint:'A common drink; use the target word.'},
{id:'c2',skillId:'communication',mode:'recall',difficulty:2,contextId:'direction',q:'Excuse me, ___ is the nearest station?',answer:'where',hint:'Asking about a location.'},
{id:'c3',skillId:'communication',mode:'recognition',difficulty:3,contextId:'class',q:'Choose the polite request.',answer:'Could you help me?',choices:['Help me now.','Could you help me?','You help me.']},
{id:'c4',skillId:'communication',mode:'transfer',difficulty:2,contextId:'airport',q:'Excuse me, ___ is gate 12?',answer:'where',hint:'Ask about the location.'},
{id:'c5',skillId:'communication',mode:'recall',difficulty:3,contextId:'lesson',q:'Could you please ___ that? I did not hear it.',answer:'repeat',hint:'Say something again.'},
{id:'c6',skillId:'communication',mode:'transfer',difficulty:3,contextId:'phone',q:'Sorry, the line is unclear. Could you ___ your last sentence?',answer:'repeat',hint:'Ask politely to hear the words again.'}
];
const core=bank.map(({id,skillId,mode,difficulty,contextId})=>({id,skillId,mode,difficulty,contextId}));
const lookup=id=>bank.find(x=>x.id===id);
let state=E.createState(), garden=G.createPracticeState(), passport=null, coach=null, speech=null, current=null, start=0, feedback=null, session=null, finished=false;
const read=(k,f)=>{try{const raw=localStorage.getItem(k);return raw?JSON.parse(raw):f}catch(_){return f}};
const save=(k,d)=>{try{localStorage.setItem(k,JSON.stringify(d));return true}catch(_){return false}};
try{let s=E.canonicalState(read(KEY,state)); if(s.attempts.some(a=>!lookup(a.itemId)||lookup(a.itemId).skillId!==a.skillId||lookup(a.itemId).mode!==a.mode||lookup(a.itemId).difficulty!==a.difficulty||a.atMs>Date.now())||s.reviews.some(a=>!lookup(a.itemId)||lookup(a.itemId).skillId!==a.skillId||a.lastAtMs>Date.now()||a.dueAtMs>a.lastAtMs+15*E.DAY||a.hasIndependentRecall&&lookup(a.itemId).mode!=='recall'))throw Error('Invalid bank or clock');state=s}catch(_){}
try{let g=read(GAME,garden);G.gardenProgress(g);garden=g}catch(_){}
try{passport=V.createPassport({source:'demo',consent:false});passport.exportPassport()}catch(_){passport=null}
const $=s=>host.querySelector(s);
const say=(el,x)=>{el.textContent=String(x||'')};
const clean=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
const randomId=()=>{if(!globalThis.crypto?.getRandomValues)throw Error('Secure random unavailable');return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')};
window.NVUBetaAdaptiveLevel=()=>{try{if(!document.getElementById('nvu-adaptive-games')?.checked)return null;return E.recommendDifficulty(state,'vocab',2).level}catch(_){return null}};
const label={vocab:'Từ vựng',grammar:'Ngữ pháp',communication:'Giao tiếp',not_assessed:'Chưa có dữ liệu',limited_evidence:'Cần thêm lần thử',practice_candidate:'Nên ôn thêm',developing:'Đang tiến bộ',observed_strong_recall:'Ghi nhớ tốt trong mẫu đã làm'};
function show(name){host.querySelectorAll('[data-panel]').forEach(el=>el.hidden=el.dataset.panel!==name);host.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tab===name)));if(name!=='coach'&&speech)speech.cancel();renderProgress()}
function renderProgress(){
  const due=E.dueItems(state,Date.now()).filter(x=>lookup(x.itemId)?.mode==='recall');say($('#nvu-due'),due.length+' mục đến hạn ôn');
  const dna=E.knowledgeDNA(state,['vocab','grammar','communication']);const list=$('#nvu-dna');list.replaceChildren();
  for(const row of dna){const li=document.createElement('li');const r=row.recall;li.textContent=label[row.skillId]+' • '+label[row.gap]+' • Gọi lại đúng '+(r.accuracy==null?'—':Math.round(r.accuracy*100)+'%')+' ('+r.attempts+' lượt)';list.append(li)}
  const gp=G.gardenProgress(garden);say($('#nvu-garden'),gp.unlocked.join(' · ')+' | '+gp.practiceXp+' XP luyện tập (không đổi xu)');
  const rec=E.recommendDifficulty(state,'vocab',2);say($('#nvu-level'),'Độ khó luyện tập đề xuất '+rec.level+'/5; dữ liệu chỉ trong thiết bị này.');
  try{const p=passport?.exportPassport();const pulse=V.teacherPulse(p?.events||[],{source:'demo',minCount:10});say($('#nvu-pulse'),pulse.status==='aggregate'?'Tổng hợp nhóm demo: '+pulse.unique:'Chưa đủ người học để xuất bảng nhóm; không hiển thị cá nhân.');}catch(_){say($('#nvu-pulse'),'Chưa có dữ liệu tổng hợp.')}
  say($('#nvu-connection'),navigator.onLine?'Đang online; kết quả luyện tập lưu tại thiết bị.':'Offline; luyện tập cục bộ vẫn được. Không cộng xu khi chưa có xác nhận server.');
}
function nextQuestion(which){
  const now=Date.now();let id;
  if(which==='transfer'&&current&&finished){const pairs={v1:'v4',v5:'v6',g2:'g4',g5:'g6',c2:'c4',c5:'c6'};const known=pairs[current.id];if(known)id=E.selectTransferTask(core.filter(x=>x.id===known),current,{targetDifficulty:current.difficulty})?.id;}
  if(which==='due')id=E.dueItems(state,now).find(x=>lookup(x.itemId)?.mode==='recall')?.itemId;
  if(which==='diagnostic'){session=E.selectDiagnostic(state,core,{maxItems:6,suggestedMs:90000}).items.map(x=>x.id);id=session.shift();}
  if(which==='next'&&session?.length)id=session.shift();
  if(!id&&which==='transfer'){say($('#nvu-result'),'Chưa có câu chuyển giao phù hợp. Hãy luyện một câu trước.');return}
  if(!id&&which==='due'){say($('#nvu-result'),'Chưa tới hạn ôn. Lần đúng sớm không đẩy lùi lịch nhớ.');return}
  if(!id){const pool=bank.filter(x=>x.mode!=='transfer'&&x.id!==current?.id);const counts=id=>state.attempts.filter(x=>x.itemId===id).length;const distance=x=>Math.abs(x.difficulty-E.recommendDifficulty(state,x.skillId,2).level);pool.sort((a,b)=>counts(a.id)-counts(b.id)||distance(a)-distance(b));id=pool[0]?.id}
  current=lookup(id);if(!current)return;finished=false;start=performance.now();say($('#nvu-q'),current.q);say($('#nvu-type'),current.mode==='recognition'?'Nhận biết (không tính là nhớ độc lập)':current.mode==='transfer'?'Vận dụng ở ngữ cảnh mới':'Gọi lại độc lập');
  const choices=$('#nvu-choices'), input=$('#nvu-answer');choices.replaceChildren();input.value='';input.hidden=!!current.choices;
  for(const choice of current.choices||[]){const b=document.createElement('button');b.type='button';b.textContent=choice;b.addEventListener('click',()=>score(choice));choices.append(b)}
  $('#nvu-submit').hidden=!!current.choices;$('#nvu-submit').disabled=false;say($('#nvu-result'),'');if(!input.hidden)input.focus();
}
function score(answer){
  if(!current||finished||!clean(answer))return;
  const correct=clean(answer)===clean(current.answer);const now=Math.max(Date.now(),state.attempts.at(-1)?.atMs||0,...state.reviews.map(r=>r.lastAtMs));const ms=Math.max(0,Math.min(600000,Math.round(performance.now()-start)));
  finished=true;$('#nvu-submit').disabled=true;$('#nvu-choices').querySelectorAll('button').forEach(x=>x.disabled=true);
  const wasDue=E.dueItems(state,now).some(x=>x.itemId===current.id);
  try{state=E.recordAttempt(state,{itemId:current.id,skillId:current.skillId,mode:current.mode,correct,responseMs:ms,atMs:now,difficulty:current.difficulty})}catch(_){finished=false;$('#nvu-submit').disabled=false;$('#nvu-choices').querySelectorAll('button').forEach(x=>x.disabled=false);say($('#nvu-result'),'Không ghi được kết quả. Hãy thử một câu khác; dữ liệu cũ chưa bị xóa.');return}const persisted=save(KEY,state);
  try{const g=G.recordPractice(garden,{id:randomId(),completedItems:1,correctItems:correct?1:0});garden=g.state;save(GAME,garden)}catch(_){}
  try{if(document.getElementById('nvu-evidence-consent').checked){passport?.record('active');if(current.mode!=='recognition')passport?.record('assessment',{assessment_type:current.mode==='transfer'?'transfer':wasDue&&current.mode==='recall'?'retention':'baseline',score:correct?100:0});passport?.record('completed')}}catch(_){}
  say($('#nvu-result'),correct?'Đúng! '+(current.mode==='recall'?'Lịch ôn được cập nhật.':'Đã lưu loại minh chứng riêng.'):'Chưa đúng. Gợi ý: '+(current.hint||'Đọc lại yêu cầu.')+' Đáp án: '+current.answer);if(!persisted)$('#nvu-result').textContent+=' Dữ liệu chỉ tồn tại trong phiên này vì thiết bị không lưu được.';$('#nvu-answer').value='';renderProgress();
}
function resetCoach(){coach=C.createExplain({prompt:'Yesterday, she ___ to the library. (go)',answer:'went',hints:['Thì quá khứ đơn.','Động từ này bất quy tắc.'],correctionReason:'Với yesterday, dùng quá khứ đơn của động từ bất quy tắc.'});say($('#nvu-coach-q'),coach.getState().prompt);say($('#nvu-coach-result'),'');$('#nvu-coach-answer').value='';}
function coachState(s){say($('#nvu-coach-result'),s.attempted?(s.correct?'Đúng. Hãy thử tự đặt một câu mới.':s.reason+' Đáp án: '+s.answer):(s.hint||''));$('#nvu-coach-answer').value=''}
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
host.querySelectorAll('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>show(btn.dataset.tab)));
host.querySelectorAll('[data-task]').forEach(btn=>btn.addEventListener('click',()=>nextQuestion(btn.dataset.task)));
$('#nvu-submit').addEventListener('click',()=>score($('#nvu-answer').value));
$('#nvu-answer').addEventListener('keydown',ev=>{if(ev.key==='Enter')score(ev.target.value)});
$('#nvu-hint').addEventListener('click',()=>coachState(coach.hint()));
$('#nvu-coach-submit').addEventListener('click',()=>coachState(coach.attempt($('#nvu-coach-answer').value)));
$('#nvu-coach-retry').addEventListener('click',()=>coachState(coach.retry()));
$('#nvu-mic-notice').textContent=C.PRIVACY_NOTICE;
speech=C.createSpeech({lang:'en-US',onTranscript:r=>{if(r?.text)$('#nvu-speech-text').value=r.text;say($('#nvu-speech-status'),'Chỉ bản chép lời, không chấm phát âm.')},onState:s=>{say($('#nvu-speech-status'),s.status==='fallback'?'Không dùng được mic. Hãy nhập tay.':s.status==='listening'?'Đang nghe…':'Sẵn sàng.')}});
$('#nvu-mic').addEventListener('click',ev=>speech.startFromClick(ev,{consent:$('#nvu-mic-consent').checked}));
$('#nvu-stop-mic').addEventListener('click',()=>speech.stop());$('#nvu-mic-consent').addEventListener('change',e=>{if(!e.target.checked)speech.cancel()});
$('#nvu-manual').addEventListener('click',()=>speech.manual($('#nvu-speech-text').value));
$('#nvu-quest').addEventListener('click',()=>{let q=G.createClassQuest('demo-quest',12);for(const p of ['demo-a','demo-b','demo-c'])q=G.addClassQuestContribution(q,{eventId:'demo-'+p,participant:p,units:3}).state;const s=G.classQuestSummary(q);say($('#nvu-quest-result'),'Mô phỏng 3 người chơi: '+s.progress+'/'+s.goal+' nhiệm vụ nhóm. Không dùng dữ liệu thật.');});
$('#nvu-duel').addEventListener('click',()=>{const left={playerId:'demo-left',level:2,learnedPool:['demo-a','demo-b','demo-c'],profileRevision:'demo-v1'}, right={playerId:'demo-right',level:2,learnedPool:['demo-a','demo-b','demo-c'],profileRevision:'demo-v1'};const result=G.fairDuel(left,right,()=>false);say($('#nvu-duel-check'),'Kiểm tra ghép trận: '+(result.eligible?'Có hồ sơ máy chủ hợp lệ':'Chưa xác minh cấp độ qua máy chủ. Dùng phòng mời hiện có, không cấp xu từ client.'));if(typeof window.openMatchGameModal==='function')window.openMatchGameModal();});
$('#nvu-export').addEventListener('click',()=>{try{download({schema:1,scope:'local-beta-not-research',practice:E.canonicalState(state),passport:passport?.exportPassport()||null},'chyhab-local-passport.json')}catch(_){say($('#nvu-data-status'),'Không xuất được dữ liệu.')}});
$('#nvu-delete').addEventListener('click',()=>{if(!window.confirm('Xóa dữ liệu Hành trình trên thiết bị này? Không xóa ví hoặc dữ liệu app cũ.'))return;try{localStorage.removeItem(KEY);localStorage.removeItem(GAME);localStorage.removeItem(V.storageKey);if(localStorage.getItem(KEY)!==null||localStorage.getItem(GAME)!==null||localStorage.getItem(V.storageKey)!==null)throw Error('Delete not confirmed');state=E.createState();garden=G.createPracticeState();feedback=null;say($('#nvu-data-status'),'Đã xóa hành trình cục bộ.');renderProgress()}catch(_){say($('#nvu-data-status'),'Không thể xóa. Hãy kiểm tra cài đặt lưu trữ.')}});
$('#nvu-feedback').addEventListener('click',()=>{try{feedback=V.feedbackMetadata({category:$('#nvu-feedback-category').value,severity:'medium',page:'practice',release:VERSION});download(feedback,'chyhab-feedback.json');say($('#nvu-data-status'),'Đã tạo file phản hồi. Không tự gửi.') }catch(_){say($('#nvu-data-status'),'Không tạo được phản hồi.')}});
window.addEventListener('online',renderProgress);window.addEventListener('offline',renderProgress);window.addEventListener('pagehide',()=>speech.dispose());
resetCoach();renderProgress();show('learn');
})();