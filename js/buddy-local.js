'use strict';

// Only the full application loads this adapter. The online demo has no coach.
const BuddyLocal=['http://127.0.0.1:8769','http://localhost:8769'].includes(location.origin)
  ? async (role,chat,signal,free=false)=>{
    const reply=await fetch('/coach',{method:'POST',redirect:'error',signal,
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({role,free,topic:chat.topic,words:chat.words,messages:chat.messages.slice(free?-12:-6)})});
    if(!reply.ok) throw Error();
    const response=await reply.json();
    return response.skipped ? null : response.text;
  } : null;
// Free chat only: reports the growing reply to onText as the model writes it, and resolves with the full text.
if(BuddyLocal) BuddyLocal.stream=async(role,chat,signal,onText)=>{
  const reply=await fetch('/coach-stream',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({role,topic:chat.topic,words:chat.words,messages:chat.messages.slice(-12)})});
  if(!reply.ok||!reply.body) throw Error();
  const decoder=new TextDecoder();
  let pending='',text='',done=false;
  for await(const chunk of reply.body) {
    pending+=decoder.decode(chunk,{stream:true});
    for(let end;(end=pending.indexOf('\n'))>=0;) {
      const part=JSON.parse(pending.slice(0,end));
      pending=pending.slice(end+1);
      if(part.error) {const error=Error();error.partial=text;throw error;}
      if(part.t) onText(text+=part.t);
      if(part.done) done=true;
    }
  }
  if(!done) {const error=Error();error.partial=text;throw error;}
  return text;
};
