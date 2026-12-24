// Each room lives in its own SQLite-backed Durable Object. All reads and
// mutations before setAlarm use synchronous storage, including competing joins.
export const IDLE_MS = 3 * 60_000;
export const ROOM_MS = 30 * 60_000;
const CHECKPOINT_MS = 20_000;

export class Room {
  constructor(storage, game) {
    this.storage = storage;
    this.game = game;
    this.room = storage.kv.get('room');
    this.checkpoint = 0;
  }

  async handle(body, guestKey, now = Date.now()) {
    const {action, code} = body;
    let room = this.room;
    if (room && room.expires <= now) room = this.room = undefined;
    if (guestKey !== null && (!room || guestKey !== room.invite ||
        body.token === room.players[0].token)) return {status:403};
    let data;
    try {
      if (action === 'create') {
        if (room && (!body.createId || room.createId !== body.createId || room.closed)) return {status:409};
        if (!room) {
          room = this.room = this.game.create(body.ids,now);
          room.createId = body.createId;
          room.invite = crypto.randomUUID();
        }
        data = {code, token:room.players[0].token, invite:room.invite};
      } else if (action === 'join') {
        data = {code, token:this.game.join(room,body,now,IDLE_MS)};
      } else {
        data = this.game.act(room,body,now,IDLE_MS);
      }
    } catch (error) {
      return {status:400, data:{error:error.message === 'No shared words' ? error.message : 'Room unavailable'}};
    }
    // Polling alone cannot keep an abandoned room alive forever.
    const extend = ['create','join','answer','rematch'].includes(action);
    if (extend) room.expires = now + ROOM_MS;
    if (room.closed || room.ended) room.expires = Math.min(room.expires,now + IDLE_MS);
    if (extend || action === 'leave' || data.closed || now - this.checkpoint >= CHECKPOINT_MS) {
      this.storage.kv.put('room', room);
      this.checkpoint = now;
    }
    if (room.expires !== this.scheduled) {
      this.scheduled = room.expires;
      await this.storage.setAlarm(room.expires);
    }
    return {status:200, data};
  }

  async expire(now = Date.now()) {
    if (this.room?.expires > now) {
      await this.storage.setAlarm(this.room.expires);
      return;
    }
    this.room = undefined;
    this.scheduled = undefined;
    await this.storage.deleteAll();
  }
}
