'use strict';

const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');

function openStore(filename=path.join(__dirname,'..','.local','wallet.sqlite')) {
  if(filename!==':memory:') fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
  const db=new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  return {
    all:(sql,...args)=>db.prepare(sql).all(...args),
    atomic(action) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const value=action();
        db.exec('COMMIT');
        return value;
      } catch(error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close:()=>db.close()
  };
}
module.exports={openStore};
