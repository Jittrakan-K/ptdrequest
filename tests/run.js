/* Data-safety tests for shared/fb.js, run before every deploy: `node tests/run.js` (exit code 1 on failure).
   Uses tests/fakefb.js as the server, so it needs no network and no Firebase project. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..');
function boot(){
  const store={};
  const ctx={console,setTimeout,clearTimeout,JSON,Promise,URLSearchParams,
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}},
    location:{search:''},addEventListener(){},FIREBASE_CONFIG:{}};
  ctx.window=ctx;vm.createContext(ctx);
  for(const f of ['tests/fakefb.js','shared/fb.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  ctx.raw=()=>JSON.parse(store.__fakefs||'{}');
  ctx.put=v=>{store.__fakefs=JSON.stringify(v);};
  return ctx;
}
const tick=()=>new Promise(r=>setTimeout(r,5));
const tests={
  /* two people change the same repair job; the one who saves last must not wipe the other's work */
  async 'job save keeps changes made by others'(){
    const c=boot(),FB=c.FB;
    const S=FB.Store('md',{maps:{jobs:{id:j=>j.id,chunk:()=>'c0'}}}),DB={jobs:[]};
    S.listen(d=>S.apply(DB,d));await tick();
    DB.jobs.push({id:'MR26-0001',st:'M1',team:['a'],done:{M1:{t:1,by:'a'}},log:[{t:1,x:'create'}],keep:'k',gone:'g'});
    await S.save(DB);await tick();
    const db=c.raw(),it=db['store/md__jobs__c0'].items['MR26-0001'];   // someone else saves, this tab has not seen it yet
    it.note='other';it.done.M2={t:2,by:'b'};it.log.push({t:2,x:'other step'});c.put(db);
    const j=DB.jobs[0];j.st='M3';j.done.M3={t:3,by:'a'};j.log.push({t:3,x:'my step'});delete j.gone;j.team=['a','c'];
    await S.save(DB);
    const f=c.raw()['store/md__jobs__c0'].items['MR26-0001'];
    assert.strictEqual(f.note,'other');
    assert.deepStrictEqual(Object.keys(f.done).sort(),['M1','M2','M3']);
    assert.deepStrictEqual(f.log.map(e=>e.x),['create','other step','my step']);
    assert.ok(!('gone' in f));assert.strictEqual(f.st,'M3');assert.deepStrictEqual(f.team,['a','c']);
  },
  /* Check Sheet saves go through FB.diff + FB.setIn: only changed cells are written */
  async 'check sheet save keeps a signature added by someone else'(){
    const c=boot(),FB=c.FB,ref=FB.db.collection('store').doc('md__cs__X__M1__2026');
    const base={app:'cs',checks:{'0_1':'P'},sigBy:{},sigChk:{},abnormals:[{date:'',detail:''}]};
    await ref.set(base);
    const db=c.raw();db['store/md__cs__X__M1__2026'].sigChk={'11':{name:'Boss'}};c.put(db);  // supervisor signs elsewhere
    const mine=JSON.parse(JSON.stringify(base));mine.checks['0_2']='F';mine.abnormals[0].detail='belt worn';
    const data={},fields=[];
    FB.diff(base,mine,[]).forEach(([p,v])=>{FB.setIn(data,p,v);fields.push(new FB.FP(...p));});
    await ref.set(data,{mergeFields:fields});
    const f=c.raw()['store/md__cs__X__M1__2026'];
    assert.deepStrictEqual(f.sigChk,{'11':{name:'Boss'}});
    assert.deepStrictEqual(f.checks,{'0_1':'P','0_2':'F'});
    assert.strictEqual(f.abnormals[0].detail,'belt worn');
  },
  /* the admin reset of one app must delete only that app's photos */
  async 'photo reset deletes only the chosen app'(){
    const c=boot(),FB=c.FB,col=FB.db.collection('photos');
    for(const id of ['MR26-0001','MR25-0100','PT-J26-001','FR-26-007'])await col.add({jobId:id,data:'data:image/jpeg;base64,x'});
    await FB.photos.delByApp('md');
    assert.deepStrictEqual(Object.values(c.raw()).map(p=>p.jobId).sort(),['FR-26-007','PT-J26-001']);
    await FB.photos.delByApp('ds');
    assert.deepStrictEqual(Object.keys(c.raw()),[]);
  },
};
(async()=>{let bad=0;
  for(const [name,fn] of Object.entries(tests)){try{await fn();console.log('ok  ',name);}catch(e){bad++;console.log('FAIL',name,'\n ',e.message);}}
  process.exit(bad?1:0);})();
