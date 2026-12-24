'use strict';

const {ledger,check,Problem}=require('./ledger.cjs');
const {accounts,credentials,lifetime}=require('./accounts.cjs');
const {games}=require('./games.cjs');
const limitBytes=65536;
function service(store,vocab,shop) {
  const db=ledger(store);
  const users=accounts(db,shop);
  const play=games(db,vocab);
  function execute({path,body,auth},now=Date.now()) {
    try {
      const data=db.atomic(()=>{
        play.sweep(now);
        if(path==='/api/wallet') return users.account(body,auth,now);
        check(path==='/api/play',404,'Not found');
        return play.act(users.requireOwner(auth,body,now),body,now);
      });
      return {status:200,data};
    } catch(error) {
      if(error instanceof Problem) return {status:error.status,data:{error:error.message}};
      throw error;
    }
  }
  function nextWake() {
    return db.one(`SELECT MIN(t) AS next FROM (
      SELECT MIN(due) AS t FROM matches UNION ALL SELECT MIN(expires) FROM matches
      UNION ALL SELECT MIN(expires) FROM sessions UNION ALL SELECT MIN(expires) FROM pairing)`).next;
  }
  return {execute,nextWake,sweep:(now=Date.now())=>db.atomic(()=>play.sweep(now))};
}

function reply(status,data={},cookie) {
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
  if(cookie) headers['Set-Cookie']=cookie;
  return new Response(JSON.stringify(data),{status,headers});
}

async function handle(request,execute,limit) {
  const {origin,pathname:path,protocol,hostname,search}=new URL(request.url);
  if(!['/api/wallet','/api/play'].includes(path)||request.method!=='POST'||search) return reply(404);
  const local=protocol==='http:' && ['localhost','127.0.0.1'].includes(hostname);
  const headers=request.headers;
  if((!local&&protocol!=='https:') || headers.get('origin')!==origin ||
    headers.get('content-type')!=='application/json' ||
    (headers.get('sec-fetch-site') && headers.get('sec-fetch-site')!=='same-origin')) return reply(403);
  if(!request.body || Number(headers.get('content-length'))>limitBytes) return reply(413);
  let body;
  try {
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let size=0,raw='';
    for await(const chunk of request.body) {
      size+=chunk.byteLength;
      if(size>limitBytes) return reply(413);
      raw+=decoder.decode(chunk,{stream:true});
    }
    body=JSON.parse(raw+decoder.decode());
    if(typeof body?.action!=='string') return reply(400);
  } catch {return reply(400);}
  const operation=path==='/api/wallet'?body.action:'play';
  const category=['register','login','rotate','pair'].includes(operation)?'account':
    ['create','join'].includes(body.action)?'room':'actions';
  if(limit && !await limit(category)) return reply(429,{error:'Too many requests'});
  const name=local?'chyhab_local':'__Host-chyhab';
  const session=headers.get('cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(name+'='))?.slice(name.length+1);
  try {
    const auth=await credentials(session,operation,body.key);
    delete body.key;
    const {status,data}=await execute({path,body,auth});
    const reset=operation==='logout';
    const cookie=status===200 && (auth.session||reset)?
      name+'='+(reset?'':auth.session)+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(reset?0:lifetime)+(local?'':'; Secure'):undefined;
    return reply(status,data,cookie);
  } catch(error) {
    if(error instanceof Problem) return reply(error.status,{error:error.message});
    return reply(503,{error:'Wallet unavailable'});
  }
}

module.exports={service,handle,limitBytes};
