const test=require('node:test');
const assert=require('node:assert/strict');
const {languageTip,practiceTip}=require('../js/buddy-feedback');
const {coach}=require('../local.cjs');

test('ChyBuddy catches known errors before asking the local model',()=>{
  assert.match(languageTip('She give me advice about a book every day.'),/she gives/);
  assert.match(languageTip('I need an advice about this book.'),/a piece of advice/);
  assert.match(languageTip('Yesterday I buy a book and ask for advice.'),/bought.*asked/);
  assert.match(languageTip('My friend give me advice about a book yesterday.'),/gave/);
  assert.match(languageTip('I am agree.'),/I agree/);
  assert.match(languageTip('He don’t read.'),/doesn’t/);
});

test('ChyBuddy avoids common false positives on time and auxiliary verbs',()=>{
  for(const sentence of [
    'She gives me advice every day.','Does she give you advice?', 'She did not go yesterday.',
    'I read an advice column.', 'I need some advice about this book.',
    'I go to school every day. Yesterday I bought a book and asked for advice.',
    'I need the book I bought yesterday.', 'I need a receipt from yesterday.',
    'My friend gave me advice about a book yesterday.', 'I went shopping yesterday.',
    'If I buy a book, will you give me advice?', 'I am agreeing with you.'
  ]) assert.equal(languageTip(sentence),'',sentence);
});

test('ChyBuddy recognises target phrases and missing words without matching substrings',()=>{
  const terms=['book','advice'];
  assert.match(practiceTip('I bought a book yesterday.',terms),/“advice”/);
  assert.match(practiceTip('My notebook has advice.',terms),/“book”/);
  assert.equal(practiceTip('These books have great advice.',terms),'');
  assert.equal(practiceTip('I am keen on horse riding!',['be keen on','horse-riding']),'');
  assert.equal(practiceTip('We went cycling and made paper flowers.',['make paper flowers','go cycling']),'');
  assert.match(practiceTip('We made a card.',['make paper flowers']),/“make paper flowers”/);
  assert.match(practiceTip('The cat disappeared.',['appear']),/“appear”/);
});

test('ChyBuddy asks for context when a learner only echoes both terms',()=>{
  for(const reply of ['book · advice','Advice and books','book, advice!',
    'My words are book and advice.', 'The two expressions are advice and book.',
    'We could read together and find “book” and “advice” in our story.',
    'I wrote down "advice" and "book".', "Can you spell 'advice' and 'book'?"]) {
    assert.match(practiceTip(reply,['book','advice']),/sentence/);
  }
  assert.match(practiceTip('I can find “be keen on” and “horse-riding” on the card.',
    ['horse-riding','be keen on']),/sentence/);
  for(const reply of ['I followed your “advice” and bought this “book”.',
    'She wrote, “Can you give me some advice about a book?”',
    'I chose a book and asked for advice.']) {
    assert.equal(practiceTip(reply,['book','advice']),'',reply);
  }
});

test('ChyBuddy recognises contractions without treating a missing verb as a full phrase',()=>{
  const targets=['be keen on','horse-riding'];
  for(const subject of ["I'm",'I’m',"He's","She's","We're",'You’re','They’re']) {
    assert.equal(practiceTip(subject+' keen on horse-riding.',targets),'',subject);
  }
  assert.match(practiceTip('I keen on horse-riding.',targets),/be keen on/);
  assert.equal(practiceTip('I’m keen on cycling.',['be keen on','cycling']),'');
});

test('the local coach asks a question and cannot rewrite a learner’s timeline during practice',async()=>{
  const answer='My friend gave me advice about a book yesterday.';
  const chat={role:'Mentor',topic:'A reading club',words:['book','advice'],
    messages:[{mine:false,text:'Try two words.'},{mine:true,text:'a book'},
      {mine:false,text:'Try again.'},{mine:true,text:answer}]};
  const reply=content=>async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    assert.equal(options.redirect,'error');
    const {messages}=JSON.parse(options.body);
    assert.deepEqual(messages.slice(1),[{role:'user',content:answer}]);
    return {ok:true,json:async()=>({message:{content}})};
  };
  for(const bad of [
    'Your friend gave you advice last week, not yesterday. Did it help?',
    'What advice did your friend give you last week?',
    'Did you mean last Friday?',
    'Correct your grammar.',
    'What is the book about? Who wrote it?'
  ]) assert.deepEqual(await coach(chat,reply(bad)),{skipped:true});
  for(const text of ['What did your friend say about the book?', 'Did that happen yesterday?']) {
    assert.deepEqual(await coach(chat,reply(text)),{text});
  }
  await assert.rejects(coach(chat,reply('   ')),/unavailable/);
  await assert.rejects(coach({...chat,role:'Crush'},reply('Hello?')),/Invalid chat/);
});

test('continued local conversation uses at most six recent messages',async()=>{
  const messages=Array.from({length:12},(_,i)=>({mine:i%2===1,text:'sample '+i}));
  const text='That sounds like a great idea. What would you do first?';
  const result=await coach({role:'Classmate',topic:'Planning',words:['project','teamwork'],messages},
    async(url,options)=>{
      const sent=JSON.parse(options.body).messages;
      assert.deepEqual(sent.slice(-6).map(m=>m.content),messages.slice(-6).map(m=>m.text));
      assert.ok(sent.every(m=>!m.content.includes('sample 0')));
      return {ok:true,json:async()=>({message:{content:text}})};
    });
  assert.deepEqual(result,{text});
});

test('free chat lets every role except Mentor talk openly with recent history',async()=>{
  const messages=Array.from({length:16},(_,i)=>({mine:i%2===1,text:'msg '+i}));
  let seen;
  const request=async(url,options)=>{
    seen=JSON.parse(options.body);
    return {ok:true,json:async()=>({message:{content:' Haha me too! What toppings do you like? '}})};
  };
  for(const role of ['Friend','Classmate','Work']) {
    const result=await coach({role,free:true,topic:'Food & Drinks',words:[],messages},request);
    assert.deepEqual(result,{text:'Haha me too! What toppings do you like?'});
    assert.match(seen.messages[0].content,/Food & Drinks/);
    assert.match(seen.messages[0].content,/Never correct/);
    assert.equal(seen.messages.length,13);
    assert.equal(seen.messages.at(-1).content,'msg 15');
  }
  await assert.rejects(coach({role:'Mentor',free:true,topic:'x',words:[],messages},request),/Invalid chat/);
  await assert.rejects(coach({role:'Friend',free:true,topic:'x',words:[],messages:messages.slice(0,1)},request),/Invalid chat/);
  await assert.rejects(coach({role:'Friend',free:true,topic:'x',words:[],messages},async()=>({ok:true,json:async()=>({message:{content:' '}})})),/unavailable/);
});

test('free chat streams the reply piece by piece and rejects a non-learner turn',async()=>{
  const {freeStream}=require('../local.cjs');
  const lines=['{"message":{"content":"Hi"}}\n{"message":{"con','tent":" there"}}\n','{"done":true}\n'];
  let sent;
  const request=async(url,init)=>{
    sent=JSON.parse(init.body);
    return {ok:true,body:(async function*(){for(const l of lines) yield Buffer.from(l);})()};
  };
  const messages=[{text:'hello',mine:true}];
  const parts=[];
  for await(const text of freeStream({role:'Friend',topic:'x',messages},new AbortController().signal,request)) parts.push(text);
  assert.deepEqual(parts,['Hi',' there']);
  assert.equal(sent.stream,true);
  await assert.rejects(async()=>{for await(const _ of freeStream({role:'Mentor',topic:'x',messages},new AbortController().signal,request));},/Invalid chat/);
});
