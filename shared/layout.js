/* Layout mode for admins, used by CMMS (machine-dashboard/) and Job Request (design/) (user requests 2026-12-11/12).
   An admin clicks any part of a page and, like in Figma, drags it to move it (inside a row or grid it swaps places
   with its neighbours, elsewhere it moves freely), drags the orange handles to set its width / height, nudges it with
   the arrow keys, or sets font size, spacing, alignment, wrapping, its wording (fixed labels only) or hides it in the panel. Each change is one CSS rule
   {sel,lab,p} (selector built from the element's classes and position) kept in store/md__layout (CMMS) or
   store/ds__x__layout (Job Request); firestore.rules: anyone reads it, only admins write it. Every visitor's page
   applies the saved rules. Needs the app globals ME, has(), curView, route(), toast() and the shared ico().
   shortcut: rules follow the page's markup, so a page that is later restructured may need re-adjusting
   (the panel lists every rule with a delete button). */
(function(){
  const DS=/\/design\//.test(location.pathname),DOC=DS?'ds__x__layout':'md__layout',APP=DS?'dsx':'md',KEY='layout-'+APP;
  const $=s=>document.querySelector(s),SKIP=/^(on|open|show|active|sel|flash|lay-.*)$/;
  const NUM=[['font-size','ขนาดตัวอักษร','fontSize'],['width','ความกว้าง','width'],['min-height','ความสูง','height'],['padding-block','ช่องว่างใน บน/ล่าง','paddingTop'],
    ['padding-inline','ช่องว่างใน ซ้าย/ขวา','paddingLeft'],['margin-top','ระยะห่างด้านบน','marginTop'],['margin-bottom','ระยะห่างด้านล่าง','marginBottom']];
  let saved=[],draft=null,cur=null,pick=true,hov=null,showList=false,drag=null,skipClick=false;
  try{saved=JSON.parse(localStorage.getItem(KEY)||'[]');}catch(_){}
  const on=()=>document.documentElement.classList.contains('lay-on');
  const rules=()=>draft||saved;
  const clean=v=>String(v).replace(/[;{}<>]/g,'');
  const style=id=>{let s=document.getElementById(id);if(!s){s=document.createElement('style');s.id=id;document.head.appendChild(s);}return s;};
  function paint(){
    style('layCss').textContent=rules().map(r=>r.sel+'{'+Object.entries(r.p).map(([k,v])=>k+':'+clean(v)+'!important').join(';')+'}').join('\n');
    style('laySel').textContent=on()&&cur?sel()+'{outline:2px solid #f08c00!important;outline-offset:-2px}':'';
    grips();texts();
  }
  /* wording: a rule's txt {from,to} replaces the element's own text when it reads exactly `from`, so fixed labels
     (titles, buttons, column headers) change but job data never does; done = text nodes changed, with their original */
  const own=el=>{const n=el?[...el.childNodes].filter(x=>x.nodeType===3&&x.data.trim()):[];return n.length===1?n[0]:null;};
  const done=new Map();
  function texts(){
    const want=new Map();
    rules().forEach(r=>{if(!r.txt)return;let els=[];try{els=document.querySelectorAll(r.sel);}catch(_){}
      els.forEach(el=>{const n=own(el);if(!n)return;const o=done.has(n)?done.get(n):n.data;if(o.trim()===r.txt.from)want.set(n,o.replace(r.txt.from,r.txt.to));});});
    done.forEach((o,n)=>{if(!want.has(n)){if(n.data!==o)n.data=o;done.delete(n);}});
    want.forEach((v,n)=>{if(!done.has(n))done.set(n,n.data);if(n.data!==v)n.data=v;});
  }
  // pages redraw parts of themselves (filters, live data): put the wording back after each change
  let tq=0;new MutationObserver(()=>{if(!tq&&rules().some(r=>r.txt))tq=requestAnimationFrame(()=>{tq=0;texts();});})
    .observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  // saved rules for everyone (the doc is readable without signing in, so the public CMMS form gets them too)
  if(window.FB&&!FB.offline)FB.db.collection('store').doc(DOC).onSnapshot(d=>{saved=(d.exists&&d.data().rules)||[];
    try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(_){}if(!draft)paint();},()=>{});

  /* selector of an element: its tag + classes, then every ancestor with an id or class up to #main or a dialog.
     one = this element only (:nth-child where it has look-alike siblings; for a table cell = this column),
     all = every element that looks the same (for a table cell = every cell of the table) */
  const kind=el=>el.tagName+[...el.classList].filter(c=>!SKIP.test(c)).sort().join('.');
  function part(el,nth){
    if(el.id&&!/\d{2,}/.test(el.id))return '#'+CSS.escape(el.id);
    let s=el.tagName.toLowerCase()+[...el.classList].filter(c=>!SKIP.test(c)).map(c=>'.'+CSS.escape(c)).join('');
    const p=el.parentElement;
    if(nth&&p&&[...p.children].filter(c=>kind(c)===kind(el)).length>1)s+=':nth-child('+([...p.children].indexOf(el)+1)+')';
    return s;
  }
  function path(el,one){
    const out=[];
    if(/^T[DH]$/.test(el.tagName)){out.push(one?'tr>:nth-child('+(el.cellIndex+1)+')':':is(th,td)');el=el.closest('table');}
    for(let first=!out.length;el&&el!==document.body;el=el.parentElement,first=false){
      if(el.id==='main'){out.push('#main');break;}
      if(el.classList.contains('dlg')||el.id==='modal'){out.push(el.id==='modal'?'#modal':'.dlg');break;}
      if(/^(TBODY|THEAD|TFOOT|TR)$/.test(el.tagName))continue;
      if(first||el.id||el.tagName==='TABLE'||[...el.classList].some(c=>!SKIP.test(c))){const p=part(el,one);out.push(p);if(p[0]==='#')break;}
    }
    return out.reverse().join(' ');
  }
  const pre=page=>page?'html[data-lv="'+cur.view+'"] ':'';
  const sel=()=>pre(cur.page)+cur.path[cur.one?1:0];
  const rule=()=>rules().find(r=>r.sel===sel());
  const pageName=v=>{const a=$('#nav a[data-v="'+v+'"]');return a?a.textContent.trim():v;};
  function what(el){
    if(/^T[DH]$/.test(el.tagName)){const t=el.closest('table'),h=t&&t.querySelector('tr>:nth-child('+(el.cellIndex+1)+')');
      return 'คอลัมน์ "'+((h&&h.textContent.trim())||(el.cellIndex+1)).toString().slice(0,30)+'"';}
    const t=(el.textContent||'').trim().replace(/\s+/g,' ');return (t?'"'+t.slice(0,30)+(t.length>30?'…':'')+'"':'<'+el.tagName.toLowerCase()+'>');
  }
  function select(el){
    const cs=getComputedStyle(el),inMain=!!el.closest('#main');
    cur={el,cell:/^T[DH]$/.test(el.tagName),what:what(el),view:curView,page:inMain,one:true,path:[path(el,false),path(el,true)],
      ph:Object.fromEntries(NUM.map(([k,,c])=>[k,Math.round(parseFloat(cs[c]))||0]))};
    const n=own(el);cur.from=n?(done.has(n)?done.get(n):n.data).trim():null;
    // an element that already has a rule: open that rule
    for(const page of [inMain,!inMain])for(const one of [true,false]){Object.assign(cur,{page,one});if(rule())return panel();}
    Object.assign(cur,{page:inMain,one:true});panel();
  }

  // set one property of the rule for selector s (lab = how the rule is listed); '' removes it
  function put(s,lab,k,v){
    draft=draft||JSON.parse(JSON.stringify(saved));
    let r=draft.find(x=>x.sel===s);if(!r){r={sel:s,lab,p:{}};draft.push(r);}
    if(v===''||v==null)delete r.p[k];else r.p[k]=v;
    if(!Object.keys(r.p).length&&!r.txt)draft.splice(draft.indexOf(r),1);
  }
  function setText(v){
    draft=draft||JSON.parse(JSON.stringify(saved));
    let r=draft.find(x=>x.sel===sel());if(!r){r={sel:sel(),lab:curLab(),p:{}};draft.push(r);}
    if(!v.trim()||v.trim()===cur.from)delete r.txt;else r.txt={from:cur.from,to:v.trim()};
    if(!Object.keys(r.p).length&&!r.txt)draft.splice(draft.indexOf(r),1);
    paint();foot();const rb=$('#layP [data-a="reset"]');if(rb)rb.disabled=!rule();
  }
  const curLab=()=>(cur.page?pageName(cur.view):'ทุกหน้า')+' · '+cur.what+(cur.one?'':' (ทุกตัวที่เหมือนกัน)');
  function edit(k,v){
    put(sel(),curLab(),k,v);
    if(cur.cell&&k==='width')put(sel(),curLab(),'min-width',v);    // a cell's width is only a wish without it
    if(cur.cell&&k==='min-height')put(sel(),curLab(),'height',v);   // cells ignore min-height
    paint();foot();const rb=$('#layP [data-a="reset"]');if(rb)rb.disabled=!rule();
  }
  const shift=()=>{const r=rule(),m=r&&String(r.p.translate||'').match(/(-?[\d.]+)px (-?[\d.]+)px/);return m?[+m[1],+m[2]]:[0,0];};
  function moveTo(x,y){x=Math.round(x);y=Math.round(y);edit('translate',x||y?x+'px '+y+'px':'');
    const ix=$('#layP input[data-k="tx"]'),iy=$('#layP input[data-k="ty"]');if(ix)ix.value=x||'';if(iy)iy.value=y||'';}

  /* Figma-like handles: drag the right edge for the width, the bottom edge for the height */
  const target=()=>cur&&(cur.el.isConnected?cur.el:(()=>{try{return document.querySelector(sel());}catch(_){return null;}})());
  const zoomOf=el=>{const w=el.offsetWidth;return w?el.getBoundingClientRect().width/w:1;};   // CMMS pages can be zoomed (fitZoom)
  function grips(){
    const t=on()&&!drag&&target();
    [['layH','width','ew'],['layV','min-height','ns']].forEach(([id,k,c])=>{
      let g=document.getElementById(id);
      if(!t){if(g)g.hidden=true;return;}
      if(!g){g=document.createElement('div');g.id=id;g.className='lay-g';g.title=k==='width'?'ลากเพื่อปรับความกว้าง':'ลากเพื่อปรับความสูง';document.body.appendChild(g);
        g.onpointerdown=e=>{e.preventDefault();const t=target();if(!t)return;const z=zoomOf(t),r=t.getBoundingClientRect(),a0=k==='width'?e.clientX:e.clientY,s0=(k==='width'?r.width:r.height)/z;
          g.setPointerCapture(e.pointerId);
          g.onpointermove=m=>{const v=Math.max(10,Math.round(s0+((k==='width'?m.clientX:m.clientY)-a0)/z));edit(k,v+'px');g.dataset.w=v+' px';
            const i=$('#layP input[data-k="'+k+'"]');if(i)i.value=v;};
          g.onpointerup=()=>{g.onpointermove=g.onpointerup=null;delete g.dataset.w;};};}
      const r=t.getBoundingClientRect();g.hidden=false;
      Object.assign(g.style,k==='width'?{left:(r.right-5)+'px',top:r.top+'px',width:'10px',height:Math.max(16,r.height)+'px'}
        :{left:r.left+'px',top:(r.bottom-5)+'px',width:Math.max(16,r.width)+'px',height:'10px'});
    });
  }
  addEventListener('scroll',()=>grips(),true);addEventListener('resize',()=>grips());

  /* drag the chosen element: inside a flex/grid row it swaps places with its neighbours (CSS order, the page still
     reflows), anywhere else it moves freely (CSS translate, the space it left stays) */
  const shown=p=>[...p.children].filter(c=>c.getClientRects().length&&!/^(SCRIPT|STYLE)$/.test(c.tagName));
  function dragStart(e){
    const el=cur&&cur.el;if(!el||!el.isConnected||!el.contains(e.target))return;
    const p=el.parentElement,d=p&&getComputedStyle(p).display,sibs=p?shown(p):[];
    drag={x0:e.clientX,y0:e.clientY,moved:false,z:zoomOf(el),base:shift(),
      order:/flex|grid/.test(d)&&sibs.length>1&&!cur.cell?sibs:null};
  }
  function dragMove(e){
    if(!drag)return;const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    if(!drag.moved){drag.moved=true;grips();}
    if(!drag.order)return moveTo(drag.base[0]+dx/drag.z,drag.base[1]+dy/drag.z);
    const over=drag.order.find(s=>s!==cur.el&&(r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)(s.getBoundingClientRect()));
    let m=document.getElementById('layD');if(!m){m=document.createElement('div');m.id='layD';document.body.appendChild(m);}
    drag.over=over;m.hidden=!over;if(!over)return;
    const r=over.getBoundingClientRect(),row=getComputedStyle(cur.el.parentElement).flexDirection!=='column'&&r.width<cur.el.parentElement.getBoundingClientRect().width*.9;
    drag.before=row?e.clientX<r.left+r.width/2:e.clientY<r.top+r.height/2;
    Object.assign(m.style,row?{left:((drag.before?r.left:r.right)-2)+'px',top:r.top+'px',width:'4px',height:r.height+'px'}
      :{left:r.left+'px',top:((drag.before?r.top:r.bottom)-2)+'px',width:r.width+'px',height:'4px'});
  }
  function dragEnd(){
    if(!drag)return;const d=drag;drag=null;const m=document.getElementById('layD');if(m)m.hidden=true;
    if(!d.moved)return grips();
    skipClick=true;setTimeout(()=>skipClick=false,0);
    if(d.order&&d.over){
      // visual order now (CSS order, then markup), then move the chosen one next to the one it was dropped on
      const ord=s=>+getComputedStyle(s).order||0,list=d.order.slice().sort((a,b)=>ord(a)-ord(b)||d.order.indexOf(a)-d.order.indexOf(b)).filter(s=>s!==cur.el);
      list.splice(list.indexOf(d.over)+(d.before?0:1),0,cur.el);
      list.forEach((s,i)=>put(pre(cur.page)+path(s,true),(cur.page?pageName(cur.view):'ทุกหน้า')+' · ลำดับ '+what(s),'order',String(i+1)));
      paint();panel();
    }
    grips();
  }

  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const seg=(k,opts,v)=>'<span class="lay-seg">'+opts.map(([val,t])=>`<button type="button" data-${k}="${val}" class="${String(v)===val?'on':''}">${t}</button>`).join('')+'</span>';
  function panel(){
    let p=$('#layP');if(!p){p=document.createElement('div');p.id='layP';document.body.appendChild(p);p.onclick=click;p.oninput=input;
      // drag the panel by its title when it covers what is being adjusted
      p.onpointerdown=e=>{if(!e.target.closest('.lay-hd')||e.target.closest('button'))return;const r=p.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
        const mv=m=>{p.style.left=Math.max(0,Math.min(innerWidth-r.width,m.clientX-dx))+'px';p.style.top=Math.max(0,Math.min(innerHeight-40,m.clientY-dy))+'px';p.style.right=p.style.bottom='auto';};
        const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);};addEventListener('pointermove',mv);addEventListener('pointerup',up);};}
    const r=cur&&rule(),v=k=>r&&r.p[k]!=null?r.p[k]:'',[tx,ty]=cur?shift():[0,0];
    let n=0;if(cur)try{n=document.querySelectorAll(sel()).length;}catch(_){}
    p.innerHTML=`<div class="lay-hd"><b>จัด Layout</b><button type="button" class="lay-x" data-a="close" title="ปิด" aria-label="ปิด">${ico('x')}</button></div>
      <label class="lay-pick"><input type="checkbox" data-a="pick" ${pick?'checked':''}> คลิกเลือกจุดบนหน้า <small>(ปิดไว้เพื่อใช้หน้าเว็บตามปกติ เช่น เปิดหน้าต่างงาน)</small></label>
      ${!cur?'<p class="lay-hint">คลิกส่วนใดของหน้าก็ได้ แล้วแก้ข้อความ ลากเพื่อย้าย (ในแถวหรือกริดจะสลับที่กับตัวข้าง ๆ) ลากจุดสีส้มที่ขอบขวา/ล่างเพื่อปรับขนาด ปุ่มลูกศรเลื่อนทีละ 1px (Shift = 10px) หรือปรับค่าที่นี่ กด "บันทึกให้ทุกคน" เมื่อพอใจ</p>':`
      <div class="lay-cur"><b>${esc(cur.what)}</b>${cur.el.isConnected&&cur.el.parentElement&&!/^(MAIN|BODY)$/.test(cur.el.parentElement.tagName)?'<button type="button" class="btn sm" data-a="up">เลือกตัวที่ครอบ</button>':''}</div>
      <div class="lay-row">${seg('one',cur.cell?[['true','คอลัมน์นี้'],['false','ทุกช่องในตาราง']]:[['true','ตัวนี้'],['false','ทุกตัวที่เหมือนกัน']],cur.one)}
        ${seg('page',[['true','หน้านี้'],['false','ทุกหน้า']],cur.page)}</div>
      <p class="lay-n">มีผลกับ ${n} จุดในหน้านี้ · ลากเพื่อย้าย</p>
      ${cur.from?`<label class="lay-txt">ข้อความ<input type="text" data-k="txt" value="${esc(r&&r.txt?r.txt.to:cur.from)}" maxlength="200"></label>`:''}
      <div class="lay-grid">${NUM.map(([k,t])=>`<label>${t}<span><input type="number" min="0" step="1" data-k="${k}" value="${parseFloat(v(k))||''}" placeholder="${cur.ph[k]}">px</span></label>`).join('')}
        <label>เลื่อน ซ้าย/ขวา<span><input type="number" step="1" data-k="tx" value="${tx||''}" placeholder="0">px</span></label>
        <label>เลื่อน ขึ้น/ลง<span><input type="number" step="1" data-k="ty" value="${ty||''}" placeholder="0">px</span></label>
        <label>จัดข้อความ<select data-k="text-align">${[['','ค่าเดิม'],['left','ซ้าย'],['center','กลาง'],['right','ขวา']].map(([a,t])=>`<option value="${a}" ${v('text-align')===a?'selected':''}>${t}</option>`).join('')}</select></label>
        <label>การตัดบรรทัด<select data-k="white-space">${[['','ค่าเดิม'],['nowrap','บรรทัดเดียว'],['normal','ตัดบรรทัดได้']].map(([a,t])=>`<option value="${a}" ${v('white-space')===a?'selected':''}>${t}</option>`).join('')}</select></label></div>
      <label class="lay-pick"><input type="checkbox" data-k="display" ${v('display')==='none'?'checked':''}> ซ่อนจุดนี้</label>
      <button type="button" class="btn sm" data-a="reset" ${r?'':'disabled'}>คืนค่าเดิมของจุดนี้</button>`}
      <div class="lay-ft"></div>`;
    foot();paint();
  }
  function foot(){
    const f=$('#layP .lay-ft');if(!f)return;const L=rules();
    const desc=([k,v])=>k==='display'?'ซ่อน':k==='order'?'ลำดับที่ '+v:k==='translate'?'เลื่อน '+v:k+' '+v;
    f.innerHTML=`<button type="button" class="lay-ln" data-a="list">ปรับไว้ ${L.length} จุด ${showList?'▴':'▾'}</button>
      ${showList?'<ul class="lay-list">'+L.map((r,i)=>`<li><span>${esc(r.lab||r.sel)}<small>${esc([...(r.txt?['ข้อความ "'+r.txt.to+'"']:[]),...Object.entries(r.p).filter(([k])=>!(k==='min-width'||k==='height')).map(desc)].join(', '))}</small></span><button type="button" class="lay-x" data-del="${i}" title="ลบ" aria-label="ลบ">${ico('x')}</button></li>`).join('')+'</ul>':''}
      <div class="lay-btns">${draft?'<button type="button" class="btn sm" data-a="undo">ยกเลิกที่ยังไม่บันทึก</button>':''}<button type="button" class="btn pri sm" data-a="save" ${draft?'':'disabled'}>บันทึกให้ทุกคน</button></div>`;
  }
  function input(e){const k=e.target.dataset.k;if(!k)return;
    if(k==='txt')return setText(e.target.value);
    if(k==='tx'||k==='ty'){const [x,y]=shift(),n=+e.target.value||0;return moveTo(k==='tx'?n:x,k==='ty'?n:y);}
    if(k==='display')edit(k,e.target.checked?'none':'');else edit(k,e.target.type==='number'&&e.target.value!==''?e.target.value+'px':e.target.value);}
  async function click(e){
    const b=e.target.closest('button,input');if(!b)return;const a=b.dataset.a;
    if(b.dataset.one){cur.one=b.dataset.one==='true';panel();}
    else if(b.dataset.page){cur.page=b.dataset.page==='true';panel();}
    else if(b.dataset.del){draft=draft||JSON.parse(JSON.stringify(saved));draft.splice(+b.dataset.del,1);paint();cur?panel():foot();}
    else if(a==='pick'){pick=b.checked;if(!pick&&hov){hov.classList.remove('lay-hov');hov=null;}}
    else if(a==='up')select(cur.el.parentElement);
    else if(a==='reset'){const r=rule();draft=draft||JSON.parse(JSON.stringify(saved));draft=draft.filter(x=>x.sel!==r.sel);panel();}
    else if(a==='list'){showList=!showList;foot();}
    else if(a==='undo'){draft=null;panel();}
    else if(a==='close')close();
    else if(a==='save'){b.disabled=true;
      try{await FB.db.collection('store').doc(DOC).set({app:APP,key:'layout',rules:draft,at:new Date().toISOString(),by:FB.codeOf(FB.auth.currentUser)||''});
        saved=draft;draft=null;try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(_){}panel();toast('บันทึก Layout แล้ว ทุกคนจะเห็นแบบนี้');}
      catch(err){b.disabled=false;toast(/permission/.test(err.code||'')?'บันทึกไม่ได้: เฉพาะ Admin เท่านั้น':'บันทึกไม่ได้: '+(err.message||err));}}
  }
  function close(){
    if(draft&&!confirm('ยังไม่ได้บันทึกการปรับ Layout ทิ้งการแก้ไขหรือไม่?'))return;
    draft=null;cur=null;showList=false;document.documentElement.classList.remove('lay-on');
    if(hov)hov.classList.remove('lay-hov');hov=null;const p=$('#layP');if(p)p.remove();paint();
  }
  function open(){if(on())return close();document.documentElement.classList.add('lay-on');pick=true;panel();}

  // picking: in layout mode a press selects or drags instead of acting; the side menu still changes page
  const free=t=>!t.closest||t.closest('#layP,.lay-g,#layD,#layBtn,#nav a')||t===document.body||t===document.documentElement;
  document.addEventListener('mouseover',e=>{if(!on()||!pick||drag)return;if(hov)hov.classList.remove('lay-hov');
    hov=free(e.target)?null:e.target;if(hov)hov.classList.add('lay-hov');},true);
  ['pointerdown','mousedown','pointerup','mouseup','click','dblclick'].forEach(t=>document.addEventListener(t,e=>{
    if(!on()||!pick||free(e.target))return;e.preventDefault();e.stopImmediatePropagation();
    if(t==='pointerdown')dragStart(e);
    if(t==='click'&&!skipClick)select(e.target);},true));
  addEventListener('pointermove',e=>{if(drag){e.preventDefault();dragMove(e);}},true);
  addEventListener('pointerup',dragEnd,true);addEventListener('pointercancel',dragEnd,true);
  document.addEventListener('keydown',e=>{
    if(!on()||!cur||(e.target.closest&&e.target.closest('input,select,textarea')))return;
    if(e.key==='Escape'&&!e.target.closest('#layP')){cur=null;panel();return;}
    const st=e.shiftKey?10:1,mv={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
    if(mv){e.preventDefault();const [x,y]=shift();moveTo(x+mv[0],y+mv[1]);}
  });

  paint();
  document.addEventListener('DOMContentLoaded',()=>{
    const tools=$('.tools');if(tools)tools.insertAdjacentHTML('afterbegin',`<button class="ib" id="layBtn" type="button" hidden title="จัด Layout (Admin)" aria-label="จัด Layout">${ico('overview')}</button>`);
    const b=$('#layBtn');if(b)b.onclick=open;
    const mark=()=>{document.documentElement.dataset.lv=curView;const ok=!!ME&&has('admin');if(b)b.hidden=!ok;if(!ok&&on())close();if(on()&&cur&&cur.view!==curView){cur=null;panel();}};
    // wrap the app's page drawing so the page name (data-lv) and the admin-only button stay right after sign-in / out
    ['route','renderShell'].forEach(f=>{const o=window[f];if(typeof o==='function')window[f]=function(){const r=o.apply(this,arguments);mark();return r;};});
    mark();
  });
})();
