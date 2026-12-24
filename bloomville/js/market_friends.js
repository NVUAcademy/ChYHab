/* Bloomville Giai đoạn 3: Market (mockup 14) và Friends (15, 16). Dữ liệu qua BVNet (mock cục bộ). */
(function () {
  const BV = window.BV, NET = window.BVNet, C = BV.config, UI = window.BVUI, M = C.market;
  const A = 'bloomville/assets/', U = A + 'ui/', SO = A + 'social/';
  const $ = id => document.getElementById(id);
  const abs = UI.abs, fmt = UI.fmt, esc = UI.esc;
  const toast = m => UI.toast(m);
  const flowerImg = (id, cls) => { const f = BV.flowerDef(id); return `<img class="${cls || ''}" src="${A}flowers/${f.sprite}.png" ${f.filter ? `style="filter:${f.filter}"` : ''} alt="${f.name}" />`; };
  const avatar = p => `<img class="bv-av" src="${SO}av_${p.av}.png" alt="" />`;
  const back = (l, t, act) => `<button class="bv-abs bv-round" ${abs(l, t, 96)} data-act="${act}" aria-label="Quay lại"><svg viewBox="0 0 24 24" fill="none" stroke="#e08a1e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  const modalOf = scr => scr === 'market' ? $('bv-market-modal') : scr === 'friends' ? $('bv-friends-modal') : $('bv-clan-modal');
  const dlg = (scr, html) => { modalOf(scr).innerHTML = `<div class="bv-dim" data-act="m-close"></div>${html}`; };
  const closeDlg = () => ['market', 'friends', 'clan'].forEach(s => { const m = modalOf(s); if (m) m.innerHTML = ''; });
  const sign = (title, icon) => `<div class="bv-abs bv-usign bv-msign" ${abs(340, 250, 500)}>${icon ? `<span class="bv-sicon">${icon}</span>` : ''}<b>${title}</b></div>`;

  // ======================= MARKET =======================
  let mv = { view: 'mine', page: 0, filter: 'all', shop: null, from: 'mine' };
  const slotLocked = i => i >= NET.N.shop.open;

  function renderMarket() {
    const el = $('bv-market-inner'); if (!el) return;
    const N = NET.N;
    let body = '';
    if (mv.view === 'mine') {
      const cells = N.shop.items.map((it, i) => {
        if (it) return `<button class="bv-slot full" data-act="mk-unlist" data-i="${i}">${flowerImg(it.flower)}<b>×${it.qty}</b><span class="bv-coinp">${UI.fmt(it.price)}</span></button>`;
        if (slotLocked(i)) return i === N.shop.open ? `<button class="bv-slot lock next" data-act="mk-unlock"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="3" fill="#f6dcab" stroke="#c9a46a" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#c9a46a" stroke-width="2"/></svg><span class="bv-gemp">${N && NET.slotCost()}</span></button>` : '<button class="bv-slot lock" disabled></button>';
        return `<button class="bv-slot open" data-act="mk-list" data-i="${i}"><i>+</i></button>`;
      }).join('');
      body = `<div class="bv-pilltitle"><span>✦</span>My Shop<span>✦</span></div><div class="bv-slotgrid">${cells}</div>
        <div class="bv-mbtns"><button class="bv-bigbtn pink" data-act="mk-shops">Visit Other Shops</button><button class="bv-bigbtn purple" data-act="mk-friends">Friends' Shops</button></div>`;
    } else if (mv.view === 'shops') {
      const all = N.npc.filter(p => mv.filter === 'all' || p.shop.some(it => it && it.flower === mv.filter));
      const pages = Math.max(1, Math.ceil(all.length / 5)); mv.page = Math.min(mv.page, pages - 1);
      const chips = ['all', 'hibiscus', 'sunflower', 'lavender', 'lily'].map(f => `<button class="bv-fchip${mv.filter === f ? ' on' : ''}" data-act="mk-filter" data-f="${f}">${f === 'all' ? 'All' : flowerImg(f)}</button>`).join('');
      body = `<div class="bv-subhead"><button class="bv-miniback" data-act="mk-mine">‹</button><div class="bv-pilltitle pink"><span>🏪</span>Other Shops</div><button class="bv-miniback" data-act="mk-refresh">⟳</button></div>
        <div class="bv-chips">${chips}</div>
        ${all.slice(mv.page * 5, mv.page * 5 + 5).map(p => `<button class="bv-prow" data-act="mk-open" data-id="${p.id}">${avatar(p)}<div class="bv-pn"><b>${esc(p.name)}</b><em>Lv. ${p.lv}</em></div><div class="bv-ficons">${p.shop.filter(Boolean).slice(0, 3).map(it => `<i>${flowerImg(it.flower)}</i>`).join('')}</div><u>›</u></button>`).join('') || '<p class="bv-empty">No shops found.</p>'}
        <div class="bv-pager inl"><button data-act="mk-pg" data-d="-1" ${mv.page === 0 ? 'disabled' : ''}>‹</button><span>${mv.page + 1} / ${pages}</span><button data-act="mk-pg" data-d="1" ${mv.page >= pages - 1 ? 'disabled' : ''}>›</button></div>`;
    } else if (mv.view === 'friends') {
      body = `<div class="bv-subhead"><button class="bv-miniback" data-act="mk-mine">‹</button><div class="bv-pilltitle purple"><span>👥</span>Friends' Shops</div><i style="width:36px"></i></div>
        ${N.friends.slice(0, 8).map(p => `<div class="bv-prow" data-act="mk-open" data-id="${p.id}">${avatar(p)}<div class="bv-pn"><b>${esc(p.name)}</b><em>Lv. ${p.lv}</em></div><span class="bv-st ${p.status}">${p.status === 'online' ? 'Online' : 'Offline' + (p.seen ? ' • ' + p.seen + ' ago' : '')}</span><button class="bv-heart${p.fav ? ' on' : ''}" data-act="mk-fav" data-id="${p.id}">♥</button><u>›</u></div>`).join('')}`;
    } else if (mv.view === 'shop') {
      const p = NET.shopOwner(mv.shop), isFriend = N.friends.some(f => f.id === p.id);
      const cells = Array.from({ length: 8 }, (_, i) => { const it = p.shop[i];
        return it ? `<button class="bv-sitem" data-act="mk-buy" data-id="${p.id}" data-i="${i}">${flowerImg(it.flower)}<b>×${it.qty}</b><span class="bv-coinp">${fmt(it.price)}</span></button>` : '<div class="bv-sitem empty"></div>'; }).join('');
      body = `<div class="bv-subhead"><button class="bv-miniback" data-act="mk-back">‹</button><div class="bv-shophead">${avatar(p)}<div><b>${esc(p.name)}</b><em>Lv. ${p.lv}</em></div><button class="bv-follow${p.fav ? ' on' : ''}" data-act="mk-fav" data-id="${p.id}">${isFriend ? '♥ Friends' : p.fav ? '✓ Following' : '+ Follow'}</button></div></div>
        <div class="bv-sgrid">${cells}</div>`;
    }
    el.innerHTML = `${UI.hud({ menu: true })}${sign('Market', '🛒')}<div class="bv-mpanel">${body}</div>`;
  }

  function listDialog(i) {
    const owned = C.flowers.filter(f => !f.noSeed && (BV.S.flowers[f.id] || 0) > 0);
    if (!owned.length) return toast('Bạn chưa có hoa nào để bán. Hãy thu hoạch trước!');
    mv.sel = { i, flower: owned[0].id, qty: 1, unit: M.unitPrice[owned[0].id] || 20 };
    drawListDialog(owned);
  }
  function drawListDialog(owned) {
    owned = owned || C.flowers.filter(f => !f.noSeed && (BV.S.flowers[f.id] || 0) > 0);
    const s = mv.sel, have = BV.S.flowers[s.flower] || 0;
    s.qty = Math.max(1, Math.min(have, s.qty));
    dlg('market', `<div class="bv-qpop bv-lpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">List a flower for sale</h4>
      <div class="bv-lflowers">${owned.map(f => `<button class="bv-lf${f.id === s.flower ? ' on' : ''}" data-act="mk-lf" data-f="${f.id}">${flowerImg(f.id)}<small>×${BV.S.flowers[f.id]}</small></button>`).join('')}</div>
      <div class="bv-step"><span>Quantity</span><button data-act="mk-q" data-d="-5">−5</button><button data-act="mk-q" data-d="-1">−</button><b>${s.qty}</b><button data-act="mk-q" data-d="1">+</button><button data-act="mk-q" data-d="5">+5</button></div>
      <div class="bv-step"><span>Price / flower</span><button data-act="mk-u" data-d="-5">−</button><b>${s.unit}</b><button data-act="mk-u" data-d="5">+</button></div>
      <p class="bv-q-foot">Total: <b>${fmt(s.qty * s.unit)}</b> coins</p>
      <button class="bv-plant" data-act="mk-do-list">List for sale</button></div>`);
  }

  // ======================= FRIENDS =======================
  let fv = { tab: 'list', visit: null };
  function statusTxt(p) { return p.status === 'online' ? ['online', 'Online'] : p.status === 'away' ? ['away', 'Last seen ' + p.seen + ' ago'] : ['offline', 'Offline for ' + p.seen]; }
  function renderFriends() {
    const el = $('bv-friends-inner'); if (!el) return;
    const N = NET.N, list = fv.tab === 'list';
    const rows = list ? N.friends.map(p => { const [c, t] = statusTxt(p);
      return `<div class="bv-frow">${avatar(p)}<div class="bv-pn"><b>${esc(p.name)}</b><em>Lv. ${p.lv}</em></div><span class="bv-st ${c}">${t}</span>
        <button class="bv-giftb${p.giftDay === BV.todayKey() ? ' used' : ''}" data-act="fr-gift" data-id="${p.id}"><img src="${U}ic_gift.png" alt="Gift" /></button><button class="bv-visit" data-act="fr-visit" data-id="${p.id}">🏠 Visit</button></div>`; }).join('')
      : (N.requests.map((p, i) => `<div class="bv-frow req">${avatar(p)}<div class="bv-pn"><b>${esc(p.name)}</b><em>Lv. ${p.lv}</em></div><span class="bv-rtxt">Sent you a friend request!</span>
        <button class="bv-acc" data-act="fr-acc" data-i="${i}">✓ Accept</button><button class="bv-dec" data-act="fr-dec" data-i="${i}">✕ Decline</button></div>`).join('') || '<p class="bv-empty">No requests.</p>');
    el.innerHTML = `${UI.hud({ menu: true })}${back(40, 262, 'fr-back')}
      <img class="bv-abs bv-fsign" ${abs(300, 230, 580)} src="${SO}sign_friends.webp" alt="Friends" />
      <button class="bv-abs bv-ftab${list ? ' on' : ''}" ${abs(120, 500, 520)} data-act="fr-tab" data-t="list">👥 Friend List</button>
      <button class="bv-abs bv-ftab purple${list ? '' : ' on'}" ${abs(610, 500, 470)} data-act="fr-tab" data-t="req">✉ Request${N.requests.length ? `<i class="bv-badge">${N.requests.length}</i>` : ''}</button>
      <div class="bv-fpanel${list ? '' : ' rq'}"><p class="bv-fcount">${list ? `Friends: ${N.friends.length} / ${M.maxFriends}` : `Friend Requests: ${N.requests.length}`}</p><div class="bv-flist">${rows}</div>
        <div class="bv-fbtns"><button class="bv-bigbtn purple" data-act="fr-add">+ Add Friend</button><button class="bv-bigbtn outline" data-act="fr-code">▦ Friend Code</button></div></div>`;
  }
  function visitDialog(id) {
    const p = NET.N.friends.find(f => f.id === id); if (!p) return;
    const done = p.helped && p.helped.day === BV.todayKey() ? p.helped.beds : [];
    const beds = Array.from({ length: M.friendBeds }, (_, i) => `<div class="bv-vbed"><img src="${U}bed_empty.png" alt="" /><button class="bv-go${done.includes(i) ? ' done' : ''}" data-act="fr-help" data-id="${id}" data-b="${i}" ${done.includes(i) ? 'disabled' : ''}>${done.includes(i) ? '✓ Watered' : '💧 Water'}</button></div>`).join('');
    dlg('friends', `<div class="bv-qpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">${esc(p.name)}'s Garden</h4>${beds}<p class="bv-q-foot">Help water to earn ${fmt(M.helpReward.coins)} coins each.</p></div>`);
  }

  // ======================= Sự kiện =======================
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const scr = t.closest('#screen-bv-market, #screen-bv-friends'); if (!scr) return;
    const a = t.dataset.act, d = t.dataset;
    const mk = scr.id === 'screen-bv-market';
    if (a === 'm-close') return closeDlg();
    if (a === 'garden') return showScreen('screen-bloomville');
    // --- market ---
    if (a === 'mk-mine') { mv.view = 'mine'; renderMarket(); }
    else if (a === 'mk-shops') { mv.view = 'shops'; mv.page = 0; renderMarket(); }
    else if (a === 'mk-friends') { mv.view = 'friends'; renderMarket(); }
    else if (a === 'mk-filter') { mv.filter = d.f; mv.page = 0; renderMarket(); }
    else if (a === 'mk-refresh') { NET.N.npc.forEach(p => { p.shop = p.shop.slice().sort(() => Math.random() - .5); }); renderMarket(); }
    else if (a === 'mk-pg') { mv.page += +d.d; renderMarket(); }
    else if (a === 'mk-open') { mv.from = mv.view; mv.shop = d.id; mv.view = 'shop'; renderMarket(); }
    else if (a === 'mk-back') { mv.view = mv.from; renderMarket(); }
    else if (a === 'mk-fav') { NET.toggleFav(d.id); renderMarket(); }
    else if (a === 'mk-unlock') {
      const r = NET.unlockSlot();
      if (r.ok) { toast(`Đã mở thêm 1 ô (−${r.cost} kim cương)`); renderMarket(); } else toast(r.reason === 'gems' ? `Cần ${r.need} kim cương để mở ô này` : 'Đã mở hết ô');
    }
    else if (a === 'mk-list') listDialog(+d.i);
    else if (a === 'mk-lf') { mv.sel.flower = d.f; mv.sel.unit = M.unitPrice[d.f] || 20; mv.sel.qty = 1; drawListDialog(); }
    else if (a === 'mk-q') { mv.sel.qty += +d.d; drawListDialog(); }
    else if (a === 'mk-u') { mv.sel.unit = Math.max(1, mv.sel.unit + +d.d); drawListDialog(); }
    else if (a === 'mk-do-list') { const s = mv.sel; const r = NET.listItem(s.i, s.flower, s.qty, s.qty * s.unit); closeDlg(); toast(r.ok ? 'Đã đăng bán!' : 'Không đăng bán được'); renderMarket(); }
    else if (a === 'mk-unlist') dlg('market', `<div class="bv-qpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">Take back this listing?</h4><button class="bv-plant" data-act="mk-do-unlist" data-i="${d.i}">Take back</button></div>`);
    else if (a === 'mk-do-unlist') { NET.unlist(+d.i); closeDlg(); renderMarket(); toast('Đã lấy hàng về kho'); }
    else if (a === 'mk-buy') {
      const p = NET.shopOwner(d.id), it = p.shop[+d.i];
      dlg('market', `<div class="bv-qpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">Buy ${BV.flowerDef(it.flower).name} ×${it.qty}?</h4><div class="bv-order">${flowerImg(it.flower)}<div class="bv-trew"><span class="bv-coinp">${fmt(it.price)}</span></div></div><button class="bv-plant" data-act="mk-do-buy" data-id="${d.id}" data-i="${d.i}">Buy</button></div>`);
    }
    else if (a === 'mk-do-buy') { const r = NET.buy(d.id, +d.i); closeDlg(); toast(r.ok ? `Đã mua ${r.item.qty} ${BV.flowerDef(r.item.flower).name}` : r.reason === 'coins' ? `Cần ${fmt(r.need)} xu` : 'Không mua được'); renderMarket(); UI.renderGarden(); }
    // --- friends ---
    else if (a === 'fr-back') showScreen('screen-bloomville');
    else if (a === 'fr-tab') { fv.tab = d.t; renderFriends(); }
    else if (a === 'fr-gift') { const r = NET.gift(d.id); toast(r.ok ? 'Đã tặng quà! Bạn nhận +5 nước' : 'Hôm nay bạn đã tặng quà bạn này rồi'); renderFriends(); }
    else if (a === 'fr-visit') visitDialog(d.id);
    else if (a === 'fr-help') { const r = NET.helpWater(d.id, +d.b); toast(r.ok ? 'Đã giúp bạn tưới nước!' : 'Đã tưới luống này rồi'); visitDialog(d.id); }
    else if (a === 'fr-acc') { NET.acceptReq(+d.i); toast('Đã kết bạn!'); renderFriends(); }
    else if (a === 'fr-dec') { NET.declineReq(+d.i); renderFriends(); }
    else if (a === 'fr-add') dlg('friends', `<div class="bv-qpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">Add Friend</h4><input id="bv-code-in" class="bv-input" placeholder="Enter friend code" maxlength="16" /><button class="bv-plant" data-act="fr-do-add">Send request</button></div>`);
    else if (a === 'fr-do-add') { const r = NET.addFriend($('bv-code-in').value); closeDlg(); toast(r.ok ? `Đã thêm ${r.friend.name} vào danh sách bạn` : r.reason === 'self' ? 'Đó là mã của bạn' : r.reason === 'full' ? 'Danh sách bạn đã đầy' : 'Mã bạn bè không hợp lệ'); renderFriends(); }
    else if (a === 'fr-code') dlg('friends', `<div class="bv-qpop"><button class="bv-x pink" data-act="m-close">✕</button><h4 class="bv-q-text">Your Friend Code</h4><p class="bv-code">${NET.N.code}</p><p class="bv-q-foot">Share this code so friends can add you.</p></div>`);
    void mk;
  });

  // Mock: hàng đang đăng bán được người lạ mua
  setInterval(() => {
    const sold = NET.sellTick();
    if (sold) { toast(`Có người mua hàng của bạn! +${fmt(sold)} xu`); const a = document.querySelector('.screen.active'); if (a && a.id === 'screen-bv-market') renderMarket(); }
  }, 5000);

  const baseShow = window.showScreen;
  window.showScreen = function (id) {
    baseShow(id);
    if (id === 'screen-bv-market') { mv.view = 'mine'; renderMarket(); }
    if (id === 'screen-bv-friends') { fv.tab = 'list'; renderFriends(); }
  };
  window.BVMF = { renderMarket, renderFriends };
})();
