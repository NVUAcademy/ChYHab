/* Bloomville Giai đoạn 2: nhiệm vụ ngày, điểm danh 30 ngày, sự kiện, đơn khinh khí cầu. Hiện trong lớp modal của vườn. */
(function () {
  const BV = window.BV, C = BV.config, U = 'bloomville/assets/ui/';
  const $ = id => document.getElementById(id);
  const fmt = n => n >= 1000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0).replace(/\.0$/, '') + 'K' : String(n);

  const SVG = {
    water: '<svg viewBox="0 0 40 52"><path d="M20 2C20 2 3 22 3 33a17 17 0 0 0 34 0C37 22 20 2 20 2z" fill="#4db6f5" stroke="#fff" stroke-width="3"/><ellipse cx="13" cy="32" rx="3" ry="6" fill="#fff" opacity=".6"/></svg>',
    coins: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#ffc93c" stroke="#e59a12" stroke-width="3"/><path d="M24 11l3.8 8 8.7 1-6.4 6 1.7 8.7L24 30.4 16.2 34.7l1.7-8.7-6.4-6 8.7-1z" fill="#fff2a8" stroke="#e59a12" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    hearts: '<svg viewBox="0 0 48 44"><path d="M24 42C8 30 2 20 2 12A11 11 0 0 1 24 8a11 11 0 0 1 22 4c0 8-6 18-22 30z" fill="#ffc93c" stroke="#e59a12" stroke-width="3" stroke-linejoin="round"/></svg>',
    gems: '<svg viewBox="0 0 52 46"><path d="M12 2h28l11 14-25 28L1 16z" fill="#a24be0" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M1 16h50M12 2l14 14L40 2M26 44 14 16M26 44l12-28" fill="none" stroke="#d9a4ff" stroke-width="1.6"/></svg>',
    outfitTickets: `<img src="${U}ic_ticket_flower.png" alt="" />`,
    premiumTickets: '<svg viewBox="0 0 52 36"><rect x="2" y="3" width="48" height="30" rx="6" fill="#b172e6" stroke="#f5c542" stroke-width="3"/><path d="M14 24l3-10 6 6 3-8 3 8 6-6 3 10z" fill="#ffd54a"/></svg>'
  };
  const RK = ['water', 'coins', 'hearts', 'gems', 'outfitTickets', 'premiumTickets'];
  const chip = r => RK.filter(k => r[k]).map(k => `<span class="bv-chip"><i>${SVG[k]}</i><b>×${fmt(r[k])}</b></span>`).join('');
  const layer = () => $('bv-modal-layer');
  const toast = m => window.BVUI.toast(m);
  const refresh = () => window.BVUI.renderGarden();
  const close = () => { layer().innerHTML = ''; layer().dataset.kind = ''; };

  const frame = (title, body, cls) => `<div class="bv-dim" data-act="close"></div>
    <div class="bv-bigpop ${cls || ''}"><div class="bv-ribbon big">${title}</div>
      <button class="bv-x red" data-act="close" aria-label="Đóng">✕</button>${body}</div>`;

  // ---------- Nhiệm vụ ngày ----------
  function openTasks() {
    BV.ensureDay();
    const D = BV.S.daily, tasks = C.dailyTasks;
    const done = tasks.filter(t => (D.progress[t.kind] || 0) >= t.goal && true).length;
    const claimedN = tasks.filter(t => D.claimed[t.id]).length;
    const finalReady = claimedN === tasks.length && !D.final;
    const rows = tasks.map(t => {
      const cur = Math.min(D.progress[t.kind] || 0, t.goal), ok = cur >= t.goal, got = D.claimed[t.id];
      const btn = got ? '<button class="bv-go done" disabled>✓</button>' : ok ? `<button class="bv-go claim" data-act="tk-claim" data-id="${t.id}">Claim</button>` : `<button class="bv-go" data-act="tk-go" data-id="${t.id}">Go</button>`;
      return `<div class="bv-trow${got ? ' got' : ''}"><img class="bv-ticon" src="${U}${t.icon}.png" alt="" />
        <div class="bv-tmid"><b>${t.title}</b><div class="bv-bar"><i style="width:${cur / t.goal * 100}%"></i><span>${cur}/${t.goal}</span></div></div>
        <div class="bv-trew">${chip(t.reward)}</div>${btn}</div>`;
    }).join('');
    layer().dataset.kind = 'tasks';
    layer().innerHTML = frame('Daily Tasks', `
      <p class="bv-psub">Complete ${tasks.length} daily tasks to claim the final reward!</p>
      <div class="bv-prog"><img src="${U}ic_calendar.png" alt="" /><em>Daily<br>Progress</em>
        <div class="bv-bar big"><i style="width:${claimedN / tasks.length * 100}%"></i><span>${claimedN}/${tasks.length}</span></div>
        <button class="bv-gift${finalReady ? ' ready' : ''}" data-act="tk-final"><img src="${U}ic_gift.png" alt="Quà cuối ngày" /></button></div>
      ${rows}`, 'tasks');
    void done;
  }
  function claimTask(id) {
    BV.ensureDay();
    const t = C.dailyTasks.find(x => x.id === id), D = BV.S.daily;
    if (!t || D.claimed[id] || (D.progress[t.kind] || 0) < t.goal) return;
    D.claimed[id] = true; BV.grant(t.reward); toast('Đã nhận thưởng nhiệm vụ!');
    refresh(); openTasks();
  }
  function claimFinal() {
    const D = BV.S.daily, n = C.dailyTasks.filter(t => D.claimed[t.id]).length;
    if (D.final) return toast('Hôm nay bạn đã nhận quà cuối ngày rồi.');
    if (n < C.dailyTasks.length) return toast(`Hoàn thành đủ ${C.dailyTasks.length} nhiệm vụ để nhận quà (${n}/${C.dailyTasks.length}).`);
    D.final = true; BV.grant(C.dailyFinalReward); toast('+50 kim cương, +5 outfit ticket!');
    refresh(); openTasks();
  }
  function goTask(id) {
    const t = C.dailyTasks.find(x => x.id === id);
    close();
    if (t.go === 'balloon') openBalloon();
    else if (t.go === 'upgrade') showScreen('screen-bv-upgrade');
    else if (t.go === 'garden') toast('Gieo, tưới và thu hoạch hoa ở vườn nhé!');
    else if (t.go === 'market') showScreen('screen-bv-market');
    else if (t.go === 'friends') showScreen('screen-bv-friends');
  }

  // ---------- Điểm danh ----------
  function openCheckin() {
    const K = BV.S.checkin, cyc = C.checkin.cycle, today = BV.todayKey();
    const can = K.last !== today && K.claimed < cyc.length, monthly = K.claimed >= cyc.length;
    const cells = cyc.map((r, i) => {
      const k = Object.keys(r)[0], st = i < K.claimed ? 'got' : (i === K.claimed && can ? 'today' : '');
      return `<button class="bv-day ${st}" data-act="${st === 'today' ? 'ck-claim' : ''}"><small>Day ${i + 1}</small><i>${SVG[k]}</i><b>×${fmt(r[k])}</b>${st === 'got' ? '<u>✓</u>' : ''}</button>`;
    }).join('');
    layer().dataset.kind = 'checkin';
    layer().innerHTML = frame('Daily Rewards', `
      <p class="bv-psub">Log in daily to claim rewards!</p><div class="bv-days">${cells}</div>
      <div class="bv-month"><img src="${U}ic_gift.png" alt="" /><div><b>Monthly Bonus</b><small>Log in 30 days to claim a special reward!</small>
        <div class="bv-trew">${chip(C.checkin.monthly)}</div></div>
        <button class="bv-go claim${monthly ? '' : ' off'}" data-act="ck-monthly" ${monthly ? '' : 'disabled'}>Claim</button></div>`, 'checkin');
  }
  function claimDay() {
    const K = BV.S.checkin;
    if (K.last === BV.todayKey() || K.claimed >= C.checkin.cycle.length) return;
    BV.grant(C.checkin.cycle[K.claimed]); K.claimed += 1; K.last = BV.todayKey(); BV.save();
    toast(`Điểm danh ngày ${K.claimed}!`); refresh(); openCheckin();
  }
  function claimMonthly() {
    const K = BV.S.checkin;
    if (K.claimed < C.checkin.cycle.length) return;
    BV.grant(C.checkin.monthly); K.claimed = 0; BV.save();
    toast('Đã nhận quà tháng! Chu kỳ mới bắt đầu.'); refresh(); openCheckin();
  }

  // ---------- Sự kiện ----------
  function openEvents() {
    layer().dataset.kind = 'events';
    layer().innerHTML = frame('Events', C.events.map(e => `<div class="bv-event"><img src="${e.img}" alt="${e.name}" /><span class="bv-lock"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="3" fill="#f6dcab" stroke="#c9a46a" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#c9a46a" stroke-width="2"/></svg></span></div>`).join(''), 'events');
  }

  // ---------- Đơn khinh khí cầu (bản tối thiểu) ----------
  function newOrder() {
    const pool = C.flowers.filter(f => !f.noSeed);
    const f = pool[Math.floor(Math.random() * pool.length)];
    BV.S.balloon = { flower: f.id, n: C.balloon.flowerCount, coins: C.balloon.flowerCount * C.balloon.coinsPerFlower };
    BV.save();
  }
  function openBalloon() {
    if (!BV.S.balloon) newOrder();
    const o = BV.S.balloon, f = BV.flowerDef(o.flower), have = BV.S.flowers[o.flower] || 0;
    layer().dataset.kind = 'balloon';
    layer().innerHTML = frame('Balloon Order', `
      <p class="bv-psub">A hot air balloon needs your flowers!</p>
      <div class="bv-order"><img src="bloomville/assets/flowers/${f.sprite}.png" ${f.filter ? `style="filter:${f.filter}"` : ''} alt="" /><b>${f.name} ×${o.n}</b>
        <small>You have ${have}</small><div class="bv-trew">${chip({ coins: o.coins })}</div>
        <button class="bv-go claim${have >= o.n ? '' : ' off'}" data-act="bl-deliver" ${have >= o.n ? '' : 'disabled'}>Deliver</button></div>`, 'balloon');
  }
  function deliver() {
    const o = BV.S.balloon, S = BV.S;
    if (!o || (S.flowers[o.flower] || 0) < o.n) return;
    S.flowers[o.flower] -= o.n; BV.grant({ coins: o.coins }); BV.track('balloon', 1); newOrder();
    toast(`Giao hàng xong! +${o.coins} xu`); refresh(); openBalloon();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t || !t.closest('#screen-bloomville')) return;
    const a = t.dataset.act;
    if (a === 'tasks') openTasks();
    else if (a === 'rewards') openCheckin();
    else if (a === 'events') openEvents();
    else if (a === 'balloon') openBalloon();
    else if (a === 'tk-claim') claimTask(t.dataset.id);
    else if (a === 'tk-go') goTask(t.dataset.id);
    else if (a === 'tk-final') claimFinal();
    else if (a === 'ck-claim') claimDay();
    else if (a === 'ck-monthly') claimMonthly();
    else if (a === 'bl-deliver') deliver();
  });

  window.BVDaily = { openTasks, openCheckin, openEvents, openBalloon };
})();
