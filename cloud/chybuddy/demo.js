'use strict';
const appState={gameProfile:{track:'gs',grade:8,unit:1,lower:true},srsDue:[]};
function saveState() { /* The word selection only lasts until reload. */ }

// In the standalone site the intro is home. The word picker lives below it.
const Arcade=(()=>{
  const screen=document.querySelector('#arcade');
  const find=selector=>screen.querySelector(selector);
  const stage=find('.stage');
  const escape=value=>{
    const span=document.createElement('span');
    span.textContent=String(value);
    return span.innerHTML;
  };
  const sprite=id=>'<i aria-hidden="true" class="sprite s'+id+'"></i>';
  function view(style,html,previous) {
    screen.className=style;
    stage.innerHTML=html;
    if(previous) find('.back').onclick=previous;
    else find('.back')?.remove();
    if(!screen.open) screen.show();
    screen.scrollTop=0;
    stage.focus({preventScroll:true});
  }
  const back='<button class="back" aria-label="Back">‹</button>';
  const logo='<b class="brand">ChYHab🌱</b>';
  return {screen,find,view,escape,sprite,back,logo};
})();
function showScreen() { Buddy.start(); }
document.addEventListener('DOMContentLoaded',()=>{
  Practice.refresh();
  document.querySelector('#practice header button').onclick=()=>document.querySelector('#practice').close();
  document.querySelector('#practice').addEventListener('close',()=>{
    if(!Arcade.screen.open) Buddy.start();
  });
  showScreen();
});
