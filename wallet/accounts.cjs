'use strict';

const {check}=require('./ledger.cjs');
const {validRequestId}=require('../match.cjs');
const lifetime=30*24*60*60;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length) {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)),b=>alphabet[b&31]).join('');
}
async function digest(value) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}

// All async work happens before the synchronous SQL transaction. Only digests
// of machine-generated random credentials are persisted.
async function credentials(session,action,key) {
  const auth={};
  if(session && /^[A-Z2-9]{40}$/.test(session)) auth.sid=await digest('session:'+session);
  if(action==='login') {
    check(typeof key==='string' && key.length<=80,400,'Invalid code');
    const input=key.toUpperCase().replace(/[\s-]/g,'');
    check(/^(?:[A-HJ-NP-Z2-9]{12}|[A-HJ-NP-Z2-9]{32})$/.test(input),400,'Invalid code');
    auth.device=input.length===12;
    auth.input=await digest((auth.device?'link:':'backup:')+input);
  }
  if(action==='register'||action==='login'||action==='rotate') {
    auth.session=randomCode(40);
    auth.next=await digest('session:'+auth.session);
  }
  if(action==='register'||action==='rotate'||action==='pair') {
    const device=action==='pair';
    auth.key=randomCode(device?12:32);
    auth.keyHash=await digest((device?'link:':'backup:')+auth.key);
  }
  return auth;
}

function accounts(db,shop) {
  const {one,all,snapshot,history,receipt,post,addItem}=db;
  const stock=new Map(shop.filter(item=>item.category==='mascot'||item.id==='water_drop')
    .map(item=>[item.id,item]));
  function current(auth,now) {
    return auth.sid && one('SELECT owner FROM sessions WHERE digest=? AND expires>?',auth.sid,now)?.owner;
  }
  function requireOwner(auth,body,now) {
    const owner=current(auth,now);
    check(owner,401,'Sign in again');
    check(body.owner===owner,409,'Account changed');
    return owner;
  }
  function issue(auth,owner,now) {
    all('INSERT INTO sessions(digest,owner,expires) VALUES(?,?,?)',auth.next,owner,now+lifetime*1000);
    return {...snapshot(owner),...(auth.key?{backup:auth.key}:{})};
  }
  function account(body,auth,now) {
    const {action}=body;
    const signed=current(auth,now);
    if(action==='me') return signed?snapshot(signed):{wallet:null};
    if(action==='register'||action==='login') {
      check(!signed,409,'Already signed in');
      if(action==='register') {
        const id='CH-'+randomCode(12);
        all('INSERT INTO accounts(id,recovery,created) VALUES(?,?,?)',id,auth.keyHash,now);
        return issue(auth,id,now);
      }
      const owner=auth.device ?
        one('SELECT owner FROM pairing WHERE digest=? AND expires>?',auth.input,now)?.owner :
        one('SELECT id FROM accounts WHERE recovery=?',auth.input)?.id;
      check(owner,401,'Invalid or expired code');
      if(auth.device) all('DELETE FROM pairing WHERE owner=?',owner);
      return issue(auth,owner,now);
    }

    const owner=requireOwner(auth,body,now);
    if(action==='logout') {
      all('DELETE FROM sessions WHERE digest=?',auth.sid);
      all('DELETE FROM pairing WHERE owner=?',owner);
      return {wallet:null};
    }
    if(action==='history') return {history:history(owner,body.before)};
    if(action==='pair') {
      const expires=now+5*60_000;
      all('INSERT OR REPLACE INTO pairing(owner,digest,expires) VALUES(?,?,?)',owner,auth.keyHash,expires);
      return {code:auth.key,expires};
    }
    if(action==='unpair') {
      all('DELETE FROM pairing WHERE owner=?',owner);
      return {};
    }
    if(action==='rotate') {
      all('DELETE FROM sessions WHERE owner=?',owner);
      all('DELETE FROM pairing WHERE owner=?',owner);
      all('UPDATE accounts SET recovery=? WHERE id=?',auth.keyHash,owner);
      return issue(auth,owner,now);
    }
    if(action==='equip') {
      const item=body.item;
      if(item!==null) check(stock.get(item)?.category==='mascot' &&
        one('SELECT units FROM inventory WHERE owner=? AND item=?',owner,item)?.units,403,'Not owned');
      all('UPDATE accounts SET equipped=?,version=version+1 WHERE id=?',item,owner);
      return snapshot(owner);
    }
    check(action==='buy'||action==='water',400,'Unknown action');
    check(validRequestId(body.request),400,'Missing request ID');
    const item=stock.get(action==='water'?'water_drop':body.item);
    check(item,400,'Item unavailable');
    const ref='order:'+body.request;
    const previous=receipt(owner,ref);
    const kind=action==='buy'?'shop':'water';
    if(previous) {
      check(previous.kind===kind && previous.outcome===item.id,409,'Event already used');
      return {...snapshot(owner),receipt:previous};
    }
    const quantity=one('SELECT units FROM inventory WHERE owner=? AND item=?',owner,item.id)?.units||0;
    if(action==='water') {
      check(quantity>0,409,'Out of water');
      all('UPDATE inventory SET units=units-1 WHERE owner=? AND item=?',owner,item.id);
      all('UPDATE accounts SET watered=watered+1 WHERE id=?',owner);
    } else {
      check(!quantity || item.id==='water_drop',409,'Already owned');
      addItem(owner,item.id,item.id==='water_drop'?3:1);
    }
    const entry=post(owner,ref,kind,item.id,0,action==='buy'?-item.price:0,now);
    return {...snapshot(owner),receipt:entry};
  }
  return {account,requireOwner};
}
module.exports={accounts,credentials,lifetime,randomCode};
