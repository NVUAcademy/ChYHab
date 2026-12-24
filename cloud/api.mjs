import engine from '../match.cjs';
const actions = new Set(['create','join','start','status','answer','leave','rematch']);
const reply = (status, data = {}) => Response.json(data,{status,headers:{
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
}});
const MAX_BODY = 16_384;

async function readBody(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return null;
  let text = '', size = 0;
  const decoder = new TextDecoder();
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > MAX_BODY) return null;
    text += decoder.decode(chunk, {stream:true});
  }
  return JSON.parse(text + decoder.decode());
}

export async function serve(request, env) {
  const {origin,pathname} = new URL(request.url);
  const keys = (env.METEOR_KEYS || '').split(',').filter(key=>/^[\w-]{32,100}$/.test(key));
  if (pathname === '/health' && request.method === 'GET') {
    return keys.length && env.ROOMS ? reply(200,{service:'meteor-1v1',ok:true}) : reply(503);
  }
  if (pathname !== '/duel' || request.method !== 'POST') return reply(404);
  const headers = request.headers;
  if (!keys.length || headers.get('Origin') !== origin || headers.get('Content-Type') !== 'application/json') {
    return reply(403);
  }
  const key = /^Bearer ([\w-]{32,100})$/.exec(headers.get('Authorization'))?.[1];
  if (!key) return reply(403);
  const guest = keys.includes(key) ? null : key;
  if (guest && !/^[0-9a-f-]{36}$/.test(guest)) return reply(403);
  let body;
  try { body = await readBody(request); } catch { return reply(400); }
  if (!body) return reply(413);
  if (!actions.has(body.action)) return reply(400);
  const create = body.action === 'create';
  if (guest && create) return reply(403);
  if (!create && (typeof body.code !== 'string' || !/^[0-9]{6}$/.test(body.code))) return reply(400);
  const limit = create || body.action === 'join' ? env.ROOM_LIMIT : env.PLAY_LIMIT;
  if (!(await limit.limit({key:headers.get('CF-Connecting-IP') || 'local'})).success) return reply(429);
  // Derive the same candidate codes on a transport retry, without a global room registry.
  let candidates;
  if (create) {
    const nonce = engine.validRequestId(body.joinId) ? body.joinId : crypto.randomUUID();
    const input = new TextEncoder().encode(key + '/' + nonce);
    candidates = new DataView(await crypto.subtle.digest('SHA-256',input));
    body.createId = nonce;
  }
  for (let i=0; i<5; i++) {
    if (create) body.code = String(100000 + candidates.getUint32(i*4) % 900000);
    const target = env.ROOMS.getByName(body.code);
    const result = await target.match(body,guest);
    if (create && result.status === 409) continue;
    return reply(result.status,result.data);
  }
  return reply(503);
}
