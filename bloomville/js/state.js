/* Bloomville — trạng thái và luật chơi (không đụng DOM). Lưu localStorage, key riêng. */
(function () {
  const C = window.BLOOMVILLE_CONFIG;
  const KEY = 'bloomville_v1';
  const FAST = /[?&]bvfast=1/.test(location.search);

  function fresh() {
    const s = C.start;
    return {
      water: s.water, waterAt: Date.now(),
      coins: s.coins, hearts: s.hearts, gems: s.gems,
      outfitTickets: s.outfitTickets, premiumTickets: s.premiumTickets,
      seeds: Object.assign({}, s.seeds), flowers: Object.assign({}, s.flowers),
      essence: Object.assign({}, s.essence), levels: {},
      beds: Array.from({ length: C.garden.beds }, () => ({ st: 'empty' })),
      daily: { day: '', progress: {}, claimed: {}, final: false },
      checkin: { claimed: 0, last: '' },
      balloon: null
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const p = JSON.parse(raw); if (p && p.beds) { const d = fresh(); p.daily = p.daily || d.daily; p.checkin = p.checkin || d.checkin; if (p.balloon === undefined) p.balloon = null; return p; } }
    } catch (e) { /* dữ liệu hỏng -> tạo mới */ }
    return fresh();
  }

  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const flowerDef = id => C.flowers.find(f => f.id === id);
  const levelOf = id => S.levels[id] || 1;
  const levelDef = lv => C.levels[Math.min(lv, C.levels.length) - 1];
  const waterCost = () => C.garden.plotsPerBed * C.garden.waterPerCell;

  function regenWater() {
    const step = C.garden.waterRegenSeconds * 1000, now = Date.now();
    if (S.water >= C.garden.maxWater) { S.waterAt = now; return; }
    const gain = Math.floor((now - S.waterAt) / step);
    if (gain > 0) {
      S.water = Math.min(C.garden.maxWater, S.water + gain);
      S.waterAt = S.water >= C.garden.maxWater ? now : S.waterAt + gain * step;
      save();
    }
  }

  // waiting -> ready khi hết giờ chờ. Trả về true nếu có luống đổi trạng thái.
  function tick() {
    regenWater();
    let changed = false;
    S.beds.forEach(b => { if (b.st === 'waiting' && Date.now() >= b.readyAt) { b.st = 'ready'; changed = true; } });
    if (changed) save();
    return changed;
  }

  // Gieo: tối đa plotsPerBed ô, tuỳ số hạt đang có. Trả về số ô đã gieo.
  function plant(i, flowerId) {
    const b = S.beds[i];
    if (!b || b.st !== 'empty') return 0;
    const n = Math.min(C.garden.plotsPerBed, S.seeds[flowerId] || 0);
    if (n <= 0) return 0;
    S.seeds[flowerId] -= n;
    track('plant:' + flowerId, n);
    S.beds[i] = { st: 'seeded', flower: flowerId, n };
    save();
    return n;
  }

  // Tưới: cần đủ nước cho cả luống. Xong là thu hoạch được ngay.
  function water(i) {
    const b = S.beds[i];
    if (!b || b.st !== 'seeded') return { ok: false, reason: 'state' };
    regenWater();
    const need = waterCost();
    if (S.water < need) return { ok: false, reason: 'water', need, have: S.water };
    S.water -= need;
    track('water', b.n);
    b.st = 'ready';
    b.left = levelDef(levelOf(b.flower)).harvests;
    save();
    return { ok: true };
  }

  // Gọi sau khi trả lời đúng câu hỏi.
  function harvest(i) {
    const b = S.beds[i];
    if (!b || b.st !== 'ready') return null;
    S.flowers[b.flower] = (S.flowers[b.flower] || 0) + b.n;
    S.essence[b.flower] = (S.essence[b.flower] || 0) + C.garden.essencePerHarvest;
    track('harvest', b.n);
    const got = { flower: b.flower, n: b.n, essence: C.garden.essencePerHarvest };
    b.left -= 1;
    if (b.left > 0) {
      const lv = levelDef(levelOf(b.flower));
      const secs = FAST ? C.garden.fastWaitSeconds : flowerDef(b.flower).waitMinutes * 60 * (1 - lv.waitReduce);
      b.st = 'waiting';
      b.readyAt = Date.now() + secs * 1000;
    } else {
      S.beds[i] = { st: 'empty' };
    }
    save();
    return got;
  }

  function upgradeInfo(id) {
    const lv = levelOf(id), max = lv >= C.levels.length;
    const cur = levelDef(lv), next = max ? null : levelDef(lv + 1);
    const have = S.essence[id] || 0;
    return { lv, max, cur, next, have, need: next ? next.essence : 0, can: !!next && have >= next.essence };
  }
  function upgrade(id) {
    const u = upgradeInfo(id);
    if (!u.can) return false;
    S.essence[id] = u.have - u.need;
    S.levels[id] = u.lv + 1;
    track('upgrade', 1);
    save();
    return true;
  }

  // ---------- Nhiệm vụ ngày: đếm tiến độ, tự reset theo ngày ----------
  const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function ensureDay() {
    if (S.daily.day !== todayKey()) S.daily = { day: todayKey(), progress: {}, claimed: {}, final: false };
  }
  function track(kind, n) { ensureDay(); S.daily.progress[kind] = (S.daily.progress[kind] || 0) + (n || 1); save(); if (window.BVNet) window.BVNet.onTrack(kind, n || 1); }
  // Cộng thưởng: { water, coins, hearts, gems, outfitTickets, premiumTickets }
  function grant(r) {
    ['water', 'coins', 'hearts', 'gems', 'outfitTickets', 'premiumTickets'].forEach(k => { if (r[k]) S[k] = (S[k] || 0) + r[k]; });
    save();
  }

  // ---------- Câu hỏi thu hoạch ----------
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const LET = ['A', 'B', 'C', 'D'];

  function vocabMeaning(bank) {
    const w = bank[Math.floor(Math.random() * bank.length)];
    const wrong = shuffle(bank.filter(x => x.id !== w.id).map(x => x.meaning)).slice(0, 3);
    return pack('What does “' + w.word + '” mean?', w.meaning, wrong);
  }
  function vocabBlank(bank) {
    const cand = bank.filter(w => w.contextBefore !== undefined && w.distractorsEn && w.distractorsEn.length >= 3);
    if (!cand.length) return vocabMeaning(bank);
    const w = cand[Math.floor(Math.random() * cand.length)];
    return pack((w.contextBefore + '______' + w.contextAfter).trim(), w.word, w.distractorsEn.slice(0, 3));
  }
  function grammarQ() {
    const L = window.CHYHAB_GRAMMAR_LESSONS || {};
    const pool = [];
    Object.keys(L).forEach(k => (L[k].quiz || []).forEach(q => { if (q.options && q.options.length === 4) pool.push(q); }));
    if (!pool.length) return null;
    const q = pool[Math.floor(Math.random() * pool.length)];
    const right = q.options[q.correct];
    return pack(q.q, right, q.options.filter((_, i) => i !== q.correct));
  }
  function pack(text, right, wrong) {
    const opts = shuffle([right].concat(wrong));
    return { text, options: opts.map((o, i) => LET[i] + '. ' + o), correct: opts.indexOf(right) };
  }
  // Level thấp: từ vựng. Level >= 4 thêm ngữ pháp. TODO: chưa có quy tắc chính thức theo level / từ đã học.
  function question(flowerId) {
    const bank = window.CHYHAB_VOCAB || [];
    const lv = levelOf(flowerId);
    let q = null;
    if (lv >= 4 && Math.random() < 0.5) q = grammarQ();
    if (!q && bank.length >= 4) q = Math.random() < 0.5 ? vocabMeaning(bank) : vocabBlank(bank);
    return q || { text: 'If I had known about the traffic, I ______ earlier.', options: ['A. would leave', 'B. would have left', 'C. will leave', 'D. left'], correct: 1 };
  }

  window.BV = {
    config: C, fast: FAST, get S() { return S; },
    save, tick, regenWater, track, grant, ensureDay, todayKey, plant, water, harvest, upgrade, upgradeInfo, question,
    flowerDef, levelOf, levelDef, waterCost,
    reset() { S = fresh(); save(); }
  };
})();
