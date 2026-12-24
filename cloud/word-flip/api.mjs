import engine from '../../flip-room.cjs';

function reply(status, data = {}) {
  return Response.json(data, {status, headers:{
    'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  }});
}

export async function serve(request, env) {
  const {origin, pathname} = new URL(request.url);
  if (pathname !== '/word-room' || request.method !== 'POST') return reply(404);
  const headers = request.headers;
  if (headers.get('Origin') !== origin || headers.get('Content-Type') !== 'application/json') return reply(403);
  if (!request.body || Number(headers.get('Content-Length')) > 8192) return reply(413);
  const key = headers.get('CF-Connecting-IP') || 'local';
  if (!(await env.PLAY_LIMIT.limit({key})).success) return reply(429);
  let body;
  try {
    let raw = '', size = 0;
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > 8192) return reply(413);
      raw += decoder.decode(chunk, {stream:true});
    }
    body = JSON.parse(raw + decoder.decode());
  } catch { return reply(400); }
  if (!engine.valid(body)) return reply(400);
  if (['create','join'].includes(body.action) && !(await env.ROOM_LIMIT.limit({key})).success) return reply(429);
  const {status, data} = await env.ROOMS.getByName(body.code).play(body);
  return reply(status, data);
}
