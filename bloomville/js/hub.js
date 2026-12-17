/* Màn Trò chơi: dựng sáu thẻ từ BLOOMVILLE_CONFIG.games */
(function () {
  function card(g) {
    const soon = g.status !== 'play';
    return `<button class="bv-card bv-card-${g.layout}${soon ? ' is-soon' : ''}" data-game="${g.id}" aria-label="${g.name}${soon ? ' - Sắp ra mắt' : g.id === 'chybuddy' ? ' - Bản thử AI' : ''}"${soon ? ' disabled' : ''} type="button">
      <img src="${g.img}" alt="${g.name}" draggable="false" />
      ${soon ? '<span class="bv-soon">Sắp ra mắt</span>' : g.id === 'chybuddy' ? '<span class="bv-soon">Bản thử AI</span>' : ''}
    </button>`;
  }

  function renderHub() {
    const el = document.getElementById('bv-hub-list');
    if (!el) return;
    const games = window.BLOOMVILLE_CONFIG.games;
    const wide = games.filter(g => g.layout === 'wide').map(card).join('');
    const half = games.filter(g => g.layout === 'half').map(card).join('');
    el.innerHTML = wide + `<div class="bv-row">${half}</div>`;
  }

  function openGame(id) {
    const g = window.BLOOMVILLE_CONFIG.games.find(x => x.id === id);
    if (!g) return;
    if (g.status === 'play' && g.action && typeof window[g.action] === 'function') {
      window[g.action]();
    } else if (g.status === 'play' && document.getElementById(g.target)) {
      showScreen(g.target);
    } else if (typeof showXpToast === 'function') {
      showXpToast(`${g.name} — Sắp ra mắt!`);
    }
  }

  document.addEventListener('click', e => {
    const c = e.target.closest('.bv-card');
    if (c && !c.disabled) openGame(c.dataset.game);
  });

  renderHub();
})();
