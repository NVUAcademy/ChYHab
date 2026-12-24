'use strict';

const Practice = (() => {
  const dialog = document.querySelector('#practice');
  const body = dialog.querySelector('section');
  const catalog = gameCatalog(window.CHYHAB_VOCAB);
  const learned = () => Array.isArray(appState.gameLearned) ? appState.gameLearned : [];
  const marked = () => Array.isArray(appState.gameReview) ? appState.gameReview : [];
  const reviewing = id => appState.srsDue.includes(id) || marked().includes(id);
  function remember(id) {
    appState.gameLearned = [...new Set([...learned(), id])];
  }
  // Games always draw from the words the learner has already studied. The set is chosen in the study area, never inside a game.
  const fallbackProfile={track:'gs',grade:8,unit:1,lower:true};
  function setProfile(profile,known) {
    appState.gameProfile=profile;
    if(Array.isArray(known)) appState.gameLearned=known;
    saveState();
    refresh();
  }
  function pool() {
    const studied=new Set(learned());
    // Manual review flags never override a removed CEFR word or the course boundary.
    const due = [...appState.srsDue,...marked().filter(id=>studied.has(id))];
    const priority = word => due.includes(word.id)?2:studied.has(word.id)?1:0;
    const profile=appState.gameProfile||fallbackProfile;
    const all=gamePool(shuffled(catalog),profile,due,learned());
    if(profile?.track!=='gs' || !profile.lower) return all;
    const own=all.filter(w=>w.grade===profile.grade);
    const lower=all.filter(w=>w.grade<profile.grade);
    // Alternate so short games also see both grades.
    return own.flatMap((word,i)=>lower[i]?[word,lower[i]]:[word])
      .concat(lower.slice(own.length))
      .sort((a,b)=>priority(b)-priority(a));
  }
  function refresh() {
    // Informational only: games show how many learned words they will use. There is no picker inside a game.
    const note = document.querySelector('#practice-set');
    if (note) note.textContent = 'Trò chơi dùng '+pool().length+' từ bạn đã học, chọn ngẫu nhiên';
  }
  function display(title,markup) {
    dialog.querySelector('h2').textContent = title;
    body.innerHTML = markup;
    dialog.onkeydown = null;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    body.querySelector('select,textarea,button')?.focus({preventScroll:true});
  }
  function configure(next) {
    const p = appState.gameProfile || {};
    const options = (values,current) => values.map(x=>`<option ${x===current?'selected':''}>${x}</option>`).join('');
    display('Bộ từ dùng chung',`
      <form>
        <label>Lộ trình<select name="track"><option value="cefr">CEFR</option><option value="gs" ${p.track==='gs'?'selected':''}>Global Success</option></select></label>
        <div id="school">
          <label>Lớp<select name="grade">${options([7,8],p.grade)}</select></label>
          <label>Đã học hết Unit<select name="unit">${options(Array.from({length:12},(_,i)=>i+1),p.unit)}</select></label>
          <label><input type="checkbox" name="lower" ${p.lower?'checked':''}> Trộn từ lớp dưới</label>
          <p>Từ chọn lọc ở 12 unit mỗi lớp 7 và 8. Chỉ dùng các unit đã học.</p>
        </div>
        <div id="cefr">
          <label>Mức hiện tại<select name="level">${options(gameLevels,p.level)}</select></label>
          <p>Chỉ chọn từ đã học. Ưu tiên các từ đến hạn ôn.</p>
          <div class="pc-list">
          ${catalog.filter(w=>w.level).map(w=>`<label data-level="${w.level}"><input type="checkbox" value="${w.id}" name="known"
            ${learned().includes(w.id)||appState.srsDue.includes(w.id)?'checked':''}
            ${appState.srsDue.includes(w.id)?'disabled':''}> ${w.word} · ${w.level}</label>`).join('')}</div>
          <p class="pc-count" aria-live="polite"></p>
        </div>
        <p role="alert"></p><button class="primary">Dùng bộ từ này</button>
      </form>`);
    const form = body.querySelector('form');
    const fields = form.elements;
    form.onchange = () => {
      const gs = fields.track.value==='gs';
      form.querySelector('#school').hidden = !gs;
      form.querySelector('#cefr').hidden = gs;
      fields.lower.disabled = fields.grade.value==='7';
      form.querySelectorAll('[data-level]').forEach(el=>{
        el.hidden = gameLevels.indexOf(el.dataset.level)>gameLevels.indexOf(fields.level.value);
      });
      const count=form.querySelectorAll('[data-level]:not([hidden]) input:checked').length;
      form.querySelector('.pc-count').textContent=count+' từ đã học'+(count<20?' · Meteor chơi lượt ngắn, không tính xu.':'');
    };
    form.onchange();
    form.onsubmit = event => {
      event.preventDefault();
      const profile = fields.track.value==='gs' ?
        {track:'gs',grade:+fields.grade.value,unit:+fields.unit.value,lower:!fields.lower.disabled && fields.lower.checked} :
        {track:'cefr',level:fields.level.value};
      const known = new Set(learned());
      if(profile.track==='cefr') {
        for(const input of fields.known) {
          if (!input.disabled && !input.parentElement.hidden) {
            if(input.checked) known.add(input.value);
            else known.delete(input.value);
          }
        }
      }
      if(!gamePool(catalog,profile,appState.srsDue,[...known]).length) {
        form.querySelector('[role=alert]').textContent='Chưa có từ phù hợp. Hãy chọn từ đã học.';
        return;
      }
      appState.gameProfile = profile;
      appState.gameLearned = [...known];
      saveState();
      refresh();
      dialog.close();
      next?.();
    };
  }
  function ready() {
    if(pool().length) return true;
    display('Chưa có từ để ôn',`<p>Bạn chưa có từ đã học. Hãy học từ ở phần <strong>Học từ</strong> trước, rồi quay lại chơi nhé.</p><button class="primary" data-stop>Đã hiểu</button>`);
    body.querySelector('[data-stop]').onclick=()=>dialog.close();
    return false;
  }
  function study() {
    if(!ready()) return;
    const words=pool();
    let i=0;
    function render() {
      const word=words[i];
      const src=word.grade?`Lớp ${word.grade} · Unit ${word.unit}`:'CEFR · '+word.level;
      display('Ôn bộ từ đang chơi',`<div class="pc-study">
        <div><span>${src}</span><span>${i+1}/${words.length}</span></div>
        <button class="pc-flash"><strong lang="en"></strong><span>Chạm để xem nghĩa</span></button>
        <div class="answers"><button disabled data-keep>Để ôn lại</button><button disabled data-done>Đã nhớ</button></div>
        <p>Thẻ cần ôn sẽ xuất hiện trước khi chơi. Lịch ôn của ứng dụng được giữ nguyên.</p>
        <button data-stop>Về trò chơi</button></div>`);
      const face=body.querySelector('.pc-flash');
      face.querySelector('strong').textContent=word.word;
      const keep=body.querySelector('[data-keep]'),done=body.querySelector('[data-done]');
      face.onclick=()=>{
        face.querySelector('span').textContent=word.meaning;
        face.classList.add('pc-shown');
        keep.disabled=done.disabled=false;
      };
      function record(review) {
        remember(word.id);
        const list=new Set(marked());
        if(review) list.add(word.id); else list.delete(word.id);
        appState.gameReview=[...list];
        saveState();
        refresh();
        if(++i<words.length) render();
        else dialog.close();
      }
      keep.onclick=()=>record(true);
      done.onclick=()=>record(false);
      body.querySelector('[data-stop]').onclick=()=>dialog.close();
    }
    render();
  }
  function meteor() {
    if(ready()) Arcade.enter();
  }
  function buddy() {
    if(ready()) Buddy.start();
  }
  return {pool,ready,configure,setProfile,refresh,remember,reviewing,study,meteor,buddy};
})();

if(new URLSearchParams(location.search).get('games')==='1') {
  window.addEventListener('load',()=>{
    showScreen('screen-games');
    requestAnimationFrame(()=>document.querySelector('#practice-set')?.scrollIntoView());
  });
}
