'use strict';

// The guest board keeps its original callback. Account games submit the positions
// of every successful pair against the board initially dealt by the server.
function renderWordFlip(pool, solved=()=>{}, sound=()=>{}, deck) {
  const pairs=[];
  const words=pool.slice(0,4);
  const grid=document.querySelector('#match-game-grid');
  const status=document.querySelector('#match-game-status');
  let selected=null;
  let count=0;
  grid.replaceChildren();
  status.textContent=words.length ? 'Ghép từ với nghĩa (0/'+words.length+' cặp)' : 'Hãy chọn bộ từ đã học.';
  const tiles=words.flatMap(w=>[
    {id:w.id,side:'en',label:w.word},
    {id:w.id,side:'vi',label:w.meaning}
  ]);
  const order=deck?deck.map(i=>tiles[i]):shuffled(tiles);
  for(const tile of order) {
    const button=document.createElement('button');
    button.type='button';
    button.className='match-tile';
    button.dataset.id=tile.id;
    button.dataset.side=tile.side;
    button.lang=tile.side;
    button.textContent=tile.label;
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>choose(button);
    grid.append(button);
  }
  function choose(button) {
    if(button.disabled||button===selected) return;
    button.classList.remove('wrong-flash');
    if(!selected) {
      selected=button;
      selected.classList.add('selected');
      selected.setAttribute('aria-pressed','true');
      sound('pop');
      return;
    }
    const first=selected;
    selected=null;
    first.classList.remove('selected');
    first.setAttribute('aria-pressed','false');
    if(first.dataset.id===button.dataset.id && first.dataset.side!==button.dataset.side) {
      for(const item of [first,button]) {
        item.disabled=true;
        item.classList.add('matched');
      }
      count++;
      sound('correct');
      status.textContent='Tuyệt vời! Đã ghép đúng '+count+'/'+words.length+' cặp.';
      pairs.push([first,button].map(tile=>Array.prototype.indexOf.call(grid.children,tile)));
      if(count===words.length) solved(pairs);
    } else {
      sound('wrong');
      status.textContent='Chưa khớp, thử lại nhé! ('+count+'/'+words.length+' cặp)';
      for(const item of [first,button]) {
        item.classList.add('wrong-flash');
        setTimeout(()=>item.classList.remove('wrong-flash'),450);
      }
    }
  }
}

let quickRun=0;
async function playAccountQuick(pool,sound,done) {
  const turn=++quickRun;
  const bank=window.ChyWallet;
  const id=bank.id;
  const play=body=>bank.play(id,'quick',body);
  const grid=document.querySelector('#match-game-grid');
  const status=document.querySelector('#match-game-status');
  grid.replaceChildren();
  status.textContent='Đang xếp thẻ…';
  try {
    const lookup=new Map(pool.map(w=>[w.id,w]));
    const ids=Array.from(lookup.keys()).slice(0,4);
    const {code,token,deck}=await play({action:'create',ids,joinId:crypto.randomUUID()});
    if(turn!==quickRun||id!==bank.id) return;
    renderWordFlip(ids.map(i=>lookup.get(i)),async pairs=>{
      if(turn!==quickRun) return;
      async function finish() {
        if(turn===quickRun) status.textContent='Đang xác nhận kết quả…';
        try {
          const {receipt}=await play({action:'finish',code,token,pairs});
          if(turn!==quickRun || id!==bank.id) return;
          status.textContent=receipt.practice?'Bộ này ít hơn 4 cặp. Lượt luyện tập không tính xu.':
            `Ghép đủ 4 cặp! +${receipt.delta} xu và 1 bình nước · Còn ${receipt.balance} xu`;
          done?.(receipt);
        } catch(error) {
          if(turn!==quickRun) return;
          status.textContent=bank.errorText(error)+' ';
          const retry=document.createElement('button');
          retry.textContent='Gửi lại kết quả';
          retry.onclick=finish;
          status.append(retry);
        }
      }
      await finish();
    },sound,deck);
    if(ids.length<4) status.textContent+=' · Luyện tập không tính xu.';
  } catch(error) {
    if(turn===quickRun) status.textContent=bank.errorText(error);
  }
}
