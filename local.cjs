'use strict';
// Loopback only. Account data is in private SQLite, never in the static asset tree.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {duel,vocab,shop}=require('./duel.cjs');
const bank=require('./wallet/service.cjs');
let wallet;
const {gameCatalog}=require('./js/game-pool.js');
const flipRoom=require('./flip-room.cjs').local(new Set(gameCatalog(vocab).map(w=>w.id)));
function practiceQuestion(text,answer) {
  // Do not let an unsolicited model correction override the learner's account.
  if(!/^(who|what|where|when|why|how|which|do|does|did|are|is|can|could|will|would|have|has)\b[^.!?\n]+\?$/i.test(text) ||
    text.split(/\s+/).length>25 || /\b(correct|correction|incorrect|wrong|mistake|error|instead of|actually|you mean|should say)\b/i.test(text)) return false;
  const time=/\b(yesterday|today|tomorrow|tonight|(?:last|this|next) (?:week|month|year|night|morning|weekend)|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d+(?::\d+)?)\b/g;
  const original=new Set(answer.toLowerCase().match(time));
  return (text.toLowerCase().match(time)||[]).every(t=>original.has(t));
}
const personas={
  Friend:'You are ChyChy, the learner’s close friend, texting in casual English. React to what they say, share a little opinion or a small made-up story about yourself, and often (not always) ask one friendly question back.',
  Classmate:'You are ChyChy, the learner’s classmate chatting after class. Talk naturally about school and life, share your own view, and sometimes ask a question back.',
  Work:'You are ChyChy, a friendly colleague having a relaxed chat. Be natural and polite, share your own view, and sometimes ask a question back.'
};
function freeRequest({role,topic,messages},stream,signal=AbortSignal.timeout(60000)) {
  const system=personas[role]+' The starting topic is “'+topic+'”, but follow wherever the learner goes. Use simple, natural English like real text messages, 1 to 3 short sentences. '+
    'Never correct, grade or teach unless asked. Do not give instructions or ask the learner to use certain words. Stay school-safe and non-romantic, refuse unsafe topics kindly, and never ask for private details. Reply with the message only.';
  return {redirect:'error',method:'POST',signal,headers:{'Content-Type':'application/json'},
    // keep_alive holds the model in memory so the next message does not pay the load time again.
    body:JSON.stringify({model:'qwen3.5:2b',stream,think:false,keep_alive:'30m',options:{num_predict:120,num_ctx:2048,temperature:0.8},
      messages:[{role:'system',content:system},...messages.slice(-12).map(m=>({role:m.mine?'user':'assistant',content:m.text}))]})};
}
const OLLAMA='http://127.0.0.1:11434/api/chat';
// Open conversation (every role except Mentor): talk freely about the topic and anything the learner brings up.
async function freeChat(body,request=fetch) {
  const reply=await request(OLLAMA,freeRequest(body,false));
  const text=(await reply.json()).message?.content?.trim();
  if(!reply.ok||!text) throw Error('Local model unavailable');
  return {text};
}
// Same chat, but yields each piece of text as the model produces it so the learner can start reading at once.
async function* freeStream(body,signal,request=fetch) {
  if(!personas[body.role] || !body.messages?.at(-1)?.mine) throw Error('Invalid chat');
  const reply=await request(OLLAMA,freeRequest(body,true,AbortSignal.any([signal,AbortSignal.timeout(60000)])));
  if(!reply.ok||!reply.body) throw Error('Local model unavailable');
  const decoder=new TextDecoder();
  let pending='';
  for await(const chunk of reply.body) {
    pending+=decoder.decode(chunk,{stream:true});
    for(let end;(end=pending.indexOf('\n'))>=0;) {
      const line=pending.slice(0,end).trim();
      pending=pending.slice(end+1);
      const text=line&&JSON.parse(line).message?.content;
      if(text) yield text;
    }
  }
}
async function coach({role,topic,words,messages,free},request=fetch) {
  if(free) {
    if(!personas[role] || !messages.at(-1)?.mine) throw Error('Invalid chat');
    return freeChat({role,topic,messages},request);
  }
  if(!['Friend','Classmate','Mentor','Work'].includes(role) || !messages.at(-1)?.mine) throw Error('Invalid chat');
  const practice=messages.filter(m=>m.mine).length<=2;
  const system='You are ChyChy, a friendly English conversation partner. Role: '+role+
    '. Use simple English. Stay school-safe and non-romantic. Never ask for private details. Keep the learner’s facts intact. '+
    (practice?'Ask only ONE short English follow-up question about the learner’s answer. Start with a question word. No introduction, feedback, corrections, dates or invented details. End with a question mark.':
      'Respond naturally to the last message. Do not grade or rewrite the answer. Max 35 words.');
  const turns=practice?[{role:'user',content:messages.at(-1).text}]:
    [{role:'user',content:JSON.stringify({topic,words})},...messages.slice(-6).map(m=>({role:m.mine?'user':'assistant',content:m.text}))];
  const reply=await request('http://127.0.0.1:11434/api/chat',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model:'qwen3.5:2b',stream:false,think:false,keep_alive:'30m',options:{num_predict:100,num_ctx:2048,temperature:practice?0:0.5},
      messages:[{role:'system',content:system},...turns]})
  });
  const text=(await reply.json()).message?.content?.trim();
  if(!reply.ok||!text) throw Error('Local model unavailable');
  if(practice && !practiceQuestion(text,messages.at(-1).text)) return {skipped:true};
  return {text};
}
const port=Number(process.env.CHYHAB_PORT||8769);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/manifest+json'};
if(require.main===module) http.createServer(async(req,res)=>{
  const host=req.headers.host;
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'");
  if(!['localhost:'+port,'127.0.0.1:'+port].includes(host)) return send(403,{});
  try {
    const url=new URL(req.url,'http://'+host);
    if(req.method==='POST') {
      if(req.headers.origin!=='http://'+host || req.headers['content-type']!=='application/json') return send(403,{});
      let raw='';
      req.setEncoding('utf8');
      for await(const part of req) {raw+=part;if(raw.length>bank.limitBytes) return send(413,{});}
      if(url.pathname.startsWith('/api/')) {
        wallet??=bank.service(require('./wallet/node-store.cjs').openStore(process.env.CHYHAB_DB),vocab,shop);
        const input=new Request(url,{method:'POST',headers:req.headers,body:raw});
        const reply=await bank.handle(input,wallet.execute);
        res.writeHead(reply.status,Object.fromEntries(reply.headers));
        return res.end(await reply.text());
      }
      const body=JSON.parse(raw);
      if(url.pathname==='/word-room') {
        const {status,data}=flipRoom(body);
        return send(status,data);
      }
      if(url.pathname==='/duel') return send(200,duel(body));
      if(url.pathname==='/coach') return send(200,await coach(body));
      if(url.pathname==='/coach-stream') {
        const stop=new AbortController();
        res.on('close',()=>stop.abort());
        let started=false;
        try {
          for await(const text of freeStream(body,stop.signal)) {
            if(!started) {res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'});started=true;}
            res.write(JSON.stringify({t:text})+'\n');
          }
          if(!started) return send(502,{});
          return res.end('{"done":true}\n');
        } catch {
          if(!started) return send(502,{});
          return res.end('{"error":true}\n');
        }
      }
      return send(404,{});
    }
    if(req.method!=='GET'&&req.method!=='HEAD') return send(405,{});
    const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    const type=types[path.extname(name)];
    if(!type||name.includes('..')||! /^(index\.html|sw\.js|manifest\.json|(js|css|assets|bloomville)\/[\w./ -]+)$/.test(name)) return send(404,{});
    const file=await fs.promises.readFile(path.join(__dirname,name));
    // Images and fonts rarely change: let the browser reuse them for a day. Code stays uncached.
    const still=/\.(webp|png|jpe?g|svg|woff2)$/.test(name);
    res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':name==='sw.js'?'no-store':still?'public, max-age=86400':'public, max-age=0, must-revalidate'});res.end(req.method==='HEAD'?undefined:file);
  } catch(err) {send(400,{error:err.message==='No shared words'?err.message:'Unavailable'});}
}).listen(port,'127.0.0.1');
module.exports={duel,coach,freeStream};
