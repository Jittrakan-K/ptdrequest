/* Production Technology Job Request – Firebase layer shared by machine-dashboard and pt-workspace.
   Accounts: Firebase Auth email/password, where the email is built from the employee code
   (20523 -> 20523@pt-job-request.app) and the password is the 6-digit PIN.
   Data: Firestore. Large lists are stored as maps inside a few "chunk" documents so a page
   load costs a handful of reads instead of one read per record. */
/* the Firebase SDK comes from the internet: without it, say so on the loading screen instead of a blank page */
if(!window.firebase){const el=document.getElementById('loadingpage');if(el){el.hidden=false;el.style.animation='none';el.innerHTML='<div class="offline"><b>เชื่อมต่อเซิร์ฟเวอร์ไม่ได้</b><p>ตรวจสอบอินเทอร์เน็ตหรือ Wi-Fi แล้วลองอีกครั้ง</p><button type="button" onclick="location.reload()">ลองอีกครั้ง</button></div>';}}
const FB=(()=>{
  const EMU=new URLSearchParams(location.search).has('emu');
  firebase.initializeApp(FIREBASE_CONFIG);
  const auth=firebase.auth(), db=firebase.firestore();
  if(EMU){auth.useEmulator('http://127.0.0.1:9099');db.useEmulator('127.0.0.1',8080);}
  /* keep a local copy: pages open from cache, work through short drops in the connection, and re-read only what changed */
  try{db.enablePersistence({synchronizeTabs:true}).catch(()=>{});}catch(e){}
  const FP=firebase.firestore.FieldPath, FV=firebase.firestore.FieldValue;
  const DOMAIN='pt-job-request.app';
  const emailOf=(code,alias)=>`${code}${alias?'.'+alias:''}@${DOMAIN}`;
  /* JSON with sorted keys, so the same record always compares equal */
  const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,kk)=>(o[kk]=x[kk],o),{}):x);
  const codeOf=u=>u&&u.email?u.email.split('@')[0].split('.')[0]:null;

  /* create a sign-in account without signing the current admin out */
  let sec=null;
  async function createAccount(code,pin,alias){
    if(!sec){sec=firebase.initializeApp(FIREBASE_CONFIG,'secondary');if(EMU)sec.auth().useEmulator('http://127.0.0.1:9099');await sec.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);}
    const email=emailOf(code,alias);
    const cred=await sec.auth().createUserWithEmailAndPassword(email,pin);
    const uid=cred.user.uid;await sec.auth().signOut();
    return {uid,email};
  }

  /* friendly Thai message for Firebase errors */
  function msg(e){const c=(e&&e.code)||'';
    if(/wrong-password|invalid-credential|invalid-login-credentials|user-not-found/.test(c))return 'PIN ไม่ถูกต้อง';
    if(/too-many-requests/.test(c))return 'ลองผิดหลายครั้งเกินไป รอสักครู่แล้วลองใหม่';
    if(/network-request-failed|unavailable/.test(c))return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ต';
    if(/permission-denied/.test(c))return 'ไม่มีสิทธิ์ทำรายการนี้';
    if(/email-already-in-use/.test(c))return 'รหัสพนักงานนี้มีบัญชีอยู่แล้ว';
    if(/weak-password/.test(c))return 'PIN ต้องเป็นตัวเลข 6 หลัก';
    if(/requires-recent-login/.test(c))return 'กรุณาออกจากระบบแล้วเข้าใหม่ก่อนเปลี่ยน PIN';
    return 'เกิดข้อผิดพลาด: '+(c||(e&&e.message)||e);}

  /* ---------- map store ----------
     spec = { maps:{ key:{ id:obj=>string, chunk:(id,obj)=>string } }, blobs:[keys] }
     documents: store/{app}__{key}__{chunk} = {app,key,items:{id:{...obj,_i}}}
                store/{app}__misc            = {app,key:'__misc',blobs:{k:value}} */
  function Store(app,spec){
    const col=db.collection('store');
    const last={},ord={},chunkOf={};let lastBlob={},loaded=false;
    Object.keys(spec.maps).forEach(k=>{last[k]={};ord[k]={};chunkOf[k]={};});
    const docId=(k,c)=>`${app}__${k}__${c}`;
    function listen(onData,onErr){
      return col.where('app','==',app).onSnapshot({includeMetadataChanges:false},snap=>{
        const maps={},blobs={};Object.keys(spec.maps).forEach(k=>maps[k]=[]);
        snap.forEach(d=>{const x=d.data();
          if(x.key==='__misc'){Object.assign(blobs,x.blobs||{});return;}
          if(!maps[x.key])return;const c=d.id.split('__')[2];
          Object.entries(x.items||{}).forEach(([id,o])=>{const {_i,...obj}=o;maps[x.key].push(obj);ord[x.key][id]=_i||0;chunkOf[x.key][id]=c;});});
        Object.keys(maps).forEach(k=>{const id=spec.maps[k].id;maps[k].sort((a,b)=>ord[k][id(a)]-ord[k][id(b)]);
          last[k]={};maps[k].forEach(o=>last[k][id(o)]=canon(o));});
        lastBlob={};Object.entries(blobs).forEach(([k,v])=>lastBlob[k]=canon(v));
        loaded=true;onData({maps,blobs,empty:snap.empty});
      },e=>onErr&&onErr(e));
    }
    /* copy fresh server data into the app state, keeping object identity so open forms keep working */
    function apply(target,data){
      Object.entries(data.maps).forEach(([k,arr])=>{const id=spec.maps[k].id,old={};(target[k]||[]).forEach(o=>old[id(o)]=o);
        target[k]=arr.map(n=>{const o=old[id(n)];if(!o)return n;Object.keys(o).forEach(x=>{if(!(x in n))delete o[x];});return Object.assign(o,n);});});
      (spec.blobs||[]).forEach(k=>{if(k in data.blobs)target[k]=data.blobs[k];});
    }
    /* write only what changed since the last server state */
    function save(target){
      if(!loaded)return Promise.resolve();
      const ops=[];
      Object.entries(spec.maps).forEach(([k,sp])=>{const arr=target[k]||[],seen={},byChunk={};
        let max=Math.max(0,...Object.values(ord[k]));
        arr.forEach(o=>{const id=sp.id(o);seen[id]=1;const j=canon(o);if(last[k][id]===j)return;
          if(ord[k][id]===undefined)ord[k][id]=++max;
          const c=chunkOf[k][id]||(chunkOf[k][id]=sp.chunk(id,o));(byChunk[c]=byChunk[c]||{set:[],del:[]}).set.push([id,o]);last[k][id]=j;});
        Object.keys(last[k]).forEach(id=>{if(seen[id])return;const c=chunkOf[k][id];if(c)(byChunk[c]=byChunk[c]||{set:[],del:[]}).del.push(id);delete last[k][id];});
        Object.entries(byChunk).forEach(([c,{set,del}])=>{const ref=col.doc(docId(k,c));
          if(set.length){const data={app,key:k,items:{}},fields=['app','key'];set.forEach(([id,o])=>{data.items[id]={...o,_i:ord[k][id]};fields.push(new FP('items',id));});ops.push(b=>b.set(ref,data,{mergeFields:fields}));}
          del.forEach(id=>ops.push(b=>b.update(ref,new FP('items',id),FV.delete())));});});
      const bl=(spec.blobs||[]).filter(k=>k in target&&canon(target[k])!==lastBlob[k]);
      if(bl.length){const data={app,key:'__misc',blobs:{}},fields=['app','key'];bl.forEach(k=>{data.blobs[k]=target[k];fields.push(new FP('blobs',k));lastBlob[k]=canon(target[k]);});
        ops.push(b=>b.set(col.doc(`${app}__misc`),data,{mergeFields:fields}));}
      if(!ops.length)return Promise.resolve();
      const commits=[];for(let i=0;i<ops.length;i+=400){const b=db.batch();ops.slice(i,i+400).forEach(f=>f(b));commits.push(b.commit());}
      return Promise.all(commits);
    }
    /* add one record that a signed-out user may write (e.g. a public repair request) */
    function addOne(k,obj,tx){const sp=spec.maps[k],id=sp.id(obj),c=sp.chunk(id,obj),ref=col.doc(docId(k,c));
      const data={app,key:k,items:{[id]:{...obj,_i:Date.now()}}};const opt={mergeFields:['app','key',new FP('items',id)]};
      return tx?tx.set(ref,data,opt):ref.set(data,opt);}
    return {listen,apply,save,addOne,get loaded(){return loaded;}};
  }
  /* hide the page loader once the app has something to show, but not before 3 s */
  const T0=Date.now();
  function ready(){const el=document.getElementById('loadingpage');if(el&&!el.hidden)setTimeout(()=>{el.hidden=true;},Math.max(0,1200-(Date.now()-T0)));}
  setTimeout(ready,8000); // a slow server never blocks the page
  return {auth,db,FP,FV,EMU,emailOf,codeOf,canon,createAccount,msg,Store,ready};
})();
