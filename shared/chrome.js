/* Top bar helpers shared by Machine Repair and Workspace: initials avatar, account menu, admin phone preview */
const Chrome=(()=>{
  const PREVIEW=/[?&]preview\b/.test(location.search);
  if(PREVIEW){const l=document.getElementById('loadingpage');if(l)l.hidden=true;} // the frame opens straight into the page
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ROLE_TH={admin:'ผู้ดูแลระบบ',supervisor:'หัวหน้างาน',tech:'ช่างซ่อมบำรุง',viewer:'ดูอย่างเดียว'};
  const initials=n=>(String(n||'').trim().split(/\s+/).slice(0,2).map(w=>(w.match(/[A-Za-z0-9ก-ฮ]/)||[''])[0]).join('')||'?').toUpperCase();
  const roleText=u=>(u.roles||[]).map(r=>ROLE_TH[r]||r).join(', ');

  // items: [{id, ic, t, cls}] – the app sets each item's onclick after render
  const userMenu=(u,items)=>`<div class="umenu"><button class="avatar" id="uBtn" aria-haspopup="menu" aria-expanded="false" title="${esc(u.name)}" aria-label="บัญชีของ ${esc(u.name)}">${esc(initials(u.name))}</button>
    <div class="udrop" id="uDrop" role="menu" hidden><div class="uhead"><b>${esc(u.name)}</b><small>รหัส ${esc(u.code)}</small><small>${esc(roleText(u))}</small></div>
    ${items.map(i=>`<button role="menuitem" id="${i.id}" class="${i.cls||''}">${ico(i.ic)}${i.t}</button>`).join('')}</div></div>`;
  const shut=()=>{const dd=document.getElementById('uDrop'),ub=document.getElementById('uBtn');if(dd&&!dd.hidden){dd.hidden=true;ub.setAttribute('aria-expanded','false');}};
  function bindMenu(){const dd=document.getElementById('uDrop'),ub=document.getElementById('uBtn');if(!dd)return;
    ub.onclick=e=>{e.stopPropagation();dd.hidden=!dd.hidden;ub.setAttribute('aria-expanded',String(!dd.hidden));if(!dd.hidden)dd.querySelector('button').focus();};
    dd.onkeydown=e=>{if(e.key==='Escape'){shut();ub.focus();}};
    dd.querySelectorAll('button').forEach(b=>b.addEventListener('click',shut));}
  document.addEventListener('click',e=>{if(!(e.target.closest&&e.target.closest('.umenu')))shut();});

  const previewBtn=()=>PREVIEW?'':`<button class="ib" id="mobPrev" title="จำลองการแสดงผลบนมือถือ" aria-label="จำลองการแสดงผลบนมือถือ">${ico('phone')}</button>`;
  // open this page inside a 390 x 844 phone frame: same sign-in, live data
  function mobilePreview(){if(document.getElementById('mprev'))return;
    const d=document.createElement('div');d.id='mprev';d.className='mprev';
    d.style.setProperty('--s',Math.min(1,(innerHeight-150)/844).toFixed(3));
    d.innerHTML=`<div class="mpbox" role="dialog" aria-modal="true" aria-label="จำลองการแสดงผลบนมือถือ"><div class="mphd"><b>มุมมองมือถือ</b><span>390 × 844 px</span><button class="ib" data-x aria-label="ปิด">${ico('x')}</button></div>
      <div class="phone"><iframe src="${esc(location.pathname+'?preview=1'+location.hash)}" title="ตัวอย่างหน้าเว็บบนมือถือ"></iframe></div></div>`;
    document.body.appendChild(d);
    const btn=document.getElementById('mobPrev'),k=e=>{if(e.key==='Escape')close();},
      close=()=>{d.remove();document.removeEventListener('keydown',k);if(btn)btn.focus();};
    document.addEventListener('keydown',k);d.onclick=e=>{if(e.target===d||e.target.closest('[data-x]'))close();};
    d.querySelector('[data-x]').focus();}

  return {PREVIEW,initials,userMenu,bindMenu,previewBtn,mobilePreview};
})();
// phones: no pinch zoom; iOS Safari ignores user-scalable=no, so cancel its gesture events too
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
