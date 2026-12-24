/* Bloomville Giai đoạn 3: Clan (mockup 17-22). Dữ liệu qua BVNet (mock cục bộ). */
(function () {
  const BV = window.BV, NET = window.BVNet, C = BV.config, UI = window.BVUI, K = C.clan;
  const A = 'bloomville/assets/', U = A + 'ui/', SO = A + 'social/';
  const $ = id => document.getElementById(id);
  const abs = UI.abs, fmt = UI.fmt, esc = UI.esc, toast = m => UI.toast(m);
  const comma = n => Number(n).toLocaleString('en-US');
  let cv = { tab: 'home', rank: 'clan' };

  const star = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.5 5.7 21l1.5-7L2 9.3l7-.8z" fill="#ffc93c" stroke="#e59a12" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const avatar = (m, cls) => `<img class="bv-av ${cls || ''}" src="${SO}av_${m.av}.png" alt="" />`;
  const dlg = html => { $('bv-clan-modal').innerHTML = `<div class="bv-dim" data-act="cl-close"></div>${html}`; };
  const closeDlg = () => { $('bv-clan-modal').innerHTML = ''; };
  const treeImg = id => id === 'legendary' ? `${SO}tree_legendary.jpg` : `${SO}${id}.png`;

  function header() {
    const N = NET.N;
    return `${UI.hud({ menu: true })}
      <button class="bv-abs bv-round" ${abs(40, 270, 96)} data-act="cl-back" aria-label="Quay lại"><svg viewBox="0 0 24 24" fill="none" stroke="#e08a1e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="bv-abs bv-round" ${abs(1045, 270, 96)} data-act="cl-info" aria-label="Thông tin"><b>i</b></button>
      <div class="bv-abs bv-usign bv-csign" ${abs(350, 290, 480)}><img class="bv-flag" src="${SO}flag.png" alt="" /><b>${esc(N.myClan)}</b></div>
      <div class="bv-abs bv-ctabs" ${abs(60, 480, 1060)}>${[['ranking', 'trophy', 'Ranking'], ['tasks', 'tasks', 'Tasks'], ['rewards', 'gift', 'Rewards'], ['tree', 'tree', 'Tree']]
        .map(([k, ic, l]) => `<button class="bv-ctab${cv.tab === k ? ' on' : ''}" data-act="cl-tab" data-t="${k}"><img src="${SO}${ic}.png" alt="" /><span>${l}</span></button>`).join('')}</div>`;
  }

  function panelTitle(t) { return `<div class="bv-ptitle">${t}</div>`; }

  function viewHome() { return ''; }

  function viewRanking() {
    const N = NET.N, clans = NET.clanRank();
    const toggle = `<div class="bv-rtog"><button class="${cv.rank === 'clan' ? 'on' : ''}" data-act="cl-rank" data-r="clan">Clan Ranking</button><button class="${cv.rank === 'member' ? 'on' : ''}" data-act="cl-rank" data-r="member">Member Ranking</button></div>`;
    if (cv.rank === 'clan') {
      const rows = clans.slice(3).map((c, i) => `<div class="bv-rrow${c.name === N.myClan ? ' me' : ''}"><span class="bv-rk">${i + 4}</span><img class="bv-banner" src="${SO}${c.icon}.png" alt="" /><b>${esc(c.name)}</b><span class="bv-mem">👥 ${c.members} / 30</span><span class="bv-pts">${star}${comma(c.points)} pts</span></div>`).join('');
      return `<div class="bv-cpanel">${toggle}${panelTitle('Clan Ranking')}<div class="bv-cscroll"><img class="bv-podium" src="${SO}podium.jpg" alt="" />${rows}</div></div>`;
    }
    const mem = N.members.slice().sort((a, b) => b.points - a.points);
    const rows = mem.map((m, i) => `<div class="bv-mrow r${i < 3 ? i + 1 : ''}${m.id === 'me' ? ' me' : ''}"><span class="bv-rk">${i + 1}</span>${avatar(m)}<div class="bv-pn"><b>${esc(m.name)}</b><em>Lv. ${m.lv}</em></div><span class="bv-tk">☑ ${m.tasks} / ${K.dailyCap}</span><span class="bv-pts">${star}${comma(m.points)}</span></div>`).join('');
    return `<div class="bv-cpanel">${toggle}<div class="bv-memhead"><b>👥 ${esc(N.myClan)} Members</b><span>👤 ${mem.length} / ${K.members} members</span></div>
      <div class="bv-mcols"><span>Rank</span><span>Member</span><span>Tasks</span><span>Points</span></div><div class="bv-cscroll">${rows}</div></div>`;
  }

  function viewTasks() {
    NET.ensureTasks();
    const N = NET.N;
    const cards = N.tasks.map(t => {
      const s = NET.taskState(t);
      const bar = `<div class="bv-bar"><i style="width:${t.progress / t.goal * 100}%"></i><span>${t.progress}/${t.goal}</span></div>`;
      let foot = `<div class="bv-cpts"><img src="${SO}shield.png" alt="" />+${t.pts} Clan Points</div>`;
      let mid = bar;
      if (s === 'locked') { mid = '<div class="bv-unav">Unavailable</div>'; foot = '<p class="bv-notown">Flower not owned</p>'; }
      else if (s === 'open') mid = `<button class="bv-go" data-act="cl-acc" data-p="${t.pid}">Accept</button>`;
      else if (s === 'taken') mid = `<div class="bv-unav busy">In progress · ${esc(t.owner)}</div>`;
      return `<div class="bv-tcard ${s}">${s === 'done' ? '<em class="bv-done">✓ Completed</em>' : s === 'locked' ? '<em class="bv-lockic">🔒</em>' : ''}
        <div class="bv-tt"><img src="${t.icon === 'quiz' ? '' : SO + t.icon + '.png'}" ${t.icon === 'quiz' ? 'style="display:none"' : ''} alt="" />${t.icon === 'quiz' ? '<span class="bv-qic">📖</span>' : ''}<div><b>${t.title}</b><small>${t.desc}</small></div></div>${mid}${foot}</div>`;
    }).join('');
    return `<div class="bv-cpanel">${panelTitle('Clan Tasks')}<p class="bv-capnote">Accepted today: ${N.accepted} / ${K.dailyCap}</p><div class="bv-cscroll"><div class="bv-tgrid">${cards}</div></div></div>`;
  }

  function viewRewards() {
    const N = NET.N, rw = NET.rewards();
    const card = r => `<div class="bv-rwc${r.id === 'frame' ? ' wide' : ''}"><img src="${SO}${r.icon}.png" alt="" /><b>${r.name}</b><span class="bv-left">${r.left}/${r.limit}</span>
      <button class="bv-exch" data-act="cl-exch" data-id="${r.id}" ${r.left <= 0 ? 'disabled' : ''}>${star}${comma(r.cost)} Exchange</button></div>`;
    return `<div class="bv-cpanel">${panelTitle('Clan Rewards')}<div class="bv-pointsbar"><span>${star} Clan Points: <b>${comma(N.points)}</b></span><span>📅 Resets in: <b class="pk">${NET.daysToReset()} days</b></span></div>
      <div class="bv-cscroll"><div class="bv-rgrid">${rw.map(card).join('')}</div></div></div>`;
  }

  function viewTree() {
    const N = NET.N, tiers = NET.treeTiers(), leader = NET.me().role === 'leader';
    const sel = N.tree.id;
    const blocks = tiers.map(g => {
      const items = g.items.map(id => `<button class="bv-tree${sel === id ? ' on' : ''}" data-act="cl-tree" data-id="${id}" ${g.unlocked ? '' : 'disabled'}><img src="${treeImg(id)}" alt="" /><i class="bv-radio${sel === id ? ' on' : ''}"></i></button>`).join('');
      return `<div class="bv-tier ${g.id}${g.unlocked ? '' : ' locked'}"><div class="bv-tierhead"><em>${g.badge}</em><b>${g.label}</b>${g.unlocked ? '' : '<span>🔒</span>'}</div><div class="bv-trees">${items}</div></div>`;
    }).join('');
    return `<div class="bv-cpanel">${panelTitle('Clan Tree')}<p class="bv-capnote">${leader ? 'Only the leader can choose · valid for this month' : 'Only the clan leader can choose the tree'}</p><div class="bv-cscroll">${blocks}</div></div>`;
  }

  // Đặt thành viên thật quanh vòng đường mòn: elip tâm (50%, 71.7% chiều cao), bán kính ~46% x 9% (theo ảnh nền).
  function ring() {
    const ms = NET.N.members.slice(0, 20), n = ms.length;
    return ms.map((m, i) => {
      const ang = Math.PI * 2 * (i / n) + Math.PI / 2 + 0.15, x = 50 + 44 * Math.cos(ang), y = 72 + 9 * Math.sin(ang);
      const s = 86 + 52 * Math.sin(ang);   // phía trước (y lớn) to hơn, phía sau nhỏ hơn
      return `<button class="bv-cmem" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${s.toFixed(0)};z-index:${Math.round(y)}" data-act="cl-mem" data-n="${esc(m.name)}"><img class="chibi" src="${SO}chibi/c${(i % 6) + 1}.png" alt="" /><i>${esc(m.name)}</i></button>`;
    }).join('');
  }

  function render() {
    const el = $('bv-clan-inner'); if (!el) return;
    const N = NET.N;
    if (!N.myClan) { el.innerHTML = UI.hud({ menu: true }); noClan(); return; }
    const body = { home: viewHome, ranking: viewRanking, tasks: viewTasks, rewards: viewRewards, tree: viewTree }[cv.tab]();
    el.innerHTML = `<div class="bv-clanfx ${cv.tab === 'home' ? 'home' : 'sub'}"></div>${cv.tab === 'home' ? ring() : ''}${header()}${body}`;
  }

  function noClan() {
    const N = NET.N, open = N.clans.filter(c => c.members < K.members).slice(0, 4);
    dlg(`<div class="bv-qpop bv-lpop"><h4 class="bv-q-text">Join or create a clan</h4>
      ${open.map(c => `<div class="bv-trow"><img class="bv-banner" src="${SO}${c.icon}.png" alt="" /><div class="bv-tmid"><b>${esc(c.name)}</b><small>${c.members} / ${K.members}</small></div><button class="bv-go" data-act="cl-join" data-n="${esc(c.name)}">Join</button></div>`).join('')}
      <input id="bv-clan-in" class="bv-input" placeholder="New clan name" maxlength="14" /><button class="bv-plant" data-act="cl-create">Create clan</button>
      <p class="bv-q-foot"><button class="bv-link" data-act="cl-back">Back to the garden</button></p></div>`);
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t || !t.closest('#screen-bv-clan')) return;
    const a = t.dataset.act, d = t.dataset;
    if (a === 'cl-close') closeDlg();
    else if (a === 'cl-mem') toast(d.n);
    else if (a === 'cl-back') { closeDlg(); if (cv.tab !== 'home' && NET.N.myClan) { cv.tab = 'home'; render(); } else showScreen('screen-bloomville'); }
    else if (a === 'cl-tab') { cv.tab = cv.tab === d.t ? 'home' : d.t; render(); }
    else if (a === 'cl-rank') { cv.rank = d.r; render(); }
    else if (a === 'cl-acc') { const r = NET.acceptTask(d.p); toast(r.ok ? 'Đã nhận nhiệm vụ clan!' : r.reason === 'cap' ? `Hôm nay bạn đã nhận tối đa ${K.dailyCap} nhiệm vụ` : 'Không nhận được nhiệm vụ này'); render(); }
    else if (a === 'cl-exch') { const r = NET.exchange(d.id); toast(r.ok ? (r.flower ? `Nhận 1 ${r.flower}!` : 'Đổi quà thành công!') : r.reason === 'points' ? `Cần ${comma(r.need)} điểm clan` : 'Đã hết lượt đổi tháng này'); render(); UI.renderGarden(); }
    else if (a === 'cl-tree') { const r = NET.chooseTree(d.id); toast(r.ok ? 'Đã chọn cây clan (có hiệu lực 1 tháng)' : r.reason === 'leader' ? 'Chỉ trưởng clan mới chọn được cây' : 'Cây này chưa mở khoá'); render(); }
    else if (a === 'cl-info') dlg(`<div class="bv-qpop"><button class="bv-x pink" data-act="cl-close">✕</button><h4 class="bv-q-text">Clan rules</h4>
      <p class="bv-rules">• Up to ${K.members} members.<br>• Each member can accept ${K.dailyCap} clan tasks per day.<br>• A task someone is working on cannot be taken by others.<br>• You need to own a flower to accept its tasks.<br>• Spend clan points on monthly rewards (reset monthly).<br>• The leader picks the clan tree by last month's rank.</p>
      <button class="bv-plant danger" data-act="cl-leave">Leave clan</button></div>`);
    else if (a === 'cl-leave') { NET.leaveClan(); cv.tab = 'home'; render(); }
    else if (a === 'cl-join') { NET.joinClan(d.n, false); closeDlg(); cv.tab = 'home'; render(); toast('Đã vào clan ' + d.n); }
    else if (a === 'cl-create') { const r = NET.joinClan($('bv-clan-in').value, true); if (r.ok) { closeDlg(); cv.tab = 'home'; render(); toast('Đã tạo clan!'); } else toast('Tên clan cần ít nhất 3 ký tự'); }
  });

  const baseShow = window.showScreen;
  window.showScreen = function (id) {
    baseShow(id);
    if (id === 'screen-bv-clan') { cv.tab = 'home'; closeDlg(); render(); }
  };
  window.BVClan = { render };
})();
