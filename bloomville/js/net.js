/* Bloomville Giai đoạn 3 — lớp dữ liệu XÃ HỘI (Market, Friends, Clan).
 * Hiện là MOCK cục bộ (localStorage 'bloomville_social_v1'). Mọi UI chỉ gọi qua window.BVNet,
 * để sau này thay bằng Supabase mà không phải sửa giao diện. TODO: nối Supabase (cần người dùng thật + RLS). */
(function () {
  const BV = window.BV, C = BV.config, KEY = 'bloomville_social_v1';
  const M = C.market, K = C.clan;

  const AV = ['luna', 'elara', 'rylan', 'sylvia', 'felix', 'orion', 'mira'];
  const NAMES = ['Luna', 'Elara', 'Rylan', 'Sylvia', 'Felix', 'Orion', 'Mira', 'MaiAnh', 'QuốcBảo', 'KhánhLinh', 'HữuPhúc', 'YếnNhi', 'MinhKhoa', 'BảoAn', 'ThảoVy', 'NgọcHân', 'Kai', 'Aria', 'Noah', 'Hana', 'Sora', 'Linh', 'Nam', 'Vy', 'Tuấn', 'Lan', 'Bống', 'Cúc', 'Đào', 'Mận'];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const sellable = () => C.flowers.filter(f => !f.noSeed);
  const today = () => BV.todayKey();
  const monthKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1); };

  function person(i, lv) {
    return { id: 'p' + i, name: NAMES[i % NAMES.length], lv: lv || rnd(40, 62), av: AV[i % AV.length],
      status: ['online', 'online', 'away', 'offline'][i % 4], seen: ['', '', '5m', '2h'][i % 4] };
  }
  function shopOf(p) {
    const fl = sellable().slice().sort(() => Math.random() - .5).slice(0, 4);
    return fl.map(f => { const q = pick([10, 15, 20, 30, 40, 50]); return { flower: f.id, qty: q, price: q * (M.unitPrice[f.id] || 20) }; });
  }

  function fresh() {
    const friends = Array.from({ length: 24 }, (_, i) => Object.assign(person(i), { shop: null, fav: i % 3 === 1, giftDay: '' }));
    friends.forEach(f => { f.shop = shopOf(f); });
    const reqs = Array.from({ length: 7 }, (_, i) => person(i + 24, 61 - i));
    reqs.forEach((r, i) => { r.name = ['Luna', 'Elara', 'Rylan', 'Sylvia', 'Felix', 'Orion', 'Mira'][i]; r.av = AV[i]; });
    const npc = Array.from({ length: 25 }, (_, i) => { const p = person(i + 7, rnd(50, 60)); p.shop = shopOf(p); p.fav = false; return p; });
    const members = Array.from({ length: 19 }, (_, i) => {
      const p = person(i, 62 - Math.floor(i / 2)); p.tasks = Math.max(4, 20 - i); p.points = 1320 - i * 40; p.role = i === 0 ? 'member' : 'member'; return p;
    });
    members.push({ id: 'me', name: 'Giang', lv: 53, av: 'me', tasks: 0, points: 0, role: 'leader' });
    const clans = K.rivals.map((c, i) => Object.assign({ id: 'c' + i }, c));
    return {
      code: 'GIANG-4821',
      friends, requests: reqs, npc,
      shop: { open: M.freeSlots, items: Array(M.totalSlots).fill(null) },
      myClan: 'Angel', clans, members,
      clanDay: '', accepted: 0, tasks: null, taskDay: '',
      points: K.startPoints, exch: {}, exchMonth: monthKey(), frames: 0,
      tree: { id: 'ex1', month: monthKey() }
    };
  }

  function load() {
    try { const r = localStorage.getItem(KEY); if (r) { const p = JSON.parse(r); if (p && p.friends) return p; } } catch (e) {}
    return fresh();
  }
  let N = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(N)); } catch (e) {} };

  // ---------- Market ----------
  function slotCost() { const opened = N.shop.open - M.freeSlots; return M.unlockBase + opened * M.unlockStep; }
  function unlockSlot() {
    if (N.shop.open >= M.totalSlots) return { ok: false, reason: 'max' };
    const c = slotCost();
    if (BV.S.gems < c) return { ok: false, reason: 'gems', need: c };
    BV.S.gems -= c; N.shop.open += 1; BV.save(); save(); return { ok: true, cost: c };
  }
  function listItem(slot, flower, qty, price) {
    if (slot >= N.shop.open || N.shop.items[slot]) return { ok: false };
    if ((BV.S.flowers[flower] || 0) < qty || qty <= 0) return { ok: false, reason: 'stock' };
    BV.S.flowers[flower] -= qty;
    N.shop.items[slot] = { flower, qty, price, at: Date.now(), sellIn: rnd(M.sellMin, M.sellMax) };
    BV.track('list', 1); BV.save(); save(); return { ok: true };
  }
  function unlist(slot) {
    const it = N.shop.items[slot]; if (!it) return;
    BV.S.flowers[it.flower] = (BV.S.flowers[it.flower] || 0) + it.qty; N.shop.items[slot] = null; BV.save(); save();
  }
  // Mock: hàng đăng bán được "người lạ" mua sau một lúc.
  function sellTick() {
    let sold = 0;
    N.shop.items.forEach((it, i) => {
      if (it && Date.now() - it.at >= it.sellIn * 1000) { BV.grant({ coins: it.price }); N.shop.items[i] = null; sold += it.price; }
    });
    if (sold) save();
    return sold;
  }
  const shopOwner = id => N.friends.find(f => f.id === id) || N.npc.find(f => f.id === id);
  function buy(ownerId, idx) {
    const o = shopOwner(ownerId), it = o && o.shop[idx];
    if (!it) return { ok: false };
    if (BV.S.coins < it.price) return { ok: false, reason: 'coins', need: it.price };
    BV.S.coins -= it.price; BV.S.flowers[it.flower] = (BV.S.flowers[it.flower] || 0) + it.qty;
    o.shop[idx] = null; BV.track('buy', it.qty); BV.save(); save(); return { ok: true, item: it };
  }
  function toggleFav(id) { const f = shopOwner(id); if (f) { f.fav = !f.fav; save(); } }

  // ---------- Friends ----------
  function acceptReq(i) { const r = N.requests.splice(i, 1)[0]; if (r && N.friends.length < M.maxFriends) { r.shop = shopOf(r); r.giftDay = ''; N.friends.push(r); } save(); }
  function declineReq(i) { N.requests.splice(i, 1); save(); }
  function addFriend(code) {
    code = String(code || '').trim();
    if (code.length < 4) return { ok: false, reason: 'code' };
    if (code.toUpperCase() === N.code) return { ok: false, reason: 'self' };
    if (N.friends.length >= M.maxFriends) return { ok: false, reason: 'full' };
    const p = person(N.friends.length + 30); p.name = code.slice(0, 10); p.shop = shopOf(p); p.giftDay = '';
    N.friends.push(p); save(); return { ok: true, friend: p };
  }
  function gift(id) {
    const f = N.friends.find(x => x.id === id); if (!f) return { ok: false };
    if (f.giftDay === today()) return { ok: false, reason: 'done' };
    f.giftDay = today(); BV.grant(M.giftReward); save(); return { ok: true };
  }
  // Giúp bạn tưới: mỗi bạn mỗi ngày tối đa friendBeds luống.
  function helpWater(id, bed) {
    const f = N.friends.find(x => x.id === id); if (!f) return { ok: false };
    f.helped = f.helped && f.helped.day === today() ? f.helped : { day: today(), beds: [] };
    if (f.helped.beds.includes(bed)) return { ok: false, reason: 'done' };
    f.helped.beds.push(bed); BV.track('helpwater', 1); BV.grant(M.helpReward); save(); return { ok: true };
  }

  // ---------- Clan ----------
  function me() { return N.members.find(m => m.id === 'me'); }
  const kindOf = t => t.kind === 'plant' ? 'plant:' + t.flower : t.kind;
  function newTask(avoid) {
    const pool = K.taskPool.filter(p => !avoid.some(a => a.pid === p.pid));
    const p = Object.assign({}, pick(pool.length ? pool : K.taskPool));
    return Object.assign(p, { owner: null, progress: 0, done: false });
  }
  function ensureTasks() {
    if (!N.tasks) {
      N.tasks = K.taskPool.map(p => Object.assign({}, p, { owner: null, progress: 0, done: false }));
      K.demoProgress.forEach(d => { const t = N.tasks.find(x => x.pid === d.pid); if (t) { t.owner = 'me'; t.progress = d.progress; t.done = d.progress >= t.goal; } });
      N.tasks.find(x => x.pid === 'water20').owner = 'me';
      N.tasks.find(x => x.pid === 'hydra6').owner = 'Luna';
    }
    if (N.taskDay !== today()) { N.taskDay = today(); N.accepted = N.tasks.filter(t => t.owner === 'me').length; }
  }
  const ownedFlower = f => (BV.S.flowers[f] || 0) > 0 || (BV.S.seeds[f] || 0) > 0;
  function taskState(t) {
    if (t.done) return 'done';
    if (t.kind === 'plant' && !ownedFlower(t.flower)) return 'locked';
    if (t.owner === 'me') return 'mine';
    if (t.owner) return 'taken';
    return 'open';
  }
  function acceptTask(pid) {
    ensureTasks(); const t = N.tasks.find(x => x.pid === pid);
    if (!t || taskState(t) !== 'open') return { ok: false, reason: 'state' };
    if (N.accepted >= K.dailyCap) return { ok: false, reason: 'cap' };
    t.owner = 'me'; N.accepted += 1; save(); return { ok: true };
  }
  function completeTask(t) {
    t.done = true; N.points += t.pts; me().points += t.pts; me().tasks = Math.min(K.dailyCap, me().tasks + 1);
    const c = N.clans.find(x => x.name === N.myClan); if (c) c.points += t.pts;
    N.tasks.push(newTask(N.tasks.filter(x => !x.done)));
    const done = N.tasks.filter(x => x.done);
    while (N.tasks.length > 8 && done.length) N.tasks.splice(N.tasks.indexOf(done.shift()), 1);
    if (window.BVUI) window.BVUI.toast(`Hoàn thành nhiệm vụ clan! +${t.pts} điểm clan`);
  }
  function onTrack(kind, n) {
    if (!N || !N.tasks) return;
    let ch = false;
    N.tasks.forEach(t => { if (t.owner === 'me' && !t.done && kindOf(t) === kind) { t.progress = Math.min(t.goal, t.progress + n); ch = true; if (t.progress >= t.goal) completeTask(t); } });
    if (ch) { save(); BV.save(); }
  }

  function rewards() {
    if (N.exchMonth !== monthKey()) { N.exchMonth = monthKey(); N.exch = {}; save(); }
    return K.rewards.map(r => Object.assign({ left: r.limit - (N.exch[r.id] || 0) }, r));
  }
  function exchange(id) {
    const r = rewards().find(x => x.id === id); if (!r) return { ok: false };
    if (r.left <= 0) return { ok: false, reason: 'limit' };
    if (N.points < r.cost) return { ok: false, reason: 'points', need: r.cost };
    N.points -= r.cost; N.exch[id] = (N.exch[id] || 0) + 1;
    if (r.give.frames) N.frames += r.give.frames;
    else if (r.give.randomFlower) { const f = pick(sellable()); BV.S.flowers[f.id] = (BV.S.flowers[f.id] || 0) + r.give.randomFlower; BV.save(); save(); return { ok: true, flower: f.name }; }
    else BV.grant(r.give);
    save(); return { ok: true };
  }
  const daysToReset = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1; };

  // Bảng xếp hạng clan (sắp theo điểm) và hạng của clan mình.
  function clanRank() { return N.clans.slice().sort((a, b) => b.points - a.points); }
  const myRank = () => clanRank().findIndex(c => c.name === N.myClan) + 1;
  function treeTiers() {
    const r = K.lastMonthRank; // TODO: hạng THÁNG TRƯỚC, hiện lấy cố định trong config (mock)
    return K.trees.map(g => Object.assign({}, g, { unlocked: r >= g.minRank && r <= g.maxRank ? true : r <= g.maxRank ? false : false }))
      .map(g => Object.assign(g, { unlocked: r <= g.maxRank }));
  }
  function chooseTree(id) {
    if (me().role !== 'leader') return { ok: false, reason: 'leader' };
    const t = treeTiers().find(g => g.items.includes(id));
    if (!t || !t.unlocked) return { ok: false, reason: 'locked' };
    N.tree = { id, month: monthKey() }; save(); return { ok: true };
  }
  function leaveClan() { N.myClan = null; save(); }
  function joinClan(name, create) {
    name = String(name || '').trim(); if (name.length < 3) return { ok: false, reason: 'name' };
    if (create) { N.clans.push({ id: 'c' + Date.now(), name, members: 1, points: 0, icon: 'banner4' }); N.members.forEach(m => { if (m.id !== 'me') m.points = m.points; }); }
    N.myClan = name; me().role = create ? 'leader' : 'member'; save(); return { ok: true };
  }

  window.BVNet = {
    get N() { return N; }, save, onTrack, me,
    slotCost, unlockSlot, listItem, unlist, sellTick, buy, toggleFav, shopOwner,
    acceptReq, declineReq, addFriend, gift, helpWater,
    ensureTasks, taskState, acceptTask, rewards, exchange, daysToReset, clanRank, myRank, treeTiers, chooseTree, leaveClan, joinClan,
    reset() { N = fresh(); save(); }
  };
  ensureTasks();
})();
