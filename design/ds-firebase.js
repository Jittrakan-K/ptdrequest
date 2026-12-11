/* Design app on Firebase: answers the Design app's pt_* database calls (written for its Supabase) from Firestore,
   and signs in with the Machine account (Firebase Auth, employee code + PIN), so both systems share one login.
   Loaded before the Design app's own script; tools/sync-design.js makes its rpc() call DSRPC().
   Data: store/ds__x__* documents with app:'dsx' (rules: read = any active user, write = isDesignStaff()).
   Values are kept as JSON text because Firestore cannot hold nested arrays (the order list is rows of arrays).
   shortcut: the order list is one document (Firestore max 1 MiB); split it if it ever grows past ~900 KB. */
(function(){
  // no Firebase SDK: fail every call (never fall back to the old Supabase database); the app shows its offline message
  if(FB.offline){window.DSRPC=()=>Promise.reject(new Error('Failed to fetch'));return;}
  const col=FB.db.collection('store'),APP='dsx',OWNER='20523',NCH=8;
  const M={jobs:new Map(),users:new Map(),kv:{}};          // mirror of the database, as JSON text
  const dirty={jobs:new Set(),users:new Set(),kv:new Set()}; // changed since the app last asked
  const chunk=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return 'ds__x__jobs__'+(Math.abs(h)%NCH);};
  const P=s=>JSON.parse(s),J=o=>JSON.stringify(o);
  let ready=null,unsub=null,explicitOut=false;

  function listen(){
    if(ready)return ready;
    ready=new Promise((res,rej)=>{
      unsub=col.where('app','==',APP).onSnapshot(snap=>{
        const seen={jobs:new Map(),users:new Map(),kv:{}};
        snap.forEach(d=>{const x=d.data();
          if(x.key==='kv')seen.kv[x.k]=x.v;
          else if(x.key==='jobs'||x.key==='users')Object.entries(x.items||{}).forEach(([id,s])=>seen[x.key].set(id,s));});
        ['jobs','users'].forEach(k=>{
          seen[k].forEach((s,id)=>{if(M[k].get(id)!==s)dirty[k].add(id);});
          M[k].forEach((_,id)=>{if(!seen[k].has(id))dirty[k].add(id);});
          M[k]=seen[k];});
        new Set([...Object.keys(M.kv),...Object.keys(seen.kv)]).forEach(k=>{if(M.kv[k]!==seen.kv[k])dirty.kv.add(k);});
        M.kv=seen.kv;res();
        // someone else saved: let the app pull now instead of waiting for its 12 s poll
        if(!snap.metadata.hasPendingWrites&&typeof RT!=='undefined'&&RT.token&&typeof rtPull==='function')setTimeout(rtPull,300);
      },e=>{ready=null;rej(new Error(/permission/.test(e.code||'')?'ACCOUNT_DISABLED':String(e.message||e)));});
    });
    return ready;
  }
  function stop(){if(unsub)unsub();unsub=null;ready=null;M.jobs=new Map();M.users=new Map();M.kv={};}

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
  const strip=o=>{const c={...o};delete c.pin;delete c.code;return c;};

  /* writes */
  function saveJobs(list){const by={};list.forEach(j=>{(by[chunk(j.id)]=by[chunk(j.id)]||{})[j.id]=J(j);});
    return Promise.all(Object.entries(by).map(([d,items])=>col.doc(d).set({app:APP,key:'jobs',items},{merge:true}))).catch(fail);}
  const delItem=(d,id)=>col.doc(d).update(new FB.FP('items',id),FB.FV.delete()).catch(e=>{if(!/not-found/.test(e.code||''))fail(e);});
  const saveUser=u=>col.doc('ds__x__users').set({app:APP,key:'users',items:{[u.code]:J(strip(u))}},{merge:true}).catch(fail);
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

  /* the site admin always gets in, and becomes a Design admin the first time */
  async function ensureProfile(code,u){
    let p=profile(code);if(p||!(u.roles||[]).includes('admin'))return p;
    p={code,name:u.name||code,roles:['admin'],team:'',grade:u.grade||'',position:u.position||'',active:true,locked:false,fails:0,mustChange:false,created:new Date().toISOString(),lastLogin:''};
    await saveUser(p);return p;
  }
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
    let p;try{p=await ensureProfile(code,u);}catch(e){return {error:'สร้างผู้ใช้ Design ไม่ได้: '+e.message};}
    if(!p)return {error:'บัญชีนี้ยังไม่ได้เพิ่มในระบบ Design ให้ผู้ดูแลระบบ Design เพิ่มที่หน้า "จัดการผู้ใช้"'};
    if(p.active===false||p.locked)return {error:'บัญชีนี้ถูกปิดในระบบ Design ติดต่อผู้ดูแลระบบ'};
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
    pt_delete_user:async a=>{await me(a.p_token);await delItem('ds__x__users',a.p_code);return {ok:true};},
    pt_bootstrap:async a=>{await me(a.p_token);await saveJobs(a.p_jobs);await saveKv(a.p_kv||{});return {ok:true};},
    pt_claim_tooling:claimTooling,
  };
  window.DSRPC=(fn,args)=>{const h=H[fn];if(!h)return Promise.reject(new Error('unknown call '+fn));return h(args||{});};
  window.DS={saveJobs,saveKv,saveUser,listen,M};   // used by migrate.html

  // the logout button (not the idle timer) also signs out of Machine
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#lgOut'))explicitOut=true;},true);

  // already signed in on Machine: open Design without asking again; signed out elsewhere: leave Design too
  authReady.then(()=>{
    FB.auth.onAuthStateChanged(u=>{if(!u&&typeof RT!=='undefined'&&RT.token&&typeof rtErr==='function'){stop();rtErr(new Error('SESSION_EXPIRED'));}});
    const code=myCode();let out=false;try{out=sessionStorage.getItem('ds-out')==='1';}catch(_){}
    if(!code||out||typeof RT==='undefined'||RT.token||typeof rtLoad!=='function')return;
    const token='fb:'+code;
    listen().then(()=>FB.db.collection('users').doc(code).get()).then(d=>d.exists&&d.data().active&&ensureProfile(code,d.data())).then(p=>{if(!p||RT.token)return;
      RT.token=token;try{localStorage.setItem('pt-token',token);}catch(_){}
      return rtLoad().then(d=>{ME=d.me.code;startSession(ME);rtStart();renderShell();});
    }).catch(()=>{RT.token=null;try{localStorage.removeItem('pt-token');}catch(_){}});
  });
})();
