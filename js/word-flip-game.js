'use strict';

const WordFlip = (() => {
  const screen = document.querySelector('#word-flip');
  const find = selector => screen.querySelector(selector);
  const art = name => `<i aria-hidden="true" class="wf-art ${name}"></i>`;
  const mark = `<svg class="wf-title" viewBox="0 0 310 90" role="img" aria-label="WordFlip">
    <defs>
      <path id="wf-arc" d="M 21,66 Q 156,27 294,64"/>
      <linearGradient id="wf-cream" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#ffe495"/></linearGradient>
    </defs>
    ${[['white', 21, 4], ['#a72b08', 15, 4], ['#c44010', 12, 0], ['#ffab28', 2, 2], ['url(#wf-cream)', 1, 0]].map(([ink, stroke, dy]) =>
      `<text fill="${ink}" stroke="${ink}" stroke-width="${stroke}" stroke-linejoin="round" transform="translate(0 ${dy})"><textPath href="#wf-arc" textLength="265" lengthAdjust="spacingAndGlyphs">WordFlip</textPath></text>`).join('')}
  </svg>`;
  const crown = '<i aria-hidden="true" class="wf-crown">♛</i>';
  const people = multi => `<svg viewBox="0 0 78 70" aria-hidden="true">
    <defs><g id="wf-person${+multi}" stroke="white" stroke-width="3" fill="currentColor"><circle cx="38" cy="27" r="14"/><path d="M14 60 C14 34 62 34 62 60 Q62 65 56 65 H20 Q14 65 14 60"/></g></defs>
    ${multi?'<use href="#wf-person1" transform="translate(-5 12) scale(.73)"/><use href="#wf-person1" transform="translate(28 12) scale(.73)"/>':''}
    <use href="#wf-person${+multi}"/><text font-size="23" fill="#ffba09" stroke="white" stroke-width="1" x="46" y="21">${multi?'♛':'★'}</text></svg>`;
  const bank = window.ChyWallet;
  const online = 'https://chyhab-word-flip.nvuacademy.workers.dev/';
  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  let settings, room, tick, game, catalog;

  function stop() {
    room?.close();
    room = null;
    clearInterval(tick);
    clearTimeout(game?.feedback);
    game = null;
  }
  function home() {
    stop();
    menu();
  }
  function exit() {
    stop();
    screen.close();
  }
  function back() {
    if (find('.wf-pop')) return find('.wf-pop').close();
    if (find('.wf-home')) return settings.exit ? settings.exit() : exit();
    if (game && !find('.wf-result')) {
      pop('Leave game?', `<p>${room&&!game.solo?'Both players will leave this room.':'Your current run will end.'}</p>
        <button class="wf-pill wf-leave">Leave</button>`, 'Keep playing');
      find('.wf-leave').onclick = home;
    } else home();
  }
  screen.oncancel = e => { e.preventDefault(); back(); };
  screen.onclose = () => { if (!screen.open) stop(); };

  function frame(style, contents) {
    screen.innerHTML = `<div class="wf-scene ${style}">
      <header>
        <button aria-label="Back" class="wf-back">←</button>
        <strong>Word Flip</strong>
        <button aria-label="How to play" class="wf-help"><span>?</span></button>
        <button aria-label="Settings" class="wf-settings">⚙︎</button>
      </header>
      <b class="wf-logo">ChYHab<sup>🌱</sup></b>
      ${contents}
      <div class="wf-network" role="status"></div>
    </div>`;
    find('.wf-back').onclick = back;
    find('.wf-help').onclick = help;
    find('.wf-settings').onclick = options;
    if (!screen.open) screen.showModal();
    screen.scrollTop = 0;
    screen.focus();
  }
  function pop(title, html, label = 'Close') {
    const dialog = document.createElement('dialog');
    dialog.className = 'wf-pop';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<h2>${title}</h2>${html}<button class="wf-pill wf-close">${label}</button>`;
    // Inside the phone frame the popup is not a real modal: centre it on the visible area and lock the game behind it.
    dialog.style.setProperty('--scroll', screen.scrollTop+'px');
    const scene = find('.wf-scene');
    screen.append(dialog);
    if (scene) scene.inert = true;
    dialog.onclose = () => {
      dialog.remove();
      if (scene) scene.inert = !!find('.wf-pop');
    };
    dialog.querySelector('.wf-close').onclick = () => dialog.close();
    dialog.showModal();
  }
  function help() {
    const spec = game?.board.spec || FlipRules.level(1);
    pop('How to play', `<p>Memorize the cards, then match each English word to its Vietnamese meaning. A miss flips both cards back.</p>
      <p>Round ${spec.round} · ${spec.pairs} pairs · ${spec.preview}s preview · ${spec.seconds}s to play · +${spec.bonus}s per pair.</p>
      <p>Tap a card or use arrow keys and Enter. Clear all pairs to play the next round. In 1v1 the first timeout loses. Two equal timeouts are a draw.</p>
      <p>${bank?.active?'Complete a full Single board to earn coins. Short boards are practice only. In 1v1 only the final result counts.':'Coin previews never change your wallet.'}${game ? ' The clock keeps running.' : ''}</p>`);
  }
  function options() {
    pop('Settings', `<p>${setName()}</p>${game || room ? '<p>The clock keeps running.</p>' : '<p>Cards use words you have already studied, picked at random.</p>'}
      <p><label><input type="checkbox" class="wf-motion"> Reduce motion</label></p>`);
    const motion = find('.wf-motion');
    motion.checked = screen.classList.contains('wf-still');
    motion.onchange = () => screen.classList.toggle('wf-still', motion.checked);
  }
  function setName() {
    const p = appState.gameProfile;
    return p.track === 'gs' ? `Global Success · Grade ${+p.grade} · Unit ${+p.unit}${p.lower?' + Grade 7':''}` :
      'CEFR · ' + gameLevels.find(level => level === p.level);
  }
  function menu() {
    frame('wf-home', `${mark}${art('wf-gardener')}
      <section class="wf-choose">
        <h2><span>★</span> Choose Mode <span>★</span></h2>
        <button class="wf-mode wf-single">${people(false)}Single<i>▶</i></button>
        <button class="wf-mode wf-dual">${people(true)}1v1<i>▶</i></button>
      </section>
      <button class="wf-quick">Quick match · 4 pairs</button>`);
    find('.wf-single').onclick = () => {
      // Local-only trial: server-backed wallets always start at the authoritative round.
      const level=!bank?.active&&!bank?.trial?window.NVUBetaAdaptiveLevel?.():null;
      single(Number.isInteger(level)&&level>=1&&level<=5?level:1);
    };
    find('.wf-dual').onclick = () => lobby();
    find('.wf-quick').onclick = () => { exit(); settings.quick(); };
  }
  function start(config) {
    if (bank?.trial && !bank.active) return bank.require(()=>start(config));
    settings = config;
    if (!Practice.ready(() => start(config))) return;
    stop();
    const saved = FlipOnline.saved();
    if (saved && (!config.invite || saved.code === config.invite)) connect('status');
    else if (config.invite) lobby('', config.invite);
    else menu();
  }
  function single(round) {
    stop();
    if (bank?.trial && !bank.active) return bank.require(()=>single(round));
    if (bank?.active) return connect('create', undefined, true);
    catalog = new Map(Practice.pool().map(w => [w.id,w]));
    const board = FlipRules.create([...catalog.keys()], round, Date.now());
    paint({board, me:FlipRules.player(board)});
  }

  function lobby(message = '', invite = '') {
    stop();
    const available = bank?.active || local || location.origin + '/' === online;
    frame('wf-room', `${art('wf-gardener')}<section class="wf-panel">
      <h2>Word Flip · 1v1</h2>
      <p>${setName()}</p>
      ${available ? `<p>${bank?.active?'Each player needs a separate wallet.':local?'Use two tabs on this computer.':'Invite a friend with a private room link.'} Only shared words are used.</p>
        <p class="wf-detail">Joining shares word IDs and moves with the room server.${bank?.active?'':' No account needed.'}</p>
        <button class="wf-pill wf-create">Create room</button>
        <form><input aria-label="Room code" autocomplete="off" placeholder="Room code" maxlength="14" required>
        <button class="wf-pill wf-green">Join</button></form>` : ''}
      ${!bank?.active && location.origin + '/' !== online?`<a href="${online}" target="_blank" rel="noopener noreferrer">Play online on two devices ↗</a>`:''}
      <p role="alert"></p></section>`);
    find('[role=alert]').textContent = message;
    if (!available) return;
    const input = find('input');
    input.value = invite;
    find('.wf-create').onclick = () => connect('create');
    find('form').onsubmit = e => {
      e.preventDefault();
      const code = input.value.toUpperCase().replaceAll(/[\s-]/g, '');
      if (/^[A-F0-9]{12}$/.test(code)) connect('join', code);
      else find('[role=alert]').textContent = 'Enter the 12-character room code.';
    };
  }
  function waiting(code) {
    if (find('.wf-code')) return;
    frame('wf-room', `${art('wf-gardener')}<section class="wf-panel">
      <h2>Waiting for a player…</h2><p>${local&&!bank?.active?'Open this game in another tab and enter the code.':'Send your friend the link or this room code.'}</p>
      <b class="wf-code"></b>
      ${local&&!bank?.active?'':'<button class="wf-pill wf-copy">Copy invitation</button>'}
      <p>The preview starts when both players join.</p>
      <button class="wf-pill wf-cancel">Cancel</button></section>`);
    find('.wf-code').textContent = code;
    find('.wf-cancel').onclick = home;
    const copy = find('.wf-copy');
    if (copy) copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText((bank?.active?location.origin+'/':online) + '#room=' + code);
        copy.textContent = 'Copied!';
      } catch { copy.textContent = 'Share the code above'; }
    };
  }
  function connect(action, code, solo = false) {
    if (bank?.trial && !bank.active) return bank.require(()=>start(settings));
    catalog = new Map(Practice.pool().map(w => [w.id,w]));
    frame('wf-room', `${art('wf-gardener')}<section class="wf-panel"><h2>Connecting…</h2></section>`);
    room = FlipOnline.open(action, code, [...catalog.keys()], sync,
      text => find('.wf-network').textContent = text, message => {
        if (!solo) return lobby(message);
        home();
        pop('Game unavailable', '<p>'+message+'</p>');
      }, solo);
  }
  function sync(state, code, request) {
    find('.wf-network').textContent = '';
    if (state.waiting) return waiting(code);
    if (state.board.ids.some(id => !catalog.has(id))) {
      lobby('Your word set changed. Start a new game.');
      return;
    }
    if (!game || game.game !== state.game || game.board.spec.round !== state.board.spec.round) {
      paint(state);
    } else {
      Object.assign(game, state);
      if (request.action === 'pair') {
        if (state.me.matched.includes(request.a)) feedback(true);
        else resetChoice();
      }
      update();
    }
  }
  function send(action, pair) {
    room.send({action, round:game.board.spec.round, game:game.game, ...pair});
  }

  function paint(state) {
    clearInterval(tick);
    clearTimeout(game?.feedback);
    game = {...state, choices:[]};
    const {deck, spec} = state.board;
    frame('wf-play', `<div class="wf-round">${art('wf-gardener')}<h2>Round ${spec.round}</h2></div>
      <div class="wf-meter"><i></i><div><b></b></div><time></time></div>
      <div class="wf-hint" role="status"></div>
      <section class="wf-grid" aria-label="Memory cards">${deck.map(() =>
        '<button class="wf-tile" disabled><i></i><span></span></button>').join('')}</section>
      <div class="wf-note" aria-live="polite"></div>
      ${spec.pairs < spec.target ? `<p class="wf-short">Only ${spec.pairs} ${spec.pairs === 1?'pair':'pairs'} available for this set.</p>` : ''}`);
    const grid = find('.wf-grid');
    grid.style.setProperty('--cols', spec.columns);
    grid.style.setProperty('--rows', spec.rows);
    grid.classList.toggle('wf-dense', spec.columns > 4);
    game.tiles = [...grid.children];
    game.tiles.forEach((button, i) => button.onclick = () => choose(i));
    grid.onkeydown = e => {
      const step = {ArrowUp:-spec.columns, ArrowDown:spec.columns, ArrowLeft:-1, ArrowRight:1}[e.key];
      if (!step) return;
      e.preventDefault();
      let index = game.tiles.indexOf(e.target);
      for (let k = 0; k < deck.length; k++) {
        index = (index + step + deck.length) % deck.length;
        if (!game.tiles[index].disabled) return game.tiles[index].focus();
      }
    };
    tick = setInterval(update, 100);
    update();
  }
  function label(i) {
    const {deck, ids} = game.board;
    const entry = catalog.get(ids[Math.floor(deck[i] / 2)]);
    return deck[i] % 2 ? entry.meaning : entry.word;
  }
  function draw(phase) {
    const {tiles, choices, board, me} = game;
    tiles.forEach((button, i) => {
      const matched = me.matched.includes(i);
      const face = phase === 'preview' || phase === 'timeout' || choices.includes(i);
      button.disabled = matched || phase !== 'play';
      button.classList.toggle('wf-done', matched);
      button.classList.toggle('wf-up', face);
      button.classList.toggle('wf-wrong', choices.includes(i) && !!game.wrong);
      button.setAttribute('aria-pressed', String(face));
      button.setAttribute('aria-label', matched ? 'Matched' : face ? label(i) : 'Card ' + (i + 1));
      const span = button.lastElementChild;
      span.lang = board.deck[i] % 2 ? 'vi' : 'en';
      span.textContent = face ? label(i) : '';
    });
    // Long phrases need smaller type in a 6 × 5 grid. Show the full selection
    // below the board as well, including on narrow phones.
    for (const button of tiles) {
      const span = button.lastElementChild;
      if (!span.textContent) continue;
      span.style.fontSize = '';
      span.style.overflowWrap = '';
      let size = parseFloat(getComputedStyle(span).fontSize);
      while (size > 10 && (span.scrollWidth > span.clientWidth + 1 || span.scrollHeight > span.clientHeight + 1)) {
        size = Math.max(10, size - 1);
        span.style.fontSize = size + 'px';
      }
      if (span.scrollWidth > span.clientWidth + 1) span.style.overflowWrap = 'anywhere';
    }
  }
  function now() {
    return room ? room.now() : Date.now();
  }
  function update() {
    const {board, me, rival, result} = game;
    const {spec} = board;
    const time = now();
    const phase = FlipRules.phase(board, me, time);
    if (phase !== game.phase) {
      game.phase = phase;
      find('.wf-grid').dataset.phase = phase;
      draw(phase);
      if (phase === 'play' && !find('.wf-pop')) game.tiles.find(b => !b.disabled)?.focus({preventScroll:true});
    }
    const seconds = Math.max(0, Math.ceil((me.end - Math.max(board.start, time)) / 1000));
    const hint = find('.wf-hint');
    const count = me.matched.length / 2;
    let message = `${count} / ${spec.pairs} pairs${rival?' · Opponent ' + rival.pairs + ' / ' + spec.pairs:''}`;
    if (phase === 'ready') message = 'Get ready…';
    if (phase === 'preview') message = 'Memorize · ' + Math.ceil((board.start - time) / 1000) + 's';
    if (phase === 'timeout' && room && !result) message = 'Checking the result…';
    if (hint.textContent !== message) hint.textContent = message;
    const meter = find('.wf-meter');
    meter.querySelector('time').textContent = seconds + 's';
    meter.querySelector('b').style.transform = `scaleX(${Math.min(1, seconds / spec.seconds)})`;
    meter.classList.toggle('wf-low', seconds <= 6);
    if (phase === 'complete' && rival && rival.pairs < spec.pairs && !result) {
      find('.wf-note').textContent = 'All matched! Waiting for your opponent…';
    } else if (result || phase === 'complete' || (!room && phase === 'timeout')) {
      clearInterval(tick);
      if (!find('.wf-result')) finish(result || phase);
      if (game.ended) {
        find('.wf-next')?.remove();
        room?.close(false);
      } else if (me.ready) {
        const next = find('.wf-next');
        next.disabled = true;
        next.textContent = 'Waiting for opponent…';
      }
    }
  }
  function resetChoice() {
    game.choices = [];
    game.wrong = false;
    draw(game.phase);
  }
  function feedback(ok) {
    game.wrong = !ok;
    const note = find('.wf-note');
    if (ok) {
      note.textContent = `+${game.board.spec.bonus}s · ${game.choices.map(label).join(' — ')}`;
      resetChoice();
      if (!find('.wf-pop')) game.tiles.find(b => !b.disabled)?.focus({preventScroll:true});
    } else {
      note.textContent = 'Try another pair!';
      draw(game.phase);
      game.feedback = setTimeout(resetChoice, 720);
    }
    settings.sound?.(ok?'correct':'wrong');
  }
  function choose(i) {
    const {board, me, choices} = game;
    if (FlipRules.phase(board, me, now()) !== 'play' || me.matched.includes(i) ||
        choices.length >= 2 || choices.includes(i) || find('.wf-result')) return;
    choices.push(i);
    draw('play');
    find('.wf-note').textContent = choices.map(label).join(' · ');
    if (choices.length < 2) return;
    const [a, b] = choices;
    if (Math.floor(board.deck[a] / 2) !== Math.floor(board.deck[b] / 2)) return feedback(false);
    if (room) send('pair', {a,b});
    else {
      feedback(FlipRules.match(board, me, a, b, now()));
      update();
    }
  }

  function finish(reason) {
    const round = game.board.spec.round;
    const done = reason === 'complete';
    const duelEnd = room && !game.solo && !done;
    const lost = reason === 'loss' || reason === 'timeout';
    const rewards = GameRewards.wordFlip(round);
    const signed = GameRewards.signed;
    const value = game.receipt?.delta ?? (reason === 'win' ? rewards.win : reason === 'loss' ? rewards.loss : 0);
    const title = {win:'You Win!', loss:'You Lose!', draw:'Draw!', timeout:'Game Over!',
      complete:`Round ${round}<br>Completed!`}[reason];
    const overlay = document.createElement('section');
    overlay.className = `wf-result ${lost?'wf-loss':''} ${duelEnd?'wf-versus':''}`;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Round result');
    const duel = `<div class="wf-duo">
      <div>${art(lost?'wf-sad':reason === 'win'?'wf-celebrate':'wf-gardener')}<b>You</b></div>
      <span>VS</span><div>${art(reason === 'win'?'wf-sad wf-rival':'wf-blue')}${lost?crown:''}<b>Opponent</b></div></div>`;
    const preview = done ? `+${rewards.bonus} this round · ${signed(rewards.win)} total` :
      `${signed(rewards.kept)} kept · No penalty`;
    overlay.innerHTML = `<div class="wf-finish">
      ${duelEnd?duel:art(lost?'wf-sad':'wf-gardener')}
      <h2>${title}</h2>
      ${duelEnd?`<div class="wf-prize"><b>${lost?'Penalty':reason==='win'?'Reward':'Draw'}</b><i>✪</i> ${signed(value)}</div>`:''}
      <div class="wf-actions">
        ${done?'':'<button class="wf-pill wf-return" aria-label="Home">⌂</button>'}
        <button class="wf-pill wf-next ${done?'':'wf-green'}" aria-label="${done?'Next round':duelEnd?'Rematch':'Retry'}">
          ${done?`Next: Round ${round + 1} »`:duelEnd?'↻ Rematch':'↻'}</button>
      </div>
      <p class="wf-tally">${game.receipt?bank.receipt(game.receipt):bank?.active&&room?'Match still in progress':
        (duelEnd?'':room?'Match still in progress<br>':preview+'<br>')+'Coin preview · Wallet unchanged'}</p>
      ${game.me.matched.length < game.board.deck.length?'<button class="wf-review">Review words</button>':''}
      </div>`;
    find('.wf-pop')?.close();
    const scene = find('.wf-scene');
    for (const child of scene.children) if (!child.matches('.wf-network')) child.inert = true;
    scene.append(overlay);
    const next = find('.wf-next');
    next.onclick = () => {
      if (!room) return single(done ? round + 1 : 1);
      next.disabled = true;
      send(done ? 'next' : 'rematch');
    };
    next.focus({preventScroll:true});
    if (find('.wf-return')) find('.wf-return').onclick = home;
    if (find('.wf-review')) find('.wf-review').onclick = () => {
      pop('Review words', '<ul></ul>');
      game.board.ids.forEach((id, pair) => {
        if (game.me.matched.includes(game.board.deck.indexOf(2 * pair))) return;
        const entry = catalog.get(id);
        const li = document.createElement('li');
        li.textContent = entry.word + ' — ' + entry.meaning;
        find('.wf-pop ul').append(li);
      });
    };
  }
  return {start};
})();
