'use strict';

const Arcade = (() => {
  const screen = document.querySelector('#arcade');
  const find = selector => screen.querySelector(selector);
  const sprite = n => '<i aria-hidden="true" class="sprite s'+n+'"></i>';
  const face = mood => '<i aria-hidden="true" class="astronaut '+mood+'"></i>';
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const logo = '<b class="brand">ChYHab🌱</b>';
  const back = '<button class="back" aria-label="Back">‹</button>';
  function view(style, content, previous) {
    screen.className = style;
    screen.innerHTML = '<div class="stage">'+content+'</div>';
    screen.onkeydown = null;
    if(find('.back')) find('.back').onclick = previous || (()=>screen.close());
    if(!screen.open) screen.showModal();
    screen.scrollTop = 0;
    screen.focus();
  }
  function menu(mode='') {
    const duel=mode==='duel';
    const count=mode ? Math.min(20,Practice.pool().length) : 0;
    view('space meteor-menu'+(mode?' launching':''),back+logo+`
      <h1>Meteor Blast</h1>
      <strong class="banner">${duel?'1v1 · Vocabulary Game':mode?'Vocabulary Game':'Choose Game Mode'}</strong>
      <div class="pilot">${face('peek')}</div>
      ${mode?`<button class="launch"><i aria-hidden="true">▶</i> Start</button>
        ${count<20?'<p class="short-deck">Only '+count+' words available. Short round.'+(owner()?' No coins.':'')+'</p>':''}
        <div class="ship">${sprite(0)}</div>`:`
      <div class="modes">
        <button><span>${sprite(3)}${sprite(2)}</span><b>Single</b></button>
        <button><span>${sprite(3)}<i aria-hidden="true">VS</i>${sprite(4)}${sprite(2)}${sprite(2)}</span><b>1v1</b></button>
      </div>`}`,mode?()=>menu():null);
    if(mode) find('.launch').onclick = ()=>duel?lobby():single();
    else {
      find('.modes button').onclick=()=>menu('single');
      find('.modes button:last-child').onclick=()=>menu('duel');
    }
  }
  let current,access,guestRoom;
  const bank=window.ChyWallet;
  const owner=()=>!access&&bank?.id;
  const walletKey=id=>'chyhab.meteor.account.'+id;
  function enter(invite) {
    const id=owner();
    if(bank?.trial&&!id) return bank.require(()=>enter(invite));
    if(id) {
      let saved;
      try { saved=JSON.parse(sessionStorage.getItem(walletKey(id))); } catch { /* optional */ }
      if(saved?.auth && Date.now()-saved.at<30*60000 && (!invite||invite===saved.auth.code)) {
        const session=current={...saved,owner:id,failures:0};
        loading();
        return poll(session);
      }
      if(invite) return lobby('',invite);
    }
    menu();
  }
  function loading() {
    view('space final',back+logo+'<div class="champ">'+sprite(0)+'</div><div class="board"><p role="status">Connecting…</p></div>',()=>{leave();home();});
  }
  async function single() {
    const id=owner();
    if(bank?.trial&&!id) return bank.require(single);
    if(!id) return typing();
    const session=current={owner:id,solo:true,host:true,failures:0};
    loading();
    const data={ids:Practice.pool().map(w=>w.id),joinId:crypto.randomUUID()};
    try {
      session.auth=await request(session,'create',data);
      if(current!==session) return;
      saveRoom(session);
      poll(session);
    } catch {
      if(current===session) interrupted(session);
    }
  }

  const savedKey='chyhab.meteor.room';
  function savedRoom(room,guest=false) {
    try {
      const saved=JSON.parse(sessionStorage.getItem(savedKey));
      if(saved && saved.guest===guest && Date.now()-saved.at<30*60000 && (!room||room===saved.auth.code) &&
        /^[0-9]{6}$/.test(saved.auth.code) && saved.auth.token) return saved;
    } catch { /* The browser may block tab storage. */ }
  }
  function saveRoom(session,previous) {
    const id=session?.owner||previous?.owner;
    if(id) {
      try {
        if(!session) sessionStorage.removeItem(walletKey(id));
        else sessionStorage.setItem(walletKey(id),JSON.stringify({auth:session.auth,host:session.host,solo:session.solo,at:Date.now()}));
      } catch { /* optional */ }
      return;
    }
    if(!access) return;
    try {
      if(!session) sessionStorage.removeItem(savedKey);
      else sessionStorage.setItem(savedKey,JSON.stringify({auth:session.auth,host:session.host,guest:!!guestRoom,at:Date.now()}));
    } catch { /* Play normally if the browser blocks tab storage. */ }
  }
  function online(key,room,guest=false) {
    access=key;
    guestRoom=guest?room:null;
    const saved=savedRoom(room,guest);
    lobby();
    if(saved) {
      const session=current={...saved,failures:0};
      waitForPlayer(session);
    } else if(/^[0-9]{6}$/.test(room||'')) {
      find('input').value=room;
      find('form').requestSubmit();
    }
  }
  function home() {
    leave();
    if(access) screen.close();
    else menu();
  }
  function stop(session) {
    clearTimeout(session.timer);
    if(current===session) {
      current=null;
      saveRoom(null,session);
      if(access) document.querySelector('#enter').textContent=guestRoom?'Join room '+guestRoom:'Play 1v1';
    }
  }
  function leave() {
    if(!current) return;
    if(current.auth) request(current,'leave').catch(()=>{});
    stop(current);
  }
  screen.addEventListener('close',leave);
  async function request(session,action,extra={}) {
    const {code,token}=session.auth||{};
    if(session.owner) {
      const data=await bank.play(session.owner,session.solo?'meteor-solo':'meteor',
        {code,token,action,round:session.round,...extra});
      return action==='create'||action==='join'?{code:data.code,token:data.token}:data;
    }
    const response=await fetch('/duel',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},
      body:JSON.stringify({code,token,action,round:session.round,...extra}),
      signal:AbortSignal.timeout(action==='create'||action==='join'?12000:7000)});
    const state=await response.json();
    if(!response.ok) throw Object.assign(Error(state.error),{status:response.status});
    return state;
  }
  async function submit(session,index,answer) {
    const attempt=crypto.randomUUID();
    for(let n=0;n<3;n++) {
      try {return await request(session,'answer',{index,answer,attempt});}
      catch(error) {
        if(current!==session||n===2||error.status===400||error.status===403) throw error;
        find('.notice').textContent='Reconnecting…';
        await new Promise(resolve=>setTimeout(resolve,800));
        if(current!==session) throw error;
      }
    }
  }
  function lobby(message='',invite='') {
    leave();
    const id=owner();
    if(bank?.trial&&!id) return bank.require(()=>lobby(message,invite));
    view('space final',back+logo+`
      <div class="champ">${sprite(3)}</div><h1>${access||id?'Online':'Local'} 1v1</h1>
      <div class="board">
        <p>${guestRoom?'Room '+guestRoom:id?'Each player needs a separate wallet.':access?'Invite a friend on another device.':'Play in two tabs on this computer.'} Only shared words count.</p>
        <button class="again" ${guestRoom?'hidden':''}>Create room</button>
        <form class="spell"><input aria-label="Room code" inputmode="numeric" required pattern="[0-9]{6}" placeholder="6-digit code" ${guestRoom?'readonly':''}><button>Join</button></form>
        <div role="status"></div>
      </div>`,()=>{leave();home();});
    if(guestRoom||invite) find('input').value=guestRoom||invite;
    find('[role=status]').textContent=message||(access||id?'Create a room or enter a code.':'Use the local Node server.');
    find('.again').onclick=()=>connect('create');
    find('form').onsubmit=e=>{e.preventDefault();connect('join',find('input').value);};
    async function connect(action,code) {
      if(current) return;
      if(!access && !id && !(location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname))) {
        find('[role=status]').textContent='Local 1v1 requires node local.cjs on localhost:8769.';
        return;
      }
      const session=current={failures:0,host:action==='create',owner:id};
      find('[role=status]').textContent='Connecting…';
      const data={ids:Practice.pool().map(w=>w.id),code,joinId:crypto.randomUUID()};
      try {
        try { session.auth=await request(session,action,data); }
        catch(error) {
          if(current!==session || error.status<500) throw error;
          find('[role=status]').textContent='Reconnecting…';
          session.auth=await request(session,action,data);
        }
        if(current!==session) {
          request(session,'leave').catch(()=>{});
          return;
        }
        saveRoom(session);
        waitForPlayer(session);
      } catch(error) {
        if(current!==session) return;
        current=null;
        find('[role=status]').textContent=error.message==='No shared words'?'No shared words. Go back and choose a matching set.':
          error.status===429?'Too many requests. Try again in a minute.':
          error.message==='Use two different accounts'?'Use two different accounts to play 1v1.':
          error.status===401?'Sign in to your wallet again.':
          error.status===409?'This room is full or your account changed.':
          error.status===403?'This invitation is invalid or has expired.':
          error.status===400?'Room unavailable. Check the code or ask for a new invite.':'Connection failed. Try again.';
      }
    }
  }
  function waitForPlayer(session) {
    const board=find('.board');
    board.innerHTML='<p>Room code</p><strong class="code"></strong><p role="status">Waiting for your opponent…</p>';
    find('.code').textContent=session.auth.code;
    if((access||session.owner) && session.host) {
      const {invite,code}=session.auth;
      const link=session.owner?location.origin+'/#meteor='+code:location.origin+'/#'+(invite?'guest='+invite:'key='+access)+'&room='+code;
      board.insertAdjacentHTML('beforeend','<input readonly aria-label="Private invite link" class="invite"><button class="copy">Copy invite link</button><p>Share privately. Keep this page open.</p>');
      const input=find('.invite');
      input.value=link;
      find('.copy').onclick=async e=>{
        const button=e.currentTarget;
        try {await navigator.clipboard.writeText(link);button.textContent='Copied ✓';}
        catch {input.select();button.textContent='Select & copy the link';}
      };
    }
    poll(session);
  }
  function showScore(session,state) {
    if(state.index<session.index) return;
    session.index=state.index;
    session.score=session.solo?'Single · ★ '+state.score:'You '+state.score+' · Opponent '+state.rival;
    const live=find('.live');
    if(live) live.textContent=session.score;
  }
  function interrupted(session) {
    stop(session);
    if(session.solo) {
      view('space final',back+logo+'<div class="champ">'+sprite(0)+'</div><div class="board"><p>Could not resume this game. Check your wallet and connection.</p><button class="again">Back to menu</button></div>',home);
      find('.again').onclick=home;
      return;
    }
    lobby(guestRoom?'Match interrupted. Ask for a new invitation.':'Match interrupted. Create a new room.');
  }
  // A tab that was hidden polls slowly; check straight away when the player comes back.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden || !current || current.solo || !current.timer || current.polling) return;
    clearTimeout(current.timer);
    current.idle=0;
    poll(current);
  });
  async function poll(session) {
    if(current!==session) return;
    session.polling=true;
    try {
      const action=session.started?'status':'start';
      const state=await request(session,action);
      if(current!==session) return;
      if(action==='status'&&!session.started) return;
      session.failures=0;
      // Nothing new from the server: poll less and less often until something changes.
      const sig=JSON.stringify(state,(k,v)=>k==='now'?0:v);
      session.idle=sig===session.sig?(session.idle||0)+1:0;
      session.sig=sig;
      if(state.closed) return interrupted(session);
      if(state.waiting) {
        find('[role=status]').textContent='Waiting for your opponent…';
        return;
      }
      if(session.started && state.round!==session.round) {
        // Both players requested another round. Ask for the fresh, redacted deck.
        session.started=session.ready=session.result=false;
        session.round=state.round;
        session.index=0;
        session.score='';
        return;
      }
      if(!session.started) {
        session.started=true;
        session.round=state.round;
        session.ready=state.done;
        session.missed=state.misses||[];
        saveRoom(session);
        if(!state.done) play(session,state.deck,state.index||0);
        else if(!state.finished) view('space final',back+logo+'<div class="champ">'+sprite(0)+'</div><div class="board"><p>Waiting for results…</p><div class="live"></div></div>',()=>{leave();home();});
      }
      if(!session.sending) showScore(session,state);
      if(state.finished && session.ready) {
        if(!session.result) {
          session.result=true;
          result(session.solo?session.missed.length<3:state.score>state.rival,session.missed,state.score,state.total,state.rival,state.receipt);
        }
        const again=find('.rematch');
        if(!again || state.ended) {
          again?.remove();
          stop(session);
          return;
        }
        again.disabled=!!state.again;
        again.textContent=state.again?'Waiting for rematch…':state.rivalAgain?'Accept rematch':'Rematch';
      }
    } catch(error) {
      if(current!==session) return;
      if([400,401,403,404,409,410].includes(error.status)|| ++session.failures>16) {
        if(session.result) {
          find('.rematch')?.remove();
          stop(session);
          return;
        }
        return interrupted(session);
      }
      const status=find('.live')||find('[role=status]');
      if(status) status.textContent='Reconnecting…';
    } finally {
      session.polling=false;
      if(current===session && (!session.solo||!session.started)) {
        const base=session.started?1500:session.round?100:2000;
        // Retry after an error: 1s, 2s, 4s, 8s, 15s, with jitter so players do not retry in lockstep.
        const retry=Math.min(15000,1000*2**Math.min(4,session.failures-1))*(.8+Math.random()*.4);
        const calm=Math.min(4000,base*(1+Math.min(session.idle||0,6)*.5));
        const delay=session.failures?retry:document.hidden?Math.max(calm,8000):calm;
        session.timer=setTimeout(()=>poll(session),delay);
      }
    }
  }
  function result(win,misses,score,total,rival=null,receipt) {
    const multi=rival!==null;
    const draw=rival===score;
    const title=draw?'Draw!':multi?(win?'You Win!':'You Lose!'):(win?'Victory!':'Game Over!');
    const coins=receipt?.delta??GameRewards.meteor(multi,draw?'draw':win?'win':'loss');
    const avatar=(name,id,points,leader)=>`<div>${leader?'<i class="crown" aria-label="Winner">♛</i>':''}
      ${sprite(id)}<b>${name}</b><strong><span>★</span> ${points}</strong></div>`;
    view('space final summary'+(multi?' multiplayer':''),logo+`
      <div class="champ">${face(draw?'peek':win?'victor':'tears')}</div>
      <h1>${title}</h1>
      <div class="board">
      ${multi?`<div class="versus">${avatar('You',3,score,score>rival)}<em>VS</em>${avatar('Opponent',4,rival,rival>score)}</div>`:
        `<b class="badge">Single</b><div class="prize">${win?'🏆':'💔'}</div>
        <div class="points">Score<strong>${score}/${total}</strong></div>
        <p class="stats"><span>✅ ${score}</span><span>❌ ${misses.length}</span><span>🎯 ${Math.round(score/total*100)}%</span></p>`}
        <div class="reward"><b>🎁 ${draw?'Draw':win?'Reward':'Penalty'}</b><strong>${GameRewards.signed(coins)} coins</strong></div>
        <small>${receipt?(receipt.practice?'Short round · Practice only':'Wallet balance · '+receipt.balance+(receipt.delta!==receipt.nominal?' · No debt':'')):'Preview only · No coins changed'}</small>
        ${misses.length?'<details><summary>Review words</summary>'+misses.map(w=>escape(w.word)+' · '+escape(w.meaning)).join('<br>')+'</details>':''}
      </div>
      <button class="home" aria-label="Home">⌂</button>
      ${multi&&current?.round?'<button class="rematch">Rematch</button>':''}
      ${multi&&guestRoom?'':'<button class="again">'+(multi?'New room':'↻ Play again')+'</button>'}`);
    find('.home').onclick=home;
    if(find('.again')) find('.again').onclick=multi?()=>lobby():single;
    const rematch=find('.rematch');
    if(rematch) rematch.onclick=async ()=>{
      const session=current;
      rematch.disabled=true;
      rematch.textContent='Waiting for rematch…';
      try {
        const state=await request(session,'rematch');
        if(state.closed) rematch.remove();
      } catch {
        rematch.textContent='Try rematch again';
        rematch.disabled=false;
      }
    };
  }
  // ===== Typing mode (Single, no wallet): meteors fall, type the English word to blast them =====
  const typingRules={waves:5,hearts:5,freezeMs:5000,maxFreeze:3,wordsPerGame:30,
    // Pacing: ms between meteors (shrinks each wave down to gapMin) and how many may be on screen at once.
    gap:4200,gapStep:300,gapMin:2800,onScreen:[2,2,3,3,3],
    // One multiple-choice meteor per this many words; the rest are typed.
    quizEvery:6};
  let stopTyping;
  screen.addEventListener('close',()=>stopTyping?.());
  function clozeKeep(word) {
    // Hint letters stay visible: the first letter, the last, and two more in long words.
    const letters=[...word].map((c,i)=>/[a-z]/i.test(c)?i:-1).filter(i=>i>=0);
    const keep=new Set(letters.length?[letters[0]]:[]);
    if(letters.length>=4) keep.add(letters.at(-1));
    if(letters.length>=8) {keep.add(letters[1]);keep.add(letters.at(-2));}
    return keep;
  }
  function quizOptions(entry,pool,dir) {
    // Up to four answers; skip words that share a spelling or a meaning with one already listed.
    const list=[entry];
    for(const w of shuffled(pool)) {
      if(list.length===4) break;
      if(!list.some(x=>x.word.toLowerCase()===w.word.toLowerCase()||x.meaning.toLowerCase()===w.meaning.toLowerCase())) list.push(w);
    }
    return shuffled(list).map(w=>({text:dir==='en'?w.meaning:w.word,right:w===entry}));
  }
  function typing() {
    // Opt-in adaptive pacing only for unbanked local typing practice; shared/verified scores remain unchanged.
    const candidate=window.NVUBetaAdaptiveLevel?.();
    const level=Number.isInteger(candidate)&&candidate>=1&&candidate<=5?candidate:3;
    const pace=[1.35,1.15,1,0.93,0.85][level-1];
    const rules={...typingRules,gap:Math.round(typingRules.gap*pace),gapStep:Math.round(typingRules.gapStep*pace),gapMin:Math.round(typingRules.gapMin*pace)};
    const pool=Practice.pool();
    const words=pool.slice(0,rules.wordsPerGame);
    const total=words.length;
    const waveCount=Math.min(rules.waves,total), per=Math.ceil(total/waveCount);
    const chunks=Array.from({length:waveCount},(_,i)=>words.slice(i*per,(i+1)*per).map(entry=>({entry}))).filter(c=>c.length);
    // Mix in a few quizzes, never as the first meteor of a wave, alternating English→Vietnamese and Vietnamese→English.
    let dir=Math.random()<.5?'en':'vi';
    chunks.forEach(chunk=>{
      const spots=shuffled(chunk.slice(1)).slice(0,Math.round(chunk.length/rules.quizEvery));
      spots.forEach(item=>{
        const options=quizOptions(item.entry,pool,dir);
        if(options.length<3) return;
        item.dir=dir;item.options=options;dir=dir==='en'?'vi':'en';
      });
    });
    let wave=-1,hearts=rules.hearts,combo=0,score=0,hits=0,freeze=1,frozenUntil=0;
    let meteors=[],pending=[],nextSpawn=0,over=false,raf=0,lastT=0,bannerUntil=0,typed='',quiz=null;
    const missed=[];
    view('space typing',`<div class="tg">
      <div class="tg-hud"><b class="wave"></b><span class="hearts"></span><span class="combo"></span><b class="pts"></b></div>
      <div class="field"><div class="ice"></div><div class="beam"></div><div class="banner" role="status"></div>
        <div class="ship">${sprite(0)}</div></div>
      <div class="quiz" role="group" aria-label="Choose the answer" hidden></div>
      <form class="bar" autocomplete="off">
        <button type="button" class="quit" aria-label="Exit game">✕</button>
        <input aria-label="Type the word" placeholder="Typing" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="40">
        <button type="button" class="freeze" aria-label="Freeze meteors">❄<i></i></button>
        <button type="button" class="say" aria-label="Hear the word">🔊</button>
      </form></div>`,null);
    const tg=find('.tg'),field=find('.field'),ship=find('.ship'),beam=find('.beam'),banner=find('.banner');
    const input=find('.bar input'),freezeBtn=find('.freeze'),sayBtn=find('.say'),panel=find('.quiz');
    if(!('speechSynthesis' in window)) sayBtn.hidden=true;
    // The on-screen keyboard shrinks the visual viewport on phones. Keep the typing bar above it.
    const vv=window.visualViewport;
    const fit=()=>{if(vv){tg.style.height=Math.min(screen.clientHeight,vv.height)+'px';tg.style.transform='translateY('+vv.offsetTop+'px)';}requestAnimationFrame(()=>field.style.setProperty('--fh',field.clientHeight+'px'));};
    vv?.addEventListener('resize',fit);vv?.addEventListener('scroll',fit);fit();
    function cleanup() {
      over=true;cancelAnimationFrame(raf);vv?.removeEventListener('resize',fit);vv?.removeEventListener('scroll',fit);
      if(stopTyping===cleanup) stopTyping=null;
    }
    stopTyping=cleanup;
    const hud=()=>{
      find('.wave').textContent='Wave '+Math.max(1,wave+1)+'/'+chunks.length;
      find('.hearts').textContent='❤️'.repeat(Math.max(0,hearts))+'🤍'.repeat(rules.hearts-Math.max(0,hearts));
      find('.combo').textContent=combo>1?'🔥 x'+combo:'';
      find('.pts').textContent='★ '+score;
      freezeBtn.querySelector('i').textContent=freeze;
      freezeBtn.disabled=!freeze;
    };
    const norm=text=>text.toLowerCase().replace(/\s+/g,' ');
    function render(m,target) {
      if(m.quiz) return;
      const keep=m.keep,typedHere=target?typed.length:0;
      m.el.querySelector('.mask').innerHTML=[...m.entry.word.toLowerCase()].map((c,i)=>{
        if(!/[a-z]/i.test(c)) return c===' '?'<s> </s>':escape(c);
        if(i<typedHere) return '<b class="t">'+escape(c)+'</b>';
        return keep.has(i)?'<b class="h">'+escape(c)+'</b>':'<b class="u">_</b>';
      }).join('');
      m.el.classList.toggle('locked',!!target);
    }
    const lowest=list=>list.reduce((a,b)=>!a||b.y>a.y?b:a,null);
    function refresh() {
      const t=norm(typed);
      const candidates=t?meteors.filter(m=>m.word.startsWith(t)):[];
      const target=lowest(candidates);
      input.classList.toggle('bad',!!t&&!candidates.length);
      meteors.forEach(m=>render(m,m===target));
    }
    const lanes=[27,50,73];
    function spawn(item) {
      const {entry}=item;
      const el=document.createElement('div');
      el.className='m';
      const crowded=lane=>meteors.some(m=>m.lane===lane&&m.y<.38);
      const free=lanes.map((_,i)=>i).filter(i=>!crowded(i));
      const lane=item.options?1:(free.length?free:[0,1,2])[Math.floor(Math.random()*(free.length||3))];
      el.style.left=lanes[lane]+'%';
      el.innerHTML=sprite(2)+'<div class="tag"><div class="mask"></div><small></small></div>';
      el.querySelector('small').textContent=entry.meaning;
      field.insertBefore(el,ship);
      // Seconds to reach the ground: longer words and early waves give more time.
      const dur=Math.max(5.5,11.5-wave*1.2+entry.word.length*.24)*pace;
      const m={entry,word:norm(entry.word),el,lane,y:-.25,dur,keep:clozeKeep(entry.word.toLowerCase())};
      if(item.options) {
        m.quiz=true;m.dur=Math.max(9,13-wave*.8)*pace;
        el.classList.add('ask');
        el.querySelector('.mask').textContent=item.dir==='en'?entry.word:entry.meaning;
        el.querySelector('small').textContent=item.dir==='en'?'Pick the meaning':'Pick the English word';
      }
      meteors.push(m);render(m,false);
      if(item.options) ask(m,item);
    }
    function ask(m,item) {
      quiz={m,until:0};
      typed='';input.value='';input.classList.remove('bad');input.placeholder='Tap or press 1–'+item.options.length;
      // Hearing the word would give away the answer when the question is in Vietnamese.
      sayBtn.disabled=item.dir==='vi';
      panel.replaceChildren(...item.options.map((o,i)=>{
        const b=document.createElement('button'),n=document.createElement('b');
        b.type='button';n.textContent=i+1;b.append(n,o.text);
        if(o.right) b.dataset.right='';
        // Keep the text box focused so the phone keyboard does not close and reopen.
        b.onpointerdown=e=>e.preventDefault();
        b.onclick=()=>{
          if(over||!quiz||quiz.until) return;
          if(!o.right) b.className='wrong';
          (o.right?fire:miss)(m);
        };
        return b;
      }));
      panel.hidden=false;fit();
    }
    function settle(m) {
      // Show the right answer briefly before the next meteor.
      if(quiz?.m!==m) return;
      quiz.until=performance.now()+(panel.querySelector('.wrong')||m.y>=1?1600:800);
      panel.querySelectorAll('button').forEach(b=>{b.disabled=true;if('right' in b.dataset) b.className='right';});
    }
    function endQuiz() {
      quiz=null;panel.hidden=true;panel.replaceChildren();
      input.placeholder='Typing';sayBtn.disabled=false;fit();
    }
    // Do not leave a fast learner waiting on an empty field.
    const hurry=()=>{if(!meteors.length) nextSpawn=Math.min(nextSpawn,performance.now()+900);};
    function pop(x,y,text,cls='') {
      const p=document.createElement('span');
      p.className='pop '+cls;p.textContent=text;p.style.left=x+'px';p.style.top=y+'px';
      field.appendChild(p);setTimeout(()=>p.remove(),1500);
    }
    function center(m) {
      const f=field.getBoundingClientRect(),r=m.el.querySelector('.sprite').getBoundingClientRect();
      return [r.left+r.width/2-f.left,r.top+r.height/2-f.top];
    }
    function fire(m) {
      meteors=meteors.filter(x=>x!==m);
      const f=field.getBoundingClientRect(),s=ship.getBoundingClientRect(),[x2,y2]=center(m);
      const x1=s.left+s.width/2-f.left,y1=s.top-f.top+s.height*.25;
      beam.style.left=x1+'px';beam.style.top=(y1-Math.hypot(x2-x1,y2-y1))+'px';
      beam.style.height=Math.hypot(x2-x1,y2-y1)+'px';beam.style.transform='rotate('+Math.atan2(x2-x1,y1-y2)+'rad)';
      beam.classList.remove('go');void beam.offsetWidth;beam.classList.add('go');
      m.el.classList.add('boom');setTimeout(()=>m.el.remove(),550);
      combo++;hits++;
      const gain=10+Math.min(combo-1,9)*2;score+=gain;
      pop(x2,y2-20,'+'+gain);
      typed='';input.value='';settle(m);hurry();refresh();hud();
    }
    function miss(m) {
      meteors=meteors.filter(x=>x!==m);
      const [x,y]=center(m);
      m.el.classList.add('boom');setTimeout(()=>m.el.remove(),550);
      hearts--;combo=0;missed.push(m.entry);
      pop(Math.min(Math.max(x,70),field.clientWidth-70),y-30,m.entry.word+' · '+m.entry.meaning,'miss');
      field.classList.add('hit');setTimeout(()=>field.classList.remove('hit'),450);
      settle(m);hurry();refresh();hud();
      if(hearts<=0) finish(false);
    }
    function showWave(t) {
      banner.textContent='Wave '+(wave+1)+'/'+chunks.length;
      banner.classList.remove('show');void banner.offsetWidth;banner.classList.add('show');
      bannerUntil=t+1400;
    }
    function nextWave(t) {
      wave++;
      if(wave>=chunks.length) return finish(true);
      if(wave>0) freeze=Math.min(rules.maxFreeze,freeze+1);
      pending=chunks[wave].slice();nextSpawn=t+1500;showWave(t);hud();
    }
    function finish(win) {
      if(over) return;
      cleanup();
      // Missed words go to the review list so they come back first next time.
      if(missed.length) {
        appState.gameReview=[...new Set([...(Array.isArray(appState.gameReview)?appState.gameReview:[]),...missed.map(w=>w.id)])];
        saveState();
      }
      setTimeout(()=>result(win,missed,hits,total),700);
    }
    function frame(t) {
      if(over) return;
      raf=requestAnimationFrame(frame);
      const dt=Math.min(.05,(t-(lastT||t))/1000);lastT=t;
      if(t<bannerUntil) return;
      if(quiz?.until&&t>=quiz.until) endQuiz();
      const frozen=t<frozenUntil;
      field.classList.toggle('frozen',frozen);
      if(!frozen) {
        // A quiz waits for a clear field and has it to itself.
        const room=pending[0]?.options?1:rules.onScreen[Math.min(wave,rules.onScreen.length-1)];
        if(pending.length&&!quiz&&t>=nextSpawn&&meteors.length<room) {
          spawn(pending.shift());
          nextSpawn=t+Math.max(rules.gapMin,rules.gap-wave*rules.gapStep);
        }
        meteors.forEach(m=>m.y+=dt/m.dur);
      }
      const travel=field.clientHeight-ship.offsetHeight*.82-(meteors[0]?.el.offsetHeight||0);
      meteors.forEach(m=>m.el.style.transform='translateY('+(m.y*travel)+'px)');
      meteors.filter(m=>m.y>=1).forEach(miss);
      if(!over&&!quiz&&!pending.length&&!meteors.length) nextWave(t);
    }
    input.addEventListener('input',()=>{
      if(quiz) {
        const n=input.value.trim();input.value='';
        if(/^[1-4]$/.test(n)) panel.children[n-1]?.click();
        return;
      }
      typed=input.value;
      const hit=meteors.filter(m=>m.word===norm(typed).trim());
      if(hit.length) return fire(lowest(hit));
      refresh();
    });
    find('.bar').onsubmit=e=>e.preventDefault();
    find('.quit').onclick=()=>{cleanup();home();};
    freezeBtn.onclick=()=>{
      if(!freeze||performance.now()<frozenUntil) return;
      freeze--;frozenUntil=performance.now()+rules.freezeMs;hud();input.focus({preventScroll:true});
    };
    sayBtn.onclick=()=>{
      const t=norm(typed),target=lowest(t?meteors.filter(m=>m.word.startsWith(t)):[])||lowest(meteors);
      if(!target) return;
      speechSynthesis.cancel();
      const say=new SpeechSynthesisUtterance(target.entry.word);
      say.lang='en-US';say.rate=.85;speechSynthesis.speak(say);
      input.focus({preventScroll:true});
    };
    field.addEventListener('pointerdown',()=>input.focus({preventScroll:true}));
    hud();
    input.focus({preventScroll:true});
    raf=requestAnimationFrame(t=>{lastT=t;nextWave(t);raf=requestAnimationFrame(frame);});
  }
  function play(session=null,deck=buildRound(Practice.pool()),index=0) {
    const missed = session?.missed||[];
    const hearts = ()=>'❤️'.repeat(3-missed.length)+'🤍'.repeat(missed.length);
    function question() {
      const q=deck[index];
      const gap=q.mode==='gap';
      const upcoming = deck[index+1];
      const preview = gap && upcoming?.mode==='gap' ?
        '<div class="waiting">'+sprite(2)+upcoming.entry.meaning+'<br>'+upcoming.prompt+'</div>' : '';
      view('space playing',`
        <div class="hud"><button class="back" aria-label="Exit round">ChYHab🌱</button>
        <b>🚀 ${index+1}/${deck.length}</b><b class="life">${hearts()}</b></div>
        ${session?'<div class="live">'+(session.solo?'Single':'1v1')+'</div>':''}${preview}<div class="target">
          <div class="rock">
          ${sprite(2)}
          <div class="prompt">${gap?'<small>'+q.entry.meaning+'</small>':''}${q.prompt}</div>
          ${gap?'<form class="spell"><input required maxlength="80" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Spell the word" placeholder="Type the word"><button>Fire</button></form>':
          '<div class="choices">'+q.options.map((x,i)=>'<button><b>'+'ABCD'[i]+'.</b>'+x+'</button>').join('')+'</div>'}
          </div>
          <div class="notice" role="status">${gap?'Type the missing letters or the full word':'Choose the translation · 1–'+q.options.length}</div>
        </div>
        <div class="ship">${sprite(0)}</div>`,()=>{leave();home();});
      if(session?.score) find('.live').textContent=session.score;
      const buttons=[...screen.querySelectorAll('.choices button')];
      if(gap) {
        const input=find('.spell input');
        if(matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
        find('.spell').onsubmit=e=>{
          e.preventDefault();
          const text=input.value.trim().toLowerCase().replace(/\s+/g,' ');
          if(!text) return;
          find('.spell').remove();
          finish(text===q.answer || text===q.answer?.slice(1),null,text);
        };
      } else screen.onkeydown=e=>{
        if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
        const key=e.key.toLowerCase();
        const n=/^[1-4]$/.test(key)?Number(key)-1:'abcd'.indexOf(key);
        buttons[n]?.click();
      };
      buttons.forEach((b,i)=>b.onclick=()=>finish(q.options[i]===q.answer,i));
      async function finish(correct,i,text) {
        screen.onkeydown=null;
        find('.waiting')?.remove();
        buttons.forEach(el=>el.disabled=true);
        if(session) {
          session.sending=true;
          try {
            const state=await submit(session,index,text??q.options[i]);
            if(current!==session) return;
            if(state.closed) return interrupted(session);
            session.receipt=state.receipt;
            correct=state.feedback.correct;
            q.answer=state.feedback.answer;
            q.entry=state.feedback;
            showScore(session,state);
            saveRoom(session);
          } catch {
            if(current===session) {
              // Recover the authoritative question index even if the response was lost.
              session.started=false;
              find('.notice').textContent='Reconnecting…';
              if(session.solo) session.timer=setTimeout(()=>poll(session),900);
            }
            return;
          } finally {session.sending=false;}
        }
        if(!correct) missed.push(q.entry);
        index++;
        const done=missed.length===3 || index===deck.length;
        buttons.forEach((el,j)=>{
          el.disabled=true;
          if(q.options[j]===q.answer) el.className='right';
          else if(j===i) el.className='wrong';
        });
        find('.life').textContent=hearts();
        if(!correct) {
          find('.ship').innerHTML=sprite(1);
          const rock=find('.rock');
          const drop=find('.ship').getBoundingClientRect().top-rock.getBoundingClientRect().bottom;
          rock.style.setProperty('--drop',Math.max(0,drop+10)+'px');
        }
        screen.classList.add(correct?'blast':'impact');
        find('.notice').innerHTML=`${correct?'⭐ +1':'−1 ❤️'} · ${escape(q.entry.word)} — ${escape(q.entry.meaning)}
          <button>${done?'Results':'Next'} ▶</button>`;
        const next=find('.notice button');
        next.onclick=()=>{
          if(!done) return question();
          if(!session) return result(missed.length<3,missed,index-missed.length,deck.length);
          if(session.solo) {
            stop(session);
            return result(missed.length<3,missed,index-missed.length,deck.length,null,session.receipt);
          }
          session.ready=true;
          session.missed=missed;
          next.disabled=true;
          next.textContent='Waiting for results…';
        };
        next.focus({preventScroll:true});
      }
    }
    question();
  }
  return {online,savedRoom,menu,enter,view,find,sprite,back,logo,escape,screen,typing};
})();
