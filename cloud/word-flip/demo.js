'use strict';
const appState={gameProfile:{track:'gs',grade:8,unit:1,lower:true},srsDue:[]};
// Resume a private room with the same demo word set in this tab.
const profileKey = 'chyhab.word-flip.demo';
try {
  const previous = JSON.parse(sessionStorage.getItem(profileKey));
  if (previous && gamePool(gameCatalog(window.CHYHAB_VOCAB), previous.gameProfile, [], previous.gameLearned).length) {
    appState.gameProfile = previous.gameProfile;
    appState.gameLearned = previous.gameLearned;
  }
} catch { /* Use the demo profile. */ }
function saveState() {
  try { sessionStorage.setItem(profileKey, JSON.stringify(appState)); } catch { /* Optional. */ }
}
function showScreen() { /* Standalone page. */ }
function quick() {
  document.querySelector('#word-flip').close();
  document.querySelector('main').hidden = false;
  deal();
}
function openGame() {
  const invite = new URLSearchParams(location.hash.slice(1)).get('room');
  if (invite) history.replaceState(null, '', location.pathname);
  document.querySelector('main').hidden = true;
  WordFlip.start({quick, exit:quick, invite:/^[A-F0-9]{12}$/.test(invite) ? invite : ''});
}
function deal() {
  document.querySelector('#another').textContent='↻ Chơi bộ từ mới';
  renderWordFlip(Practice.pool(),()=>{
    document.querySelector('#another').textContent='✓ Hoàn thành · Chơi tiếp';
  });
}
document.querySelector('#practice header button').onclick=()=>document.querySelector('#practice').close();
document.querySelector('#another').onclick=deal;
document.querySelector('#modes').onclick=openGame;
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#room=')) openGame();
});
Practice.refresh();
openGame();
