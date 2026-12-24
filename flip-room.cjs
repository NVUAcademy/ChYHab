'use strict';

const rules = require('./js/flip-rules.js');
const codePattern = /^[0-9A-F]{12}$/;
const tokenPattern = /^[0-9a-f-]{36}$/;
const actions = new Set(['create','join','status','pair','next','rematch','leave']);
const KEEP = 30 * 60_000;
const END = 3 * 60_000;

function valid(body) {
  return typeof body?.code === 'string' && codePattern.test(body.code) &&
    typeof body.token === 'string' && tokenPattern.test(body.token) && actions.has(body.action);
}

function begin(room, round, now) {
  if (round === 1) room.game++;
  room.board = rules.create(room.ids, round, now, 2000);
  // Deal fresh entries before cycling back to earlier rounds.
  room.ids.push(...room.ids.splice(0, room.board.ids.length));
  room.players = room.tokens.map(() => rules.player(room.board));
  room.result = null;
  room.expires = now + KEEP;
}

function settle(room, now) {
  if (!room.board || room.result !== null) return;
  const ends = room.players.map(p => rules.complete(room.board, p) ? Infinity : p.end);
  if (Math.min(...ends) > now) return;
  room.result = ends[0] === ends[1] ? 'draw' : ends[0] > ends[1] ? 0 : 1;
  room.players.forEach(p => { p.ready = false; });
  room.expires = now + END;
}

// Keep secrets and each player's original selection out of the view.
function view(room, index, now) {
  if (room.closed) return {closed:true, now};
  if (!room.board) return {waiting:true, now};
  const other = room.players[1 - index];
  const result = room.result;
  return {
    now, game:room.game, board:room.board, me:room.players[index],
    rival:{pairs:other.matched.length / 2, ready:other.ready},
    result:result === null || result === 'draw' ? result : result === index ? 'win' : 'loss'
  };
}

function handle(previous, body, catalog, now = Date.now()) {
  if (!valid(body)) return {status:400};
  const {action, token} = body;
  let room = previous?.expires > now ? previous : undefined;
  const index = room?.tokens.indexOf(token) ?? -1;
  let changed = false;
  if (action === 'create' || action === 'join') {
    if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > catalog.size ||
        !body.ids.every(id => catalog.has(id))) return {status:400};
    if (room?.closed) return {status:410};
    if (action === 'create' && index !== 0) {
      if (room) return {status:409};
      room = {tokens:[token], ids:[...new Set(body.ids)], game:0, expires:now + KEEP};
      changed = true;
    }
    if (action === 'join' && index < 0) {
      if (!room) return {status:404};
      if (room.tokens.length !== 1) return {status:409};
      const eligible = new Set(body.ids);
      const shared = room.ids.filter(id => eligible.has(id));
      if (!shared.length) return {status:422};
      room.ids = shared;
      room.tokens.push(token);
      begin(room, 1, now);
      changed = true;
    }
  } else if (index < 0) return {status:404};

  const seat = room.tokens.indexOf(token);
  if (room.board && !room.closed && room.result === null) {
    settle(room, now);
    changed ||= room.result !== null;
  }
  if (action === 'leave' && !room.closed) {
    room.closed = true;
    room.expires = now + END;
    changed = true;
  }
  // A late packet or a transport retry must not affect another board.
  if (!room.closed && room.board && room.game === body.game && room.board.spec.round === body.round) {
    const {board, players} = room;
    const p = players[seat];
    if (action === 'pair' && room.result === null && rules.match(board, p, body.a, body.b, now)) {
      room.expires = now + KEEP;
      changed = true;
    }
    if ((action === 'next' && room.result === null && players.every(q => rules.complete(board, q))) ||
        (action === 'rematch' && room.result !== null)) {
      p.ready = true;
      if (players.every(q => q.ready)) begin(room, action === 'next' ? body.round + 1 : 1, now);
      changed = true;
    }
  }
  return {room, changed, status:200, data:view(room, seat, now)};
}

function local(catalog) {
  const rooms = new Map();
  return (body, now = Date.now()) => {
    for (const [key, room] of rooms) if (room.expires <= now) rooms.delete(key);
    if (body?.action === 'create' && rooms.size >= 256 && !rooms.has(body.code)) return {status:429};
    const {room, status, data} = handle(rooms.get(body?.code), body, catalog, now);
    if (room) rooms.set(body.code, room);
    return {status, data:data || {}};
  };
}

module.exports = {valid, handle, local};
