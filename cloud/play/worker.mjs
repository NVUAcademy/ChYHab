import { DurableObject } from 'cloudflare:workers';
import wallet from '../../wallet/service.cjs';
import data from './.generated/catalog.json';

// One isolated SQLite store for this trial so settlement for two accounts is atomic.
export class TrialBank extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    const store=ctx.storage;
    this.api=wallet.service({
      all:(sql,...args)=>store.sql.exec(sql,...args).toArray(),
      atomic:fn=>store.transactionSync(fn)
    },data.vocab,data.shop);
  }
  async schedule() {
    const store=this.ctx.storage;
    const current=await store.getAlarm();
    const next=this.api.nextWake();
    if(next!==null && (current===null || next<current)) await store.setAlarm(next);
  }
  async dispatch(input) {
    const result=this.api.execute(input);
    await this.schedule();
    return result;
  }
  async alarm() {
    this.api.sweep();
    await this.schedule();
  }
}

export default {
  fetch(request,env) {
    const limits={account:env.ACCOUNT_LIMIT,room:env.ROOM_LIMIT,actions:env.PLAY_LIMIT};
    const key=request.headers.get('CF-Connecting-IP')||'local';
    return wallet.handle(request,
      input=>env.BANK.getByName('trial-v1').dispatch(input),
      async category=>(await limits[category].limit({key})).success);
  }
};
