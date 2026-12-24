'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),net=require('node:net'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
async function freePort(){const s=net.createServer();await new Promise((ok,bad)=>{s.once('error',bad);s.listen(0,'127.0.0.1',ok)});const port=s.address().port;await new Promise(ok=>s.close(ok));return port}
test('isolated local PWA routes and no-store private boundary',async(t)=>{
 const port=await freePort(),base='http://127.0.0.1:'+port,dir=fs.mkdtempSync(path.join(os.tmpdir(),'chy-beta-test-'));
 const p=spawn(process.execPath,['local.cjs'],{cwd:root,env:{...process.env,CHYHAB_PORT:String(port),CHYHAB_DB:path.join(dir,'test.sqlite')},stdio:'ignore',windowsHide:true});
 t.after(async()=>{if(p.exitCode===null){p.kill();await new Promise(ok=>{p.once('exit',ok);setTimeout(ok,1000).unref()})}fs.rmSync(dir,{recursive:true,force:true})});
 let ready=false;for(let i=0;i<40;i++){try{const r=await fetch(base);if(r.ok){ready=true;break}}catch(_){}await new Promise(r=>setTimeout(r,50))}
 assert.equal(ready,true,'loopback server startup');
 const html=await fetch(base);assert.equal(html.status,200);assert.match(await html.text(),/id="nvu-beta-hub"/);assert.match(html.headers.get('cache-control'),/public/);
 const manifest=await fetch(base+'/manifest.json');assert.equal(manifest.status,200);assert.match(manifest.headers.get('content-type'),/manifest\+json/);assert.ok((await manifest.json()).icons.length>=2);
 const sw=await fetch(base+'/sw.js');assert.equal(sw.status,200);assert.match(sw.headers.get('cache-control'),/no-store/);
 const js=await fetch(base+'/js/nvu-beta-hub.js');assert.equal(js.status,200);assert.match(js.headers.get('cache-control'),/public/);
 const head=await fetch(base+'/manifest.json',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
 for(const rel of ['/.env','/.local/wallet.sqlite','/api/wallet','/scripts/nvu-evidence-cleanroom.py','/wallet/accounts.cjs','/local.cjs']){const r=await fetch(base+rel);assert.equal(r.status,404,rel);assert.match(r.headers.get('cache-control'),/no-store/)}
 const reject=await fetch(base+'/api/wallet',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:'{}'});assert.equal(reject.status,403);assert.match(reject.headers.get('cache-control'),/no-store/);
});
test('source integration: one hub, exact module order, consent and local-only disclosure',()=>{
 const h=fs.readFileSync(path.join(root,'index.html'),'utf8'),j=fs.readFileSync(path.join(root,'js/nvu-beta-hub.js'),'utf8');
 assert.equal((h.match(/id="nvu-beta-hub"/g)||[]).length,1);
 const names=['nvu-learning-engine','nvu-coach','nvu-game-progression','nvu-evidence','nvu-beta-hub'];let last=-1;for(const n of names){const at=h.indexOf('src="js/'+n+'.js"');assert.ok(at>last);last=at}
 assert.match(h,/nvu-evidence-consent/);assert.match(j,/nvu-evidence-consent/);assert.match(j,/practice:E\.canonicalState\(state\)/);assert.match(j,/localStorage\.removeItem\(V\.storageKey\)/);
 assert.doesNotMatch(j,/\bfetch\s*\(|sendBeacon|XMLHttpRequest\s*\(/);
});