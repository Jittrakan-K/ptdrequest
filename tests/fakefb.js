/* Minimal fake of the Firebase compat API (auth + firestore) for tests (browser, or Node via tests/run.js).
   Data lives in localStorage so several pages of the same origin share one "server". */
(function(){
const LS='__fakefs',LA='__fakeauth',LC='__fakecur';
const rd=k=>JSON.parse(localStorage.getItem(k)||'{}'),wr=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const DEL={__del:1};
class AU{constructor(v){this.v=v;}}
class FieldPath{constructor(...p){this.p=p;}}
const listeners=new Set();
function notify(){listeners.forEach(f=>{try{f();}catch(e){console.error(e);}});}
window.addEventListener('storage',e=>{if(e.key===LS)notify();});
function setPath(o,p,v){let x=o;for(let i=0;i<p.length-1;i++){if(typeof x[p[i]]!=='object'||!x[p[i]])x[p[i]]={};x=x[p[i]];}const L=p[p.length-1];if(v===DEL)delete x[L];else if(v instanceof AU){const a=Array.isArray(x[L])?x[L]:[];v.v.forEach(e=>{if(!a.some(y=>JSON.stringify(y)===JSON.stringify(e)))a.push(clone(e));});x[L]=a;}else x[L]=clone(v);}
function getPath(o,p){return p.reduce((x,k)=>x==null?undefined:x[k],o);}
function deepMerge(a,b){Object.entries(b).forEach(([k,v])=>{if(v===DEL)delete a[k];else if(v instanceof AU)setPath(a,[k],v);else if(v&&typeof v==='object'&&!Array.isArray(v)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))deepMerge(a[k],v);else a[k]=clone(v);});return a;}
const failNext={};window.__fakeFail=failNext;
function check(op,path){if(failNext[op]){const c=failNext[op];delete failNext[op];const e=new Error(c);e.code=c;throw e;}}
class Snap{constructor(id,data,ref){this.id=id;this._d=data;this.exists=data!==undefined;this.ref=ref;}data(){return clone(this._d);}}
class DocRef{constructor(col,id){this.col=col;this.id=id;this.path=col+'/'+id;}
 _raw(){return rd(LS)[this.path];}
 async get(){check('get',this.path);return new Snap(this.id,this._raw(),this);}
 _set(data,opt){const db=rd(LS);let cur=db[this.path];
  if(opt&&opt.mergeFields){cur=cur||{};opt.mergeFields.forEach(f=>{const p=f instanceof FieldPath?f.p:[f];setPath(cur,p,getPath(data,p));});}
  else if(opt&&opt.merge){cur=deepMerge(cur||{},data);}else cur=clone(data);
  db[this.path]=cur;wr(LS,db);}
 _update(a,b){const db=rd(LS);const cur=db[this.path];if(!cur){const e=new Error('not-found');e.code='not-found';throw e;}
  if(a instanceof FieldPath)setPath(cur,a.p,b);else Object.entries(a).forEach(([k,v])=>setPath(cur,k.split('.'),v));
  db[this.path]=cur;wr(LS,db);}
 async set(d,o){check('set',this.path);this._set(d,o);notify();}
 async update(a,b){check('update',this.path);this._update(a,b);notify();}
 async delete(){const db=rd(LS);delete db[this.path];wr(LS,db);notify();}
 onSnapshot(cb,err){const f=()=>cb(new Snap(this.id,this._raw(),this));listeners.add(f);setTimeout(f,0);return()=>listeners.delete(f);}
}
class Query{constructor(col,w=[],o=null,l=0){this.col=col;this.w=w;this.o=o;this.l=l;}
 where(f,op,v){return new Query(this.col,[...this.w,[f,op,v]],this.o,this.l);}
 orderBy(f,d){return new Query(this.col,this.w,[f,d],this.l);}
 limit(n){return new Query(this.col,this.w,this.o,n);}
 _docs(){const db=rd(LS),pre=this.col+'/';let out=Object.keys(db).filter(k=>k.startsWith(pre)&&!k.slice(pre.length).includes('/')).map(k=>new Snap(k.slice(pre.length),db[k],new DocRef(this.col,k.slice(pre.length))));
  const OPS={'==':(a,b)=>a===b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b};
  out=out.filter(s=>this.w.every(([f,op,v])=>OPS[op](s._d[f],v)));
  if(this.o){const [f,d]=this.o;out.sort((a,b)=>(a._d[f]>b._d[f]?1:-1)*(d==='desc'?-1:1));}
  if(this.l)out=out.slice(0,this.l);return out;}
 async get(){check('get',this.col);const docs=this._docs();return {docs,empty:!docs.length,forEach:f=>docs.forEach(f),size:docs.length};}
 onSnapshot(a,b,c){const cb=typeof a==='function'?a:b;const f=()=>{const docs=this._docs();cb({docs,empty:!docs.length,forEach:fn=>docs.forEach(fn),size:docs.length});};listeners.add(f);setTimeout(f,0);return()=>listeners.delete(f);}
}
class ColRef extends Query{constructor(n){super(n);this.name=n;}doc(id){return new DocRef(this.name,id||Math.random().toString(36).slice(2));}
 async add(d){const r=this.doc();await r.set(d);return r;}}
class Batch{constructor(){this.ops=[];}set(r,d,o){this.ops.push(()=>r._set(d,o));return this;}update(r,a,b){this.ops.push(()=>r._update(a,b));return this;}delete(r){this.ops.push(()=>{const db=rd(LS);delete db[r.path];wr(LS,db);});return this;}
 async commit(){check('commit');this.ops.forEach(f=>f());notify();}}
function firestore(){return {collection:n=>new ColRef(n),batch:()=>new Batch(),useEmulator(){},
 async runTransaction(fn){check('tx');const b=new Batch();const tx={get:r=>r.get(),set:(r,d,o)=>{b.set(r,d,o);return tx;},update:(r,a,c)=>{b.update(r,a,c);return tx;}};const res=await fn(tx);await b.commit();return res;}};}
/* ---- auth ---- */
const authListeners=new Set();
function mkUser(email){const A=rd(LA);const a=A[email];if(!a)return null;return {email,uid:a.uid,
 async updatePassword(p){if(p.length<6){const e=new Error('weak');e.code='auth/weak-password';throw e;}const A=rd(LA);A[email].pw=p;wr(LA,A);},
 async reauthenticateWithCredential(c){const A=rd(LA);if(A[email].pw!==c.pw){const e=new Error('x');e.code='auth/wrong-password';throw e;}}};}
function auth(name){const st={user:null,persist:true};const k=LC+(name||'');
 if(name!=='secondary'){const cur=localStorage.getItem(k);if(cur)st.user=mkUser(cur);}
 const fire=()=>authListeners.forEach(f=>f());
 const api={get currentUser(){return st.user;},useEmulator(){},async setPersistence(){st.persist=false;},
  onAuthStateChanged(cb){const f=()=>cb(st.user);authListeners.add(f);setTimeout(f,0);return()=>authListeners.delete(f);},
  async signInWithEmailAndPassword(e,p){check('signin');const A=rd(LA);if(!A[e]||A[e].pw!==p){const x=new Error('x');x.code='auth/invalid-credential';throw x;}st.user=mkUser(e);if(st.persist)localStorage.setItem(k,e);if(name!=='secondary')setTimeout(fire,0);return {user:st.user};},
  async createUserWithEmailAndPassword(e,p){const A=rd(LA);if(A[e]){const x=new Error('x');x.code='auth/email-already-in-use';throw x;}if(p.length<6){const x=new Error('x');x.code='auth/weak-password';throw x;}A[e]={pw:p,uid:'u'+Math.random().toString(36).slice(2,10)};wr(LA,A);st.user=mkUser(e);if(st.persist)localStorage.setItem(k,e);if(name!=='secondary')setTimeout(fire,0);return {user:st.user};},
  async signOut(){st.user=null;localStorage.removeItem(k);if(name!=='secondary')setTimeout(fire,0);}};
 return api;}
const apps={};
window.firebase={initializeApp(cfg,name){const a={name:name||'[DEFAULT]',_auth:null,auth(){return this._auth||(this._auth=auth(name));},firestore};apps[a.name]=a;firebase.apps.push(a);return a;},
 apps:[],auth(){return apps['[DEFAULT]'].auth();},firestore(){return firestore();}};
firebase.auth.Auth={Persistence:{NONE:'none',LOCAL:'local'}};
firebase.auth.EmailAuthProvider={credential:(e,pw)=>({e,pw})};
firebase.firestore.FieldPath=FieldPath;firebase.firestore.FieldValue={delete:()=>DEL,arrayUnion:(...v)=>new AU(v)};
})();
