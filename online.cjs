'use strict';
// Only the Meteor assets and match endpoint are reachable through the HTTPS proxy.
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const {randomBytes}=require('node:crypto');
const {duel,vocab}=require('./duel.cjs');
const files=['online.html','js/online.js','js/game-pool.js','js/arcade.js','js/practice.js',
  'css/arcade.css','css/practice.css','css/online.css','assets/cast.webp','assets/world.webp',
  'js/game-rewards.js','css/game-font.css','css/meteor.css','assets/meteor-expressions.webp',
  'assets/nunito-latin-wght-normal.woff2','assets/nunito-vietnamese-wght-normal.woff2','assets/nunito-OFL.txt'];
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp',
  '.woff2':'font/woff2','.txt':'text/plain'};
function makeServer(key,origin) {
  if(!/^[a-zA-Z0-9_-]{32,100}$/.test(key)) throw Error('Invalid access key');
  const assets=new Map(files.map(name=>['/'+name,fs.readFileSync(path.join(__dirname,name))]));
  assets.set('/js/words.js',Buffer.from('window.CHYHAB_VOCAB='+JSON.stringify(vocab)+';'));
  let remaining=240,reset=Date.now()+60000;
  return http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const route=req.url.split('?')[0];
    if(req.method==='GET') {
      const name=route==='/'?'/online.html':route;
      if(!assets.has(name)) return send(404,{});
      res.writeHead(200,{'Content-Type':types[path.extname(name)]});
      return res.end(assets.get(name));
    }
    if(route!=='/duel'||req.method!=='POST') return send(404,{});
    if(req.headers.origin!==origin||req.headers.authorization!=='Bearer '+key||
       req.headers['content-type']!=='application/json') return send(403,{});
    if(Date.now()>reset) {remaining=240;reset=Date.now()+60000;}
    if(--remaining<0) return send(429,{});
    try {
      let raw='';
      req.setEncoding('utf8');
      for await(const part of req) {raw+=part;if(raw.length>16384) return send(413,{});}
      const body=JSON.parse(raw);
      if(!['create','join','start','status','answer','rematch','leave'].includes(body.action)) return send(400,{});
      send(200,duel(body));
    } catch(error) {
      send(400,{error:error.message==='No shared words'?error.message:'Room unavailable'});
    }
  });
}
if(require.main===module) {
  const key=process.env.METEOR_KEY||randomBytes(24).toString('base64url');
  const origin=process.env.METEOR_ORIGIN||'http://127.0.0.1:8771';
  if(origin!=='http://127.0.0.1:8771' && (!origin.startsWith('https://')||new URL(origin).origin!==origin))
    throw Error('Set METEOR_ORIGIN to the exact HTTPS origin');
  makeServer(key,origin).listen(8771,'127.0.0.1',()=>console.log('Private invitation: '+origin+'/#key='+key));
}
module.exports={makeServer,files};
