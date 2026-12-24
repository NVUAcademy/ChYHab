'use strict';

// Synchronous prepared statements on both Node SQLite and Durable Object SQLite.
// An event and the game/inventory it represents always commit together.
const schema = [
  `CREATE TABLE IF NOT EXISTS accounts(
    id TEXT PRIMARY KEY, recovery TEXT UNIQUE NOT NULL,
    balance INTEGER NOT NULL DEFAULT 0 CHECK(balance BETWEEN 0 AND 9007199254740991),
    version INTEGER NOT NULL DEFAULT 0, equipped TEXT, watered INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions(
    digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)`,
  `CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner)`,
  `CREATE TABLE IF NOT EXISTS pairing(
    owner TEXT PRIMARY KEY REFERENCES accounts(id), digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS pairing_expiry ON pairing(expires)`,
  `CREATE TABLE IF NOT EXISTS ledger(
    seq INTEGER PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id),
    ref TEXT NOT NULL, kind TEXT NOT NULL, outcome TEXT NOT NULL, stage INTEGER NOT NULL,
    nominal INTEGER NOT NULL, delta INTEGER NOT NULL, balance INTEGER NOT NULL CHECK(balance>=0),
    created INTEGER NOT NULL, UNIQUE(owner,ref)
  )`,
  `CREATE INDEX IF NOT EXISTS ledger_history ON ledger(owner,seq DESC)`,
  `CREATE TABLE IF NOT EXISTS inventory(
    owner TEXT NOT NULL REFERENCES accounts(id), item TEXT NOT NULL, units INTEGER NOT NULL CHECK(units>=0),
    PRIMARY KEY(owner,item)
  )`,
  `CREATE TABLE IF NOT EXISTS matches(
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, code TEXT NOT NULL,
    host TEXT NOT NULL REFERENCES accounts(id), guest TEXT REFERENCES accounts(id),
    request TEXT NOT NULL, state TEXT NOT NULL, expires INTEGER NOT NULL, due INTEGER,
    UNIQUE(kind,code), UNIQUE(host,request), CHECK(guest IS NULL OR guest<>host)
  )`,
  `CREATE INDEX IF NOT EXISTS matches_expiry ON matches(expires)`,
  `CREATE INDEX IF NOT EXISTS matches_timer ON matches(due)`
];

class Problem extends Error {
  constructor(status,message) {
    super(message);
    this.status=status;
  }
}
function check(value,status,message) {
  if(!value) throw new Problem(status,message);
}

function ledger(db) {
  const {all,atomic}=db;
  atomic(()=>{ for(const sql of schema) all(sql); });
  const one=(sql,...args)=>all(sql,...args)[0];
  function wallet(owner) {
    const account=one('SELECT id,balance,version,equipped,watered FROM accounts WHERE id=?',owner);
    check(account,401,'Sign in again');
    return account;
  }
  function history(owner,before=Number.MAX_SAFE_INTEGER) {
    check(Number.isSafeInteger(before)&&before>0,400,'Invalid page');
    return all(`SELECT seq,kind,outcome,stage,nominal,delta,balance,created FROM ledger
      WHERE owner=? AND seq<? ORDER BY seq DESC LIMIT 20`,owner,before);
  }
  function snapshot(owner) {
    return {wallet:wallet(owner), history:history(owner),
      items:all('SELECT item,units FROM inventory WHERE owner=? AND units>0 ORDER BY item',owner)};
  }
  function receipt(owner,ref) {
    return one(`SELECT seq,kind,outcome,stage,nominal,delta,balance,created FROM ledger
      WHERE owner=? AND ref=?`,owner,ref);
  }
  function addItem(owner,item,units) {
    all(`INSERT INTO inventory(owner,item,units) VALUES(?,?,?)
      ON CONFLICT(owner,item) DO UPDATE SET units=units+excluded.units`,owner,item,units);
  }

  // Called only with server-computed rewards or a catalog price, never a submitted amount.
  function post(owner,ref,kind,outcome,stage,nominal,now) {
    const previous=receipt(owner,ref);
    if(previous) {
      check(previous.kind===kind && previous.outcome===outcome && previous.stage===stage &&
        previous.nominal===nominal,409,'Event already used');
      return previous;
    }
    check(Number.isSafeInteger(nominal),400,'Invalid reward');
    const {balance}=wallet(owner);
    if(kind==='shop') check(balance+nominal>=0,409,'Insufficient coins');
    const delta=Math.max(-balance,nominal);
    check(Number.isSafeInteger(balance+delta),409,'Balance limit');
    all(`INSERT INTO ledger(owner,ref,kind,outcome,stage,nominal,delta,balance,created)
      VALUES(?,?,?,?,?,?,?,?,?)`,owner,ref,kind,outcome,stage,nominal,delta,balance+delta,now);
    all('UPDATE accounts SET balance=balance+?,version=version+1 WHERE id=?',delta,owner);
    if(kind==='quick' && outcome==='win') addItem(owner,'water_drop',1);
    return receipt(owner,ref);
  }
  return {all,atomic,one,wallet,snapshot,history,receipt,post,addItem};
}
module.exports={ledger,check,Problem};
