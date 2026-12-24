(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NVUEvidence = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const SOURCES = ['synthetic','demo','research'];
  const TYPES = ['learner','internal','bot'];
  const KINDS = ['enrolled','active','completed','assessment'];
  const STAGES = ['baseline','retention','transfer'];
  const BASE = ['schema','event_id','actor_id','ts','source','consent','actor_type','kind'];
  const KEY = 'chyhab.nvu.evidence.passport.v1';
  const MAX = 10000;
  const own = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
  const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x)
    && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
  const exact = (x, keys) => plain(x) && Object.keys(x).length === keys.length && keys.every(k => own(x,k));
  const safeTimestamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)
    && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v && v >= '2000-01-01T00:00:00.000Z';
  const sourceOK = v => SOURCES.includes(v);
  const actorIdOK = x => typeof x === 'string' && /^p_[a-f0-9]{32}$/.test(x);
  const eventIdOK = x => typeof x === 'string' && /^e_[a-f0-9]{32}$/.test(x);
  const makeId = prefix => {
    if (!root.crypto || typeof root.crypto.getRandomValues !== 'function') throw Error('secure randomness unavailable');
    const arr = root.crypto.getRandomValues(new Uint8Array(16));
    return prefix + Array.from(arr, x => x.toString(16).padStart(2,'0')).join('');
  };
  function validateEvent(x) {
    const keys = x && x.kind === 'assessment' ? BASE.concat(['assessment_type','score']) : BASE;
    if (!exact(x,keys) || x.schema!==1 || !eventIdOK(x.event_id) || !actorIdOK(x.actor_id) ||
      !safeTimestamp(x.ts) || !sourceOK(x.source) || typeof x.consent!=='boolean' ||
      !TYPES.includes(x.actor_type) || !KINDS.includes(x.kind)) return false;
    return x.kind!=='assessment' || (STAGES.includes(x.assessment_type) && Number.isInteger(x.score) && x.score>=0 && x.score<=100);
  }
  const canonical = e => JSON.stringify(BASE.concat(e.kind==='assessment'?['assessment_type','score']:[]).map(k=>e[k]));
  /** Private batch cleaning; raw pseudonyms not returned to external consumers. */
  function clean(events, source) {
    const conflict = new Set(), byId = new Map(), deny = new Set();
    for (const e of events) {
      // Only validated rows are examined. Do not output malformed row values.
      if (!validateEvent(e) || e.source!==source) continue;
      if(e.actor_type!=='learner' || (source==='research' && e.consent!==true)) deny.add(e.actor_id);
      const prev = byId.get(e.event_id);
      if (prev && canonical(prev)!==canonical(e)) conflict.add(e.event_id);
      else if (!prev) byId.set(e.event_id,e);
    }
    return [...byId.values()].filter(e => !conflict.has(e.event_id) && !deny.has(e.actor_id));
  }
  /** Whole-cohort snapshot only. No filtering interface or individual results. */
  function teacherPulse(events, options={}) {
    if (!plain(options)) return {status:'suppressed',scope:'whole-cohort',source:null};
    const source = options.source === undefined ? 'demo' : options.source;
    const minCount = options.minCount === undefined ? 10 : options.minCount;
    const suppressed = {status:'suppressed',scope:'whole-cohort',source:sourceOK(source)?source:null};
    if (!Array.isArray(events) || events.length>MAX || !sourceOK(source) || !Number.isInteger(minCount) || minCount<5) return suppressed;
    // In research mode, a malformed row can bias cohort metrics or conceal
    // a missing consent marker. Do not silently publish any aggregate.
    if (source==='research' && !Array.from(events).every(validateEvent)) return suppressed;
    const rows=clean(events,source);
    const unique=new Set(rows.map(e=>e.actor_id));
    const active=new Set(rows.filter(e=>e.kind!=='enrolled').map(e=>e.actor_id));
    const completed=new Set(rows.filter(e=>e.kind==='completed').map(e=>e.actor_id));
    // Suppress small cells and their complementary counts, preventing direct subtraction.
    if(unique.size<minCount || [active,completed].some(s=>s.size>0 && s.size<minCount || unique.size-s.size>0 && unique.size-s.size<minCount)) return suppressed;
    return {status:'aggregate',scope:'whole-cohort',source,minCount,unique:unique.size,active:active.size,completed:completed.size};
  }
  /** Local-only passport; no writes on construction/export, no network and no account lookup. */
  function createPassport(options={}) {
    if (!plain(options)) throw Error('invalid passport options');
    const source=options.source === undefined ? 'demo' : options.source;
    const consent=options.consent === true;
    if (!sourceOK(source) || (source==='research' && !consent)) throw Error('explicit research consent required');
    const storage=options.storage || root.localStorage;
    if (!storage || typeof storage.getItem!=='function' || typeof storage.setItem!=='function' || typeof storage.removeItem!=='function') throw Error('local storage unavailable');
    const clock=options.clock || (()=>new Date());
    const now=()=>{const x=clock();const t=x instanceof Date ? x.toISOString():x;if(!safeTimestamp(t)) throw Error('invalid clock');return t};
    function load() {
      const raw=storage.getItem(KEY);
      if (raw===null) return null;
      if (typeof raw!=='string' || raw.length>4e6) throw Error('invalid passport storage');
      let x;
      try { x=JSON.parse(raw) } catch { throw Error('invalid passport storage') }
      if(!exact(x,['schema','source','consent','actor_id','events']) || x.schema!==1 || x.source!==source || x.consent!==consent ||
        !actorIdOK(x.actor_id) || !Array.isArray(x.events) || x.events.length>MAX ||
        !x.events.every(e=>validateEvent(e) && e.actor_id===x.actor_id && e.source===source && e.consent===consent && e.actor_type==='learner') ||
        new Set(x.events.map(e=>e.event_id)).size!==x.events.length) throw Error('passport mode change or invalid storage; export/delete using original mode first');
      return x;
    }
    function record(kind, data={}) {
      if(!KINDS.includes(kind) || !exact(data,kind==='assessment'?['assessment_type','score']:[])) throw Error('event type or metadata not allowed');
      const current=load() || {schema:1,source,consent,actor_id:makeId('p_'),events:[]};
      if(current.events.length>=MAX) throw Error('passport full; export/delete first');
      const e={schema:1,event_id:makeId('e_'),actor_id:current.actor_id,ts:now(),source,consent,actor_type:'learner',kind};
      if(kind==='assessment'){e.assessment_type=data.assessment_type;e.score=data.score;}
      if(!validateEvent(e)) throw Error('invalid event');
      current.events.push(e);
      storage.setItem(KEY,JSON.stringify(current));
      return {...e};
    }
    function exportPassport() {
      const data=load();
      return {schema:1,source,scope:'local-export',exported_at:now(),events:data?data.events.map(e=>({...e})):[]};
    }
    function deletePassport() { storage.removeItem(KEY);return storage.getItem(KEY)===null; }
    return Object.freeze({record,exportPassport,deletePassport});
  }
  const CATEGORIES=['bug','accessibility','content','performance','navigation','other'];
  const SEVERITIES=['low','medium','high'];
  const PAGES=['home','practice','game','dashboard','wallet','other'];
  function feedbackMetadata(input,clock=()=>new Date()) {
    if(!exact(input,['category','severity','page','release']) || !CATEGORIES.includes(input.category) ||
       !SEVERITIES.includes(input.severity) || !PAGES.includes(input.page) ||
       typeof input.release!=='string' || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(input.release)) throw Error('allowlisted feedback metadata only');
    const x=clock();const ts=x instanceof Date?x.toISOString():x;
    if(!safeTimestamp(ts)) throw Error('invalid clock');
    return {schema:1,id:makeId('e_'),ts,category:input.category,severity:input.severity,page:input.page,release:input.release};
  }
  return Object.freeze({validateEvent,teacherPulse,createPassport,feedbackMetadata,storageKey:KEY});
});
