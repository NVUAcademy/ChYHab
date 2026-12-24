'use strict';
// This origin is separate from ChYHab accounts and conversations.
const appState={gameProfile:{track:'gs',grade:8,unit:1,lower:true},srsDue:[]};
function saveState() { /* Selections stay in this page. */ }
const invitation=new URLSearchParams(location.hash.slice(1));
const guest=invitation.has('guest');
const key=invitation.get(guest?'guest':'key');
const code=invitation.get('room');
const enter=document.querySelector('#enter');
document.querySelector('#practice header button').onclick=()=>document.querySelector('#practice').close();
Practice.refresh();
if(!/^[\w-]{32,100}$/.test(key||'') || (guest||code!==null) && !/^[0-9]{6}$/.test(code||'')) {
  enter.disabled=true;
  document.querySelector('#info').textContent='Open the complete private link to play. Ask your friend for a room invitation.';
} else {
  const saved=Arcade.savedRoom(code,guest);
  if(saved) enter.textContent='Resume room '+saved.auth.code;
  else if(code) enter.textContent='Join room '+code;
  enter.onclick=()=>Arcade.online(key,code,guest);
}
// Opening another invitation in the same tab changes only the URL fragment.
window.addEventListener('hashchange',()=>location.reload());
