/* one official site: GitHub Pages visitors move to web.app (same page) */
if(location.hostname.endsWith('github.io'))location.replace('https://pt-job-request.web.app'+location.pathname.replace(/^\/ptdrequest/,'')+location.search+location.hash);
/* Design app on Firebase: answers the Design app's pt_* database calls (written for its Supabase) from Firestore,
   and signs in with the Machine account (Firebase Auth, employee code + PIN), so both systems share one login.
   Loaded before the Design app's own script; tools/sync-design.js makes its rpc() call DSRPC().
   Data: store/ds__x__* documents with app:'dsx' (rules: read = any active user, write = isDesignStaff()).
   Users: the Machine accounts (users collection) are the Design user list; Design-only settings a Design admin
   changes (roles, team name, grade, position) are kept per employee code in store/ds__x__acct, and those Design
   roles also decide who may save Design data and who may change accounts (firestore.rules isDesignWriter/isDesignAdmin).
   Values are kept as JSON text because Firestore cannot hold nested arrays (the order list is rows of arrays).
   shortcut: the order list is one document (Firestore max 1 MiB); split it if it ever grows past ~900 KB. */
(function(){
  // no Firebase SDK: fail every call (never fall back to the old Supabase database); the app shows its offline message
  if(FB.offline){window.DSRPC=()=>Promise.reject(new Error('Failed to fetch'));return;}
  const col=FB.db.collection('store'),APP='dsx',OWNER='20523',NCH=8;
  const M={jobs:new Map(),users:new Map(),kv:{},mu:new Map(),ov:new Map()}; // mirror as JSON text; users = Machine accounts (mu) + Design settings (ov)
  const dirty={jobs:new Set(),users:new Set(),kv:new Set()}; // changed since the app last asked
  const chunk=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return 'ds__x__jobs__'+(Math.abs(h)%NCH);};
  const P=s=>JSON.parse(s),J=o=>JSON.stringify(o);
  let ready=null,unsubs=[],explicitOut=false;

  /* Design view of a Machine account. Defaults: team = first word of the name when it is one of the Design/Tooling
     names in the lists; roles from Machine (admin, supervisor; design/tooling = registrar) plus team member for anyone of those with a team,
     so a team person who is also an admin still gets งานของฉัน and ลงวันทำงาน */
  function teamNames(){const L=M.kv.lists?P(M.kv.lists):(typeof DEF_LISTS!=='undefined'?DEF_LISTS:{});
    return [...(L.design||[]),...(L.tooling||[]),...(L.support||[])].filter(n=>n&&n!=='-'&&n!=='All');}
  function merged(code){
    const u=P(M.mu.get(code)),o=M.ov.has(code)?P(M.ov.get(code)):{},r=u.roles||[];
    const first=String(u.name||'').trim().split(/\s+/)[0].toLowerCase();
    const team=o.team!==undefined?o.team:(teamNames().find(n=>n.toLowerCase()===first)||'');
    const roles=o.roles||[...(r.includes('admin')?['admin']:[]),...(r.includes('supervisor')?['supervisor']:[]),
      ...(team&&r.some(x=>['admin','supervisor','design','tooling'].includes(x))?['member']:r.some(x=>x==='design'||x==='tooling')?['registrar']:[])];
    return {name:u.name||code,grade:o.grade??u.grade??'',position:o.position??u.position??'',team,roles:roles.length?roles:['viewer'],
      active:u.active!==false,locked:false,fails:0,mustChange:false,demo:false,lastLogin:u.lastLogin||''};
  }
  function remerge(){const users=new Map();M.mu.forEach((_,c)=>users.set(c,J(merged(c))));
    users.forEach((s,c)=>{if(M.users.get(c)!==s)dirty.users.add(c);});M.users.forEach((_,c)=>{if(!users.has(c))dirty.users.add(c);});M.users=users;}
  function listen(){
    if(ready)return ready;
    ready=new Promise((res,rej)=>{
      let got=0;const done=()=>{if(++got===2)res();},err=e=>{stop();rej(new Error(/permission/.test(e.code||'')?'ACCOUNT_DISABLED':String(e.message||e)));};
      // someone else saved: let the app pull now instead of waiting for its 12 s poll
      const nudge=snap=>{if(got>=2&&!snap.metadata.hasPendingWrites&&typeof RT!=='undefined'&&RT.token&&typeof rtPull==='function')setTimeout(rtPull,300);};
      unsubs.push(col.where('app','==',APP).onSnapshot(snap=>{
        const jobs=new Map(),kv={},ov=new Map();let lay=[];
        snap.forEach(d=>{const x=d.data();
          if(x.key==='kv')kv[x.k]=x.v;
          else if(x.key==='jobs')Object.entries(x.items||{}).forEach(([id,s])=>jobs.set(id,s));
          else if(x.key==='layout')lay=x.rules;
          else if(x.key==='acct')Object.entries(x.items||{}).forEach(([c,s])=>ov.set(c,typeof s==='string'?s:J(s)));});
        jobs.forEach((s,id)=>{if(M.jobs.get(id)!==s)dirty.jobs.add(id);});
        M.jobs.forEach((_,id)=>{if(!jobs.has(id))dirty.jobs.add(id);});
        new Set([...Object.keys(M.kv),...Object.keys(kv)]).forEach(k=>{if(M.kv[k]!==kv[k])dirty.kv.add(k);});
        M.jobs=jobs;M.kv=kv;M.ov=ov;remerge();if(window.DSLAY)DSLAY(lay);done();nudge(snap);
      },err));
      unsubs.push(FB.db.collection('users').onSnapshot(snap=>{
        const mu=new Map();snap.forEach(d=>{const x=d.data();mu.set(d.id,J({name:x.name,roles:x.roles,active:x.active,grade:x.grade,position:x.position,lastLogin:x.lastLogin}));});
        M.mu=mu;remerge();done();nudge(snap);
      },err));
    });
    return ready;
  }
  function stop(){unsubs.forEach(u=>u());unsubs=[];ready=null;Object.assign(M,{jobs:new Map(),users:new Map(),kv:{},mu:new Map(),ov:new Map()});}

  const authReady=new Promise(r=>{const u=FB.auth.onAuthStateChanged(()=>{u();r();});});
  const myCode=()=>FB.codeOf(FB.auth.currentUser);
  const profile=code=>M.users.has(code)?{...P(M.users.get(code)),code}:null;
  async function me(token){
    await authReady;const code=myCode();
    if(!code||token!=='fb:'+code)throw new Error('SESSION_EXPIRED');
    await listen();const p=profile(code);
    if(!p)throw new Error('SESSION_EXPIRED');
    if(p.active===false||p.locked)throw new Error('ACCOUNT_DISABLED');
    return p;
  }
  const fail=e=>{throw new Error(/permission/.test(e&&e.code||'')?'NO_PERMISSION':String(e&&e.message||e));};

  /* writes */
  function saveJobs(list){const by={};list.forEach(j=>{(by[chunk(j.id)]=by[chunk(j.id)]||{})[j.id]=J(j);});
    return Promise.all(Object.entries(by).map(([d,items])=>col.doc(d).set({app:APP,key:'jobs',items},{merge:true}))).catch(fail);}
  const delItem=(d,id)=>col.doc(d).update(new FB.FP('items',id),FB.FV.delete()).catch(e=>{if(!/not-found/.test(e.code||''))fail(e);});
  // only the Design settings of an existing Machine account are kept; accounts themselves are made in Machine
  const saveUser=u=>!M.mu.has(u.code)?Promise.resolve():col.doc('ds__x__acct').set({app:APP,key:'acct',
    items:{[u.code]:{roles:u.roles,team:u.team||'',grade:u.grade||'',position:u.position||''}}},{merge:true}).catch(fail);   // a plain map: firestore.rules reads the roles
  const saveKv=kv=>Promise.all(Object.entries(kv).map(([k,v])=>col.doc('ds__x__kv__'+k).set({app:APP,key:'kv',k,v:J(v??null)}))).catch(fail);

  function snapshot(){
    dirty.jobs.clear();dirty.users.clear();dirty.kv.clear();
    const kv={};Object.entries(M.kv).forEach(([k,s])=>kv[k]=P(s));
    return {now:new Date().toISOString(),jobs:[...M.jobs.values()].map(P),kv,users:[...M.users].map(([c,s])=>({...P(s),code:c}))};
  }
  function changes(){
    const d={now:new Date().toISOString(),jobs:[],kv:{},users:[]};
    dirty.jobs.forEach(id=>{if(M.jobs.has(id))d.jobs.push(P(M.jobs.get(id)));else d.kv['deleted:'+id]=true;});
    dirty.users.forEach(c=>{if(M.users.has(c))d.users.push({...P(M.users.get(c)),code:c});else d.kv['deletedUser:'+c]=true;});
    dirty.kv.forEach(k=>{if(k in M.kv)d.kv[k]=P(M.kv[k]);});
    dirty.jobs.clear();dirty.users.clear();dirty.kv.clear();return d;
  }
  const logLogin=(code,ok,why)=>FB.db.collection('loginLog').add({at:new Date().toISOString(),code:String(code).slice(0,12),ok,why}).catch(()=>{});

  /* sign in with the Machine account; the Design app keeps the PIN it collected in lgPin until this call returns */
  async function login(code){
    const pin=typeof lgPin==='string'?lgPin:'';
    let L=null;try{const d=await FB.db.collection('logins').doc(code).get();L=d.exists?d.data():null;}catch(e){return {error:FB.msg(e)};}
    if(!L)return {error:'ไม่พบรหัสพนักงานนี้ในระบบ (ใช้บัญชีเดียวกับระบบ Machine)'};
    if(!L.active)return {error:'บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแลระบบ'};
    if(L.locked)return {error:'บัญชีถูกล็อกเพราะกรอก PIN ผิดหลายครั้ง ติดต่อผู้ดูแลระบบเพื่อปลดล็อก'};
    try{await FB.auth.signInWithEmailAndPassword(L.email,pin);}
    catch(e){
      if(!/wrong-password|invalid-credential|invalid-login-credentials|user-not-found/.test(e.code||''))return {error:FB.msg(e)};
      let mf=5;try{const c=await FB.db.collection('config').doc('app').get();mf=(c.exists&&c.data().maxFail)||5;}catch(_){}
      const f=(L.fails||0)+1,lock=code!==OWNER&&f>=mf;
      FB.db.collection('logins').doc(code).update(lock?{fails:f,locked:true}:{fails:f}).catch(()=>{});logLogin(code,false,'PIN ผิด (Design)');
      return {error:lock?`กรอก PIN ผิด ${mf} ครั้ง บัญชีถูกล็อกแล้ว ติดต่อผู้ดูแลระบบ`:code===OWNER?'PIN ไม่ถูกต้อง':`PIN ไม่ถูกต้อง (เหลืออีก ${mf-f} ครั้งก่อนบัญชีถูกล็อก)`};
    }
    let u=null;try{const d=await FB.db.collection('users').doc(code).get();u=d.exists?d.data():null;}catch(_){}
    if(!u||!u.active||u.uid!==FB.auth.currentUser.uid){await FB.auth.signOut();return {error:'บัญชีนี้ใช้งานไม่ได้ ติดต่อผู้ดูแลระบบ'};}
    if(L.fails)FB.db.collection('logins').doc(code).update({fails:0}).catch(()=>{});
    try{await listen();}catch(e){return {error:'บัญชีนี้ยังไม่มีสิทธิ์ดูข้อมูล ติดต่อผู้ดูแลระบบ'};}
    const p=profile(code);if(!p)return {error:'บัญชีนี้ใช้งานไม่ได้ ติดต่อผู้ดูแลระบบ'};
    explicitOut=false;try{sessionStorage.removeItem('ds-out');}catch(_){}
    logLogin(code,true,'เข้าสู่ระบบ Design');
    return {token:'fb:'+code,user:{...p,mustChange:false}};
  }

  async function claimTooling(a){
    await me(a.p_token);const ref=col.doc(chunk(a.p_id));
    try{return await FB.db.runTransaction(async t=>{
      const d=await t.get(ref),s=d.exists&&(d.data().items||{})[a.p_id];if(!s)return {error:'ไม่พบงานนี้'};
      const j=P(s);if(j.tooling!==a.p_open)return {error:'งานนี้มีคนรับไปแล้ว ('+(j.tooling||'–')+')'};
      Object.assign(j,{tooling:a.p_name,toolClaimedAt:a.p_log.at,toolClaimedBy:myCode(),log:[...(j.log||[]),a.p_log]});
      t.set(ref,{items:{[a.p_id]:J(j)}},{merge:true});return {ok:true};});}
    catch(e){fail(e);}
  }

  const H={
    pt_login:a=>login(a.p_code),
    pt_logout:async()=>{stop();try{sessionStorage.setItem('ds-out','1');}catch(_){}
      if(explicitOut)await FB.auth.signOut();   // the logout button signs out of Machine too; an idle logout only leaves Design
      explicitOut=false;},
    pt_set_pin:async()=>({error:'เปลี่ยน PIN ได้ที่ระบบ Machine (ใช้บัญชีเดียวกัน)'}),
    pt_load:async a=>{const m=await me(a.p_token);return {...snapshot(),me:m,loginLog:[]};},
    pt_changes:async a=>{await me(a.p_token);return changes();},
    pt_save_jobs:async a=>{await me(a.p_token);await saveJobs(a.p_jobs);return {ok:true};},
    pt_delete_job:async a=>{await me(a.p_token);await delItem(chunk(a.p_id),a.p_id);return {ok:true};},
    pt_set_kv:async a=>{await me(a.p_token);await saveKv(a.p_kv);return {ok:true};},
    pt_save_user:async a=>{await me(a.p_token);await saveUser(a.p_user);return {ok:true};},
    pt_delete_user:async a=>{await me(a.p_token);await delItem('ds__x__acct',a.p_code);return {ok:true};},   // back to the defaults
    pt_bootstrap:async a=>{await me(a.p_token);await saveJobs(a.p_jobs);await saveKv(a.p_kv||{});return {ok:true};},
    pt_claim_tooling:claimTooling,
  };
  window.DSRPC=(fn,args)=>{const h=H[fn];if(!h)return Promise.reject(new Error('unknown call '+fn));return h(args||{});};
  window.DS={saveJobs,saveKv,listen,M};   // used by migrate.html

  // the logout button (not the idle timer) also signs out of Machine; แก้ไข on the user page scrolls up to its form
  document.addEventListener('click',e=>{if(!e.target.closest)return;if(e.target.closest('#lgOut'))explicitOut=true;
    if(e.target.closest('[data-ue]'))setTimeout(()=>{const f=document.getElementById('uForm');if(f)f.scrollIntoView({behavior:'smooth',block:'start'});},80);},true);

  // already signed in on Machine: open Design without asking again; signed out elsewhere: leave Design too
  authReady.then(()=>{
    FB.auth.onAuthStateChanged(u=>{if(!u&&typeof RT!=='undefined'&&RT.token&&typeof rtErr==='function'){stop();rtErr(new Error('SESSION_EXPIRED'));}});
    const code=myCode();let out=false;try{out=sessionStorage.getItem('ds-out')==='1';}catch(_){}
    if(!code||out||typeof RT==='undefined'||RT.token||typeof rtLoad!=='function')return;
    const token='fb:'+code;
    listen().then(()=>{const p=profile(code);if(!p||!p.active||RT.token)return;
      RT.token=token;try{localStorage.setItem('pt-token',token);}catch(_){}
      return rtLoad().then(d=>{ME=d.me.code;startSession(ME);rtStart();renderShell();});
    }).catch(()=>{RT.token=null;try{localStorage.removeItem('pt-token');}catch(_){}});
  });
})();

/* Top bar like Machine's: left-menu toggle, icon pill (home, theme, bell) and an initials avatar with the account menu.
   Runs after each of the Design app's renderShell(), which rebuilds #who. */
(function(){
  const $=s=>document.querySelector(s),ROLE_TH=()=>typeof ROLES==='object'?ROLES:{};
  function setNav(hide){document.documentElement.classList.toggle('nav-off',hide);const b=$('#navTg');if(!b)return;
    const t=hide?'แสดงเมนูด้านซ้าย':'ซ่อนเมนูด้านซ้าย';b.innerHTML=ico('panel');b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',String(!hide));
    try{localStorage.setItem('ds-nav',hide?'off':'on');}catch(_){}}
  function chrome(){
    const who=$('#who'),u=typeof meUser==='function'&&meUser();if(!who||!u||$('#uBtn'))return;
    const old=$('#lgOut');if(old)old.remove();const pin=$('#myPin');if(pin)pin.remove();const chip=who.querySelector('.uchip');if(chip)chip.remove();
    const bell=$('#bell');if(bell)bell.classList.add('ib');
    who.insertAdjacentHTML('beforeend',Chrome.userMenu({name:u.name,code:u.code,roles:u.roles.map(r=>ROLE_TH()[r]||r)},[{id:'lgOut',ic:'logout',t:'ออกจากระบบ',cls:'danger'}]));
    Chrome.bindMenu();$('#lgOut').onclick=()=>logout('ออกจากระบบแล้ว');
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const h=$('#dsHome');if(h){h.innerHTML=ico('home');h.title='กลับหน้าหลัก';h.setAttribute('aria-label','กลับหน้าหลัก');}
    let v=null;try{v=localStorage.getItem('ds-nav');}catch(_){}setNav(v==='off');
    const b=$('#navTg');if(b)b.onclick=()=>setNav(!document.documentElement.classList.contains('nav-off'));
    if(typeof renderShell==='function'){const orig=renderShell;let landed=false;renderShell=function(){
      // first page after sign-in (Machine account or saved session) lands where the PIN login lands (finishLogin):
      // team people start on งานของฉัน, which opens ลงวันทำงาน once a day
      if(!landed&&typeof ME!=='undefined'&&ME){landed=true;if(!location.hash&&curView==='home'&&(has('member')||has('registrar')||has('supervisor')))curView='mine';}
      const r=orig.apply(this,arguments);chrome();return r;};}
    chrome();
    if(typeof checkinDialog==='function'){const o=checkinDialog;checkinDialog=function(){const r=o.apply(this,arguments);tidyCheckin();return r;};}
  });

  /* ลงวันทำงาน popup (user request 2026-12-11): header with an X, the how-to as a small key, rows in a scrolling body,
     the เสร็จแล้ว footer always visible; Esc or X closes like เสร็จแล้ว. Only rearranges the app's own markup. */
  function tidyCheckin(){
    const done=[...document.querySelectorAll('.dlg [data-ci-x]')].pop(),box=done&&done.closest('.box');
    if(!box||box.classList.contains('ci'))return;
    const h=box.querySelector(':scope>h3'),p=h&&h.nextElementSibling,act=done.closest('.actions');if(!h||!p||!act)return;
    box.classList.add('ci');box.removeAttribute('style');
    const hd=document.createElement('div'),bd=document.createElement('div');hd.className='ci-hd';bd.className='ci-bd';
    [...box.children].forEach(c=>{if(c!==h&&c!==p&&c!==act)bd.appendChild(c);});
    h.insertAdjacentHTML('beforeend','<button type="button" class="ci-x" title="ปิด" aria-label="ปิด">'+ico('x')+'</button>');
    if(/กด 1 ครั้ง/.test(p.textContent))p.innerHTML='ติ๊กงานที่ได้ทำในแต่ละวัน ใช้นับเวลาเทียบเป้าหมายแทนการกดเริ่ม/พัก'+
      '<span class="ci-key"><span><i class="full">✓</i>กด 1 ครั้ง = ทั้งวัน</span><span><i class="half">½</i>2 ครั้ง = ครึ่งวัน</span><span><i></i>3 ครั้ง = ลบ</span></span>';
    hd.append(h,p);box.prepend(hd,bd);box.appendChild(act);
    // stale rows: "18 วัน · 06 User Approval 2" as two lines
    bd.querySelectorAll('.cir>span.m:first-child').forEach(s=>{if(!s.nextElementSibling||!s.nextElementSibling.matches('[data-ci-open]'))return;
      const [d,...rest]=s.textContent.split(' · ');s.className='ci-st';s.innerHTML='';
      const b=document.createElement('b'),sm=document.createElement('small');b.textContent=d;sm.textContent=rest.join(' · ');s.append(b,sm);});
    const close=()=>done.click(),key=e=>{if(e.key==='Escape'&&document.body.contains(box)){e.preventDefault();close();}};
    h.querySelector('.ci-x').onclick=close;document.addEventListener('keydown',key);
    done.addEventListener('click',()=>document.removeEventListener('keydown',key));
  }
})();

/* Layout mode (user request 2026-12-11): a Design admin clicks any part of a page and sets its font size, width,
   inner/outer spacing, alignment and wrapping, or hides it. Each change is one CSS rule (selector built from the
   element's classes and position) kept in store/ds__x__layout (firestore.rules: only isDesignAdmin writes) and
   applied for everyone. shortcut: rules follow the page's markup, so a page the colleague restructures may need
   re-adjusting (the panel lists every rule with a delete button). */
(function(){
  const $=s=>document.querySelector(s),KEY='ds-layout',SKIP=/^(on|open|show|active|sel|flash|lay-.*)$/;
  const NUM=[['font-size','ขนาดตัวอักษร','fontSize'],['width','ความกว้าง','width'],['padding-block','ช่องว่างใน บน/ล่าง','paddingTop'],
    ['padding-inline','ช่องว่างใน ซ้าย/ขวา','paddingLeft'],['margin-top','ระยะห่างด้านบน','marginTop'],['margin-bottom','ระยะห่างด้านล่าง','marginBottom']];
  let saved=[],draft=null,cur=null,pick=true,hov=null,showList=false;
  try{saved=JSON.parse(localStorage.getItem(KEY)||'[]');}catch(_){}
  const on=()=>document.documentElement.classList.contains('lay-on');
  const rules=()=>draft||saved;
  const clean=v=>String(v).replace(/[;{}<>]/g,'');
  function paint(){
    let st=$('#layCss');if(!st){st=document.createElement('style');st.id='layCss';document.head.appendChild(st);}
    st.textContent=rules().map(r=>r.sel+'{'+Object.entries(r.p).map(([k,v])=>k+':'+clean(v)+'!important').join(';')+'}').join('\n');
    let h=$('#laySel');if(!h){h=document.createElement('style');h.id='laySel';document.head.appendChild(h);}
    h.textContent=on()&&cur?sel()+'{outline:2px solid #f08c00!important;outline-offset:-2px}':'';
    grip();
  }
  /* Figma-like: drag the handle on the right edge of the chosen element to set its width */
  const target=()=>cur&&(cur.el.isConnected?cur.el:(()=>{try{return document.querySelector(sel());}catch(_){return null;}})());
  function grip(){
    let g=$('#layH');const t=on()&&target();
    if(!t){if(g)g.hidden=true;return;}
    if(!g){g=document.createElement('div');g.id='layH';g.title='ลากเพื่อปรับความกว้าง';document.body.appendChild(g);
      g.onpointerdown=e=>{e.preventDefault();const t=target();if(!t)return;const x0=e.clientX,w0=t.getBoundingClientRect().width;g.setPointerCapture(e.pointerId);
        g.onpointermove=m=>{const w=Math.max(20,Math.round(w0+m.clientX-x0));edit('width',w+'px');g.dataset.w=w+' px';
          const i=$('#layP input[data-k="width"]');if(i)i.value=w;};
        g.onpointerup=()=>{g.onpointermove=g.onpointerup=null;delete g.dataset.w;const rb=$('#layP [data-a="reset"]');if(rb)rb.disabled=!rule();};};}
    const r=t.getBoundingClientRect();g.hidden=false;
    Object.assign(g.style,{left:(r.right-5)+'px',top:r.top+'px',height:Math.max(16,r.height)+'px'});
  }
  addEventListener('scroll',()=>grip(),true);addEventListener('resize',()=>grip());
  // called by the Firestore listener above with the saved rules
  window.DSLAY=list=>{saved=list||[];try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(_){}if(!draft)paint();};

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
      if(el.classList.contains('dlg')){out.push('.dlg');break;}
      if(/^(TBODY|THEAD|TFOOT|TR)$/.test(el.tagName))continue;
      if(first||el.id||el.tagName==='TABLE'||[...el.classList].some(c=>!SKIP.test(c))){const p=part(el,one);out.push(p);if(p[0]==='#')break;}
    }
    return out.reverse().join(' ');
  }
  const sel=()=>(cur.page?'html[data-lv="'+cur.view+'"] ':'')+cur.path[cur.one?1:0];
  const rule=()=>rules().find(r=>r.sel===sel());
  const pageName=v=>{const a=$('nav a[data-v="'+v+'"]');return a?a.textContent.trim():v;};
  function what(el){
    if(/^T[DH]$/.test(el.tagName)){const t=el.closest('table'),h=t&&t.querySelector('tr>:nth-child('+(el.cellIndex+1)+')');
      return 'คอลัมน์ "'+((h&&h.textContent.trim())||(el.cellIndex+1)).toString().slice(0,30)+'"';}
    const t=(el.textContent||'').trim().replace(/\s+/g,' ');return (t?'"'+t.slice(0,30)+(t.length>30?'…':'')+'"':'<'+el.tagName.toLowerCase()+'>');
  }
  function select(el){
    const cs=getComputedStyle(el),inMain=!!el.closest('#main');
    cur={el,cell:/^T[DH]$/.test(el.tagName),what:what(el),view:curView,page:inMain,one:true,path:[path(el,false),path(el,true)],
      ph:Object.fromEntries(NUM.map(([k,,c])=>[k,Math.round(parseFloat(cs[c]))||0]))};
    // an element that already has a rule: open that rule
    for(const page of [inMain,!inMain])for(const one of [true,false]){Object.assign(cur,{page,one});if(rule())return panel();}
    Object.assign(cur,{page:inMain,one:true});panel();
  }

  function edit(k,v){
    draft=draft||JSON.parse(JSON.stringify(saved));
    let r=rule();if(!r){r={sel:sel(),lab:(cur.page?pageName(cur.view):'ทุกหน้า')+' · '+cur.what+(cur.one?'':' (ทุกตัวที่เหมือนกัน)'),p:{}};draft.push(r);}
    if(v===''||v==null)delete r.p[k];else r.p[k]=v;
    if(k==='width'&&cur.cell){if(v)r.p['min-width']=v;else delete r.p['min-width'];}   // a cell's width is only a wish without it
    if(!Object.keys(r.p).length)draft.splice(draft.indexOf(r),1);
    paint();foot();
  }
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const seg=(k,opts,v)=>'<span class="lay-seg">'+opts.map(([val,t])=>`<button type="button" data-${k}="${val}" class="${String(v)===val?'on':''}">${t}</button>`).join('')+'</span>';
  function panel(){
    let p=$('#layP');if(!p){p=document.createElement('div');p.id='layP';document.body.appendChild(p);p.onclick=click;p.oninput=input;
      // drag the panel by its title when it covers what is being adjusted
      p.onpointerdown=e=>{if(!e.target.closest('.lay-hd')||e.target.closest('button'))return;const r=p.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
        const mv=m=>{p.style.left=Math.max(0,Math.min(innerWidth-r.width,m.clientX-dx))+'px';p.style.top=Math.max(0,Math.min(innerHeight-40,m.clientY-dy))+'px';p.style.right=p.style.bottom='auto';};
        const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);};addEventListener('pointermove',mv);addEventListener('pointerup',up);};}
    const r=cur&&rule(),v=k=>r&&r.p[k]!=null?r.p[k]:'';
    let n=0;if(cur)try{n=document.querySelectorAll(sel()).length;}catch(_){}
    p.innerHTML=`<div class="lay-hd"><b>จัด Layout</b><button type="button" class="lay-x" data-a="close" title="ปิด" aria-label="ปิด">${ico('x')}</button></div>
      <label class="lay-pick"><input type="checkbox" data-a="pick" ${pick?'checked':''}> คลิกเลือกจุดบนหน้า <small>(ปิดไว้เพื่อใช้หน้าเว็บตามปกติ เช่น เปิดหน้าต่างงาน)</small></label>
      ${!cur?'<p class="lay-hint">คลิกส่วนใดของหน้าก็ได้ เช่น หัวตาราง ตัวเลข หรือการ์ด แล้วปรับค่าที่นี่ หน้าเว็บจะเปลี่ยนทันที กด "บันทึกให้ทุกคน" เมื่อพอใจ</p>':`
      <div class="lay-cur"><b>${esc(cur.what)}</b>${cur.el.isConnected&&cur.el.parentElement&&!/^(MAIN|BODY)$/.test(cur.el.parentElement.tagName)?'<button type="button" class="btn sm" data-a="up">เลือกตัวที่ครอบ</button>':''}</div>
      <div class="lay-row">${seg('one',cur.cell?[['true','คอลัมน์นี้'],['false','ทุกช่องในตาราง']]:[['true','ตัวนี้'],['false','ทุกตัวที่เหมือนกัน']],cur.one)}
        ${seg('page',[['true','หน้านี้'],['false','ทุกหน้า']],cur.page)}</div>
      <p class="lay-n">มีผลกับ ${n} จุดในหน้านี้</p>
      <div class="lay-grid">${NUM.map(([k,t])=>`<label>${t}<span><input type="number" min="0" step="1" data-k="${k}" value="${parseFloat(v(k))||''}" placeholder="${cur.ph[k]}">px</span></label>`).join('')}
        <label>จัดข้อความ<select data-k="text-align">${[['','ค่าเดิม'],['left','ซ้าย'],['center','กลาง'],['right','ขวา']].map(([a,t])=>`<option value="${a}" ${v('text-align')===a?'selected':''}>${t}</option>`).join('')}</select></label>
        <label>การตัดบรรทัด<select data-k="white-space">${[['','ค่าเดิม'],['nowrap','บรรทัดเดียว'],['normal','ตัดบรรทัดได้']].map(([a,t])=>`<option value="${a}" ${v('white-space')===a?'selected':''}>${t}</option>`).join('')}</select></label></div>
      <label class="lay-pick"><input type="checkbox" data-k="display" ${v('display')==='none'?'checked':''}> ซ่อนจุดนี้</label>
      <button type="button" class="btn sm" data-a="reset" ${r?'':'disabled'}>คืนค่าเดิมของจุดนี้</button>`}
      <div class="lay-ft"></div>`;
    foot();paint();
  }
  function foot(){
    const f=$('#layP .lay-ft');if(!f)return;const L=rules();
    f.innerHTML=`<button type="button" class="lay-ln" data-a="list">ปรับไว้ ${L.length} จุด ${showList?'▴':'▾'}</button>
      ${showList?'<ul class="lay-list">'+L.map((r,i)=>`<li><span>${esc(r.lab||r.sel)}<small>${esc(Object.entries(r.p).filter(([k])=>k!=='min-width').map(([k,v])=>k==='display'?'ซ่อน':k+' '+v).join(', '))}</small></span><button type="button" class="lay-x" data-del="${i}" title="ลบ" aria-label="ลบ">${ico('x')}</button></li>`).join('')+'</ul>':''}
      <div class="lay-btns">${draft?'<button type="button" class="btn sm" data-a="undo">ยกเลิกที่ยังไม่บันทึก</button>':''}<button type="button" class="btn pri sm" data-a="save" ${draft?'':'disabled'}>บันทึกให้ทุกคน</button></div>`;
  }
  function input(e){const k=e.target.dataset.k;if(!k)return;
    if(k==='display')edit(k,e.target.checked?'none':'');else edit(k,e.target.type==='number'&&e.target.value!==''?e.target.value+'px':e.target.value);
    const rb=$('#layP [data-a="reset"]');if(rb)rb.disabled=!rule();}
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
      try{await FB.db.collection('store').doc('ds__x__layout').set({app:'dsx',key:'layout',rules:draft,at:new Date().toISOString(),by:ME});
        saved=draft;draft=null;try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(_){}panel();toast('บันทึก Layout แล้ว ทุกคนจะเห็นแบบนี้');}
      catch(err){b.disabled=false;toast(/permission/.test(err.code||'')?'บันทึกไม่ได้: เฉพาะ Admin เท่านั้น':'บันทึกไม่ได้: '+(err.message||err));}}
  }
  function close(){
    if(draft&&!confirm('ยังไม่ได้บันทึกการปรับ Layout ทิ้งการแก้ไขหรือไม่?'))return;
    draft=null;cur=null;showList=false;document.documentElement.classList.remove('lay-on');
    if(hov)hov.classList.remove('lay-hov');hov=null;const p=$('#layP');if(p)p.remove();paint();
  }
  function open(){if(on())return close();document.documentElement.classList.add('lay-on');pick=true;panel();}

  // picking: in layout mode a click selects instead of acting; the side menu still changes page
  const free=t=>!t.closest||t.closest('#layP,#layH,#layBtn,nav#nav a')||t===document.body||t===document.documentElement;
  document.addEventListener('mouseover',e=>{if(!on()||!pick)return;if(hov)hov.classList.remove('lay-hov');
    hov=free(e.target)?null:e.target;if(hov)hov.classList.add('lay-hov');},true);
  ['pointerdown','mousedown','pointerup','mouseup','click','dblclick'].forEach(t=>document.addEventListener(t,e=>{
    if(!on()||!pick||free(e.target))return;e.preventDefault();e.stopImmediatePropagation();if(t==='click')select(e.target);},true));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&on()&&cur&&!e.target.closest('#layP')){cur=null;panel();}});

  paint();
  document.addEventListener('DOMContentLoaded',()=>{
    const tools=$('.tools');if(tools)tools.insertAdjacentHTML('afterbegin',`<button class="ib" id="layBtn" type="button" hidden title="จัด Layout (Admin)" aria-label="จัด Layout">${ico('overview')}</button>`);
    const b=$('#layBtn');if(b)b.onclick=open;
    const mark=()=>{document.documentElement.dataset.lv=curView;const ok=!!ME&&has('admin');if(b)b.hidden=!ok;if(!ok&&on())close();if(on()&&cur&&cur.view!==curView){cur=null;panel();}};
    if(typeof route==='function'){const orig=route;route=function(){const r=orig.apply(this,arguments);mark();return r;};}
    mark();
  });
})();

/* status cell like the user's other app: status (+ step count) / step name + % / thin bar; used by tools/sync-design.js patches */
function stProg(j,k){const a=Math.round((+j.ach||0)*100);return `<div class="st1">${stChip(j)}${k?`<span>${k}</span>`:''}</div><div class="st2"><span>${esc(j.subStatus||'')}</span><b>${a}%</b></div><div class="prog"><i style="width:${a}%"></i></div>`;}
