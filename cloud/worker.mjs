import { DurableObject } from 'cloudflare:workers';
import { serve } from './api.mjs';
import { Room } from './room.mjs';
import engine from '../match.cjs';
import vocab from './.generated/words.json';

const game = engine.makeGame(vocab);

export class MatchRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx,env);
    this.room = new Room(ctx.storage,game);
  }
  match(body,guest) {
    return this.room.handle(body,guest);
  }
  alarm() {
    return this.room.expire();
  }
}

export default { fetch:serve };
