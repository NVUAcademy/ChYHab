// VM service-worker tests: no real browser/network/private backend or credentials.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
function array(name){return JSON.parse(worker.match(new RegExp('const '+name+' = (\\[[\\s\\S]*?\\]);'))[1]);}
const core=array('CORE_ASSETS'), optional=array('OPTIONAL_PUBLIC_ASSETS');
const scope='https://fixture.test/';
function mime(href){
  const p=new URL(href).pathname;
  if(/\/$|\.html$/.test(p))return 'text/html; charset=utf-8';
  const ext=path.extname(p);
  return {'.js':'text/javascript','.css':'text/css','.json':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2'}[ext]||'text/plain';
}
function res(url,opts={}){
  const r={url,status:200,redirected:false,type:'basic',headers:new Headers({'content-type':mime(url),'cache-control':'public,max-age=0,must-revalidate'}),body:'public fixture',...opts};
  r.clone=()=>res(url,{...r,headers:new Headers(r.headers)});return r;
}
function fixture(base=scope){
  let offline=false, override=null, claims=0;
  const listeners={},map=new Map(),calls=[];
  const prefix='nvu-chyhab-public:'+encodeURIComponent(base)+':', current=prefix+worker.match(/CACHE_NAME\s*=\s*CACHE_PREFIX\s*\+\s*'(v\d+)'/)[1];
  const ctx={URL,Response,Headers,Set,Promise,encodeURIComponent,self:{registration:{scope:base},clients:{async claim(){claims++}},addEventListener(type,fn){listeners[type]=fn}},
    caches:{async keys(){return [...map.keys()]},async delete(name){return map.delete(name)},async open(name){if(!map.has(name))map.set(name,new Map());const m=map.get(name);return {async put(k,r){m.set(k,r.clone())},async match(k){return m.get(k)},async delete(k){return m.delete(k)}}}},
    fetch:async(href,opts)=>{calls.push([href,opts]);if(offline)throw Error('offline');if(typeof href!=='string') return res(href.url,{body:'browser network response'});return override?.(href)||res(href);}
  };
  vm.runInNewContext(worker,ctx);
  const lifecycle=kind=>{let p;listeners[kind]({waitUntil(x){p=x}});assert.ok(p);return p};
  const request=(p,{method='GET',headers={},cache='default'}={})=>{let result;listeners.fetch({request:{url:new URL(p,base).href,method,headers:new Headers(headers),cache},respondWith(p){result=p}});return result};
  return {prefix,current,map,calls,lifecycle,request,get claims(){return claims},setOffline(){offline=true},setOverride(fn){override=fn}};
}
test('manifest icons have exact 192 and 512 PNG sizes, and static shell assets exist',()=>{
  const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.equal(m.start_url,'./index.html'); assert.equal(m.scope,'./');
  assert.deepEqual(m.icons.map(x=>x.sizes),['192x192','512x512']);
  for(const icon of m.icons){
    const b=fs.readFileSync(path.join(root,icon.src));
    assert.equal(b.subarray(1,4).toString(),'PNG');
    const size=Number(icon.sizes.split('x')[0]);
    assert.equal(b.readUInt32BE(16),size); assert.equal(b.readUInt32BE(20),size);
    assert.equal(icon.type,'image/png'); assert.match(icon.purpose,/maskable/);
  }
  for(const p of [...core,...optional]){
    if(p==='./')continue;
    const f=path.resolve(root,p.split('?')[0]);assert.ok(f.startsWith(root+path.sep));
    assert.ok(fs.statSync(f).isFile(),'missing asset '+p);
  }
});
test('index static CSS/JS and manifest references have exact cache URL match',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const refs=[...html.matchAll(/<(?:link|script)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(x=>x[1]);
  for(const ref of refs){
    if(!/\.(?:css|js|json)(?:\?|$)/i.test(ref)||/^(?:https?:|\/\/)/i.test(ref))continue;
    assert.ok(core.includes(ref),ref);
  }
});
test('all fixed version public image refs are eligible for offline caching',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const refs=[...html.matchAll(/["']((?:assets|bloomville\/assets)\/[^"'#<>\s]+\.(?:png|webp|jpe?g|svg|woff2)\?v=\d+)["']/gi)].map(x=>x[1]);
  for(const ref of refs)assert.ok(core.includes(ref)||optional.includes(ref),ref);
});
test('install precaches exactly core public files anonymously',async()=>{
  const f=fixture();await f.lifecycle('install');
  assert.deepEqual([...f.map.get(f.current).keys()],core.map(x=>new URL(x,scope).href));
  assert.ok(f.calls.every(([,o])=>o.credentials==='omit' && o.redirect==='manual'&&o.cache==='no-store'));
});
test('a missing required file rejects installation and clears broken current cache only',async()=>{
  const f=fixture();f.map.set('unrelated',new Map());f.map.set(f.prefix+'v1',new Map());
  f.setOverride(h=>h.endsWith('/index.html')?res(h,{status:404}):null);
  await assert.rejects(f.lifecycle('install'),/Invalid public core asset/);
  assert.ok(!f.map.has(f.current));assert.ok(f.map.has('unrelated'));assert.ok(f.map.has(f.prefix+'v1'));
});
test('activation touches scoped versioned caches and the exact root legacy name only',async()=>{
  const f=fixture();
  for(const k of ['unrelated','chyhab-pwa-v1',f.prefix+'v1',f.prefix+'user-data',f.current,'nvu-chyhab-public:other:v1'])f.map.set(k,new Map());
  await f.lifecycle('activate');
  assert.deepEqual([...f.map.keys()],['unrelated',f.prefix+'user-data',f.current,'nvu-chyhab-public:other:v1']);assert.equal(f.claims,1);
  const nested=fixture('https://fixture.test/app/');nested.map.set('chyhab-pwa-v1',new Map());await nested.lifecycle('activate');assert.ok(nested.map.has('chyhab-pwa-v1'));
});
test('API, auth, arbitrary path/dynamic/private/query/other origin/POST/secret headers bypass SW entirely',()=>{
  const f=fixture();
  for(const p of ['/api/tts?text=hello','/api/progress','/wallet/balance','/auth/session','/private.txt','/online.html','/index.html?token=fake-secret','/index.html?games=1','/assets/fake.png','/js/app.js?v=999','https://other.test/index.html','/js/app.js?v=10&token=fake','/index.html#secret'])assert.equal(f.request(p),undefined,p);
  for(const o of [{method:'POST'},{headers:{Authorization:'Bearer synthetic'}},{headers:{Range:'bytes=0-5'}},{headers:{Cookie:'fixture=1'}},{headers:{'X-API-Key':'synthetic'}},{headers:{'Cache-Control':'no-store'}},{cache:'no-store'}])assert.equal(f.request('/index.html',o),undefined);
  assert.equal(f.calls.length,0); assert.equal(f.map.size,0);
});
test('valid fixed version query is cached, network-first and offline fallback reads only current scoped cache',async()=>{
  const f=fixture();await f.lifecycle('install'); const r=await f.request('/js/app.js?v=10');assert.equal(r.body,'public fixture');
  f.setOffline();assert.equal((await f.request('/index.html')).body,'public fixture');assert.equal((await f.request('/js/app.js?v=10')).body,'public fixture');
  f.map.set('another-app',new Map([['https://fixture.test/assets/3d_icons/arrow_left_3d.png',res('https://fixture.test/assets/3d_icons/arrow_left_3d.png')]]));
  assert.equal((await f.request('/assets/3d_icons/arrow_left_3d.png')).status,503);
});
test('private/no-store/no-cache/Vary/Cookie/redirect/error/wrong MIME/opaque are not cached and invalidate an older copy',async()=>{
  const overrides=[
    {'cache-control':'private'}, {'cache-control':'no-store'}, {'cache-control':'no-cache'}, {vary:'Cookie'}, {vary:'Authorization'}, {vary:'*'}, {'set-cookie':'fixture=x'}, {'content-type':'text/html'}
  ];
  for(const fields of overrides){
    const f=fixture();await f.lifecycle('install');
    const href=new URL('/js/app.js?v=10',scope).href;
    f.setOverride(h=>{if(h!==href)return null;const r=res(h);for(const [k,v] of Object.entries(fields))r.headers.set(k,v);return r});
    await f.request('/js/app.js?v=10');assert.ok(!f.map.get(f.current).has(href),JSON.stringify(fields));
    f.setOffline(); assert.equal((await f.request('/js/app.js?v=10')).status,503);
  }
  for(const fields of [{status:403},{status:500},{redirected:true},{url:'https://fixture.test/auth'},{type:'opaque'}]){
    const f=fixture();await f.lifecycle('install');const href=new URL('/js/app.js?v=10',scope).href;
    f.setOverride(h=>h===href?res(h,fields):null);await f.request('/js/app.js?v=10');assert.ok(!f.map.get(f.current).has(href));
  }
});
test('ordinary offline reload of exact anonymous shell succeeds without caching private requests',async()=>{
  const f=fixture();await f.lifecycle('install');await f.lifecycle('activate');f.setOffline();
  const r=await f.request('./index.html',{cache:'reload',headers:{'Cache-Control':'no-cache','Pragma':'no-cache'}});
  assert.equal(r.status,200);
  assert.equal(f.request('./index.html',{cache:'no-store'}),undefined);
  assert.equal(f.request('./index.html',{cache:'reload',headers:{Authorization:'Bearer synthetic'}}),undefined);
  assert.equal(f.request('/api/wallet',{cache:'reload'}),undefined);
});
test('optional explicit public static asset can cache after first online visit',async()=>{
  const f=fixture();const p='/assets/3d_icons/arrow_left_3d.png';assert.equal((await f.request(p)).status,200);f.setOffline();assert.equal((await f.request(p)).status,200);
});
test('untrusted cached response is never reused (privacy flags revalidated)',async()=>{
  const f=fixture();await f.lifecycle('install');const href=new URL('/index.html',scope).href;
  const r=res(href);r.headers.set('Cache-Control','private');f.map.get(f.current).set(href,r);f.setOffline();assert.equal((await f.request('/index.html')).status,503);
});


test('anonymous redirect invalidates stale cache, follows original request outside cache',async()=>{
  const f=fixture();await f.lifecycle('install');const href=new URL('/index.html',scope).href;
  f.setOverride(h=>h===href?res(h,{type:'opaqueredirect',status:0}):null);
  assert.equal((await f.request('/index.html')).body,'browser network response');
  assert.ok(!f.map.get(f.current).has(href));
  assert.equal(typeof f.calls.at(-1)[0],'object');
});
