/* Bloomville — giao diện vườn, Home, Upgrade. Toạ độ (--l,--t,--w) tính theo khung thiết kế 1181 (mockup 05). */
(function () {
  const BV = window.BV, C = BV.config;
  const A = 'bloomville/assets/';
  const U = A + 'ui/';
  const $ = id => document.getElementById(id);
  const abs = (l, t, w, extra) => `style="--l:${l};--t:${t};--w:${w}${extra ? ';' + extra : ''}"`;
  const absB = (l, b, w) => `style="--l:${l};--b:${b};--w:${w}"`;

  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- Toast ----------
  let toastT;
  function toast(msg) {
    let el = document.querySelector('.screen.active .bv-toast');
    if (!el) { el = document.createElement('div'); el.className = 'bv-toast'; (document.querySelector('.screen.active') || document.body).appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800);
  }
  const soon = name => toast(name + ' — Sắp ra mắt!');

  // ---------- HUD dùng chung ----------
  const dropSvg = '<svg viewBox="0 0 40 52"><defs><linearGradient id="bvd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd3ff"/><stop offset="1" stop-color="#2a8de0"/></linearGradient></defs><path d="M20 2C20 2 3 22 3 33a17 17 0 0 0 34 0C37 22 20 2 20 2z" fill="url(#bvd)" stroke="#fff" stroke-width="3"/><ellipse cx="13" cy="32" rx="3" ry="6" fill="#fff" opacity=".6"/></svg>';
  const gemSvg = '<svg viewBox="0 0 52 46"><path d="M12 2h28l11 14-25 28L1 16z" fill="#a24be0" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M1 16h50M12 2l14 14L40 2M26 44 14 16M26 44l12-28" fill="none" stroke="#d9a4ff" stroke-width="1.6"/></svg>';

  function pill(kind, l, t, w, h, num, tx, tw) {
    return `<div class="bv-abs bv-pill" ${abs(l, t, w)} data-act="soon" data-name="Nạp ${kind}">
      <img src="${U}${kind === 'water' ? 'pill_body_water' : kind === 'gem' ? 'pill_body_gem' : 'pill_' + kind}.png" alt="" />
      <span class="bv-num" style="left:${tx}%;width:${tw}%" data-num="${kind}">${num}</span></div>`;
  }

  function hud(opts) {
    const S = BV.S;
    return `
      <img class="bv-abs" ${abs(24, 24, 272)} src="${U}hud_avatar.webp" alt="" />
      <img class="bv-abs" ${abs(64, 180, 360)} src="${U}hud_xp.webp" alt="" />
      <div class="bv-abs bv-drop-ic" ${abs(292, 36, 64)}>${dropSvg}</div>
      ${pill('water', 346, 30, 159, 92, `${S.water}/${C.garden.maxWater}`, 10, 62)}
      ${pill('coin', 510, 24, 215, 102, fmt(S.coins), 38, 41)}
      ${pill('heart', 730, 24, 210, 102, fmt(S.hearts), 37, 41)}
      <div class="bv-abs bv-gem-ic" ${abs(944, 34, 64)}>${gemSvg}</div>
      ${pill('gem', 996, 30, 164, 92, String(S.gems), 20, 45)}
      <button class="bv-abs bv-img-btn" ${abs(796, 142, 113)} data-act="soon" data-name="Thư"><img src="${U}btn_mail.png" alt="Thư" /></button>
      <button class="bv-abs bv-img-btn" ${abs(920, 142, 113)} data-act="soon" data-name="Thông báo"><img src="${U}btn_bell.png" alt="Thông báo" /></button>
      ${opts && opts.menu ? `<button class="bv-abs bv-menu-btn" ${abs(1050, 156, 98)} data-act="garden" aria-label="Về vườn"><i></i><i></i><i></i></button>` : ''}`;
  }

  // ---------- Vườn ----------
  const BED_L = [250, 590], BED_T = [1245, 1372, 1517, 1660, 1803], BED_W = 285;
  const bedPos = i => ({ l: BED_L[i % 2], t: BED_T[Math.floor(i / 2)] });

  function flowerImg(id, cls) {
    const f = BV.flowerDef(id);
    return `<img class="${cls}" src="${A}flowers/${f.sprite}.png" ${f.filter ? `style="filter:${f.filter}"` : ''} alt="" draggable="false" />`;
  }

  function bedHTML(b, i) {
    const p = bedPos(i);
    let cells = '';
    for (let c = 0; c < C.garden.plotsPerBed; c++) {
      let inner = '';
      if (b.st !== 'empty' && c < b.n) {
        if (b.st === 'seeded') inner = `<span class="bv-seed" style="background:${BV.flowerDef(b.flower).seed}"></span>`;
        else inner = flowerImg(b.flower, 'bv-fl');
      }
      cells += `<div class="bv-cell">${inner}</div>`;
    }
    let badge = '';
    if (b.st === 'seeded') badge = `<span class="bv-badge-drop" data-bed="${i}">${dropSvg}</span>`;
    if (b.st === 'waiting') badge = `<span class="bv-badge-time" data-ready="${b.readyAt}"></span>`;
    return `<div class="bv-abs bv-bed st-${b.st}" ${abs(p.l, p.t, BED_W)} data-act="bed" data-bed="${i}">
      <img class="bv-bed-img" src="${U}bed_empty.png" alt="" draggable="false" />
      <div class="bv-cells">${cells}</div>${badge}</div>`;
  }

  function label(icon, text, cx, cy, act, name) {
    return `<button class="bv-abs bv-label" style="--l:${cx};--t:${cy}" data-act="${act}" data-name="${name || text}"><img src="${U}${icon}.png" alt="" /><span>${text}</span></button>`;
  }

  function renderGarden() {
    const el = $('bv-garden-inner'); if (!el) return;
    el.innerHTML = `
      ${hud()}
      <button class="bv-abs bv-back" ${abs(452, 186, 72)} data-act="hub" aria-label="Quay lại Trò chơi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="bv-abs bv-balloon" ${abs(850, 110, 250)} data-act="balloon" aria-label="Đơn khinh khí cầu"></button>
      <button class="bv-abs bv-img-btn" ${abs(24, 298, 156)} data-act="tasks"><img src="${U}btn_tasks.webp" alt="Tasks" /></button>
      <button class="bv-abs bv-img-btn" ${abs(24, 482, 156)} data-act="events"><img src="${U}btn_events.webp" alt="Events" /></button>
      <button class="bv-abs bv-img-btn" ${abs(24, 660, 156)} data-act="rewards"><img src="${U}btn_rewards.webp" alt="Rewards" /></button>
      ${label('ic_home', 'Home', 410, 735, 'home')}
      ${label('ic_cart', 'Market', 205, 1118, 'market')}
      ${label('ic_flower', 'Flower Shop', 800, 985, 'soon')}
      ${label('ic_shirt', 'Outfit Shop', 1030, 1235, 'soon')}
      <div class="bv-beds">${BV.S.beds.map(bedHTML).join('')}</div>
      <button class="bv-abs bv-img-btn" ${absB(84, 36, 228)} data-act="upgrade"><img src="${U}nav_upgrade.webp" alt="Upgrade" /></button>
      <button class="bv-abs bv-img-btn" ${absB(338, 36, 222)} data-act="friends"><img src="${U}nav_friends.webp" alt="Friends" /></button>
      <button class="bv-abs bv-img-btn" ${absB(576, 36, 214)} data-act="clan"><img src="${U}nav_clan.webp" alt="Clan" /></button>
      <button class="bv-abs bv-img-btn" ${absB(804, 36, 228)} data-act="soon" data-name="Collection"><img src="${U}nav_collection.webp" alt="Collection" /></button>
      `;
    updateTimers();
  }

  function updateTimers() {
    document.querySelectorAll('.bv-badge-time').forEach(e => {
      const s = Math.max(0, Math.ceil((+e.dataset.ready - Date.now()) / 1000));
      e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    });
    document.querySelectorAll('[data-num="water"]').forEach(e => { e.textContent = BV.S.water + '/' + C.garden.maxWater; });
  }

  // ---------- Chọn hạt ----------
  let selSeed = null, selBed = -1;
  function openSeeds(i) {
    selBed = i;
    const seeds = C.flowers.filter(f => !f.noSeed);
    selSeed = (seeds.find(f => (BV.S.seeds[f.id] || 0) > 0) || {}).id || null;
    drawSeeds();
  }
  function drawSeeds() {
    const cells = C.flowers.filter(f => !f.noSeed).map(f => {
      const n = BV.S.seeds[f.id] || 0;
      return `<button class="bv-seed-cell${f.id === selSeed ? ' sel' : ''}${n ? '' : ' none'}" data-act="pick" data-f="${f.id}">
        <img src="${A}seeds/${f.id}.png" alt="" /><b>${f.name}</b><i>×${n}</i></button>`;
    }).join('');
    $('bv-modal-layer').innerHTML = `<div class="bv-dim" data-act="close"></div>
      <div class="bv-seedpop"><div class="bv-ribbon">Choose a Flower Seed</div>
        <button class="bv-x red" data-act="close" aria-label="Đóng">✕</button>
        <div class="bv-seed-grid">${cells}</div>
        <button class="bv-plant" data-act="plant"${selSeed ? '' : ' disabled'}>Plant</button></div>`;
  }
  const closeModal = () => { const m = $('bv-modal-layer'); if (m) m.innerHTML = ''; };

  // ---------- Câu hỏi thu hoạch ----------
  function openQuestion(i) {
    const b = BV.S.beds[i], q = BV.question(b.flower);
    $('bv-modal-layer').innerHTML = `<div class="bv-dim" data-act="close"></div>
      <div class="bv-qpop"><button class="bv-x pink" data-act="close" aria-label="Đóng">✕</button>
        <p class="bv-q-top">Choose the correct answer.</p>
        <h4 class="bv-q-text">${esc(q.text)}</h4>
        ${q.options.map((o, k) => `<button class="bv-opt" data-act="ans" data-k="${k}">${esc(o)}</button>`).join('')}
        <p class="bv-q-foot">Answer correctly to harvest your flowers.</p></div>`;
    $('bv-modal-layer').dataset.bed = i; $('bv-modal-layer').dataset.correct = q.correct;
  }
  function answer(k) {
    const layer = $('bv-modal-layer'), i = +layer.dataset.bed, ok = k === +layer.dataset.correct;
    const opts = layer.querySelectorAll('.bv-opt');
    opts.forEach(o => { o.disabled = true; });
    opts[+layer.dataset.correct].classList.add('right');
    if (!ok) opts[k].classList.add('wrong');
    setTimeout(() => {
      closeModal();
      if (ok) {
        BV.track('quiz', 1);
        const g = BV.harvest(i);
        if (g) toast(`+${g.n} ${BV.flowerDef(g.flower).name} · +${g.essence} tinh tuý`);
      } else toast('Chưa đúng, thử lại nhé!');
      renderGarden();
    }, ok ? 650 : 1100);
  }

  // ---------- Home ----------
  const smallFlower = '<svg viewBox="0 0 24 24"><g fill="#ffd54a"><circle cx="12" cy="5" r="4.2"/><circle cx="19" cy="10" r="4.2"/><circle cx="16.5" cy="18.5" r="4.2"/><circle cx="7.5" cy="18.5" r="4.2"/><circle cx="5" cy="10" r="4.2"/></g><circle cx="12" cy="12" r="3.6" fill="#ff9e3d"/></svg>';
  function renderHome() {
    const el = $('bv-home-inner'); if (!el) return;
    const S = BV.S;
    const owned = C.flowers.filter(f => (S.flowers[f.id] || 0) > 0).sort((a, b) => S.flowers[b.id] - S.flowers[a.id]);
    el.innerHTML = `${hud({ menu: true })}
      <img class="bv-abs bv-home-sign" ${abs(345, 108, 490)} src="${U}home_sign.webp" alt="Home" />
      <div class="bv-panel">
        <div class="bv-tickets">
          <div class="bv-ticket"><img src="${U}ticket_outfit.webp" alt="" /><b>Outfit Ticket</b><span>×${S.outfitTickets}</span></div>
          <div class="bv-ticket"><img src="${U}ticket_premium.webp" alt="" /><b>Premium Outfit Ticket</b><span>×${S.premiumTickets}</span></div>
        </div>
        <img class="bv-vine" src="${U}vine.webp" alt="" />
        <div class="bv-fgrid">${owned.map(f => `<div class="bv-ftile"><img src="${A}flowers/${f.sprite}.png" ${f.filter ? `style="filter:${f.filter}"` : ''} alt="" /><b>${f.name}</b><span>${smallFlower}${S.flowers[f.id]}</span></div>`).join('')}</div>
      </div>`;
  }

  // ---------- Upgrade ----------
  let upPage = 0;
  const PER = 6;
  const essSvg = '<svg viewBox="0 0 24 30"><path d="M12 1C12 1 2 14 2 20a10 10 0 0 0 20 0C22 14 12 1 12 1z" fill="#ff8fc0" stroke="#fff" stroke-width="2"/><circle cx="12" cy="20" r="4" fill="#fff" opacity=".85"/></svg>';
  const clockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#e08a1e" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const basketSvg = '<svg viewBox="0 0 24 24" fill="#ff9e3d"><path d="M3 10h18l-2 10H5z"/><path d="M7 10l4-6M17 10l-4-6" stroke="#e08a1e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

  function upCard(f) {
    const u = BV.upgradeInfo(f.id);
    const six = Array(6).fill(`<span class="bv-ucell">${flowerImg(f.id, 'bv-ufl')}</span>`).join('');
    let mid, btn;
    if (u.max) {
      mid = `<div class="bv-uinfo"><div>${basketSvg}<span>${u.cur.harvests} harvests</span></div><div>${clockSvg}<span>−${Math.round(u.cur.waitReduce * 100)}% wait</span></div></div>`;
      btn = '<button class="bv-ubtn max" disabled>MAX</button>';
    } else if (u.can) {
      const dh = u.next.harvests - u.cur.harvests, dw = Math.round((u.next.waitReduce - u.cur.waitReduce) * 100);
      mid = `<div class="bv-uinfo"><div>${basketSvg}<span>${dh ? '+' + dh + ' harvest' : u.next.harvests + ' harvests'}</span></div><div>${clockSvg}<span>${dw ? '−' + dw + '% wait' : 'wait same'}</span></div></div>`;
      btn = `<button class="bv-ubtn" data-act="upg" data-f="${f.id}">Upgrade<span>${essSvg}${u.need}</span></button>`;
    } else {
      mid = `<div class="bv-uneed">${essSvg}<span>Not enough<br>flower essence</span></div><div class="bv-uprog"><i style="width:${Math.min(100, u.have / u.need * 100)}%"></i><b>${u.have} / ${u.need}</b></div>`;
      btn = '<button class="bv-ubtn off" disabled>Upgrade</button>';
    }
    return `<div class="bv-ucard${u.can || u.max ? '' : ' locked'}">
      <div class="bv-uname"><img src="${A}flowers/${f.sprite}.png" ${f.filter ? `style="filter:${f.filter}"` : ''} alt="" /><b>${f.name}</b></div>
      <div class="bv-ubed"><img src="${U}bed_empty.png" alt="" /><div class="bv-ucells">${six}</div></div>
      <div class="bv-ulv"><span>Lv. ${u.lv}</span>${u.max ? '' : `<em>»</em><span class="nx">Lv. ${u.lv + 1}</span>`}</div>${mid}${btn}</div>`;
  }
  function renderUpgrade() {
    const el = $('bv-upgrade-inner'); if (!el) return;
    const list = C.flowers.filter(f => !f.noSeed || true);
    const pages = Math.max(1, Math.ceil(list.length / PER));
    upPage = Math.min(upPage, pages - 1);
    const items = list.slice(upPage * PER, upPage * PER + PER);
    el.innerHTML = `${hud()}
      <button class="bv-abs bv-round" ${abs(48, 262, 96)} data-act="garden" aria-label="Quay lại"><svg viewBox="0 0 24 24" fill="none" stroke="#e08a1e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
      <div class="bv-abs bv-usign" ${abs(310, 300, 560)}><span class="bv-hammer">🛠️</span><b>Upgrade</b></div>
      <button class="bv-abs bv-round" ${abs(1040, 262, 96)} data-act="info" aria-label="Thông tin"><b>i</b></button>
      <div class="bv-ugrid">${items.map(upCard).join('')}</div>
      <div class="bv-pager"><button data-act="pg" data-d="-1" ${upPage === 0 ? 'disabled' : ''}>‹</button><span>${upPage + 1} / ${pages}</span><button data-act="pg" data-d="1" ${upPage >= pages - 1 ? 'disabled' : ''}>›</button></div>`;
  }

  // ---------- Điều hướng & sự kiện ----------
  function go(id) { showScreen(id); }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const scr = t.closest('#screen-bloomville, #screen-bv-home, #screen-bv-upgrade, #screen-bv-market, #screen-bv-friends, #screen-bv-clan'); if (!scr) return;
    const a = t.dataset.act;
    if (a === 'soon') soon(t.dataset.name || '');
    else if (a === 'hub') go('screen-games');
    else if (a === 'garden') go('screen-bloomville');
    else if (a === 'home') go('screen-bv-home');
    else if (a === 'upgrade') go('screen-bv-upgrade');
    else if (a === 'market') go('screen-bv-market');
    else if (a === 'friends') go('screen-bv-friends');
    else if (a === 'clan') go('screen-bv-clan');
    else if (a === 'close') closeModal();
    else if (a === 'pick') { selSeed = t.dataset.f; if ((BV.S.seeds[selSeed] || 0) > 0) drawSeeds(); else { selSeed = null; toast('Hết hạt giống này rồi!'); drawSeeds(); } }
    else if (a === 'plant') {
      const n = BV.plant(selBed, selSeed); closeModal();
      if (n) toast(`Đã gieo ${n} ô ${BV.flowerDef(selSeed).name}`); else toast('Không gieo được');
      renderGarden();
    }
    else if (a === 'ans') answer(+t.dataset.k);
    else if (a === 'bed') onBed(+t.dataset.bed);
    else if (a === 'upg') { if (BV.upgrade(t.dataset.f)) toast('Nâng cấp thành công!'); renderUpgrade(); }
    else if (a === 'info') toast('Tưới nước, thu hoạch để tích tinh tuý hoa, rồi nâng cấp hoa.');
    else if (a === 'pg') { upPage += +t.dataset.d; renderUpgrade(); }
  });

  function onBed(i) {
    const b = BV.S.beds[i];
    if (b.st === 'empty') openSeeds(i);
    else if (b.st === 'seeded') {
      const r = BV.water(i);
      if (r.ok) { toast('Đã tưới xong, thu hoạch được rồi!'); renderGarden(); }
      else if (r.reason === 'water') toast(`Cần ${r.need} giọt nước để tưới cả luống (đang có ${r.have})`);
    }
    else if (b.st === 'ready') openQuestion(i);
    else if (b.st === 'waiting') toast('Hoa đang lớn, chờ thêm chút nhé!');
  }

  // ---------- Móc vào showScreen ----------
  const baseShow = window.showScreen;
  window.showScreen = function (id) {
    baseShow(id);
    if (id === 'screen-bloomville') { BV.tick(); renderGarden(); }
    if (id === 'screen-bv-home') renderHome();
    if (id === 'screen-bv-upgrade') renderUpgrade();
  };

  setInterval(() => {
    const act = document.querySelector('.screen.active');
    if (!act || act.id !== 'screen-bloomville') return;
    if (BV.tick()) renderGarden(); else updateTimers();
  }, 1000);

  window.BVUI = { renderGarden, renderHome, renderUpgrade, toast, hud, abs, fmt, esc, dropSvg, gemSvg };
})();
