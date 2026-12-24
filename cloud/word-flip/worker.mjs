import { DurableObject } from 'cloudflare:workers';
import engine from '../../flip-room.cjs';
import ids from './.generated/ids.json';
import { serve } from './api.mjs';

const catalog = new Set(ids);

export class FlipRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = ctx.storage.kv.get('room');
  }
  async play(body) {
    const before = this.room?.expires;
    const {room, changed, status, data} = engine.handle(this.room, body, catalog);
    if (changed) {
      this.room = room;
      this.ctx.storage.kv.put('room', room);
      if (before !== room.expires) await this.ctx.storage.setAlarm(room.expires);
    }
    return {status, data};
  }
  async alarm() {
    if (this.room?.expires > Date.now()) return this.ctx.storage.setAlarm(this.room.expires);
    this.room = undefined;
    await this.ctx.storage.deleteAll();
  }
}

export default {fetch:serve};
