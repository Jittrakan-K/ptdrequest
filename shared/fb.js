/* Production Technology Job Request – Firebase layer shared by machine-dashboard and pt-workspace.
   Accounts: Firebase Auth email/password, where the email is built from the employee code
   (20523 -> 20523@pt-job-request.app) and the password is the 6-digit PIN.
   Data: Firestore. Large lists are stored as maps inside a few "chunk" documents so a page
   load costs a handful of reads instead of one read per record. */
/* the Firebase SDK comes from the internet: without it, say so on the loading screen instead of a blank page */
if(!window.firebase){const el=document.getElementById('loadingpage');if(el){el.hidden=false;el.style.animation='none';el.innerHTML='<div class="offline"><b>เชื่อมต่อเซิร์ฟเวอร์ไม่ได้</b><p>ตรวจสอบอินเทอร์เน็ตหรือ Wi-Fi แล้วลองอีกครั้ง</p><button type="button" onclick="location.reload()">ลองอีกครั้ง</button></div>';}}
const FB=(()=>{
  if(!window.firebase){
    const noop=()=>{},nopP=()=>Promise.reject(new Error('offline'));
    const ref={doc:()=>ref,collection:()=>ref,where:()=>ref,orderBy:()=>ref,limit:()=>ref,onSnapshot:()=>noop,get:nopP,set:nopP,update:nopP,delete:nopP,add:nopP};
    return {offline:true,auth:{onAuthStateChanged:()=>noop,signOut:()=>Promise.resolve(),currentUser:null},db:{collection:()=>ref,batch:()=>({set:noop,update:noop,delete:noop,commit:nopP}),runTransaction:nopP},FP:null,FV:null,EMU:false,emailOf:()=>'',codeOf:()=>null,canon:v=>JSON.stringify(v),createAccount:nopP,msg:()=>'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ต',Store:()=>({listen:()=>noop,apply:noop,save:nopP,addOne:nopP,loaded:false}),photos:{compress:nopP,add:nopP,list:nopP,del:nopP,delByJob:nopP,delAll:nopP,delByApp:nopP},ready:noop};
  }
  const EMU=new URLSearchParams(location.search).has('emu');
  firebase.initializeApp(FIREBASE_CONFIG);
  const auth=firebase.auth(), db=firebase.firestore();
  if(EMU){auth.useEmulator('http://127.0.0.1:9099');db.useEmulator('127.0.0.1',8080);}
  /* keep a local copy: pages open from cache, work through short drops in the connection, and re-read only what changed */
  try{db.enablePersistence({synchronizeTabs:true}).catch(()=>{});}catch(e){}
  const FP=firebase.firestore.FieldPath, FV=firebase.firestore.FieldValue;
  const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const setIn=(o,p,v)=>{p.slice(0,-1).forEach(x=>{o=o[x]=isObj(o[x])?o[x]:{};});o[p[p.length-1]]=v;};
  /* field paths that differ between the last server copy and the new record: nested objects are compared key by key,
     an array that only grew at the end (e.g. the log) is appended with arrayUnion so entries from others are kept */
  /* arrayUnion drops values already in the array, so use it only for new, distinct records (log entries) */
  function appendOnly(x,y){if(!Array.isArray(x)||!Array.isArray(y)||!x.length||y.length<=x.length||canon(y.slice(0,x.length))!==canon(x))return false;
    const seen=new Set(x.map(canon));return y.slice(x.length).every(v=>isObj(v)&&!seen.has(canon(v))&&seen.add(canon(v)));}
  function diff(a,b,path){const out=[];
    Object.keys(b).forEach(f=>{const x=a[f],y=b[f],p=[...path,f];if(y===undefined)return;
      if(canon(x)===canon(y))return;
      if(isObj(x)&&isObj(y)&&Object.keys(y).length){out.push(...diff(x,y,p));return;}
      if(appendOnly(x,y)){out.push([p,FV.arrayUnion(...y.slice(x.length))]);return;}
      out.push([p,y]);});
    Object.keys(a).forEach(f=>{if(!(f in b)||b[f]===undefined)out.push([[...path,f],FV.delete()]);});
    return out;}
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
    const last={},lastObj={},ord={},chunkOf={};let lastBlob={},loaded=false;
    Object.keys(spec.maps).forEach(k=>{last[k]={};lastObj[k]={};ord[k]={};chunkOf[k]={};});
    const docId=(k,c)=>`${app}__${k}__${c}`;
    function listen(onData,onErr){
      return col.where('app','==',app).onSnapshot({includeMetadataChanges:false},snap=>{
        const maps={},blobs={};Object.keys(spec.maps).forEach(k=>maps[k]=[]);
        snap.forEach(d=>{const x=d.data();
          if(x.key==='__misc'){Object.assign(blobs,x.blobs||{});return;}
          if(!maps[x.key])return;const c=d.id.split('__')[2];
          Object.entries(x.items||{}).forEach(([id,o])=>{const {_i,...obj}=o;maps[x.key].push(obj);ord[x.key][id]=_i||0;chunkOf[x.key][id]=c;});});
        Object.keys(maps).forEach(k=>{const id=spec.maps[k].id;maps[k].sort((a,b)=>ord[k][id(a)]-ord[k][id(b)]);
          last[k]={};lastObj[k]={};maps[k].forEach(o=>{const j=canon(o);last[k][id(o)]=j;lastObj[k][id(o)]=JSON.parse(j);});});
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
        Object.keys(last[k]).forEach(id=>{if(seen[id])return;const c=chunkOf[k][id];if(c)(byChunk[c]=byChunk[c]||{set:[],del:[]}).del.push(id);delete last[k][id];delete lastObj[k][id];});
        Object.entries(byChunk).forEach(([c,{set,del}])=>{const ref=col.doc(docId(k,c));
          if(set.length){const data={app,key:k,items:{}},fields=['app','key'];
            set.forEach(([id,o])=>{const prev=lastObj[k][id];lastObj[k][id]=JSON.parse(canon(o));
              if(!prev){data.items[id]={...o,_i:ord[k][id]};fields.push(new FP('items',id));return;}
              /* existing record: write only the fields that changed, so two people editing the same job (or a phone syncing after being offline) don't wipe each other's work */
              diff(prev,o,['items',id]).forEach(([p,v])=>{setIn(data,p,v);fields.push(new FP(...p));});});
            ops.push(b=>b.set(ref,data,{mergeFields:fields}));}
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
  /* ---------- photo attachments (one compressed JPEG per document in /photos) ---------- */
  /* one size rule for every stored photo: about 250KB each keeps ~4,000 photos inside the free 1 GiB Firestore quota */
  const PHOTO={maxEdge:1280,quality:0.62,maxBytes:250000};
  function shrink(src,sw,sh,opt){
    const o={...PHOTO,...(opt||{})};
    const render=(edge,q)=>{
      const sc=Math.min(1,edge/Math.max(sw,sh));
      const w=Math.max(1,Math.round(sw*sc)), h=Math.max(1,Math.round(sh*sc));
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,w,h);x.drawImage(src,0,0,w,h);
      return {data:c.toDataURL('image/jpeg',q),w,h};
    };
    const tries=[[o.maxEdge,o.quality],[o.maxEdge,0.52],[1100,0.5],[960,0.5],[800,0.45],[640,0.4]];
    let out=render(tries[0][0],tries[0][1]);
    for(let i=1;i<tries.length&&out.data.length>o.maxBytes;i++)out=render(tries[i][0],tries[i][1]);
    if(out.data.length>=940000)throw new Error('รูปภาพมีขนาดใหญ่เกินไป');
    return out;
  }
  function compressPhoto(file,opt){
    return new Promise((ok,no)=>{
      if(!file||(file.type&&!/^image\//i.test(file.type)))return no(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      const url=URL.createObjectURL(file), img=new Image();
      const done=(err,res)=>{try{URL.revokeObjectURL(url);}catch(e){}err?no(err):ok(res);};
      img.onerror=()=>done(new Error('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้'));
      img.onload=()=>{
        try{
          const sw=img.naturalWidth||img.width, sh=img.naturalHeight||img.height;
          if(!sw||!sh)return done(new Error('ขนาดรูปภาพไม่ถูกต้อง'));
          const out=shrink(img,sw,sh,opt);
          const rawName=String(file.name||'photo.jpg').replace(/\.[^.]+$/,'').slice(0,140);
          done(null,{data:out.data,name:(rawName||'photo')+'.jpg',w:out.w,h:out.h,bytes:out.data.length});
        }catch(e){done(e);}
      };
      img.src=url;
    });
  }
  const photos={
    compress:compressPhoto,
    shrink,
    add(doc){
      const rec={jobId:String(doc.jobId||''),data:String(doc.data||''),name:String(doc.name||'photo.jpg').slice(0,160),at:String(doc.at||new Date().toISOString()).slice(0,40),by:String(doc.by||'').slice(0,80)};
      if(doc.tag)rec.tag=String(doc.tag).slice(0,20);
      return db.collection('photos').add(rec).then(r=>({id:r.id,...rec}));
    },
    list(jobId){
      return db.collection('photos').where('jobId','==',jobId).get()
        .then(s=>s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.at||'').localeCompare(b.at||'')));
    },
    del(id){return db.collection('photos').doc(id).delete();},
    delByJob(jobId){
      return db.collection('photos').where('jobId','==',jobId).get().then(s=>{
        if(s.empty)return;
        const ops=[];for(let i=0;i<s.docs.length;i+=400){const b=db.batch();s.docs.slice(i,i+400).forEach(d=>b.delete(d.ref));ops.push(b.commit());}
        return Promise.all(ops);
      });
    },
    async delByApp(app){
      if(app!=='md'&&app!=='ds')return this.delAll();
      /* repair photos have MR.. job ids, design photos everything else; page through so the browser never holds them all */
      const qs=app==='md'?[db.collection('photos').where('jobId','>=','MR').where('jobId','<','MS')]
        :[db.collection('photos').where('jobId','<','MR'),db.collection('photos').where('jobId','>=','MS')];
      for(const q of qs)while(true){
        const s=await q.limit(25).get();if(s.empty)break;
        const b=db.batch();s.docs.forEach(d=>b.delete(d.ref));await b.commit();
        if(s.size<25)break;
      }
    },
    async delAll(){
      while(true){
        const s=await db.collection('photos').limit(100).get();
        if(s.empty)return;
        const b=db.batch();s.docs.forEach(d=>b.delete(d.ref));await b.commit();
        if(s.size<100)return;
      }
    }
  };
  /* hide the page loader once the app has something to show, but not before 3 s */
  const T0=Date.now();
  function ready(){const el=document.getElementById('loadingpage');if(el&&!el.hidden)setTimeout(()=>{el.hidden=true;},Math.max(0,1200-(Date.now()-T0)));}
  setTimeout(ready,8000); // a slow server never blocks the page
  return {auth,db,FP,FV,EMU,emailOf,codeOf,canon,diff,setIn,createAccount,msg,Store,photos,ready};
})();
window.FB=FB;
