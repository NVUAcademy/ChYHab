'use strict';

// Each tab has its own seat. A shared URL contains the room code only.
const FlipOnline = (() => {
  const bank = window.ChyWallet;
  const storageKey = id => 'chyhab.word-flip.room' + (id ? '.' + id : '');
  function save(auth, owner) {
    try {
      if (auth) sessionStorage.setItem(storageKey(auth.owner), JSON.stringify({...auth, at:Date.now()}));
      else sessionStorage.removeItem(storageKey(owner));
    } catch { /* Reconnection without a reload still works. */ }
  }
  function saved() {
    try {
      const auth = JSON.parse(sessionStorage.getItem(storageKey(bank?.id)));
      if (auth && auth.owner === bank?.id && Date.now() - auth.at < 1800000 && /^[A-F0-9]{12}$/.test(auth.code) &&
          /^[0-9a-f-]{36}$/.test(auth.token)) return {code:auth.code, token:auth.token, owner:auth.owner, solo:!!auth.solo};
    } catch { /* Tab storage is optional. */ }
  }
  function open(action, code, ids, render, notice, error, solo = false) {
    const auth = action === 'status' ? saved() : bank?.active ? {owner:bank.id, solo, code} : {
      code:code || crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase(),
      token:crypto.randomUUID()
    };
    const queue = [];
    function submit(payload) {
      if (auth.owner) return bank.play(auth.owner, auth.solo?'flip-solo':'flip',
        {...payload, code:auth.code, token:auth.token});
      return fetch('/word-room', {...options(payload), signal:AbortSignal.timeout(6000)}).then(async response => {
        if (!response.ok) throw Object.assign(Error('Unavailable'), {status:response.status});
        return response.json();
      });
    }
    let closed = false, busy = false, timer, offset = 0, failures = 0, idle = 0, last = '';
    // Back in the tab: do not wait out a long, slow poll.
    function wake() { if (!document.hidden && !closed && !busy) { idle = 0; run(); } }
    document.addEventListener('visibilitychange', wake);
    function options(payload) {
      return {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...payload, ...auth}), redirect:'error', cache:'no-store'};
    }
    function close(leave = true) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      save(null, auth.owner);
      if (leave && auth.owner && auth.token) submit({action:'leave'}).catch(() => {});
      if (leave && !auth.owner) fetch('/word-room', {...options({action:'leave'}), keepalive:true}).catch(() => {});
    }
    function send(payload) {
      if (closed) return;
      if (payload) queue.push(payload);
      if (!busy) run();
    }
    async function run() {
      if (closed || busy) return;
      clearTimeout(timer);
      busy = true;
      const payload = queue.shift() || {action:'status'};
      let delay = 950;
      let data;
      try {
        const start = Date.now();
        data = await submit(payload);
        if (auth.owner) {
          auth.code = data.code;
          auth.token = data.token;
        }
        if (closed) return;
        offset = data.now - (start + Date.now()) / 2;
        failures = 0;
        if (data.closed) {
          close(false);
          error('The other player left. This room is closed.');
          return;
        }
        if (data.waiting) delay = 1300;
        if (data.result && !data.me.ready) delay = 2400;
        const sig = JSON.stringify(data, (k, v) => k === 'now' ? 0 : v);
        idle = sig === last ? idle + 1 : 0;
        last = sig;
        // Unchanged room: slow the polling down step by step (up to 4s); anything new resets it.
        delay = Math.min(4000, delay * (1 + Math.min(idle, 6) * .5));
        if (document.hidden) delay = Math.max(delay, 8000);
        if (auth.solo) delay = Math.max(250, data.me.end - data.now + 50);
        save(auth);
      } catch (failure) {
        if (closed) return;
        if (failure.status < 500 && failure.status !== 429) {
          close(false);
          error(failure.message === 'Use two different accounts' ? 'Use two different accounts to play 1v1.' :
            ({401:'Sign in to your wallet again.',409:'This room is full or your account changed.',
              422:'No shared words. Choose a matching word set.'})[failure.status] ||
            'Room unavailable. Check the code or start a new game.');
          return;
        }
        if (payload.action !== 'status') queue.unshift(payload);
        delay = Math.min(15000, 750 * 2 ** Math.min(4, failures++)) * (.8 + Math.random() * .4);
        notice('Reconnecting… The room clock is still running.');
      }
      if (data) render(data, auth.code, payload);
      busy = false;
      if (!closed && !(auth.solo && data && !queue.length &&
          (data.result || data.me.matched.length === data.board.deck.length))) {
        timer = setTimeout(run, queue.length && data ? 0 : delay);
      }
    }
    send({action, ...(action === 'status' ? {} : {ids, ...(auth.owner?{joinId:crypto.randomUUID()}:{})})});
    return {send, close, now:() => Date.now() + offset};
  }
  return {open, saved};
})();
