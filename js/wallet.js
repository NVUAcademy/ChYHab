'use strict';

// The browser never submits a balance or a price. An account belongs to this origin only.
window.ChyWallet = (() => {
  const trial=document.documentElement.hasAttribute('data-wallet-trial');
  const supported=trial || (location.protocol==='http:' && ['localhost','127.0.0.1'].includes(location.hostname));
  const dialog=document.createElement('dialog');
  dialog.id='chy-wallet';
  dialog.setAttribute('aria-labelledby','wallet-title');
  dialog.lang='vi';
  document.body.append(dialog);
  const find=q=>dialog.querySelector(q);
  const shop=window.CHYHAB_SHOP_ITEMS.filter(x=>x.id==='water_drop'||x.category==='mascot');
  const itemLabel=id=>shop.find(x=>x.id===id)?.name.split(' (')[0]||'Vật phẩm';
  const fmt=n=>n.toLocaleString('vi-VN');
  const codeView=code=>code.match(/.{1,4}/g).join('-');
  let account=null, stock=[], entries=[], serial=0, loaded=false, unavailable=false;
  let after, page, busy=false, refreshJob;
  const units=id=>stock.find(x=>x.item===id)?.units||0;
  const owner=()=>account?.id;
  const stages=['🌱','🌿','🪴','🌳','🌸'];
  function garden() {
    const n=account?.watered||0;
    return {level:Math.floor(n%20/4)+1,growth:n%4*25,flowers:Math.floor(n/20),
      icon:stages[Math.floor(n%20/4)],water:units('water_drop')};
  }
  function publish(data) {
    if(!('wallet' in data)) return;
    const w=data.wallet;
    if(w && w.id===owner() && w.version<account.version) return;
    const changed=owner()!==w?.id;
    const update=changed || w?.version!==account?.version || !loaded || unavailable;
    if(changed) {
      serial++;
      stock=[];
      entries=[];
    }
    unavailable=false;
    loaded=true;
    account=w;
    if(data.items) stock=data.items;
    if(data.history) entries=data.history;
    if(update||data.items) window.dispatchEvent(new CustomEvent('walletchange'));
  }
  function errorText(error) {
    if(error.status===429) return 'Có nhiều lượt thử liên tiếp. Hãy đợi một phút rồi thử lại.';
    return ({
      'Invalid code':'Kiểm tra lại mã ghép máy hoặc mã khôi phục.',
      'Invalid or expired code':'Mã sai, đã dùng hoặc hết hạn. Hãy tạo mã ghép máy mới.',
      'Account changed':'Tài khoản đã đổi. Mở lại ví trước khi tiếp tục.',
      'Sign in again':'Phiên đã hết hạn. Hãy mở lại ví và đăng nhập.',
      'Already signed in':'Máy này đã đăng nhập. Hãy mở lại ví.',
      'Insufficient coins':'Số dư chưa đủ. Hãy chơi thêm rồi quay lại nhé.',
      'Already owned':'Bạn đã có vật phẩm này.',
      'Out of water':'Đã hết nước. Ghép đủ 4 cặp trong Quick match để nhận thêm một bình.'
    })[error.message]||'Chưa xác nhận được với máy chủ. Kiểm tra kết nối rồi thử lại.';
  }
  async function send(path,payload) {
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
    const data=await response.json();
    if(!response.ok) throw Object.assign(Error(data.error||'Unavailable'),{status:response.status});
    return data;
  }
  async function action(name,body={}) {
    const version=serial;
    const data=await send('/api/wallet',{...body,owner:owner(),action:name});
    if(version===serial) publish(data);
    return data;
  }
  async function refresh() {
    if(!supported) {loaded=true;return;}
    if(refreshJob) return refreshJob;
    refreshJob=action('me').catch(()=>{
      unavailable=loaded=true;
      window.dispatchEvent(new CustomEvent('walletchange'));
    }).finally(()=>{refreshJob=null;});
    return refreshJob;
  }
  async function play(id,kind,command) {
    if(!id||owner()!==id) throw Object.assign(Error('Account changed'),{status:409});
    const data=await send('/api/play',{...command,owner:id,kind});
    if(owner()!==id) throw Object.assign(Error('Account changed'),{status:409});
    if(data.wallet && data.wallet.version>account.version) {
      publish(data);
      refresh();
    }
    return data;
  }
  function receipt(r) {
    if(!r) return 'Match still in progress';
    if(r.practice) return 'Short round · Practice only · 0 coins';
    return `${GameRewards.signed(r.delta)} coins · Balance ${fmt(r.balance)}${r.delta!==r.nominal?' · No debt':''}`;
  }

  // Reuse the same request ID if a purchase response was lost.
  const pending=new Map();
  async function order(type,item) {
    const key='chyhab.order.'+owner()+'.'+type+'.'+item;
    let id=pending.get(key);
    try { id ||= sessionStorage.getItem(key); } catch { /* use memory */ }
    id ||= crypto.randomUUID();
    pending.set(key,id);
    try { sessionStorage.setItem(key,id); } catch { /* use memory */ }
    function clear() {
      pending.delete(key);
      try { sessionStorage.removeItem(key); } catch { /* optional */ }
    }
    try {
      const data=await action(type,{item,request:id});
      clear();
      return data;
    } catch(error) {
      if(error.status && error.status<500 && error.status!==429) clear();
      throw error;
    }
  }

  function notice(text) {
    const box=find('.cw-notice');
    if(box) box.textContent=text;
  }
  function on(name,fn) {
    const button=find(`[data-do="${name}"]`);
    if(button) button.onclick=()=>run(fn);
  }
  async function run(fn) {
    if(busy) return;
    busy=true;
    dialog.setAttribute('aria-busy','true');
    try { await fn(); }
    catch(error) {
      if(error.status===401||error.message==='Account changed'||error.message==='Already signed in') {
        await refresh();
        if(dialog.open && page!=='signin') home();
      }
      notice(errorText(error));
    } finally {
      busy=false;
      dialog.removeAttribute('aria-busy');
    }
  }
  function frame(view,title,html,previous) {
    page=view;
    dialog.innerHTML=`<header>${previous?'<button data-do="back" aria-label="Quay lại">←</button>':''}
      <h2 id="wallet-title">${title}</h2><button data-do="close" aria-label="Đóng ví">×</button></header>
      <div class="cw-body">${html}<div class="cw-notice" role="status"></div></div>`;
    if(previous) on('back',previous);
    on('close',close);
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    find('h2').tabIndex=-1;
    find('h2').focus({preventScroll:true});
  }
  function close() {
    const callback=after;
    after=null;
    page=null;
    dialog.replaceChildren();
    dialog.close();
    if(account && callback) setTimeout(callback,0);
  }
  dialog.oncancel=e=>{e.preventDefault();if(!busy) close();};

  function login() {
    if(!supported||unavailable) {
      frame('offline','Ví thử nghiệm',`<p>${supported?'Không kết nối được với máy chủ ví. Giao dịch cần có mạng.':'Mở ứng dụng qua máy chủ local.cjs để dùng ví thử nghiệm.'}</p>
        ${supported?'<button data-do="retry">Kết nối lại</button>':''}`);
      on('retry',async()=>{await refresh();home();});
      return;
    }
    frame('signin','Ví xu ChyHab',`
      <div class="cw-lead"><img src="assets/mascots/chy_waving.png" alt="">
        <div><b>Tài khoản thử ẩn danh</b><p>Bắt đầu với 0 xu. Không cần email hay tên thật.</p></div></div>
      <button data-do="register" class="cw-go">Tạo ví thử</button>
      <p class="cw-small">${trial?'Ví dùng chung trên các máy mở đúng trang này. Chỉ dùng dữ liệu giả.':'Ví local chỉ dùng trên máy này. Xu và vật phẩm mẫu vẫn tách riêng.'} Xu thử không quy đổi thành tiền.</p>
      <form><label for="cw-input">Đã có ví</label>
        <input id="cw-input" autocomplete="off" type="password" spellcheck="false" maxlength="80" placeholder="Mã ghép máy hoặc mã khôi phục" required>
        <button>Vào ví có sẵn</button></form>
      <p class="cw-small">Trên máy đã đăng nhập, chọn Ví xu → Ghép máy để lấy mã. Mỗi người đấu 1v1 cần một ví riêng.</p>`);
    on('register',async()=>{
      const data=await action('register');
      backup(data.backup);
    });
    find('form').onsubmit=e=>{
      e.preventDefault();
      run(async()=>{
        const input=find('input'),key=input.value;
        input.value='';
        await action('login',{key});
        if(after) close(); else home();
      });
    };
  }
  function reveal(code) {
    const value=codeView(code);
    on('show',()=>{
      const field=find('output');
      field.textContent=field.hidden?value:'';
      field.hidden=!field.hidden;
      find('[data-do="show"]').textContent=field.hidden?'Xem mã':'Ẩn mã';
    });
    on('copy',async()=>{
      try { await navigator.clipboard.writeText(value); notice('Đã sao chép. Chỉ dán mã trên thiết bị của bạn.'); }
      catch { notice('Chọn Xem mã để chép bằng tay.'); }
    });
  }
  const secret=`<output hidden></output><div class="cw-row"><button data-do="show">Xem mã</button><button data-do="copy">Sao chép</button></div>`;
  function backup(code) {
    frame('backup','Giữ lại mã khôi phục',`
      <b>Ví ${account.id}</b>
      <p>Lưu mã 32 ký tự ở nơi riêng trước khi rời màn hình này. Ai có mã đều vào được ví. Mất mã và mất mọi phiên đăng nhập thì không khôi phục được ví.</p>
      ${secret}
      <button class="cw-go" data-do="continue">${after?'Tiếp tục chơi':'Vào ví'}</button>
      <small>Khi còn đăng nhập, bạn có thể đổi mã trong mục Bảo mật.</small>`);
    reveal(code);
    on('continue',after?close:home);
  }
  function security() {
    frame('secure','Bảo mật',`
      <b>Ví ${account.id}</b><p>Đổi mã khôi phục sẽ vô hiệu hóa mã cũ, mã ghép máy và đăng xuất các thiết bị khác.</p>
      <button data-do="rotate">Đổi mã khôi phục</button><button data-do="logout" class="cw-danger">Đăng xuất máy này</button>
      <p class="cw-small">Mỗi phiên kéo dài tối đa 30 ngày. Hãy lưu mã khôi phục hoặc ghép máy khác trước khi đăng xuất.</p>`,home);
    on('rotate',()=>{
      frame('rotate','Đổi mã khôi phục?',`<p>Mọi máy khác sẽ phải đăng nhập lại. Bạn cần lưu mã mới.</p>
        <button class="cw-go" data-do="confirm">Xác nhận đổi mã</button>`,security);
      on('confirm',async()=>backup((await action('rotate')).backup));
    });
    on('logout',async()=>{await action('logout');close();});
  }
  async function linkDevice() {
    const {code,expires}=await action('pair');
    const time=new Date(expires).toLocaleTimeString('vi-VN');
    frame('pair','Ghép máy',`<b>Dùng một lần trong 5 phút</b>
      <p>Trên máy thứ hai, mở đúng trang này, vào Ví xu và nhập mã ở ô Đã có ví trước ${time}. Hai máy sẽ dùng chung số dư và vật phẩm.</p>
      ${secret}<p class="cw-small">Không gửi mã này cho đối thủ. Để đấu 1v1, chỉ gửi mã phòng.</p>
      <button data-do="cancel">Hủy mã ghép máy</button>`,home);
    reveal(code);
    on('cancel',async()=>{await action('unpair');home();notice('Đã hủy mã ghép máy.');});
  }

  const names={
    'meteor-solo':'Meteor Blast · Single',meteor:'Meteor Blast · 1v1',
    'flip-solo':'Word Flip · Single',flip:'Word Flip · 1v1',quick:'Quick match',
    shop:'Cửa hàng',water:'Tưới cây'
  };
  const outcomes={win:'Thắng',loss:'Thua',draw:'Hòa',complete:'Hoàn thành',timeout:'Hết giờ'};
  function historyRows(rows) {
    return rows.map(r=>{
      const date=new Date(r.created).toLocaleString('vi-VN',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
      const what=r.kind==='shop'?itemLabel(r.outcome):r.kind==='water'?'−1 bình':r.kind==='quick'?'+1 bình':
        outcomes[r.outcome]+(r.kind.startsWith('flip')?' · Vòng '+r.stage:'');
      return `<li><div><b>${names[r.kind]}</b><small>${what} · ${date}</small>
        ${r.nominal!==r.delta?`<small>Mức phạt ${GameRewards.signed(r.nominal)} · Giới hạn theo số dư</small>`:''}</div>
        <div><b class="${r.delta<0?'cw-debit':'cw-add'}">${GameRewards.signed(r.delta)} xu</b><small>Còn ${fmt(r.balance)}</small></div></li>`;
    }).join('');
  }
  function timeline() {
    frame('history','Lịch sử ví',`<ul class="cw-list">${historyRows(entries)}</ul>
      ${entries.length?'':'<p>Chưa có giao dịch.</p>'}
      <button data-do="more" ${entries.length<20?'hidden':''}>Xem thêm</button>`,home);
    let before=entries.at(-1)?.seq;
    on('more',async()=>{
      const result=await action('history',{before});
      find('ul').insertAdjacentHTML('beforeend',historyRows(result.history));
      if(result.history.length<20) find('[data-do="more"]').hidden=true;
      before=result.history.at(-1)?.seq;
    });
  }
  function companion() {
    return shop.find(x=>x.id===account?.equipped)?.img||'assets/mascots/chy_waving.png';
  }
  function purse() {
    return `<div class="cw-purse"><img src="${companion()}" alt=""><div>
      <small>${trial?'Ví thử':'Ví local'} · ${account.id}</small>
      <strong><span class="cw-coin" aria-hidden="true">✪</span> ${fmt(account.balance)} xu</strong></div></div>`;
  }
  function home() {
    if(!account||unavailable) return login();
    frame('home','Ví xu ChyHab',`${purse()}
      <div class="cw-row"><button data-do="shop" class="cw-go">Cửa hàng</button>
        <button data-do="pair">Ghép máy</button>
        <button data-do="history">Lịch sử</button><button data-do="security">Bảo mật</button></div>
      <details><summary>Cách nhận và dùng xu</summary>
        <p>Meteor Blast đủ 20 câu. Single thắng +10, thua −5. 1v1 thắng +20, thua −10. Hòa 0 xu.</p>
        <p>Word Flip Single nhận xu sau mỗi vòng. 1v1 tính kết quả khi có người hết giờ. Quick match đủ 4 cặp nhận 20 xu và 1 bình nước.</p>
        <p>Lượt thiếu từ chỉ để luyện tập. Ví không âm. ChyBuddy không tính xu. ${trial?'Chỉ dùng dữ liệu giả.':'XP và phần thưởng bài học vẫn thuộc bản mẫu trên máy.'}</p>
      </details>
      ${entries.length?`<b>Gần đây</b><ul class="cw-list">${historyRows(entries.slice(0,3))}</ul>`:
        '<p class="cw-small">Thử Quick match trong Word Flip để nhận 20 xu đầu tiên.</p>'}`,null);
    on('shop',storefront);
    on('history',timeline);
    on('pair',linkDevice);
    on('security',security);
  }
  function confirmBuy(id) {
    const item=shop.find(x=>x.id===id);
    if(!item) return storefront();
    const left=account.balance-item.price;
    frame('buy','Xác nhận mua',`${purse()}<b>${item.name}</b>
      <p>Giá ${item.price} xu. ${left>=0?'Sau khi mua còn '+fmt(left)+' xu.':'Bạn còn thiếu '+fmt(-left)+' xu.'}</p>
      <button class="cw-go" data-do="confirm" ${left<0?'disabled':''}>Mua với ${item.price} xu</button>`,storefront);
    on('confirm',async()=>{
      await order('buy',id);
      storefront();
      notice('Đã mua '+item.name+'.');
    });
  }
  function storefront() {
    const g=garden();
    frame('shop','Cửa hàng',`${purse()}
      <div class="cw-product"><span>${g.icon}</span><div><b>Cây cấp ${g.level} · ${g.growth}%</b>
        <small>💧 ${g.water} bình · 🌸 ${g.flowers} bông</small></div>
        <button data-do="water" ${g.water?'':'disabled'}>Tưới cây</button></div>
      ${shop.map(x=>{
        const owned=x.category==='mascot'&&units(x.id);
        const equipped=account.equipped===x.id;
        return `<div class="cw-product">${x.img?`<img src="${x.img}" alt="">`:`<span>${x.emoji}</span>`}
          <div><b>${itemLabel(x.id)}</b><small>${x.category==='mascot'?(equipped?'Đang đi cùng':owned?'Đã sở hữu':'Đồng hành'):'3 bình nước'}</small></div>
          <button data-do="${x.id}">${owned?(equipped?'Cất đi':'Chọn'):x.price+' xu'}</button></div>`;
      }).join('')}
      <small>Mỗi lần tưới tăng 25%. Hết cấp 5, bạn hái một bông hoa và trồng cây mới.</small>`,home);
    on('water',async()=>{await order('water','water_drop');storefront();notice('Đã tưới một bình nước.');});
    for(const x of shop) on(x.id,async()=>{
      if(x.category==='mascot'&&units(x.id)) {
        await action('equip',{item:account.equipped===x.id?null:x.id});
        storefront();
      } else confirmBuy(x.id);
    });
  }
  async function open(target,callback) {
    if(busy||dialog.open) return;
    after=typeof callback==='function'?callback:null;
    await run(async()=>{
      await refresh();
      if(!account||unavailable) return login();
      if(target==='shop') return storefront();
      if(target==='history') return timeline();
      if(target==='buy') return confirmBuy(callback);
      home();
    });
  }
  async function sync() {
    if(busy || document.hidden || !loaded || refreshJob) return;
    const w=account;
    await refresh();
    if(dialog.open && !busy && (w?.id!==owner()||w?.version!==account?.version)) {
      if(w?.id!==owner()||page==='home') home();
      else if(page==='shop') storefront();
    }
  }
  window.addEventListener('focus',sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('online',sync);
  window.addEventListener('pageshow',e=>{if(e.persisted) sync();});
  setInterval(()=>{
    if(account && !document.querySelector('#arcade[open],#word-flip[open]')) sync();
  },15000);
  const ready=refresh();
  return {
    get active(){return !!account;},get id(){return owner();},get balance(){return account?.balance;},
    get online(){return !unavailable;},get trial(){return trial;},
    ready,open,refresh,play,receipt,garden,units,companion,shop,errorText,
    water:()=>order('water','water_drop'),
    async require(fn) {
      await ready;
      if(account) return fn();
      await open(null,fn);
    }
  };
})();
