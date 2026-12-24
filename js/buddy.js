'use strict';

const Buddy = (() => {
  const {view,find,sprite,back,logo,escape,screen}=Arcade;
  const modes=[
    ['Friend',5,'👥','Chat like a close friend!','Hobbies|Daily Life|Food & Drinks|Travel|Movies & Shows|Music|Plans & Hangouts|Personal Stories','🎮 ☕ 🍔 ✈️ 🎬 🎧 📅 📖'],
    ['Crush',5,'💗','Unavailable'],
    ['Work',8,'💼','Practice professional conversations!','Workplace Small Talk|Meetings|Work Projects|Teamwork|Deadlines|Presentations|Business Trips|Career Goals','☕ 🗓️ 💻 🤝 ⏰ 📊 🛫 🎯'],
    ['Classmate',6,'🎓','Talk about study, assignments and campus life!','School Life|Assignments|Exams|Group Projects|Study Tips|Hobbies|Plans & Hangouts|Future Plans','📖 📝 🎯 👥 💡 🎮 📅 🚀'],
    ['Mentor',7,'💡','Get guidance on topics you choose!','Daily Conversations|Making Friends|Travel|Job Interviews|Workplace Communication|Presentations|Expressing Opinions|Shopping & Dining','💬 🤝 ✈️ 💼 💻 📊 🗣️ 🛍️']
  ];
  const themes=['🌿','☁️','🌙','🌴','🍁','⛄','🌸','🌷','🐠'];
  let mode,profile,chat,key;
  const local=typeof BuddyLocal==='function' ? BuddyLocal : null;
  let useAI=!!local;
  const storage=()=>screen.hasAttribute('data-tab-history')?sessionStorage:localStorage;
  const avatar=()=>sprite(mode[1]);
  function save() {
    try {storage().setItem(key,JSON.stringify(profile));}
    catch {window.alert('Storage unavailable. This chat is temporary.');}
  }
  function start() {
    view('garden intro',back+logo+sprite(5)+'<h1>ChyBuddy</h1><button class="orange">💬　Start Chat　▶</button>');
    find('.orange').onclick=roles;
  }
  function roles() {
    view('garden roles',back+logo+sprite(5)+`<h1>ChyBuddy</h1><strong class="banner">🌼 CHOOSE A MODE 🌼</strong>
      <p>Pick a role for ChyChy · ${useAI?"Local AI":"Scripted demo"}</p>`+
      modes.map(([name,id,icon,desc],i)=>`<button class="role" ${i===1?'disabled':''}>${sprite(id)}<span><strong>${icon} ${name.toUpperCase()}</strong>${desc}</span>❯</button>`).join(''),start);
    screen.querySelectorAll('.role').forEach((button,i)=>button.onclick=()=>{
      mode=modes[i];
      key='chybuddy.v1.'+mode[0]+(window.ChyWallet?.id?'.'+ChyWallet.id:'');
      profile={name:'ChyChy',theme:[0,1,7,2,0][i],chats:[]};
      try {
        const stored=JSON.parse(storage().getItem(key));
        if(Array.isArray(stored?.chats)) profile=stored;
      } catch {}
      topics();
    });
  }
  function topics() {
    const list=mode[4].split('|').concat('Free Chat');
    const icons=mode[5].split(' ').concat('💬');
    view('garden topics',back+logo+avatar()+`
      <h1>CHOOSE A TOPIC</h1><p>${mode[0]} · Pick a topic to chat about!</p>
      ${local?'<label class="ai"><input type="checkbox" '+(useAI?'checked':'')+'> Local AI · Ollama on this computer</label>':''}
      <div class="tiles">${list.map((name,i)=>'<button><b>'+icons[i]+'</b>'+name+'</button>').join('')}</div>
      <form><input autocomplete="off" spellcheck="false" maxlength="70" required placeholder="✏️ TYPE YOUR OWN TOPIC" aria-label="Your topic"><button aria-label="Start this topic">➜</button></form>
      ${profile.chats.length?'<button class="history">Archived Chats · '+profile.chats.length+'</button>':''}`,roles);
    if(local) find('.ai input').onchange=e=>{useAI=e.target.checked;};
    screen.querySelectorAll('.tiles button').forEach((b,i)=>b.onclick=()=>begin(list[i]));
    if(find('.history')) find('.history').onclick=archives;
    find('form').onsubmit=e=>{
      e.preventDefault();
      const value=find('form input').value.trim();
      if(value) begin(value);
    };
  }
  // Situations suggest combinations, never new vocabulary. A review due today
  // takes priority. Keep the normal pool for custom topics and other courses.
  const situations=new Map([
    ['School Life',['look for','bumpy','The road to school is rough. What should we do?',
      'Suggest a safer route to a classmate who missed the bus.']],
    ['Group Projects',['build dollhouses','cardboard','Our class wants a model village. How could we make one cheaply?',
      'Ask another group to bring materials and explain why.']],
    ['Hobbies',['be keen on','horse-riding','A new friend wants to try an outdoor hobby. What do you enjoy?',
      'Invite your new friend to try it with you this weekend.']],
    ['Plans & Hangouts',['go cycling','lane','We want to explore the city by bike. How can we stay safe?',
      'Explain your plan to a parent who is worried about traffic.']],
    ['Study Tips',['leisure time','quiet','It is hard to study in a noisy house. When and where could I study?',
      'Give the same tip to someone who shares a room.']],
    ['Daily Conversations',['hang out','concert','A friend is free after school. Suggest something to do together.',
      'Invite a new student. Include a time and a place.']],
    ['Making Friends',['make paper flowers','creativity','You are starting a craft club. How would you welcome a new member?',
      'Encourage a classmate who thinks they are bad at art.']],
    ['Travel',['look for','public transport','Your hotel is far from the station. How could you get there on a budget?',
      'Explain the plan to a visitor who cannot take a taxi.']],
    ['Expressing Opinions',['comedy','afraid','A friend dislikes scary movies. Which film would you choose and why?',
      'Explain your choice to a film club using “I think … because …”.']],
    ['Workplace Small Talk',['leisure time','gardening','A new colleague asks how you relax after work. What would you say?',
      'Ask the colleague to join you on a day off.']],
    ['Work Projects',['look for','equipment','Our team needs to set up a workshop. What should we find first?',
      'Ask another team to lend you what you need.']]
  ]);
  // Every role except Mentor is open conversation: pick a topic, then talk about anything.
  const isFree=()=>mode[0]!=='Mentor';
  function begin(topic) {
    if(isFree()) return beginFree(topic);
    const pool=Practice.pool();
    let words=pool.slice(0,2).map(w=>w.word);
    if(words.length<2) {
      sheet('More words needed','<p>Learn at least two words in the study area first.</p>');
      return;
    }
    const greeting={
      Friend:'Hey! 👋 What do you like most about ',
      Work:'Good morning. What should we tell the team about ',
      Classmate:'Hey! 🎓 What could we show our class about ',
      Mentor:'Let’s practice giving an opinion. How do you feel about '
    };
    let opening=topic==='Free Chat'?'What’s on your mind today?':greeting[mode[0]]+topic+'?';
    const scene=situations.get(topic);
    const previous=profile.chats.find(c=>c.topic===topic);
    const reviewed=pool.slice(0,2).some(w=>Practice.reviewing(w.id));
    const guided=scene && mode[4].split('|').includes(topic) && !reviewed && !previous?.retry &&
      pool.some(w=>w.grade===8 && w.unit===1 && w.word===scene[0]) &&
      pool.some(w=>w.grade===7 && w.word===scene[1]);
    if(guided) {
      words=scene.slice(0,2);
      opening=scene[2];
    }
    chat={topic,words,turn:0,messages:[]};
    if(guided) chat.retry=scene[3];
    profile.chats.unshift(chat);
    add(opening+'\nTry using: '+words.join(' · '));
    render();
  }
  function beginFree(topic) {
    const greeting={
      Friend:'Hey! 👋 What do you like most about ',
      Work:'Good morning! 👋 How is it going with ',
      Classmate:'Hey! 🎓 What do you think about '
    };
    const opening=topic==='Free Chat'?'Hey! What’s on your mind today?':(greeting[mode[0]]||'Hi! Let’s talk about ')+topic+'?';
    chat={topic,words:[],turn:0,messages:[],free:true};
    profile.chats.unshift(chat);
    add(opening);
    render();
  }
  // Natural fallback when no AI is reachable: short, friendly, and never a lesson.
  const fallbackReplies=['Oh, really? Tell me more!','That sounds fun! What happened next?','Haha, nice! Why do you like it?','I see! And how did you feel about that?','Cool! What would you like to do next?'];
  async function freeRespond(text) {
    add(text,true);
    render();
    const pending=chat;
    const form=find('form');
    if(useAI && local) {
      form.innerHTML='<p role="status">'+escape(profile.name)+' is typing…</p>';
      find('.more').disabled=true;
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),30000);
      const cancel=()=>controller.abort();
      screen.addEventListener('close',cancel,{once:true});
      find('.back').onclick=()=>{cancel();topics();};
      try {
        let bubble;
        const show=text=>{
          // Show the reply while it is still being written, without rebuilding the whole chat.
          if(pending!==chat || !screen.open) return;
          if(!bubble) {
            const log=find('.messages');
            log.insertAdjacentHTML('beforeend','<div class="theirs">'+avatar()+'<div><span></span></div></div>');
            bubble=log.lastElementChild.querySelector('span');
          }
          bubble.textContent=text;
          const log=find('.messages');
          log.scrollTop=log.scrollHeight;
        };
        const response=local.stream
          ? await local.stream(mode[0],pending,controller.signal,show)
          : await local(mode[0],pending,controller.signal,true);
        if(pending!==chat || !screen.open) return;
        if(typeof response!=='string'||!response.trim()) throw Error();
        add(response.trim());
        render();
        return;
      } catch(error) {
        if(controller.signal.aborted && pending!==chat) return;
        if(pending!==chat || !screen.open) return;
        // Keep what the learner already read if the stream broke part-way.
        if(error?.partial?.trim()) {add(error.partial.trim());render();return;}
        add('Sorry, my brain froze for a second! 😅 Can you say that again?');
        render();
        return;
      } finally {clearTimeout(timer);screen.removeEventListener('close',cancel);}
    }
    if(!chat.noticed) {
      chat.noticed=true;
      add('(Free chat works best with the AI on. Using simple replies for now.)');
    }
    add(fallbackReplies[chat.turn++%fallbackReplies.length]);
    render();
  }
  function add(text,mine=false) {
    chat.messages.push({text,mine,time:new Date().toTimeString().slice(0,5)});
    save();
  }
  function retryPrompt() {
    const retry={
      Friend:'Invite a new friend to join you this weekend.',
      Work:'Now give your manager a one-sentence update.',
      Classmate:'Now pitch your idea to a classmate who missed today’s lesson.',
      Mentor:'Try “I think … because …” to explain your reason to a new listener.'
    };
    return chat.retry || retry[mode[0]];
  }
  async function respond(text) {
    if(chat.free) return freeRespond(text);
    const correction=BuddyFeedback.languageTip(text) ||
      (chat.turn<2 ? BuddyFeedback.practiceTip(text,chat.words) : '');
    add(text,true);
    if(useAI && local && !correction) {
      const pending=chat;
      render();
      const form=find('form');
      form.innerHTML='<p role="status">ChyChy is typing…</p>';
      find('.more').disabled=true;
      const controller=new AbortController();
      let timedOut=false,skipped=false;
      const timer=setTimeout(()=>{timedOut=true;controller.abort();},20000);
      const cancel=()=>controller.abort();
      screen.addEventListener('close',cancel,{once:true});
      find('.back').onclick=()=>{cancel();topics();};
      try {
        const response=await local(mode[0],pending,controller.signal);
        if(pending!==chat || !screen.open || !form.isConnected) return;
        skipped=response===null;
        if(typeof response!=='string'||!response.trim()) throw Error();
        chat.turn++;
        add((chat.turn<=2?'I spotted both expressions. ':'')+response+(chat.turn===1?'\nTry again · '+retryPrompt():''));
        render();
        return;
      } catch {
        if((controller.signal.aborted && !timedOut) || pending!==chat || !screen.open || !form.isConnected) return;
        useAI=false;
        add((skipped?'Local reply skipped.':'Local AI unavailable.')+' Switching to the scripted demo.');
      } finally {clearTimeout(timer);screen.removeEventListener('close',cancel);}
    }
    const tip=correction || 'I spotted both expressions.';
    if(chat.turn===0) add(tip+'\nTry again · '+retryPrompt());
    else if(chat.turn===1) {
      const followUp={
        Friend:'What would you like to do together next?',
        Work:'What should the team do next?',
        Classmate:'What do you think the rest of our class would say?',
        Mentor:'How might you say that more politely?'
      };
      add(tip+'\n'+followUp[mode[0]]);
    }
    else if(correction) add(correction);
    else add(['What would change if you had only five minutes?','How would you explain that to a younger student?','What do you like about that idea?','What would you do differently tomorrow?'][chat.turn%4]);
    chat.turn++;
    save();
    render();
  }
  function render() {
    view('chat theme'+Number(profile.theme),`
      <div class="chatbar">${back}${avatar()}<div><strong>${escape(profile.name)} 💕</strong><br>${mode[0]} · ${chat.free?(useAI&&local?'Free chat · AI':'Free chat'):(useAI?'Local AI':'Scripted demo')}</div><button class="more" aria-label="Chat settings">•••</button></div>
      <div class="subject">${escape(chat.topic)}${chat.words.length?' · '+escape(chat.words.join(' / ')):''}</div>
      <div class="messages">${chat.messages.map(m=>`<div class="${m.mine?'mine':'theirs'}">${m.mine?'':avatar()}<div>${escape(m.text)}<small>${escape(m.time)} ${m.mine?'✓✓':''}</small></div></div>`).join('')}</div>
      <form><button type="button" class="plus" aria-label="Stickers">＋</button><input autocomplete="off" spellcheck="false" maxlength="500" placeholder="Type a message" aria-label="Message" required><button aria-label="Send">➤</button></form>`,topics);
    const log=find('.messages');
    log.scrollTop=log.scrollHeight;
    find('form').onsubmit=e=>{
      e.preventDefault();
      const text=find('input').value.trim();
      if(text) respond(text).then(()=>find('form input')?.focus());
    };
    find('.more').onclick=settings;
    find('.plus').onclick=()=>{
      sheet('Stickers', ['🌟','😊','👏','🎉','💡','🌱'].map(x=>'<button class="sticker">'+x+'</button>').join(''));
      screen.querySelectorAll('.sticker').forEach(b=>b.onclick=()=>{
        find('input').value+=b.textContent;
        find('.overlay').remove();
      });
    };
  }
  function sheet(title,html) {
    find('.overlay')?.remove();
    find('.stage').insertAdjacentHTML('beforeend','<div class="overlay"><div class="drawer"><button class="dismiss">×</button><h3>'+title+'</h3>'+html+'</div></div>');
    find('.dismiss').onclick=()=>find('.overlay').remove();
    find('.dismiss').focus();
  }
  function archives() {
    sheet('Archived Chats',profile.chats.map(c=>'<button class="thread">'+escape(c.topic)+' · '+c.messages.length+'</button>').join(''));
    screen.querySelectorAll('.thread').forEach((b,i)=>b.onclick=()=>{chat=profile.chats[i];render();});
  }
  function settings() {
    sheet('Chat settings','<button class="nick">✏️ Change Nickname</button><button class="bg">🌄 Change Background</button><button class="history">📁 Archived Chats</button><button class="delete">🗑 Delete Chat</button>');
    find('.history').onclick=archives;
    find('.nick').onclick=()=>{
      sheet('Change Nickname','<form><input required maxlength="18" aria-label="Nickname"><button>✓</button></form>');
      find('.drawer input').value=profile.name;
      find('.drawer form').onsubmit=e=>{
        e.preventDefault();
        profile.name=find('.drawer input').value.trim()||'ChyChy';
        save();render();
      };
    };
    find('.bg').onclick=()=>{
      let selected=profile.theme;
      sheet('Change Background','<div class="tiles">'+themes.map((x,i)=>'<button class="theme'+i+'" aria-pressed="'+(selected===i)+'">'+x+'</button>').join('')+'</div><button class="orange">Apply</button>');
      screen.querySelectorAll('.tiles button').forEach((b,i)=>b.onclick=()=>{
        find('[aria-pressed=true]').setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        selected=i;
      });
      find('.orange').onclick=()=>{profile.theme=selected;save();render();};
    };
    find('.delete').onclick=()=>{
      sheet('Delete this chat?','<button class="confirm">Delete permanently</button>');
      find('.confirm').onclick=()=>{profile.chats=profile.chats.filter(c=>c!==chat);save();topics();};
    };
  }
  return {start};
})();
