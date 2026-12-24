'use strict';

const $=selector=>document.querySelector(selector);
const appState={gameProfile:{track:'gs',grade:8,unit:1,lower:true},srsDue:[]};
const profileKey='chyhab.trial.word-set';
try {
  const previous=JSON.parse(sessionStorage.getItem(profileKey));
  if(previous && gamePool(gameCatalog(window.CHYHAB_VOCAB),previous.gameProfile,[],previous.gameLearned).length) {
    appState.gameProfile=previous.gameProfile;
    appState.gameLearned=previous.gameLearned;
    appState.gameReview=previous.gameReview;
  }
} catch { /* The default profile also works in private mode. */ }
function saveState() {
  try { sessionStorage.setItem(profileKey,JSON.stringify(appState)); } catch { /* optional */ }
}
function showScreen() { /* Only the game hub is mounted here. */ }
function describeSet() {
  Practice.refresh();
  const p=appState.gameProfile;
  $('#track').textContent=p.track==='gs'?`Global Success ${p.grade}`:'CEFR · '+p.level;
  const scope=p.track==='gs'?`Unit ${p.unit===1?'1':'1–'+p.unit}${p.lower?' + lớp 7':''}`:'Đã học';
  $('#selection').textContent=scope+' · '+Practice.pool().length+' từ';
}
function showWallet() {
  const w=ChyWallet;
  $('#balance').textContent=w.active?w.balance.toLocaleString('vi-VN')+' xu':'Ví xu';
  $('#companion').src=w.companion();
  const garden=w.garden();
  $('#account-note').textContent=!w.online?'Chờ kết nối ví…':w.active?
    `${garden.icon} Cây cấp ${garden.level} · ${garden.water} bình nước`:'Tạo ví thử để nhận xu và chơi 1v1.';
}
function startQuick() {
  ChyWallet.require(()=>{
    const dialog=$('#modal-match-game');
    if(!dialog.open) dialog.showModal();
    playAccountQuick(Practice.pool());
  });
}
function flip(invite) {
  WordFlip.start({quick:startQuick,invite});
}
function invitation() {
  const hash=new URLSearchParams(location.hash.slice(1));
  const room=hash.get('room');
  const meteor=hash.get('meteor');
  if(location.hash) history.replaceState(null,'',location.pathname);
  if(/^[A-F0-9]{12}$/.test(room)) flip(room);
  else if(/^\d{6}$/.test(meteor)) Arcade.enter(meteor);
  else if(FlipOnline.saved()) flip();
}
$('#study').onclick=Practice.study;
$('#practice header button').onclick=()=>$('#practice').close();
$('#practice').addEventListener('close',describeSet);
$('#purse').onclick=()=>ChyWallet.open();
$('#shop').onclick=()=>ChyWallet.require(()=>ChyWallet.open('shop'));
$('#meteor').onclick=()=>ChyWallet.require(Practice.meteor);
$('#flip').onclick=()=>flip();
$('#buddy').onclick=Practice.buddy;
$('#another').onclick=startQuick;
$('#end-quick').onclick=()=>$('#modal-match-game').close();
window.addEventListener('walletchange',showWallet);
window.addEventListener('hashchange',invitation);
describeSet();
ChyWallet.ready.then(()=>{showWallet();invitation();});
