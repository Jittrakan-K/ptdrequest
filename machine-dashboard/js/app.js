const PREVIEW=Chrome.PREVIEW;
const AMAP=Object.fromEntries(ASSETS.map(a=>[a.id,a]));
const tpmItems=a=>a&&a.tpm&&TPM[a.tpm]?TPM[a.tpm][1]:[];
const whoT=w=>w?'ช่าง':'Operator';
const ZONES={A:'Ferrule Production Area',B:'Optical (Fiber) Production Area',E:'Motor Production Area'};
const ZSHORT={A:'Ferrule',B:'Optical',E:'Motor'};
const ZDEPT={A:'Ferrule Production',B:'Optical Production',E:'Motor Production'};
/* repair form "พื้นที่" options (machine groups from AREAS in data.js): one department's areas, or every department in groups; value "z|area" */
const areaOpts=d=>{const zs=Object.keys(ZDEPT).filter(z=>!d||ZDEPT[z]===d),
 grp=z=>[...(AREAS[z]||[]).map(x=>x[0]),'อื่นๆ'].map(n=>[n,ASSETS.filter(a=>a.z===z&&a.area===n).length]).filter(x=>x[1]).map(([n,c])=>`<option value="${z}|${esc(n)}">${esc(n)} (${c})</option>`).join('');
 return '<option value="">ทุกพื้นที่</option>'+(zs.length===1?grp(zs[0]):zs.map(z=>`<optgroup label="${esc(ZDEPT[z])}">${grp(z)}</optgroup>`).join(''));};
const USER_DEPTS=['Production Technology','Ferrule Production','Optical Production','Motor Production','อื่นๆ'];
const PROD_DEPTS=['Ferrule Production','Optical Production','Motor Production'];
const deptName=d=>String(d||'').replace(/^\d+\s+/,''); // older jobs stored '01 Ferrule Production'
const normDept=d=>deptName(d||'').trim().toLowerCase();
const isProdDept=d=>PROD_DEPTS.some(p=>p.toLowerCase()===normDept(d));
const isMaintUser=u=>!!u&&(!!(u.team||'').trim()||(u.roles||[]).some(r=>r==='tech'||r==='supervisor'||r==='admin'));
const isGlobalTech=u=>isMaintUser(u)&&!isProdDept(u.dept);
const userGetsJob=(u,j)=>{
 if(!u||!j)return false;
 const ud=normDept(u.dept),jd=normDept(j.dept||ZDEPT[j.z]);
 if(ud==='production technology'||isGlobalTech(u))return true;
 return !!(jd&&ud&&ud===jd);
};
/* job types as in the monthly report; 'down' marks a stopped machine (Breakdown, counts downtime and MTTR) */
const CATS=[['M/C Repair','ซ่อมเครื่องจักร','เครื่องเสีย ผิดปกติ หรือชิ้นส่วนชำรุด ต้องซ่อม'],
            ['Setting','ปรับตั้งเครื่อง','เครื่องไม่เสีย แต่ต้องปรับตั้งค่า ตั้งเครื่อง หรือเปลี่ยนรุ่นงาน'],
            ['Other','งานอื่น ๆ','ดัดแปลง ย้าย ติดตั้ง เปลี่ยนโปรแกรม หรืองานอื่น']];
const OLDCAT={'01 Breakdown':'M/C Repair','02 Abnormality':'M/C Repair','03 Machine Modification':'Other'}; // jobs saved before the change
const catOf=j=>OLDCAT[j.cat]||j.cat||'';
const isDown=j=>j.cat==='01 Breakdown'||(catOf(j)==='M/C Repair'&&!!j.down);
const CATK=CATS.map(c=>c[0]);
const CSHORT={'M/C Repair':'M/C Repair','Setting':'Setting','Other':'Other','':'รอช่างระบุ'};
const SYMS=[['stop','เครื่องหยุดเอง ค้าง หรือไม่ตอบสนอง'],['alarm','ขึ้น Alarm / ข้อความ Error'],['power','เครื่องไม่ติด มอเตอร์ไม่หมุน หรือไฟไม่เข้า'],
 ['noise','มีเสียงดัง สั่น หรือร้อนผิดปกติ'],['leak','มีน้ำมัน ลม หรือน้ำรั่ว'],['broken','ชิ้นส่วนหัก หลวม หรือสึก'],
 ['quality','ชิ้นงานผิดขนาด หรือคุณภาพไม่ได้'],['safety','ระบบความปลอดภัยไม่ทำงาน (ปุ่มฉุกเฉิน ประตู เซนเซอร์)'],['utility','ไฟ ลม หรือน้ำ ไม่เข้าเครื่อง'],['other','อื่น ๆ']];
const SYM=Object.fromEntries(SYMS);
const IURG={S:['ด้านความปลอดภัย, กระบวนการผลิต','Super High'],Q:['ด้านคุณภาพ, กำหนดส่งลูกค้า','High'],E:['ปรับปรุงประสิทธิภาพ','Medium'],O:['อื่น ๆ ไม่เร่งด่วน','Low']};
const MSTEPS={M1:['รับงาน','รอช่างรับงาน'],M2:['ตรวจสอบหาสาเหตุ','กำลังตรวจสอบ'],M3:['ใบเสนอราคา / อนุมัติ','รออนุมัติ'],M4:['สั่งซื้อ / รับอะไหล่','รออะไหล่'],M5:['ซ่อมและปิดงาน','กำลังซ่อม']};
const MROUTES={fix:['M1','M2','M5'],buy:['M1','M2','M3','M4','M5']};
const PAL=['var(--chart-1)','var(--chart-1)','var(--chart-3)','var(--chart-1)','var(--chart-3)','var(--ok)','var(--chart-1)','var(--bad)'];
const CC={'M/C Repair':'var(--dot-bad)','Setting':'var(--dot-ok)','Other':'var(--cat-repair)','':'var(--dot-idle)'};

/* ================= storage: Firebase (Firestore) ================= */
let DB,storageOK=true,dataReady=false,loggingIn=false;
const OWNER='20523'; // the only admin account; levels (G1–G7) never grant admin
const DEF_GRADE_ROLES={G1:['supervisor'],G2:['supervisor'],G3:['supervisor'],G4:['supervisor'],G5:['supervisor'],G6:['tech'],G7:['tech']};
const DEF_CFG={assignAfter:{S:15,Q:60,E:240,O:480},idleMin:15,maxFail:5,pinLen:'6',forceChange:true,gradeRoles:DEF_GRADE_ROLES,teamsUrl:'',mailUrl:'',teamsOn:{new:true,assign:true,close:true},teamsDepts:{new:['Production Technology'],close:[]},teamsSameDept:{new:true,close:true},teamsTech:{new:true,close:false},teamsRouteV:2,teamsTo:[]};
function cfgOf(c){
 const raw=c||{};
 const base={...JSON.parse(JSON.stringify(DEF_CFG)),...raw,pinLen:'6',
  assignAfter:{...DEF_CFG.assignAfter,...(raw.assignAfter||{})},
  teamsOn:{...DEF_CFG.teamsOn,...(raw.teamsOn||{})},
  teamsDepts:{...DEF_CFG.teamsDepts,...(raw.teamsDepts||{})},
  teamsSameDept:{...DEF_CFG.teamsSameDept,...(raw.teamsSameDept||{})},
  teamsTech:{...DEF_CFG.teamsTech,...(raw.teamsTech||{})}};
 if(raw.teamsRouteV!==2){
  base.teamsDepts={new:['Production Technology'],close:[]};
  base.teamsSameDept={new:true,close:true};
  base.teamsTech={new:true,close:false};
  base.teamsRouteV=2;
 }
 return base;
}
/* ใบแจ้งซ่อมเก็บรวมในเอกสารย่อยตามปีและกลุ่ม (8 กลุ่ม/ปี) เพื่อให้เปิดหน้าเว็บอ่านข้อมูลไม่กี่ครั้ง */
const hashN=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const STORE=FB.Store('md',{maps:{jobs:{id:j=>j.id,chunk:id=>'y'+id.slice(2,4)+'_'+hashN(id)%8}}});
let LOGINS={},lastUsers={},lastCfg='',unsub=[],knownPool=null;
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,kk)=>(o[kk]=x[kk],o),{}):x);
const USER_KEYS=['code','name','dept','grade','position','team','roles','active','mustChange','created','lastLogin','seen','uid','email','teams'];
const userDoc=u=>Object.fromEntries(USER_KEYS.filter(k=>u[k]!==undefined).map(k=>[k,u[k]]));
function load(){DB={jobs:[],users:[],cfg:cfgOf({}),loginLog:[]};}
function fbErr(e){console.error(e);if(/permission-denied/.test(e&&e.code||'')&&!ME)return;storageOK=false;toast(FB.msg(e));refreshView();}
function save(){if(!ME)return;const admin=has('admin');
 STORE.save(DB).catch(fbErr);
 DB.users.forEach(u=>{const j=canon(userDoc(u));if(lastUsers[u.code]===j)return;const mine=u.code===ME;if(!admin&&!mine)return;lastUsers[u.code]=j;
  const ref=FB.db.collection('users').doc(u.code);
  (admin?ref.set(userDoc(u)):ref.set({lastLogin:u.lastLogin||'',seen:u.seen||[],mustChange:!!u.mustChange},{merge:true})).catch(fbErr);
  if(admin)FB.db.collection('logins').doc(u.code).set({name:u.name,email:u.email||FB.emailOf(u.code),active:!!u.active},{merge:true}).catch(fbErr);});
 if(admin)Object.keys(lastUsers).forEach(c=>{if(DB.users.some(u=>u.code===c))return;delete lastUsers[c];
  FB.db.collection('users').doc(c).delete().catch(fbErr);FB.db.collection('logins').doc(c).delete().catch(fbErr);});
 if(admin&&dataReady){const tb=teamsBook();if(canon(tb)!==canon(DB.cfg.teamsTo||[]))DB.cfg.teamsTo=tb;}
 const cj=canon(DB.cfg);if(admin&&cj!==lastCfg){lastCfg=cj;FB.db.collection('config').doc('app').set(DB.cfg).catch(fbErr);}}
/* ข้อมูลเปลี่ยนจากเครื่องอื่น → วาดหน้าใหม่ */
let lastSetup=null;
function onRemote(){if(showLogin&&!ME){if(lastSetup!==needSetup()){lastSetup=needSetup();renderShell();}return;}
 if(curJob&&!$('#modal').hidden)remoteJob();refreshView();updateBell();checkNew(false);}
/* someone else saved while this job window has unsaved typing: keep the typing, offer a reload */
let jobDirty=false;
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#mbox')&&!e.target.closest('.stale,[data-nodirty]'))jobDirty=true;},true);
function remoteJob(){if(!jobDirty||!DB.jobs.some(x=>x.id===curJob))return renderJob();
 if(!$('#mbox .stale'))$('#mbox').insertAdjacentHTML('afterbegin',`<div class="stale" role="status">${ico('alert')}<span>งานนี้มีการอัปเดตจากเครื่องอื่น</span><button type="button" class="btn sm" data-jreload>โหลดข้อมูลใหม่</button></div>`);}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-jreload]'))renderJob();});
function stopData(){unsub.forEach(f=>{try{f();}catch(e){}});unsub=[];dataReady=false;knownPool=null;DB.jobs=[];LOGINS={};}
/* OWNER is the only admin, with no other role; anyone else loses admin (becomes supervisor) */
function oneAdmin(){let ch=false;DB.users.forEach(u=>{const want=u.code===OWNER?['admin']:(u.roles.includes('admin')?(u.roles.filter(r=>r!=='admin').length?u.roles.filter(r=>r!=='admin'):['supervisor']):u.roles);
  if(want.join()!==u.roles.join()){u.roles=want;ch=true;}});return ch;}
function startData(){stopData();
 unsub.push(FB.db.collection('users').onSnapshot(s=>{const old=Object.fromEntries(DB.users.map(u=>[u.code,u]));lastUsers={};
  DB.users=s.docs.map(d=>{const n=d.data();lastUsers[n.code]=canon(userDoc(n));const o=old[n.code];if(!o)return n;Object.keys(o).forEach(k=>{if(!(k in n))delete o[k];});return Object.assign(o,n);});
  if(!meUser()||!meUser().active){logout('บัญชีนี้ถูกปิดใช้งาน');return;}
  const needSync=has('admin')&&((ME===OWNER&&oneAdmin())||lastCfg===''||canon(teamsBook())!==canon(DB.cfg.teamsTo||[]));
  if(needSync)save();
  onRemote();},fbErr));
 unsub.push(STORE.listen(d=>{STORE.apply(DB,d);dataReady=true;storageOK=true;onRemote();FB.ready();},e=>{FB.ready();fbErr(e);}));
 if(has('admin'))unsub.push(FB.db.collection('logins').onSnapshot(s=>{LOGINS={};s.forEach(d=>LOGINS[d.id]=d.data());if(curView==='users')refreshView();},fbErr));}
const isLocked=code=>!!(LOGINS[code]||{}).locked;
/* เพิ่มใบแจ้งซ่อม: รันเลขที่จากตัวนับบนเซิร์ฟเวอร์ ใช้ได้ทั้งตอนยังไม่ login */
async function addJob(j){const pre=idPre(j.repAt),ref=FB.db.collection('counters').doc(pre);
 const id=await FB.db.runTransaction(async tx=>{const d=await tx.get(ref);const n=(d.exists?d.data().n:0)+1;tx.set(ref,{n});j.id=pre+'-'+String(n).padStart(4,'0');STORE.addOne('jobs',j,tx);return j.id;});
 if(!DB.jobs.some(x=>x.id===id))DB.jobs.push(j);return id;}

/* ================= helpers ================= */
const $=s=>document.querySelector(s);
/* ช่อง PIN: รับเฉพาะตัวเลข ไม่เกิน 6 หลัก – กันตั้งแต่ตอนกดแป้น และกรองซ้ำหลังวาง/เติมอัตโนมัติ */
document.addEventListener('beforeinput',e=>{const t=e.target;if(!(t.matches&&t.matches('[data-pin]'))||!e.data||e.inputType==='insertCompositionText')return;if(/\D/.test(e.data)&&e.data.length===1)e.preventDefault();});
document.addEventListener('keydown',e=>{const t=e.target;if(!(t.matches&&t.matches('[data-pin]'))||e.key.length!==1||e.ctrlKey||e.metaKey||e.altKey)return;if(!/\d/.test(e.key)||(t.value.length>=6&&t.selectionStart===t.selectionEnd))e.preventDefault();});
document.addEventListener('input',e=>{const t=e.target;if(t.matches&&t.matches('[data-pin]')){const v=t.value.replace(/\D/g,'').slice(0,6);if(v!==t.value)t.value=v;}});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const loc=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const now=()=>loc(new Date());
const addH=(t,h)=>{const x=new Date(t);x.setMinutes(x.getMinutes()+Math.round(h*60));return loc(x);};
const hrs=(a,b)=>(new Date(b)-new Date(a))/3600000;
const TH_M=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
/* '2 Dec 2026' and '2 Dec 2026 (12:45)' for the job window */
const EN_M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const enD=s=>s?`${+s.slice(8,10)} ${EN_M[+s.slice(5,7)-1]} ${s.slice(0,4)}`:'–';
const enDT=s=>s?`${enD(s)} (${s.slice(11,16)})`:'–';
const thDT=enDT;
const shortDT=s=>s?(s.slice(0,10)===now().slice(0,10)?'วันนี้ ':`${+s.slice(8,10)} ${EN_M[+s.slice(5,7)-1]} `)+s.slice(11,16):'–'; // compact lists: today shows only the time // one date style across the app: 2 Dec 2026 (12:45)
/* live timers: <b class="tmr" data-from="..."> is refreshed every 20 s */
const validT=s=>!!s&&Number.isFinite(new Date(s).getTime());
const safeHrs=(a,b)=>validT(a)&&validT(b)?Math.max(0,hrs(a,b)):null;
const dur=h=>{if(!Number.isFinite(h))return '–';const m=Math.max(0,Math.round(h*60));return m<60?m+' นาที':m<2880?Math.floor(m/60)+' ชม. '+pad(m%60)+' นาที':Math.floor(m/1440)+' วัน '+Math.floor(m%1440/60)+' ชม.';};
const tmr=from=>validT(from)?`<b class="tmr" data-from="${esc(from)}">${dur(hrs(from,new Date()))}</b>`:'<b>–</b>';
setInterval(()=>{const n=new Date();document.querySelectorAll('.tmr').forEach(e=>{e.textContent=dur(hrs(e.dataset.from,n));});document.querySelectorAll('.qr[data-rep]').forEach(r=>r.classList.toggle('late',hrs(r.dataset.rep,n)>=1));document.querySelectorAll('.fc[data-fcrep]').forEach(el=>el.classList.toggle('overdue',hrs(el.dataset.fcrep,n)>=1));},20000);
const arrived=j=>!!(j.arrive&&j.arrive.t);
function qStage(j){
 if(arrived(j))return {cls:'on',st:'on',from:j.arrive.t,lbl:'กำลังซ่อม'};
 const m1=j.done&&j.done.M1&&validT(j.done.M1.t)?j.done.M1.t:'';
 const from=m1||j.repAt,late=validT(from)&&hrs(from,new Date())>=1;
 if(m1)return {cls:late?'wait late':'wait',st:late?'late':'wait',from,lbl:'รอเริ่มซ่อม'};
 return {cls:late?'claim late':'claim',st:late?'late':'claim',from,lbl:'รอรับงาน'};
}
const age=h=>h<1?Math.max(1,Math.round(h*60))+' นาที':h<48?(+h.toFixed(h<10?1:0))+' ชม.':Math.round(h/24)+' วัน';
const opt=(arr,sel)=>arr.map(([v,t])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(t)}</option>`).join('');
function toast(t){document.querySelectorAll('.toast').forEach(x=>x.remove());const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.appendChild(el);setTimeout(()=>el.remove(),3200);}
function askDialog(html,ok='ตกลง'){return new Promise(res=>{const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div class="box">${html}<div class="actions"><button class="btn" data-a="0">ยกเลิก</button><button class="btn pri" data-a="1">${esc(ok)}</button></div></div>`;d.onclick=e=>{const a=e.target.dataset.a;if(a!==undefined){d.remove();res(a==='1');}};document.body.appendChild(d);});}

/* ================= สถานะงาน ================= */
const jRoute=j=>MROUTES[j.route||'fix'];
const curStep=j=>j.cancelled?null:jRoute(j).find(k=>!j.done[k])||null;
const isOpen=j=>!!curStep(j);
const closedAt=j=>j.cancelled?j.cancelAt:(j.done.M5&&j.done.M5.t)||'';
const pct=j=>{if(!isOpen(j))return 100;const r=jRoute(j);return Math.round(r.filter(k=>j.done[k]).length/r.length*100);};
const ST_CLS={M1:'',M2:'info',M3:'warn',M4:'warn',M5:'info'}; // red stays for breakdown and safety
function stChip(j){const k=curStep(j);if(j.cancelled)return '<span class="chip">ปิดงาน (ไม่ดำเนินการ)</span>';if(!k)return '<span class="chip ok">ปิดงาน</span>';return `<span class="chip ${ST_CLS[k]}">${k} ${MSTEPS[k][1]}</span>`;}
function urgChip(j){const u=IURG[j.iurg];if(!u)return '';return `<span class="chip ${j.iurg==='S'?'sh':j.iurg==='Q'?'bad':j.iurg==='E'?'info':''}">${u[1]}</span>`;}
function catChip(j){return isDown(j)?'<span class="chip bad">M/C Repair (Breakdown)</span>':`<span class="chip">${esc(CSHORT[catOf(j)])}</span>`;}
/* เลขที่: MR<ปี ค.ศ. 2 หลัก>-<ลำดับ 4 หลัก> เช่น MR26-0123 (รันต่อทั้งปี เริ่ม 0001 ใหม่ทุกปี) */
const idPre=t=>'MR'+t.slice(2,4);

const assignAt=j=>addH(j.repAt,(DB.cfg.assignAfter[j.iurg]||60)/60);
// team names one per line; with more than one, the first (lead tech) carries a small "หลัก" tag
const teamL=t=>`<span class="tlist">${t.map((n,i)=>`<span><span class="tn">${esc(n)}</span>${t.length>1&&!i?'<em>หลัก</em>':''}</span>`).join('')}</span>`;
const canAssign=j=>curStep(j)==='M1'&&!j.techs.length&&(now()>=assignAt(j)||has('admin'));
const pool=()=>DB.jobs.filter(j=>!j.cancelled&&curStep(j)==='M1'&&!j.techs.length).sort((a,b)=>(a.iurg==='S'?0:1)-(b.iurg==='S'?0:1)||a.repAt.localeCompare(b.repAt));

/* ================= ผู้ใช้ / login (จำลอง: รหัสพนักงาน + PIN) ================= */
const ROLES={admin:'ผู้ดูแลระบบ',supervisor:'หัวหน้างาน',tech:'ช่างซ่อมบำรุง',design:'ทีม Design',tooling:'ทีม Tooling',viewer:'ดูอย่างเดียว'};
const GRADES=['G1','G2','G3','G4','G5','G6','G7'];
const GROLES=()=>Object.keys(ROLES).filter(k=>k!=='admin');
function gradeRoles(g,team){const r=((DB.cfg.gradeRoles||DEF_GRADE_ROLES)[g]||[]).filter(k=>k!=='admin');if(team&&!r.includes('tech'))r.push('tech');if(!r.length)r.push(team?'tech':'viewer');return r;}
function weakPin(pin){return /^\d{6}$/.test(pin)?'':'PIN ต้องเป็นตัวเลข 6 หลัก';} // any 6 digits, repeats and runs allowed
function ensureUsers(){if(!Array.isArray(DB.users))DB.users=[];}
const needSetup=()=>!DB.cfg.setupDone;
let ME=null,lastAct=Date.now();
const meUser=()=>ME&&DB.users.find(u=>u.code===ME);
const has=r=>{const u=meUser();return !!u&&u.roles.includes(r);};
const tName=u=>u?(u.team||u.name):'';
const TECHS=()=>DB.users.filter(u=>u.active&&u.roles.includes('tech')).map(tName);
const isTech=()=>has('tech')||has('admin'); // the admin can also claim, join and update jobs
const isSup=()=>has('supervisor')||has('admin');
const canExport=()=>isTech()||isSup();
let tvMode=false;
const NAV=[
 {g:'ติดตามงาน'},{v:'home',ic:'overview',t:'ภาพรวม'},{v:'list',ic:'list',t:'รายการงาน',s:'รายการ'},{v:'report',ic:'pie',t:'รายงานประจำเดือน',s:'รายงาน'},{v:'tpm',ic:'tpm',t:'ทบทวน TPM',s:'TPM'},
 {g:'แจ้งซ่อม'},{v:'new',ic:'plus',t:'แจ้งซ่อมเครื่องจักร',s:'แจ้งซ่อม',pub:true},
 {g:'Check Sheet'},{v:'checksheet',ic:'doc',t:'TPM Check Sheet',s:'Check Sheet'},
 {g:'ช่างซ่อมบำรุง'},{v:'mine',ic:'mine',t:'งานของฉัน',roles:['tech','supervisor','admin'],badge:true},
 {g:'ข้อมูล'},{v:'data',ic:'data',t:'นำเข้า / นำออก',s:'ข้อมูล',roles:['supervisor','admin']},{v:'users',ic:'users',t:'จัดการผู้ใช้',s:'ผู้ใช้',roles:['admin']},{v:'settings',ic:'settings',t:'ตั้งค่า',roles:['admin']}];
const HIDDEN={scan:{v:'scan',pub:true},qr:{v:'qr',roles:['supervisor','admin']}}; // pages reached by link, not by the menu
const canView=v=>{const n=NAV.find(x=>x.v===v)||HIDDEN[v];if(!n)return false;if(n.pub)return true;if(!ME)return false;return !n.roles||n.roles.some(has);};
function logLogin(code,ok,why){const l={at:new Date().toISOString(),code:String(code||'').slice(0,12),ok:!!ok,why:why||''};DB.loginLog.unshift(l);DB.loginLog=DB.loginLog.slice(0,300);FB.db.collection('loginLog').add(l).catch(()=>{});}
function startSession(code){ME=code;lastAct=Date.now();}
function logout(msg){if(tvMode)setTvMode(false);if(typeof stopCheckSheetListeners==='function')stopCheckSheetListeners();ME=null;stopData();DB.users=[];FB.auth.signOut().catch(()=>{});closeCameraModal();closeLightbox();$('#modal').hidden=true;curJob=null;showLogin=false;openAfter='';afterLogin=null;curView='new';renderShell();if(msg)toast(msg);}
['mousemove','keydown','click','touchstart','scroll'].forEach(ev=>document.addEventListener(ev,()=>{lastAct=Date.now();},{passive:true}));
// the Overview on a large screen (or Full-Screen TV mode) is a wall display: it stays signed in
const wallMode=()=>tvMode||(curView==='home'&&matchMedia('(min-width:1100px) and (min-height:650px)').matches);
setInterval(()=>{const lim=DB.cfg.idleMin===undefined||DB.cfg.idleMin===null?15:+DB.cfg.idleMin;if(ME&&lim>0&&!wallMode()&&Date.now()-lastAct>lim*60000)logout(`ออกจากระบบอัตโนมัติ (ไม่ได้ใช้งาน ${lim} นาที)`);},15000);

/* ----- login screen ----- */
let lgStage='code',lgCode='',lgPin='',lgMsg='',lgNew='',showLogin=false,afterLogin=null,LG=null,lgBusy=false;
function setupView(){return `<div class="login"><div class="lbox">
  <img src="assets/logo.png" alt="Orbray" class="llogo"><div class="lname">ตั้งค่าครั้งแรก</div><div class="lsub">ยังไม่มีผู้ดูแลระบบ สร้างบัญชีผู้ดูแลระบบคนแรกก่อน<br>แล้วเพิ่มผู้ใช้คนอื่นที่หน้า "จัดการผู้ใช้"</div>
  <div style="display:grid;gap:10px;text-align:left"><label>รหัสพนักงาน<input id="suCode" inputmode="numeric" autocomplete="off"></label><label>ชื่อที่แสดง<input id="suName" autocomplete="off"></label>
  <label>PIN (ตัวเลข 6 หลัก)<input id="suPin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-pin></label><label>ยืนยัน PIN<input id="suPin2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-pin></label></div>
  ${lgMsg?`<div class="lerr">${lgMsg}</div>`:''}<button type="button" class="btn pri wide" id="suGo" style="margin-top:14px" ${lgBusy?'disabled':''}>${lgBusy?'กำลังสร้างบัญชี…':'สร้างบัญชีผู้ดูแลระบบ'}</button>
  <button type="button" class="ldemo-t" id="lgHome" style="margin-top:14px">← กลับไปหน้าแจ้งซ่อม</button></div></div>`;}
function bindSetup(){$('#lgHome').onclick=()=>{showLogin=false;lgMsg='';curView='new';renderShell();};$('#suCode').focus();
 $('#suGo').onclick=async()=>{const code=$('#suCode').value.trim(),name=$('#suName').value.trim(),p=$('#suPin').value,p2=$('#suPin2').value;const fail=m=>{lgMsg=m;lgBusy=false;loggingIn=false;renderShell();};
  if(!/^\d{3,10}$/.test(code))return fail('รหัสพนักงานต้องเป็นตัวเลข 3–10 หลัก');if(!name)return fail('กรอกชื่อที่แสดง');const w=weakPin(p,code);if(w)return fail(w);if(p!==p2)return fail('PIN ไม่ตรงกัน');
  lgBusy=true;loggingIn=true;lgMsg='';renderShell();const email=FB.emailOf(code);
  try{let cred;try{cred=await FB.auth.createUserWithEmailAndPassword(email,p);}catch(e){if(!/email-already-in-use/.test(e.code))throw e;cred=await FB.auth.signInWithEmailAndPassword(email,p);}
   const u={code,name,roles:['admin'],grade:'',position:'',team:'',active:true,mustChange:false,created:new Date().toISOString(),lastLogin:'',seen:[],uid:cred.user.uid,email};
   const b=FB.db.batch();b.set(FB.db.collection('users').doc(code),u);b.set(FB.db.collection('logins').doc(code),{name,email,active:true,locked:false,fails:0});
   DB.cfg.setupDone=true;b.set(FB.db.collection('config').doc('app'),DB.cfg);await b.commit();
   lgBusy=false;logLogin(code,true,'สร้างผู้ดูแลระบบคนแรก');afterLogin='users';finishLogin(u);}
  catch(e){DB.cfg.setupDone=false;try{await FB.auth.signOut();}catch(_){}fail(FB.msg(e));}};}
function loginView(){
 const dots=n=>`<div class="pdots">${Array.from({length:6},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`;
 const kp=`<div class="kpad">${[1,2,3,4,5,6,7,8,9,'C',0,'⌫'].map(k=>`<button type="button" data-k="${k}">${k}</button>`).join('')}</div>`;
 let body='';
 if(lgStage==='code')body=`<input id="lgCode" inputmode="numeric" autocomplete="off" placeholder="รหัสพนักงาน" value="${esc(lgCode)}" class="bigin"><button type="button" class="btn pri wide" id="lgNext" ${lgBusy?'disabled':''}>${lgBusy?'กำลังตรวจสอบ…':'ถัดไป'}</button>`;
 if(lgStage==='pin')body=`<p class="lhi">สวัสดี <b>${esc(LG?LG.name:'')}</b> · <a href="#" id="lgBack">ไม่ใช่ฉัน</a></p>${dots(lgPin.length)}${kp}<button type="button" class="btn pri wide" id="lgGo" ${lgBusy?'disabled':''}>${lgBusy?'กำลังเข้าสู่ระบบ…':'เข้าสู่ระบบ'}</button>`;
 if(lgStage==='new'||lgStage==='confirm')body=`<p class="lhi">${lgStage==='new'?'ตั้ง PIN ใหม่ 6 หลัก':'ยืนยัน PIN ใหม่อีกครั้ง'}</p>${dots(lgPin.length)}${kp}<button type="button" class="btn pri wide" id="lgGo" ${lgBusy?'disabled':''}>${lgStage==='new'?'ถัดไป':'ยืนยัน'}</button>`;
 return `<div class="login"><div class="lbox">
  <img src="assets/logo.png" alt="Orbray" class="llogo">
  <div class="lname">Production Technology<br>Machine</div>
  <div class="lsub">สำหรับทีมซ่อมบำรุง หัวหน้างาน และผู้ดูแลระบบ</div>
  ${body}${lgMsg?`<div class="lerr">${lgMsg}</div>`:''}
  <button type="button" class="ldemo-t" id="lgHome" style="margin-top:14px">← กลับไปหน้าแจ้งซ่อม</button>
 </div></div>`;}
async function cancelLogin(m){loggingIn=false;lgBusy=false;try{await FB.auth.signOut();}catch(e){}lgStage='code';lgPin='';lgMsg=m||'';renderShell();}
function bindLogin(){
 const set=()=>renderShell();
 $('#lgHome').onclick=()=>{if(lgStage==='new'||lgStage==='confirm')cancelLogin();showLogin=false;lgStage='code';lgPin='';lgMsg='';curView='new';set();};
 if($('#lgCode')){$('#lgCode').focus();$('#lgCode').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#lgNext').click();}};
  $('#lgNext').onclick=async()=>{if(lgBusy)return;lgCode=$('#lgCode').value.trim();if(!/^\d{3,10}$/.test(lgCode)){lgMsg='รหัสพนักงานต้องเป็นตัวเลข 3–10 หลัก';return set();}
   lgBusy=true;lgMsg='';set();let L=null;
   try{const d=await FB.db.collection('logins').doc(lgCode).get();L=d.exists?d.data():null;}catch(e){lgBusy=false;lgMsg=FB.msg(e);return set();}
   lgBusy=false;
   if(!L){lgMsg='ไม่พบรหัสพนักงานนี้';logLogin(lgCode,false,'ไม่พบรหัส');return set();}
   if(!L.active){lgMsg='บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแลระบบ';return set();}
   if(L.locked){lgMsg='บัญชีถูกล็อกเพราะกรอก PIN ผิดหลายครั้ง ติดต่อผู้ดูแลระบบเพื่อปลดล็อก';return set();}
   LG=L;lgMsg='';lgPin='';lgStage='pin';set();};}
 if($('#lgBack'))$('#lgBack').onclick=e=>{e.preventDefault();lgStage='code';lgPin='';lgMsg='';set();};
 const press=k=>{if(lgBusy)return;if(k==='C')lgPin='';else if(k==='⌫')lgPin=lgPin.slice(0,-1);else if(lgPin.length<6)lgPin+=k;lgMsg='';
  document.querySelectorAll('.pdots i').forEach((d,i)=>d.classList.toggle('on',i<lgPin.length));const n=document.querySelector('.lerr');if(n)n.remove();};
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>press(String(b.dataset.k)));
 document.onkeydown=e=>{if(ME||lgStage==='code'||!showLogin)return;if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('⌫');else if(e.key==='Enter'&&$('#lgGo')){e.preventDefault();$('#lgGo').click();}};
 if($('#lgGo'))$('#lgGo').onclick=async()=>{if(lgBusy||!LG)return;const mf=DB.cfg.maxFail||5;
  if(lgStage==='pin'){
   if(lgPin.length!==6){lgMsg='กรอก PIN ให้ครบ 6 หลัก';return set();}
   lgBusy=true;loggingIn=true;set();
   try{await FB.auth.signInWithEmailAndPassword(LG.email,lgPin);}
   catch(e){lgBusy=false;loggingIn=false;lgPin='';
    if(/wrong-password|invalid-credential|invalid-login-credentials|user-not-found/.test(e.code||'')){const f=(LG.fails||0)+1,canLock=lgCode!==OWNER,lock=canLock&&f>=mf;LG.fails=f;
     FB.db.collection('logins').doc(lgCode).update(lock?{fails:f,locked:true}:{fails:f}).catch(()=>{});logLogin(lgCode,false,'PIN ผิด');
     if(lock){lgStage='code';lgMsg=`กรอก PIN ผิด ${mf} ครั้ง บัญชีถูกล็อกแล้ว ติดต่อผู้ดูแลระบบ`;logLogin(lgCode,false,'บัญชีถูกล็อก');}
     else if(!canLock)lgMsg='PIN ไม่ถูกต้อง';
     else lgMsg=`PIN ไม่ถูกต้อง (เหลืออีก ${mf-f} ครั้งก่อนบัญชีถูกล็อก)`;}
    else lgMsg=FB.msg(e);return set();}
   let u=null;try{const d=await FB.db.collection('users').doc(lgCode).get();u=d.exists?d.data():null;}catch(e){return cancelLogin(FB.msg(e));}
   if(!u||!u.active||u.uid!==FB.auth.currentUser.uid)return cancelLogin('บัญชีนี้ใช้งานไม่ได้ ติดต่อผู้ดูแลระบบ');
   lgBusy=false;LG.user=u;
   if(u.mustChange&&DB.cfg.forceChange!==false){lgStage='new';lgPin='';lgMsg='';return set();}
   return finishLogin(u);}
  if(lgStage==='new'){const w=weakPin(lgPin,lgCode);if(w){lgMsg=w;lgPin='';return set();}lgNew=lgPin;lgPin='';lgStage='confirm';lgMsg='';return set();}
  if(lgStage==='confirm'){if(lgPin!==lgNew){lgMsg='PIN ไม่ตรงกัน กรุณาตั้งใหม่';lgPin='';lgStage='new';return set();}
   lgBusy=true;set();
   try{await FB.auth.currentUser.updatePassword(lgPin);await FB.db.collection('users').doc(lgCode).set({mustChange:false},{merge:true});}catch(e){lgBusy=false;lgPin='';lgStage='new';lgMsg=FB.msg(e);return set();}
   lgBusy=false;const u=LG.user;u.mustChange=false;logLogin(u.code,true,'ตั้ง PIN ใหม่');finishLogin(u);}};}
function finishLogin(u){loggingIn=false;u.lastLogin=new Date().toISOString();DB.users=[u];startSession(u.code);startData();
 FB.db.collection('users').doc(u.code).set({lastLogin:u.lastLogin},{merge:true}).catch(()=>{});FB.db.collection('logins').doc(u.code).update({fails:0}).catch(()=>{});
 logLogin(u.code,true,'เข้าสู่ระบบ');lgStage='code';lgCode='';lgPin='';lgMsg='';LG=null;showLogin=false;
 curView=afterLogin&&canView(afterLogin)?afterLogin:'home';afterLogin=null;renderShell();toast(`ยินดีต้อนรับ ${u.name}`);
 try{if('Notification' in window&&Notification.permission==='default'&&(has('tech')||isSup()))Notification.requestPermission();}catch(e){}}
function pinDialog(){const u=meUser();const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box"><h2 style="margin:0 0 8px">เปลี่ยน PIN</h2><div style="display:grid;gap:8px"><label>PIN ปัจจุบัน<input type="password" inputmode="numeric" id="p0" pattern="[0-9]*" autocomplete="off" data-pin></label><label>PIN ใหม่ (6 หลัก)<input type="password" inputmode="numeric" id="p1" pattern="[0-9]*" autocomplete="off" data-pin></label><label>ยืนยัน PIN ใหม่<input type="password" inputmode="numeric" id="p2" pattern="[0-9]*" autocomplete="off" data-pin></label></div><div id="pm"></div><div class="actions"><button class="btn" data-a="0">ยกเลิก</button><button class="btn pri" data-a="1">บันทึก PIN</button></div></div>`;
 document.body.appendChild(d);d.querySelector('#p0').focus();
 d.onclick=async e=>{const a=e.target.dataset.a;if(a==='0')d.remove();if(a==='1'){const p0=d.querySelector('#p0').value,p1=d.querySelector('#p1').value,p2=d.querySelector('#p2').value;const msg=t=>d.querySelector('#pm').innerHTML=`<div class="note bad mt">${t}</div>`;
  const w=weakPin(p1,u.code);if(w)return msg(w);if(p1!==p2)return msg('PIN ใหม่ไม่ตรงกัน');const cu=FB.auth.currentUser;e.target.disabled=true;
  try{await cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cu.email,p0));}catch(err){e.target.disabled=false;return msg(/wrong-password|invalid-credential|invalid-login/.test(err.code||'')?'PIN ปัจจุบันไม่ถูกต้อง':FB.msg(err));}
  try{await cu.updatePassword(p1);}catch(err){e.target.disabled=false;return msg(FB.msg(err));}
  logLogin(u.code,true,'เปลี่ยน PIN');d.remove();toast('เปลี่ยน PIN แล้ว');}};}

/* ================= shell / router ================= */
let curView='new';
const VIEWS={report:vReport,scan:vScan,qr:vQr,new:vNew,mine:vMine,home:vHome,list:vList,tpm:vTpm,checksheet:vCheckSheet,data:vData,users:vUsers,settings:vSettings};
const AFTER={report:bindReport,scan:bindScan,qr:bindQr,new:bindNew,home:bindHome,list:bindList,tpm:bindTpm,checksheet:bindCheckSheet,data:bindData,users:bindUsers,settings:bindSettings};
/* phones: the bottom bar keeps 4 main pages; the rest open from 'เพิ่มเติม' */
const MAIN_TABS=['home','list','new','mine'];
function moreSheet(){let m=$('#moreSheet');const b=$('#navMore');if(m){m.remove();b.setAttribute('aria-expanded','false');return;}
 m=document.createElement('div');m.id='moreSheet';m.className='moresheet';m.setAttribute('role','menu');
 m.innerHTML=NAV.filter(n=>n.v&&!MAIN_TABS.includes(n.v)&&canView(n.v)).map(n=>`<button role="menuitem" data-go="${n.v}" class="${curView===n.v?'on':''}">${ico(n.ic)}<span>${n.t}</span></button>`).join('');
 document.body.appendChild(m);b.setAttribute('aria-expanded','true');
 m.onclick=e=>{const x=e.target.closest('[data-go]');if(x){m.remove();b.setAttribute('aria-expanded','false');go(x.dataset.go);}};}
document.addEventListener('click',e=>{const m=$('#moreSheet');if(m&&!m.contains(e.target)&&!(e.target.closest&&e.target.closest('#navMore'))){m.remove();const b=$('#navMore');if(b)b.setAttribute('aria-expanded','false');}});
function syncNavActive(){
 document.querySelectorAll('#nav a[data-v]').forEach(a=>a.classList.toggle('on',a.dataset.v===curView));
}
function setTvMode(on){
 tvMode=!!on;
 document.documentElement.classList.toggle('tv-mode',tvMode);
 const btn=$('#tvBtn');
 if(btn){btn.classList.toggle('on',tvMode);btn.title=tvMode?'ออกจากโหมดหน้าจอเต็ม':'โหมดแสดงผล Dashboard เต็มหน้าจอ';}
 let ex=$('#tvExit');
 if(tvMode){
  if(ME&&curView!=='home')go('home');
  if(!ex){ex=document.createElement('button');ex.type='button';ex.id='tvExit';ex.className='tv-exit';ex.title='ออกจากโหมดหน้าจอเต็ม (Esc)';ex.setAttribute('aria-label','ออกจากโหมดหน้าจอเต็ม');ex.innerHTML=`${ico('exitfs')}<span>ออกจากเต็มจอ</span>`;ex.onclick=()=>setTvMode(false);document.body.appendChild(ex);}
  const el=document.documentElement;
  if(!document.fullscreenElement&&el.requestFullscreen){el.requestFullscreen().catch(()=>{});}
 }else{
  if(ex)ex.remove();
  if(document.fullscreenElement&&document.exitFullscreen){document.exitFullscreen().catch(()=>{});}
 }
 reqFitZoom();
 setTimeout(reqFitZoom,120);
 setTimeout(reqFitZoom,360);
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&tvMode)setTvMode(false);reqFitZoom();setTimeout(reqFitZoom,150);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tvMode){const m=$('#modal');if(m&&!m.hidden)return;setTvMode(false);}});
function renderShell(){
 const app=document.querySelector('.app'),top=document.querySelector('.top');
 if(showLogin&&!ME){app.hidden=true;top.hidden=true;$('#loginBox').hidden=false;if(needSetup()){$('#loginBox').innerHTML=setupView();bindSetup();}else{$('#loginBox').innerHTML=loginView();bindLogin();}return;}
 top.hidden=false;document.body.classList.toggle('anon',!ME);$('#loginBox').hidden=true;$('#loginBox').innerHTML='';document.onkeydown=null;app.hidden=false;
 const u=meUser();
 // signed out: only the pages an operator can use (padlocked items were noise); a group with nothing left is dropped
 const shown=NAV.filter(n=>n.g||canView(n.v)).filter((n,i,L)=>!n.g||(L[i+1]&&!L[i+1].g));
 $('#nav').innerHTML=shown.map(n=>{if(n.g)return `<div class="grp">${n.g}</div>`;
  return `<a href="#${n.v}" data-v="${n.v}"><span class="ic">${ico(n.ic)}</span><span class="tl">${n.t}</span><span class="ts">${n.s||n.t}</span>${n.badge?'<span class="badge" id="poolBadge" hidden>0</span>':''}</a>`;}).join('')+(ME?`<button type="button" class="nmore" id="navMore" aria-haspopup="menu" aria-expanded="false"><span class="ic">${ico('menu')}</span><span class="ts">เพิ่มเติม</span></button>`:'<button type="button" class="btn pri nlogin" id="navLogin">เข้าสู่ระบบ (ทีมซ่อมบำรุง)</button>');
 document.querySelectorAll('#nav .grp').forEach(g=>{let n=g.nextElementSibling,any=false;while(n&&!n.classList.contains('grp')){if(n.tagName==='A')any=true;n=n.nextElementSibling;}g.hidden=!any;});
 if($('#navLogin'))$('#navLogin').onclick=()=>{afterLogin=null;showLogin=true;renderShell();};
 if($('#navMore'))$('#navMore').onclick=e=>{e.stopPropagation();moreSheet();};
 // links out: the start page and quick page screenshot (icon-only), shown signed in or not
 const out=`<a class="ib" href="../index.html" title="หน้าแรก" aria-label="กลับหน้าแรก">${ico('home')}</a><button type="button" class="ib" id="guideBtn" title="คู่มือการใช้งาน / User guide" aria-label="คู่มือการใช้งาน">${ico('help')}</button><button type="button" class="ib" id="pageCap" title="แคปภาพหน้านี้เป็น PNG" aria-label="แคปภาพหน้านี้เป็น PNG">${PH_ICO.cam}</button>`;
 $('#who').innerHTML=out+(u?`<button type="button" class="ib${tvMode?' on':''}" id="tvBtn" title="โหมดแสดงผล Dashboard เต็มหน้าจอ" aria-label="โหมดแสดงผล Dashboard เต็มหน้าจอ">${ico('fullscreen')}</button>${has('admin')?Chrome.previewBtn():''}<button class="bell ib" id="bell" title="การแจ้งเตือน" aria-label="การแจ้งเตือน">${ico('bell')}<span id="bellN" hidden></span></button>
  ${Chrome.userMenu(u,[{id:'myPin',ic:'key',t:'เปลี่ยน PIN'},{id:'lgOut',ic:'logout',t:'ออกจากระบบ',cls:'danger'}])}`
  :`<button class="btn sm pri" id="topLogin">เข้าสู่ระบบ</button>`);
 if($('#pageCap'))$('#pageCap').onclick=captureCurrentPage;
 $('#guideBtn').onclick=()=>window.guideDialog&&guideDialog();
 if(u){Chrome.bindMenu();$('#lgOut').onclick=()=>logout('ออกจากระบบแล้ว');$('#myPin').onclick=pinDialog;$('#bell').onclick=e=>{e.stopPropagation();toggleNotif();};
  if($('#tvBtn'))$('#tvBtn').onclick=()=>setTvMode(!tvMode);
  if($('#mobPrev'))$('#mobPrev').onclick=Chrome.mobilePreview;}
 else $('#topLogin').onclick=()=>{afterLogin=null;showLogin=true;renderShell();};
 if(!canView(curView))curView=ME?'home':'new';
 route();}
const crumb=v=>{let g='';for(const n of NAV){if(n.g)g=n.g;else if(n.v===v)return `<p class="crumb">${g} / ${n.t}</p>`;}return '';};
let fitRaf=0;
function fitZoom(){
 const root=document.documentElement,isTv=root.classList.contains('tv-mode');
 const top=document.querySelector('.top'),topH=isTv?0:(top?Math.ceil(top.getBoundingClientRect().height):64);
 root.style.setProperty('--top-h',topH+'px');
 const mob=innerWidth<=880&&!isTv;
 const nav=document.getElementById('nav'),nw=(!mob&&!isTv&&nav&&nav.offsetParent)?nav.offsetWidth:0;
 const avW=Math.max(320,innerWidth-nw);
 const avH=Math.max(320,innerHeight-topH);
 if(mob){
  root.style.setProperty('--fz','1');
  root.style.setProperty('--fw','100%');
  root.style.setProperty('--fh','auto');
  root.style.setProperty('--nz','1');
  root.style.setProperty('--pz','1');
  if(typeof window.fitCheckSheet==='function')window.fitCheckSheet();
  return;
 }
 // Exact pixel Fit-Screen for Overview (.dash): virtual canvas is always >= 1520x860, scaled uniformly so vw*fz === avW and vh*fz === avH on EVERY monitor/DPI
 const fz=Math.max(.42,Math.min(2.4,avW/1520,avH/860));
 const fw=(avW/fz).toFixed(2),fh=(avH/fz).toFixed(2);
 root.style.setProperty('--fz',fz.toFixed(5));
 root.style.setProperty('--fw',fw+'px');
 root.style.setProperty('--fh',fh+'px');
 const pz=Math.max(.80,Math.min(1,avW/1260)*(curView==='list'?.9:1)); // job list reads like 90% browser zoom (user request)
 root.style.setProperty('--pz',pz.toFixed(3));
 let nz=Math.max(.64,Math.min(1,(avW-40)/1120,(avH-24)/740));
 if(curView==='new'){
  const wrap=document.querySelector('body.v-new .new-wrap'),cr=document.querySelector('body.v-new .crumb');
  if(wrap){
   const needH=(cr?cr.offsetHeight:0)+wrap.offsetHeight+36;
   nz=Math.max(.62,Math.min(1,(avW-40)/1120,(avH-16)/Math.max(600,needH)));
  }
 }
 root.style.setProperty('--nz',nz.toFixed(3));
 if(typeof window.fitCheckSheet==='function')window.fitCheckSheet();
 evenJobCols(); // column widths depend on the zoom just set
}
function reqFitZoom(){if(fitRaf)cancelAnimationFrame(fitRaf);fitRaf=requestAnimationFrame(()=>{fitRaf=0;fitZoom();});}
addEventListener('resize',reqFitZoom);
addEventListener('orientationchange',reqFitZoom);
if(window.visualViewport)window.visualViewport.addEventListener('resize',reqFitZoom);
/* job tables: size each column to its content, then share the spare width equally between the gaps (the last column stays flush right) */
let ejT=0;addEventListener('resize',()=>{clearTimeout(ejT);ejT=setTimeout(evenJobCols,120);});
function evenJobCols(){document.querySelectorAll('table.jtab,table.even').forEach(t=>{const cols=[...t.querySelectorAll('col')];if(!cols.length)return;
 cols.forEach(c=>c.style.width='');t.style.tableLayout='';t.style.width='';
 if(innerWidth<=720||!t.offsetParent)return; // phones show one card per job
 const box=t.parentElement.clientWidth;t.style.tableLayout='auto';t.style.width='auto';
 const ws=[...t.tHead.rows[0].cells].map(c=>c.getBoundingClientRect().width),extra=(box-ws.reduce((x,w)=>x+w,0))/(ws.length-1);
 t.style.width='';t.style.tableLayout='';if(extra<0)return; // too narrow: keep the CSS percentages
 cols.forEach((c,i)=>c.style.width=(ws[i]+(i<ws.length-1?extra:0))+'px');t.style.tableLayout='fixed';});}
if(window.ResizeObserver){const _m=document.getElementById('main');if(_m)new ResizeObserver(reqFitZoom).observe(_m);}
/* Re-fit immediately when dragging window across monitors with different DPI/scaling */
(function watchDpr(){
 if(!window.matchMedia)return;
 let mq=null;
 const bind=()=>{
  if(mq&&mq.removeEventListener)mq.removeEventListener('change',onChg);
  mq=matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  if(mq.addEventListener)mq.addEventListener('change',onChg,{once:true});
 };
 const onChg=()=>{reqFitZoom();setTimeout(reqFitZoom,120);bind();};
 bind();
})();
function route(){document.body.classList.toggle('v-home',curView==='home');document.body.classList.toggle('v-new',curView==='new');document.body.classList.toggle('v-users',curView==='users');document.body.classList.toggle('v-checksheet',curView==='checksheet');if(curView==='home')document.querySelectorAll('.pop').forEach(el=>el.remove());syncNavActive();
 if(ME&&!dataReady&&curView!=='new'&&curView!=='checksheet'){$('#main').innerHTML='<p class="loading" role="status">กำลังโหลดข้อมูลจากเซิร์ฟเวอร์…</p>';reqFitZoom();return;}
 $('#main').innerHTML=(curView==='home'?'':crumb(curView))+VIEWS[curView]();(AFTER[curView]||(()=>{}))();updateBell();reqFitZoom();evenJobCols();
 if(openAfter&&ME&&dataReady){const id=openAfter;openAfter='';if(location.hash.startsWith('#j='))try{history.replaceState(null,'','#'+curView);}catch(e){}if(DB.jobs.some(x=>x.id===id))openJob(id);else toast('ไม่พบใบแจ้งซ่อม '+id);}}
let openAfter='';
function go(v){if(!canView(v)){if(!ME){afterLogin=v;showLogin=true;renderShell();return;}v='home';}curView=v;const hash=v==='scan'?'m='+encodeURIComponent(scanM):v;try{history.replaceState(null,'','#'+hash);}catch(e){}route();window.scrollTo(0,0);}
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('#nav a[data-v]');if(!a)return;e.preventDefault();if(a.dataset.v==='list'){LF={q:'',st:'',z:'',c:''};page=0;}go(a.dataset.v);});

/* ================= tooltip ================= */
const tip=$('#gTip');tip.className='tip';
document.addEventListener('mousemove',e=>{const t=e.target.closest&&e.target.closest('[data-tip]');if(!t){tip.hidden=true;return;}
 tip.textContent=t.getAttribute('data-tip');tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;tip.style.left=x+'px';tip.style.top=y+'px';});

/* ================= หน้า: แจ้งซ่อม (สาธารณะ) ================= */
let lastDone=null,newPhotos=[],lastPhotoRes=null,phSeq=0;
const PH_ICO={
 cam:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
 img:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
 flip:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
 prev:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
 next:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
};
function vNew(){
 if(lastDone){const j=DB.jobs.find(x=>x.id===lastDone);if(j){const a=AMAP[j.m]||{},pr=lastPhotoRes&&lastPhotoRes.jobId===j.id?lastPhotoRes:null;
  const phNote=pr&&pr.total?(pr.failed.length
   ?`<div class="note warn ph-done-note"><div>บันทึกใบแจ้งซ่อมแล้ว แต่อัปโหลดรูปไม่สำเร็จ ${pr.failed.length} จาก ${pr.total} รูป${pr.failed[0]&&pr.failed[0].err?' ('+esc(pr.failed[0].err)+')':''} · ช่างสามารถเพิ่มรูปภายหลังได้ในหน้างาน</div><div class="ph-done-act"><button class="btn sm pri" id="dRetryPh" type="button">ลองอัปโหลดรูปที่เหลือ (${pr.failed.length} รูป)</button></div></div>`
   :`<div class="note ok ph-done-note">แนบรูปภาพหน้างานแล้ว ${pr.ok} รูป</div>`):'';
  return `<div class="card done-card"><div class="ok-ic">${ico('check')}</div><h1 style="margin:0">บันทึกใบแจ้งซ่อมแล้ว</h1><p class="m" style="margin:4px 0 6px">เลขที่ใบแจ้งซ่อม</p>
   <div class="bigno" id="dNo">${esc(j.id)}</div><div><button class="btn sm" id="dCopy" type="button">คัดลอกเลขที่</button></div>
   <div class="info"><div><small>เครื่อง</small>${esc(j.m)} ${esc(a.name||'')}</div><div><small>พื้นที่ / แผนก</small>${esc(ZSHORT[j.z]||'')}${j.dept?` (${esc(deptName(j.dept))})`:''}</div><div><small>ผู้แจ้ง</small>${esc(j.reqName)}</div><div><small>วันเวลาที่แจ้ง</small>${thDT(j.repAt)}</div><div class="wide"><small>สภาพและอาการ</small>${esc(j.reqNeed)}</div></div>
   ${phNote}
   <p class="m" style="margin:0 0 16px">เขียนเลขนี้ลงบนใบแจ้งซ่อมกระดาษ เพื่อใช้อ้างอิงและติดตามงาน · ระบบแจ้งเตือนช่างทุกคนแล้ว</p>
   <button class="btn pri" id="dNew" type="button">แจ้งซ่อมใบใหม่</button></div>`;}}
 return `<div class="new-wrap">
  <div class="new-head"><h1>แจ้งซ่อมเครื่องจักร</h1><p class="sub">กรอกจากใบแจ้งซ่อม · ไม่ต้องเข้าสู่ระบบ · บันทึกแล้วระบบจะรันเลขที่และแจ้งเตือนแผนกที่เกี่ยวข้องและทีมช่างอัตโนมัติ</p></div>
  <form class="card frm-sheet" id="frm" novalidate>
   <div class="frm-cols">
    <div class="frm-col">
     <div class="sec"><h2><span class="sn">1</span>ข้อมูลผู้แจ้ง (จากใบแจ้งซ่อม)</h2><div class="g2">
      <label><span>ชื่อผู้แจ้ง <b class="req">*</b></span><input type="text" name="reqName" autocomplete="off" maxlength="80" placeholder="เช่น สมชาย ใจดี"><em class="ferr"></em></label>
      <label><span>วันเวลาที่แจ้ง <b class="req">*</b></span><input type="datetime-local" name="repAt" value="${now()}"><em class="ferr"></em></label></div></div>
     <div class="sec"><h2><span class="sn">2</span>เครื่องจักร</h2><div class="g2">
      <label><span>แผนก</span><select name="dept"><option value="">เลือกแผนก</option>${[...new Set(Object.values(ZDEPT))].map(d=>`<option>${esc(d)}</option>`).join('')}</select></label>
      <label><span>พื้นที่</span><select name="area">${areaOpts('')}</select></label>
      <label class="full"><span>รหัส / ชื่อเครื่อง <b class="req">*</b></span><div class="cbx"><input type="text" name="mq" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="mList" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="80" placeholder="พิมพ์รหัสหรือชื่อเครื่อง เช่น CTS-009 หรือ PAIL"><input type="hidden" name="machine"><ul id="mList" class="cblist" role="listbox" aria-label="เครื่องจักรที่ตรงกับที่พิมพ์" hidden></ul></div><em class="ferr"></em></label></div>
      <div class="note minfo-bar" id="minfo">ยังไม่ได้เลือกเครื่อง</div></div>
    </div>
    <div class="frm-col frm-col-r">
     <div class="sec sec-sym"><h2><span class="sn">3</span>สภาพและอาการ</h2>
      <label class="sym-field"><span>รายละเอียดสภาพเครื่องและอาการที่พบ <b class="req">*</b></span><textarea name="reqNeed" maxlength="1000" placeholder="เขียนตามที่ผู้แจ้งระบุในใบแจ้งซ่อม เช่น เครื่องหยุด ขึ้น Alarm ที่หน้าจอ มีเสียงดังที่ Spindle"></textarea><em class="ferr"></em></label>
      <div class="sugg" id="sugg" hidden><span class="m">เลือกจากที่เคยแจ้ง</span><div id="suggL"></div></div>
      <div class="ph-block" id="phBlock">
       <div class="ph-row">
        <div class="ph-head"><span class="ph-label">รูปภาพหน้างาน / อาการที่พบ <span class="m">(ไม่บังคับ · แนบได้ไม่จำกัด)</span></span><span class="ph-cnt" id="phCnt" hidden></span></div>
        <div class="ph-bar">
         <button type="button" class="btn sm ph-btn" id="phCamBtn">${PH_ICO.cam}<span>ถ่ายรูปหน้างาน</span></button>
         <button type="button" class="btn sm ph-btn" id="phPickBtn">${PH_ICO.img}<span>แนบรูปภาพ</span></button>
         <input type="file" id="phPick" accept="image/*" multiple hidden>
        </div>
       </div>
       <div class="ph-prog" id="phProg" role="status" hidden><span id="phProgT"></span><div class="ph-pbar"><i id="phProgB"></i></div></div>
       <div class="ph-grid" id="phGrid" hidden></div>
      </div></div>
    </div>
   </div>
   <div class="sec sec-type"><h2><span class="sn">4</span>ประเภทงาน</h2>
    <div class="choice" id="typeChoice">${CATS.map(([v,t,d])=>`<label><input type="radio" name="cat" value="${esc(v)}"><span>${esc(v==='M/C Repair'?'Repair':v)}<small>${esc(t)}: ${esc(d)}</small></span></label>`).join('')}</div><em class="ferr" data-for="cat"></em></div>
   <div class="frm-foot"><p class="m">ช่างจะยืนยันประเภทงานและประเมินความเร่งด่วนตอนตรวจสอบ</p><div class="actions"><button type="button" class="btn" id="frmReset">ล้างฟอร์ม</button><button type="button" class="btn pri" id="frmGo">บันทึกใบแจ้งซ่อม</button></div></div>
  </form></div>`;}
function bindNew(){
 if($('#dNew')){$('#dNew').onclick=()=>{lastDone=null;lastPhotoRes=null;newPhotos=[];route();setTimeout(()=>{const f=$('#frm');if(f)f.reqName.focus();},0);};
  $('#dCopy').onclick=()=>{const t=$('#dNo').textContent,ok=()=>toast('คัดลอก '+t+' แล้ว');try{navigator.clipboard.writeText(t).then(ok,()=>{});}catch(e){}};
  if($('#dRetryPh')&&lastPhotoRes){$('#dRetryPh').onclick=async()=>{const btn=$('#dRetryPh'),pr=lastPhotoRes,todo=pr.failed.slice();if(!todo.length)return;
   btn.disabled=true;const still=[];
   for(let i=0;i<todo.length;i++){btn.textContent=`กำลังอัปโหลดรูป ${i+1}/${todo.length}…`;
    try{await FB.photos.add({jobId:pr.jobId,data:todo[i].photo.data,name:todo[i].photo.name,at:new Date().toISOString(),by:pr.by});pr.ok++;}
    catch(e){still.push({photo:todo[i].photo,err:FB.msg(e)});}}
   pr.failed=still;if(!still.length)toast(`อัปโหลดรูปที่เหลือสำเร็จแล้ว (${pr.ok} รูป)`);else toast(`อัปโหลดไม่สำเร็จ ${still.length} รูป`);route();};}
  return;}
 const frm=$('#frm');frm.onsubmit=e=>e.preventDefault();
 const mFrom=()=>AMAP[frm.machine.value]||null; // exact id: "BPM-001" and "BPM-001 (Motor)" are different machines
 /* machine field: type an id or a name, pick from the matches (area/department narrow the list) */
 const mq=frm.mq,mL=$('#mList'),mLabel=a=>a.id+'  '+a.name;let mHits=[],mAct=-1;
 const inScope=a=>{const ar=frm.area.value,d=frm.dept.value;return (!d||ZDEPT[a.z]===d)&&(!ar||a.z+'|'+a.area===ar);};
 const setArea=v=>{frm.area.innerHTML=areaOpts(frm.dept.value);frm.area.value=v;if(frm.area.value!==v)frm.area.value='';}; // area list follows the department
 const mOpen=on=>{mL.hidden=!on;mq.setAttribute('aria-expanded',on?'true':'false');if(!on){mAct=-1;mq.removeAttribute('aria-activedescendant');}};
 const mPaint=()=>{mL.querySelectorAll('[role=option]').forEach((li,i)=>{li.classList.toggle('act',i===mAct);li.setAttribute('aria-selected',i===mAct?'true':'false');});
  const li=mL.children[mAct];if(li&&li.id){mq.setAttribute('aria-activedescendant',li.id);li.scrollIntoView({block:'nearest'});}};
 const mList=()=>{const q=mq.value.trim().toLowerCase(),rk=a=>{const i=a.id.toLowerCase(),n=a.name.toLowerCase();return !q?3:i===q?0:i.startsWith(q)?1:i.includes(q)?2:n.includes(q)?4:(i+' '+n).includes(q)?5:9;};
  mHits=ASSETS.filter(inScope).map(a=>[rk(a),a]).filter(x=>x[0]<9).sort((x,y)=>x[0]-y[0]||x[1].id.localeCompare(y[1].id)).slice(0,60).map(x=>x[1]);mAct=mHits.length&&q?0:-1;
  mL.innerHTML=mHits.length?mHits.map((a,i)=>`<li role="option" id="mo${i}" data-id="${esc(a.id)}" aria-selected="false"><b>${esc(a.id)}</b><span>${esc(a.name)}</span><small>${esc(ZSHORT[a.z]||'')} · ${esc(a.area)}</small></li>`).join('')
   :`<li class="cbnone" role="presentation">ไม่พบเครื่องที่ตรงกับ "${esc(mq.value.trim())}"${frm.area.value||frm.dept.value?' ในแผนก/พื้นที่ที่เลือก':''}</li>`;mOpen(true);mPaint();};
 const mPick=a=>{frm.machine.value=a?a.id:'';mq.value=a?mLabel(a):'';mOpen(false);mq.classList.remove('err');const er=mq.closest('label').querySelector('.ferr');if(er)er.textContent='';sync();};
 mq.addEventListener('input',()=>{frm.machine.value='';mList();}); // typing never jumps the text; a pick (click, Enter, or leaving the field on an exact id) sets the machine
 mq.addEventListener('focus',()=>{if(!frm.machine.value)mList();});
 mq.addEventListener('keydown',e=>{const open=!mL.hidden;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open)return mList();if(!mHits.length)return;mAct=(mAct+(e.key==='ArrowDown'?1:-1)+mHits.length)%mHits.length;mPaint();}
  else if(e.key==='Enter'){if(open&&mHits[mAct]){e.preventDefault();mPick(mHits[mAct]);}else if(open&&mHits.length===1){e.preventDefault();mPick(mHits[0]);}}
  else if(e.key==='Escape'&&open){e.preventDefault();mOpen(false);}});
 mL.addEventListener('pointerdown',e=>{const li=e.target.closest('[data-id]');if(!li)return;e.preventDefault();mPick(AMAP[li.dataset.id]);});
 mq.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement===mq)return;mOpen(false);
  if(!frm.machine.value&&mq.value.trim()){const a=AMAP[findM(mq.value)]||AMAP[findM(mq.value.split('  ')[0])]||(mHits.length===1?mHits[0]:null);if(a&&inScope(a))mPick(a);}},120));
 const fillM=()=>{const a=mFrom();if(a&&!inScope(a)){frm.machine.value='';mq.value='';lastM=null;}else if(a&&mq.value!==mLabel(a))mq.value=mLabel(a);if(!mL.hidden)mList();};
 let lastM=null;
 const sync=()=>{const a=mFrom();$('#minfo').innerHTML=a?`<b>${esc(a.id)}</b> ${esc(a.name)} · รุ่น ${esc(a.model||'–')} · พื้นที่ ${esc(a.area)}`:(mq.value.trim()?'เลือกเครื่องจากรายการที่ขึ้นมา':'ยังไม่ได้เลือกเครื่อง');
  if(a&&a!==lastM){frm.dept.value=ZDEPT[a.z]||'';setArea(a.z+'|'+a.area);fillM();}lastM=a;suggest();};
 frm.area.addEventListener('change',()=>{const v=frm.area.value,d=v&&ZDEPT[v.split('|')[0]];if(d&&frm.dept.value!==d){frm.dept.value=d;setArea(v);}fillM();sync();});
 frm.dept.addEventListener('change',()=>{setArea(frm.area.value);fillM();sync();});
 /* symptom suggestions: what this device typed before, plus earlier jobs (same machine first) */
 const hist=()=>{try{return JSON.parse(localStorage.getItem('md-need-hist')||'[]');}catch(e){return [];}};
 function suggest(){const a=mFrom(),q=frm.reqNeed.value.trim().toLowerCase(),sc={};
  const add=(t,w)=>{t=String(t||'').trim();if(t&&t.length<=160)sc[t]=(sc[t]||0)+w;};
  hist().forEach((t,i)=>add(t,30-i));DB.jobs.forEach(j=>add(j.reqNeed,a&&j.m===a.id?20:1));
  const off=new Set(DB.cfg.hideSugg||[]); // removed by the admin, hidden on every device
  const L=Object.keys(sc).filter(t=>!off.has(t)&&t.toLowerCase()!==q&&(!q||t.toLowerCase().includes(q))).sort((x,y)=>sc[y]-sc[x]).slice(0,8),adm=has('admin');
  $('#sugg').hidden=!L.length;$('#suggL').innerHTML=L.map(t=>adm?`<span class="sgw"><button type="button" class="sgc">${esc(t)}</button><button type="button" class="sgx" aria-label="ลบ &quot;${esc(t)}&quot; ออกจากรายการที่เคยแจ้ง" title="ลบออกจากรายการ">${ico('x')}</button></span>`:`<button type="button" class="sgc">${esc(t)}</button>`).join('');reqFitZoom();}
 $('#suggL').onclick=e=>{const x=e.target.closest('.sgx');
  if(x&&has('admin')){const t=x.previousElementSibling.textContent;DB.cfg.hideSugg=[t,...(DB.cfg.hideSugg||[]).filter(v=>v!==t)].slice(0,300);
   try{localStorage.setItem('md-need-hist',JSON.stringify(hist().filter(v=>v!==t)));}catch(er){}save();suggest();toast('ลบ "'+t.slice(0,40)+'" ออกจากรายการแล้ว');return;}
  const b=e.target.closest('.sgc');if(!b)return;frm.reqNeed.value=b.textContent;frm.reqNeed.dispatchEvent(new Event('input',{bubbles:true}));frm.reqNeed.focus();};
 /* photo queue on the public request form: unlimited count, client-side JPEG compression */
 let phBusy=false;
 const phGrid=$('#phGrid'),phCnt=$('#phCnt'),phProg=$('#phProg'),phProgT=$('#phProgT'),phProgB=$('#phProgB');
 const setPhProg=(txt,pct)=>{phProg.hidden=!txt;if(txt){phProgT.textContent=txt;phProgB.style.width=(pct||0)+'%';}};
 const setPhBusy=on=>{phBusy=on;['#phCamBtn','#phPickBtn','#frmGo','#frmReset'].forEach(s=>{const el=$(s);if(el)el.disabled=on;});};
 function paintNewPhotos(){
  phCnt.hidden=!newPhotos.length;phCnt.textContent=`แนบแล้ว ${newPhotos.length} รูป`;
  phGrid.hidden=!newPhotos.length;
  phGrid.innerHTML=newPhotos.map((p,i)=>`<div class="ph-item"><button type="button" class="ph-tile" data-nlb="${i}" aria-label="ดูรูปที่ ${i+1}"><img src="${p.data}" alt="${esc(p.name)}"></button><button type="button" class="ph-del" data-ndel="${p.id}" title="ลบรูปนี้" aria-label="ลบรูปที่ ${i+1}">×</button></div>`).join('');
  reqFitZoom();
 }
 async function queueFiles(list){
  const files=[...(list||[])];if(!files.length||phBusy)return;
  setPhBusy(true);let fail=0;
  try{for(let i=0;i<files.length;i++){
   setPhProg(`กำลังเตรียมรูป ${i+1}/${files.length}…`,Math.round((i+.5)/files.length*100));
   try{const r=await FB.photos.compress(files[i]);newPhotos.push({id:++phSeq,...r});paintNewPhotos();}
   catch(e){fail++;}}
  }finally{setPhProg('',0);setPhBusy(false);}
  if(fail)toast(`ไม่สามารถอ่านไฟล์รูปได้ ${fail} ไฟล์ (รองรับเฉพาะไฟล์รูปภาพ)`);
 }
 $('#phCamBtn').onclick=()=>{if(!phBusy)openCameraModal({onSnap:p=>{newPhotos.push({id:++phSeq,...p});paintNewPhotos();}});};
 $('#phPickBtn').onclick=()=>{if(!phBusy)$('#phPick').click();};
 $('#phPick').onchange=e=>{const f=e.target.files;queueFiles(f);e.target.value='';};
 phGrid.onclick=e=>{
  const del=e.target.closest('[data-ndel]');if(del){if(phBusy)return;const id=+del.dataset.ndel;newPhotos=newPhotos.filter(p=>p.id!==id);paintNewPhotos();return;}
  const tile=e.target.closest('[data-nlb]');if(tile)openLightbox(newPhotos,+tile.dataset.nlb);
 };
 paintNewPhotos();
 if(prefillM){const a=AMAP[prefillM];prefillM='';if(a)mPick(a);}
 frm.addEventListener('input',e=>{sync();const l=e.target.closest('label');if(l){const er=l.querySelector('.ferr');if(er)er.textContent='';}e.target.classList.remove('err');if(e.target.name==='cat'){frm.querySelector('[data-for=cat]').textContent='';$('#typeChoice').classList.remove('err');}});
 $('#frmReset').onclick=async()=>{const typed=frm.reqName.value.trim()||frm.reqNeed.value.trim()||mq.value.trim()||newPhotos.length;if(typed&&!await askDialog('<p>ล้างข้อมูลที่กรอกไว้ทั้งหมด?</p>','ล้างฟอร์ม'))return;newPhotos=[];route();};
 $('#frmGo').onclick=async()=>{if(phBusy)return;let ok=true;const er=(n,m)=>{ok=false;const el=frm.querySelector(`[name=${n}]`);if(n==='cat'){frm.querySelector('[data-for=cat]').textContent=m;$('#typeChoice').classList.add('err');return;}el.classList.add('err');el.closest('label').querySelector('.ferr').textContent=m;};
  const a=mFrom(),cat=(frm.querySelector('[name=cat]:checked')||{}).value,nw=now();
  if(!frm.reqName.value.trim())er('reqName','กรุณากรอกชื่อผู้แจ้ง');
  if(!frm.repAt.value)er('repAt','กรุณาระบุวันเวลา');else if(frm.repAt.value>addH(nw,.1))er('repAt','วันเวลาที่แจ้งต้องไม่เป็นอนาคต');
  if(!a)er('mq',mq.value.trim()?'ไม่พบเครื่องนี้ในทะเบียน เลือกจากรายการที่ขึ้นมา':'กรุณาพิมพ์หรือเลือกเครื่อง');
  if(!frm.reqNeed.value.trim())er('reqNeed','กรุณากรอกสภาพและอาการ');
  if(!cat)er('cat','กรุณาเลือกประเภทงาน');
  if(!ok){const f=frm.querySelector('.err');if(f)f.scrollIntoView({behavior:'smooth',block:'center'});return;}
  const t=frm.reqNeed.value.trim();
  try{localStorage.setItem('md-need-hist',JSON.stringify([t,...hist().filter(x=>x!==t)].slice(0,30)));}catch(e){}
  const j={id:'',m:a.id,z:a.z,dept:frm.dept.value||ZDEPT[a.z]||'',reqName:frm.reqName.value.trim(),repAt:frm.repAt.value,downAt:'',cat,syms:[],reqNeed:t,need:t,
   iurg:'',recAt:nw,recBy:ME||'',techs:[],route:'fix',done:{},log:[{t:nw,x:'บันทึกใบแจ้งซ่อม'+(ME?' [By '+(meUser()||{}).name+']':'')}],rcause:'',fix:''};
  const go=$('#frmGo'),queued=newPhotos.slice();
  setPhBusy(true);go.textContent='กำลังบันทึก…';
  let id;
  try{id=await addJob(j);}catch(e){setPhBusy(false);go.textContent='บันทึกใบแจ้งซ่อม';toast(FB.msg(e));return;}
  let upOk=0;const failed=[];
  if(queued.length){
   for(let i=0;i<queued.length;i++){
    const st=`กำลังอัปโหลดรูป ${i+1}/${queued.length}…`;
    go.textContent=st;setPhProg(st,Math.round((i+.5)/queued.length*100));
    try{await FB.photos.add({jobId:id,data:queued[i].data,name:queued[i].name,at:new Date().toISOString(),by:j.reqName});upOk++;}
    catch(e){failed.push({photo:queued[i],err:FB.msg(e)});}
   }
   setPhProg('',0);
  }
  setPhBusy(false);newPhotos=[];lastDone=id;
  lastPhotoRes=queued.length?{jobId:id,by:j.reqName,total:queued.length,ok:upOk,failed}:null;
  if(failed.length)toast(`บันทึกใบแจ้งซ่อม ${id} แล้ว แต่อัปโหลดรูปไม่สำเร็จ ${failed.length}/${queued.length} รูป`);
  teamsSend('new',j,teamsRecipients('new',j));route();window.scrollTo(0,0);updateBell();};
 sync();}

/* ================= หน้า: งานของฉัน ================= */
function poolCard(j,mode){const a=AMAP[j.m]||{},nw=now(),over=canAssign(j);
 return `<div class="pi ${j.iurg==='S'?'urg':''} ${over?'over':''}"><div><div class="row"><b class="mono">${esc(j.id)}</b>${urgChip(j)}${over?'<span class="chip warn">เกินเวลา · หัวหน้ามอบหมายได้</span>':''}</div>
  <div>${esc(j.m)} ${esc(a.name||'')} <span class="m">· ${esc(ZSHORT[j.z]||'')}</span></div><div class="m need">${esc(j.reqNeed||'')}</div><div class="m">รอช่างมาแล้ว ${tmr(j.repAt)}</div></div>
  <div class="row">${mode==='tech'?`<button class="btn pri sm" data-claim="${esc(j.id)}">รับงาน</button><button class="btn sm" data-start="${esc(j.id)}" title="รับงานและเริ่มจับเวลาซ่อมทันที">เริ่มซ่อม</button>`:''}<button class="btn sm" data-open="${esc(j.id)}">${mode==='sup'&&over?'มอบหมาย':'ดู'}</button></div></div>`;}
function jobTable(L,empty){if(!L.length)return `<p class="empty">${empty}</p>`;const nw=now();
 return `<div class="tw"><table class="jtab"><colgroup><col class="c-id"><col class="c-m"><col class="c-n"><col class="c-t"><col class="c-s"><col class="c-a"></colgroup><thead><tr><th>เลขที่ / วันที่แจ้ง</th><th>เครื่อง</th><th>อาการ</th><th>ทีมช่าง</th><th>ขั้นตอน</th><th class="num">ระยะเวลา</th></tr></thead><tbody>${L.map(j=>{const a=AMAP[j.m]||{},k=curStep(j);
  return `<tr class="click" data-open="${esc(j.id)}"><td class="id mono">${esc(j.id)}<div class="m">${thDT(j.repAt)}</div></td><td class="jm"><span class="mono">${esc(j.m)}</span>${ZSHORT[j.z]?`<span class="jz">${esc(ZSHORT[j.z])}</span>`:''}<div class="m" title="${esc(a.name||'')}">${esc(a.name||'')}</div></td><td><div class="clamp">${esc(j.need||j.reqNeed||'')}</div>${catChip(j)}</td><td>${j.techs.length?teamL(j.techs):'<span class="m">ยังไม่มีช่างรับ</span>'}</td><td>${stChip(j)}<div class="pw" style="margin-top:4px"><div class="prog"><i style="width:${pct(j)}%"></i></div></div></td><td class="num">${k?(arrived(j)?tmr(j.arrive.t)+'<div class="m">กำลังซ่อม</div>':tmr(j.repAt)+'<div class="m">รอช่าง</div>'):age(safeHrs(j.repAt,closedAt(j)||nw)||0)}</td></tr>`;}).join('')}</tbody></table></div>`;}
function vMine(){const u=meUser(),P=pool(),parts=[];
 if(isTech()){const mine=DB.jobs.filter(j=>isOpen(j)&&j.techs.includes(tName(u))).sort((a,b)=>a.repAt.localeCompare(b.repAt));
  parts.push(`<div class="card"><div class="chd"><div><h2>งานแจ้งซ่อมรอช่างรับ (${P.length})</h2><p class="m">ถ้าว่างกดรับได้เลย รับคนเดียวเริ่มงานได้ทันที แล้วค่อยเพิ่มสมาชิกเข้าทีม · ตอนนี้คุณมีงานที่ทำอยู่ ${mine.length} งาน</p></div></div>
   ${P.length?`<div class="pool">${P.map(j=>poolCard(j,'tech')).join('')}</div>`:'<p class="empty">ไม่มีงานรอรับ</p>'}</div>`);
  parts.push(`<div class="card mt"><h2>งานที่ฉันอยู่ในทีม (${mine.length})</h2>${jobTable(mine,'ยังไม่มีงานที่กำลังทำ')}</div>`);
  const done=DB.jobs.filter(j=>!isOpen(j)&&j.techs.includes(tName(u))).sort((a,b)=>closedAt(b).localeCompare(closedAt(a))).slice(0,10);
  parts.push(`<div class="card mt"><h2>ปิดงานล่าสุดของฉัน</h2>${jobTable(done,'ยังไม่มีงานที่ปิด')}</div>`);}
 if(isSup()){const over=P.filter(canAssign),uns=DB.jobs.filter(j=>!isOpen(j)&&!j.cancelled&&j.tpmChk&&j.tpmChk.rel==='unsure');
  parts.push(`<div class="card ${parts.length?'mt':''}"><h2>หัวหน้างาน: งานเกินเวลาที่ยังไม่มีช่างรับ (${over.length})</h2>${over.length?`<div class="pool">${over.map(j=>poolCard(j,'sup')).join('')}</div>`:'<p class="empty">ไม่มีงานเกินเวลา</p>'}
   ${P.length>over.length?`<p class="m">งานรอช่างสมัครใจรับ (ยังไม่ถึงเวลามอบหมาย) ${P.length-over.length} งาน</p>`:''}</div>`);
  parts.push(`<div class="card mt"><h2>รอหัวหน้าทบทวน TPM (${uns.length})</h2>${jobTable(uns,'ไม่มีงานรอทบทวน')}</div>`);}
 return `<button class="btn pri big scanbig" type="button" data-scanqr>${ico('scan')}สแกน QR ที่เครื่องจักร</button><h1>งานของฉัน</h1><p class="sub">${esc(u.name)} · ${u.roles.map(r=>ROLES[r]).join(', ')}</p>${parts.join('')}`;}

/* ================= สแกน QR ที่เครื่อง ================= */
let scanM='',prefillM='',qrZ='A',qrQ='';
function vScan(){const a=AMAP[scanM];
 if(!a)return `<p class="crumb">สแกน QR</p><h1>ไม่พบเครื่อง</h1><p class="sub">รหัส ${esc(scanM)} ไม่มีในทะเบียนเครื่องจักร</p>`;
 const open=ME?DB.jobs.filter(j=>j.m===a.id&&isOpen(j)).sort((x,y)=>x.repAt.localeCompare(y.repAt)):[];
 const card=j=>`<div class="card scard"><div class="row"><b class="mono">${esc(j.id)}</b>${stChip(j)}${urgChip(j)}</div><p style="margin:6px 0">${esc(j.need||j.reqNeed||'')}</p>
  <div class="tfigs"><div class="tfig"><small>รอช่าง</small>${arrived(j)?`<b>${dur(safeHrs(j.repAt,j.arrive.t))}</b>`:tmr(j.repAt)}</div><div class="tfig"><small>เวลาซ่อม</small>${arrived(j)?tmr(j.arrive.t):'<b>–</b>'}</div></div>
  <div class="actions">${!arrived(j)&&isTech()?`<button class="btn pri big" data-start="${esc(j.id)}" data-via="qr">${ico('timer')}เริ่มซ่อม</button>`:''}<button class="btn big" data-open="${esc(j.id)}">${arrived(j)?'อัปเดตงาน / ซ่อมเสร็จ':'ดูรายละเอียด'}</button></div></div>`;
 return `<p class="crumb">สแกน QR</p><h1>${esc(a.id)}</h1><p class="sub">${esc(a.name)} ${esc(ZONES[a.z]||'')}</p>
 ${!ME?`<div class="card"><p style="margin:0 0 10px">ช่างซ่อมบำรุง: เข้าสู่ระบบเพื่อดูงานของเครื่องนี้และกดเริ่มซ่อม</p><button class="btn pri big" id="scLogin">เข้าสู่ระบบ</button></div>`
  :open.length?open.map(card).join(''):'<div class="card"><p class="empty">เครื่องนี้ไม่มีงานค้าง</p></div>'}
 <div class="card mt"><p class="m" style="margin:0 0 10px">เครื่องมีปัญหาใหม่?</p><button class="btn big" id="scNew">${ico('plus')}แจ้งซ่อมเครื่องนี้</button></div>`;}
function bindScan(){if($('#scLogin'))$('#scLogin').onclick=()=>{afterLogin='scan';showLogin=true;renderShell();};
 if($('#scNew'))$('#scNew').onclick=()=>{prefillM=scanM;go('new');};}
/* in-app QR scanner: opens the camera inside the web app, so a home-screen app never hands off to Safari */
let jsqrLib=null,scanStop=null;
const loadJsQR=()=>jsqrLib=jsqrLib||new Promise((ok,no)=>{if(window.jsQR)return ok();const sc=document.createElement('script');sc.src='../shared/vendor/jsQR.js';sc.onload=ok;sc.onerror=()=>{jsqrLib=null;sc.remove();no();};document.head.appendChild(sc);});
// a sticker holds ...#m=<id>; a bare machine id also works
// ids are matched case-insensitively but keep their real spelling ("BPM-001 (Motor)")
const AUP=Object.fromEntries(ASSETS.map(a=>[a.id.toUpperCase(),a.id]));
const findM=x=>{let t=String(x||'').trim();try{t=decodeURIComponent(t);}catch(e){}return AMAP[t]?t:(AUP[t.toUpperCase()]||'');};
function machineFromQR(t){t=String(t||'').trim();const m=t.match(/#m=([^&#\s]+)/);return findM(m?m[1]:t);}
document.addEventListener('click',e=>{if(!e.target.closest)return;if(e.target.closest('[data-scanqr]'))openScanner();
 const b=e.target.closest('[data-scanstart]');if(b){const j=DB.jobs.find(x=>x.id===b.dataset.scanstart);if(j)openScanner(j);}});
// job given: the sticker must be that job's machine, then the repair timer starts
function openScanner(job){if($('#qrs'))return;const d=document.createElement('div');d.id='qrs';d.className='qrscan';
 d.innerHTML=`<div class="qsbox" role="dialog" aria-modal="true" aria-label="สแกน QR เครื่องจักร"><div class="qshd"><b>${job?'สแกน QR เพื่อเริ่มซ่อม':'สแกน QR เครื่องจักร'}</b><button class="ib2" data-x aria-label="ปิด">${ico('x')}</button></div>
  <div class="qsview"><video playsinline muted></video><span class="qsframe"></span></div>${job?`<p class="qswant">เครื่อง <b class="mono">${esc(job.m)}</b> ${esc((AMAP[job.m]||{}).name||'')}</p>`:''}<p class="qsmsg" role="status">กำลังเปิดกล้อง…</p>
  <form class="qsman"><input name="mid" placeholder="หรือพิมพ์รหัสเครื่อง เช่น AVP-001" autocomplete="off" aria-label="รหัสเครื่อง"><button class="btn" type="submit">เปิด</button></form></div>`;
 document.body.appendChild(d);const v=d.querySelector('video'),msg=t=>d.querySelector('.qsmsg').textContent=t;let stream=null,raf=0,done=false;
 const close=()=>{done=true;cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());d.remove();document.removeEventListener('keydown',k);scanStop=null;};
 const k=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',k);scanStop=close;
 const hit=id=>{if(!job){close();scanM=id;go('scan');return true;}
  if(id!==job.m){msg('QR นี้คือเครื่อง '+id+' ไม่ใช่ '+job.m);return false;}close();startRepair(job.id,'qr');return true;};
 d.querySelector('[data-x]').onclick=close;d.onclick=e=>{if(e.target===d)close();};
 d.querySelector('.qsman').onsubmit=e=>{e.preventDefault();const id=machineFromQR(e.target.mid.value);if(id)hit(id);else msg('ไม่พบรหัสเครื่องนี้ในทะเบียน');};
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){msg('อุปกรณ์นี้เปิดกล้องจากเว็บไม่ได้ พิมพ์รหัสเครื่องด้านล่างแทน');return;}
 navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false}).then(async s=>{if(done){s.getTracks().forEach(t=>t.stop());return;}stream=s;v.srcObject=s;await v.play();msg('ส่องกล้องไปที่ QR บนเครื่องจักร');
  const det='BarcodeDetector' in window?new BarcodeDetector({formats:['qr_code']}):null;if(!det)await loadJsQR();
  const c=document.createElement('canvas'),cx=c.getContext('2d',{willReadFrequently:true});let last=0,busy=false,cand='';
  const tick=async ts=>{if(done)return;raf=requestAnimationFrame(tick);if(busy||ts-last<150||!v.videoWidth)return;last=ts;busy=true;
   // read only inside the on-screen frame, nearest code to its centre, and the same id twice in a row,
   // so a neighbouring sticker (or a printed sheet of stickers) never wins
   try{let txt='';const W=v.videoWidth,H=v.videoHeight,S=Math.min(W,H)*.7,o=Math.round(Math.min(S,640));c.width=c.height=o;cx.drawImage(v,(W-S)/2,(H-S)/2,S,S,0,0,o,o);
    if(det){const r=await det.detect(c),d2=b=>(b.x+b.width/2-o/2)**2+(b.y+b.height/2-o/2)**2;r.sort((a,b)=>d2(a.boundingBox)-d2(b.boundingBox));txt=r[0]&&r[0].rawValue;}
    else{const r=jsQR(cx.getImageData(0,0,o,o).data,o,o,{inversionAttempts:'dontInvert'});txt=r&&r.data;}
    if(txt){const id=machineFromQR(txt);if(id){if(id===cand){cand='';if(hit(id)){try{navigator.vibrate&&navigator.vibrate(60);}catch(e){}return;}}else cand=id;}else{cand='';msg('QR นี้ไม่ใช่สติกเกอร์เครื่องจักรของระบบ');}}else cand='';}catch(e){}busy=false;};
  raf=requestAnimationFrame(tick);})
 .catch(()=>msg('เปิดกล้องไม่ได้ อนุญาตการใช้กล้องในการตั้งค่าเบราว์เซอร์ หรือพิมพ์รหัสเครื่องด้านล่างแทน'));}
let qrLib=null;
const loadQR=()=>qrLib=qrLib||new Promise((ok,no)=>{if(window.qrcode)return ok();const sc=document.createElement('script');sc.src='../shared/vendor/qrcode.js';sc.onload=ok;sc.onerror=()=>{qrLib=null;sc.remove();no();};document.head.appendChild(sc);});
const scanURL=id=>location.origin+location.pathname+'#m='+encodeURIComponent(id);
function vQr(){const q=qrQ.toLowerCase(),L=ASSETS.filter(a=>(!qrZ||a.z===qrZ)&&(!q||(a.id+' '+a.name).toLowerCase().includes(q)));
 return `<p class="crumb">ข้อมูล / สติกเกอร์ QR</p><h1>สติกเกอร์ QR เครื่องจักร</h1><p class="sub">พิมพ์แล้วติดที่ตัวเครื่อง สแกนแล้วจะเปิดหน้างานของเครื่องนั้นบนมือถือ</p>
 <div class="filters card noprint"><label class="q"><span class="vh">ค้นหาเครื่อง</span>${ico('search')}<input type="search" id="qQ" value="${esc(qrQ)}" placeholder="ค้นหารหัสหรือชื่อเครื่อง"></label>
  <label><span class="vh">พื้นที่</span><select id="qZ"><option value="">ทุกพื้นที่</option>${Object.entries(ZONES).map(([k,v])=>`<option value="${k}" ${qrZ===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
  <button class="btn pri" id="qPrint" type="button">พิมพ์ ${L.length} ดวง</button></div>
 <div class="qrgrid" id="qrg">${L.map(a=>`<div class="qrs"><div class="qrc" data-q="${esc(a.id)}"></div><b class="mono">${esc(a.id)}</b><small>${esc(a.name)}</small><small>${esc(ZSHORT[a.z]||'')}</small></div>`).join('')||'<p class="empty">ไม่พบเครื่อง</p>'}</div>`;}
function bindQr(){$('#qZ').onchange=e=>{qrZ=e.target.value;route();};
 $('#qQ').onchange=e=>{qrQ=e.target.value.trim();route();};$('#qPrint').onclick=()=>window.print();
 loadQR().then(()=>document.querySelectorAll('.qrc[data-q]').forEach(el=>{const c=qrcode(0,'M');c.addData(scanURL(el.dataset.q));c.make();el.innerHTML=c.createSvgTag({cellSize:3,margin:2,scalable:true});})).catch(()=>toast('โหลดตัวสร้าง QR ไม่สำเร็จ'));}

/* ================= รายงานประจำเดือน (same tables as the team's monthly report) ================= */
let RM='';
const ymOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
const mName=k=>{const [y,m]=k.split('-').map(Number);return TH_M[m-1]+' '+(y+543);};
const prevYM=k=>{const [y,m]=k.split('-').map(Number);return ymOf(new Date(y,m-2,1));};
const endOf=k=>{const [y,m]=k.split('-').map(Number);return ymOf(new Date(y,m,1))+'-01T00:00';};
const pctT=(a,b)=>b?Math.round(a/b*1000)/10+'%':'–';
const chg=(a,b)=>b?`${a>b?'+':a<b?'−':''}${Math.abs(Math.round((a-b)/b*1000)/10)}%`:'–';
function monthStats(k){const L=DB.jobs.filter(j=>j.repAt.startsWith(k)),end=endOf(k);
 const done=j=>!isOpen(j)&&closedAt(j)<end;
 const row=js=>({n:js.length,t:[...CATK,''].map(c=>js.filter(j=>catOf(j)===c).length),f:js.filter(done).length});
 return {L,Z:Object.keys(ZONES).map(z=>({z,...row(L.filter(j=>j.z===z))})),all:row(L)};}
function cohort(Y){const ms=[...Array(12).keys()].map(i=>Y+'-'+pad(i+1)),yS=String(Y);
 return ms.map(k=>{const L=DB.jobs.filter(j=>j.repAt.startsWith(k));return {k,n:L.length,fin:ms.map(f=>L.filter(j=>!isOpen(j)&&closedAt(j).startsWith(f)).length),next:L.filter(j=>!isOpen(j)&&closedAt(j).slice(0,4)>yS).length,open:L.filter(isOpen).length};});}
/* report: every technician ranked by most jobs closed in the chosen month; technicians with no work that month are listed on one line */
function techLoad(k){const open=DB.jobs.filter(isOpen),TE=[...new Set([...TECHS(),...DB.jobs.flatMap(j=>j.techs)])];
 if(!TE.length)return '<p class="empty">ยังไม่มีช่างในระบบ</p>';
 const R=TE.map(t=>({t,o:open.filter(j=>j.techs.includes(t)).length,r:DB.jobs.filter(j=>j.techs.includes(t)&&j.done.M1&&j.done.M1.t.startsWith(k)).length,
  c:DB.jobs.filter(j=>j.techs.includes(t)&&!isOpen(j)&&closedAt(j).startsWith(k)).length})).sort((a,b)=>b.c-a.c||b.r-a.r||b.o-a.o||a.t.localeCompare(b.t));
 const W=R.filter(x=>x.c||x.r||x.o),idle=R.filter(x=>!(x.c||x.r||x.o)),M=Math.max(1,...R.map(x=>x.c));
 return (W.length?`<div class="tw"><table class="rtab tload"><thead><tr><th>ช่าง</th><th>ปิดงานในเดือน</th><th class="num">รับงานในเดือน</th><th class="num">ยังเปิดอยู่ตอนนี้</th></tr></thead><tbody>${W.map(x=>`<tr><td>${esc(x.t)}</td><td><span class="lbar2"><span class="lbar"><i style="width:${x.c/M*100}%"></i></span><b>${x.c}</b></span></td><td class="num">${x.r}</td><td class="num">${x.o}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">ไม่มีช่างที่รับหรือปิดงานในเดือนนี้</p>')
  +(idle.length?`<p class="m ridle">ไม่มีงานในเดือนนี้: ${idle.map(x=>esc(x.t)).join(', ')}</p>`:'');}
function vReport(){const nowK=ymOf(new Date());if(!RM)RM=nowK;
 const opts=[...Array(13).keys()].map(i=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);return ymOf(d);});
 const PK=prevYM(RM),S=monthStats(RM),P=monthStats(PK),Y=+RM.slice(0,4),C=cohort(Y),selM=+RM.slice(5)-1;
 const dim=new Date(Y,selM+1,0).getDate(),days=RM===nowK?new Date().getDate():dim,isNow=RM===nowK;
 const n=S.all.n,bd=S.L.filter(isDown).length;
 // MTTR: technician arrives -> M5, jobs closed in the chosen month
 const fixL=DB.jobs.filter(j=>!isOpen(j)&&!j.cancelled&&j.done.M5&&arrived(j)&&closedAt(j).startsWith(RM)),fixA=fixL.length?fixL.reduce((x,j)=>x+(safeHrs(j.arrive.t,j.done.M5.t)||0),0)/fixL.length:NaN;
 const vsP=P.all.n?`${mName(PK)} ${P.all.n} งาน (${chg(n,P.all.n)})`:`${mName(PK)} ไม่มีงาน`;
 const kpi=`<section class="kgrp" aria-label="สรุป ${esc(mName(RM))}"><header><h2>สรุป ${esc(mName(RM))}</h2><span>${isNow?`ข้อมูลถึงวันนี้ (${days} วัน)`:`ทั้งเดือน ${dim} วัน`}</span></header><div class="krow">
  ${T(n,'งาน','งานแจ้งซ่อม',vsP,'var(--chart-1)',null,0)}
  ${T(S.all.f,'งาน','เสร็จภายในเดือน',n?`${pctT(S.all.f,n)} ของงานที่แจ้ง`:'ยังไม่มีงานแจ้ง','var(--ok)',null,0)}
  ${T(n-S.all.f,'งาน',isNow?'ยังไม่ปิด':'ค้างข้ามเดือน',isNow?'ณ วันนี้':'ไม่เสร็จภายในเดือน','var(--warn)',null,0)}
  ${T(bd,'งาน','Breakdown (เครื่องหยุด)',n?`${pctT(bd,n)} ของงานที่แจ้ง`:'–','var(--bad)',null,0)}
  ${T(fixL.length?dur(fixA):'–','','เวลาซ่อมเฉลี่ย (MTTR)',fixL.length?`ช่างมาถึง → ปิดงาน · ${fixL.length} งาน`:'ยังไม่มีงานที่ปิด','var(--chart-1)',null,0)}</div></section>`;
 const NT=CATK.length;
 const head=`<tr class="grp"><th></th><th></th><th colspan="${NT}" class="g">ประเภทงาน</th><th colspan="2" class="g">สถานะ ณ สิ้นเดือน</th><th class="g"></th></tr>
  <tr><th>แผนก</th><th class="num">งานแจ้ง</th>${CATK.map((c,i)=>`<th class="num ${i?'':'g'}"><i class="tdot" style="background:${CC[c]}"></i>${CSHORT[c]}</th>`).join('')}<th class="num g">เสร็จ</th><th class="num">ค้าง</th><th class="g">สัดส่วนงานแจ้ง</th></tr>`;
 const tr=(name,x,cls='')=>`<tr class="${cls}"><td>${name}</td><td class="num">${x.n}</td>${x.t.slice(0,NT).map((v,i)=>`<td class="num ${i?'':'g'} ${v?'':'z'}">${v}</td>`).join('')}<td class="num g">${x.f}</td><td class="num ${x.n-x.f?'opn':'z'}">${x.n-x.f}</td><td class="g"><span class="shr"><span class="lbar"><i style="width:${n?x.n/n*100:0}%"></i></span><b>${pctT(x.n,n)}</b></span></td></tr>`;
 const cmpRows=[...CATK.map((c,i)=>[CSHORT[c],P.all.t[i],S.all.t[i],CC[c]]),['ยังไม่ระบุ',P.all.t[CATK.length],S.all.t[CATK.length],CC['']]];
 const cmpZ=S.Z.map((x,i)=>[ZDEPT[x.z],P.Z[i].n,x.n]);
 // more repair jobs is worse: an increase is shown in the alert colour, a decrease in green
 const dCell=(a,b)=>{const d=b-a;return `<td class="num"><span class="dpill ${d>0?'up':d<0?'dn':'eq'}">${d>0?'▲ +':d<0?'▼ −':''}${d?Math.abs(d):'เท่าเดิม'}${d?` <small>${a?chg(b,a):'ใหม่'}</small>`:''}</span></td>`;};
 const cmpT=(rows,label)=>`<table class="rtab eq cmp"><colgroup><col class="c1"><col><col><col class="cd"></colgroup><thead><tr><th>${label}</th><th class="num">${mName(PK)}</th><th class="num">${mName(RM)}</th><th class="num">เปลี่ยนแปลง</th></tr></thead><tbody>${rows.map(([nm,a,b,c])=>`<tr><td>${c?`<i class="tdot" style="background:${c}"></i>`:''}${esc(nm)}</td><td class="num">${a}</td><td class="num">${b}</td>${dCell(a,b)}</tr>`).join('')}
  <tr class="tot"><td>รวม</td><td class="num">${P.all.n}</td><td class="num">${n}</td>${dCell(P.all.n,n)}</tr></tbody></table>`;
 // how quickly the jobs of each month were closed: same month / next month / later / still open
 const last=Y===new Date().getFullYear()?new Date().getMonth():11;
 const speed=C.slice(0,last+1).map((r,ri)=>{const same=r.fin[ri],next=ri<11?r.fin[ri+1]:r.next,later=Math.max(0,r.n-same-next-r.open);return {ri,n:r.n,same,next,later,open:r.open};}).filter(x=>x.n||x.ri===selM);
 const sp=(v,t)=>v?`<i class="${t}" style="flex:${v}"></i>`:'';
 const spd=speed.some(x=>x.n)?`<div class="tw"><table class="rtab spd eq"><colgroup><col class="c1"><col class="cn"><col><col class="cn"><col class="cn"></colgroup><thead><tr><th>เดือนที่แจ้ง</th><th class="num">งานแจ้ง</th><th>ปิดได้เมื่อไร</th><th class="num">ปิดในเดือน</th><th class="num">ยังไม่ปิด</th></tr></thead><tbody>
  ${speed.map(x=>`<tr class="${x.ri===selM?'sel':''} ${x.n?'':'nil'}"><td>${TH_M[x.ri]}</td><td class="num">${x.n||'–'}</td><td>${x.n?`<span class="spbar" data-tip="${esc(`${TH_M[x.ri]} แจ้ง ${x.n} งาน\nปิดในเดือนเดียวกัน ${x.same}\nปิดเดือนถัดไป ${x.next}\nปิดหลังจากนั้น ${x.later}\nยังไม่ปิด ${x.open}`)}">${sp(x.same,'s1')}${sp(x.next,'s2')}${sp(x.later,'s3')}${sp(x.open,'s4')}</span>`:''}</td><td class="num">${x.n?pctT(x.same,x.n):''}</td><td class="num ${x.open?'opn':''}">${x.n?x.open:''}</td></tr>`).join('')}</tbody></table></div>
  <div class="legend spleg"><span><b class="s1"></b>ปิดในเดือนเดียวกัน</span><span><b class="s2"></b>เดือนถัดไป</span><span><b class="s3"></b>หลังจากนั้น</span><span><b class="s4"></b>ยังไม่ปิด</span></div>`:'<p class="empty">ยังไม่มีงานในปีนี้</p>';
 const ins=C.map(r=>r.n).slice(0,last+1),outs=ins.map((_,i)=>DB.jobs.filter(j=>!isOpen(j)&&closedAt(j).startsWith(Y+'-'+pad(i+1))).length);
 // TPM Check Sheet of the chosen month (Ferrule technician sheets)
 const CS=window.CSAPI,sheets=CS&&typeof CHECKSHEETS!=='undefined'?CHECKSHEETS:[],idx=CS?CS.index().filter(r=>String(r.year)===String(Y)):[];
 const csAll=sheets.reduce((x,c)=>x+CS.machinesForWi(c.wi).length,0),csDone=idx.filter(r=>(r.mDone||[]).includes(selM)).length,csChk=idx.filter(r=>(r.mChk||[]).includes(selM)).length,csFail=idx.filter(r=>r.fails>0).length;
 const csHtml=csAll?`<div class="tpc rcs"><div><b>${csDone}</b><span>/ ${csAll} เครื่อง</span><small>ช่างตรวจและเซ็น By แล้ว</small><i style="--w:${csDone/csAll*100}%"></i></div>
   <div><b>${csChk}</b><span>/ ${csAll} เครื่อง</span><small>หัวหน้า CHECK แล้ว</small><i style="--w:${csChk/csAll*100}%"></i></div>
   <div><b>${csFail}</b><span>เครื่อง</span><small>มีผล FAIL ในปี ${Y+543}</small></div></div>`:'<p class="empty">ยังไม่มีข้อมูล Check Sheet</p>';
 return `<div class="rhead"><div><h1>รายงานประจำเดือน</h1><p class="sub">Machine and Maintenance Team · ข้อมูลจากใบแจ้งซ่อมในระบบ</p></div>
  <div class="row exp-btns"><select id="rM" aria-label="เดือนของรายงาน">${opts.map(k=>`<option value="${k}" ${k===RM?'selected':''}>${mName(k)}</option>`).join('')}</select>${canExport()?`<button type="button" class="btn exp-xl" id="rX">${ico('sheet')}Excel</button><button type="button" class="btn exp-ppt" id="rPpt">${ico('slides')}PowerPoint</button><button type="button" class="btn exp-doc" id="rDoc">${ico('doc')}Word</button>`:''}</div></div>
 <div class="rgrid">${kpi}
 <div class="card"><div class="chd"><div><h2>1. งานแจ้งซ่อมแยกแผนก</h2><p class="m">เฉลี่ย ${(n/days).toFixed(1)} งานต่อวัน · "ค้าง" คืองานที่ยังไม่เสร็จภายในเดือน</p></div></div>
  <div class="tw"><table class="rtab r1 eq"><colgroup><col class="c1"><col span="${NT+3}"><col class="cs"></colgroup><thead>${head}</thead><tbody>${S.Z.map(x=>tr(esc(ZDEPT[x.z]),x)).join('')}${tr('รวม',S.all,'tot')}
  <tr class="pct"><td>สัดส่วน</td><td></td>${S.all.t.slice(0,NT).map((v,i)=>`<td class="num ${i?'':'g'}">${pctT(v,n)}</td>`).join('')}<td class="num g">${pctT(S.all.f,n)}</td><td class="num">${pctT(n-S.all.f,n)}</td><td class="g"></td></tr></tbody></table></div></div>
 <div class="rpair"><div class="card"><div class="chd"><div><h2>2. เทียบเดือนก่อน แยกประเภทงาน</h2><p class="m">ตัวเลขสีแดง = งานเพิ่มขึ้น · สีเขียว = งานลดลง</p></div></div><div class="tw">${cmpT(cmpRows,'ประเภทงาน')}</div></div>
  <div class="card"><div class="chd"><div><h2>3. เทียบเดือนก่อน แยกแผนก</h2><p class="m">ตัวเลขสีแดง = งานเพิ่มขึ้น · สีเขียว = งานลดลง</p></div></div><div class="tw">${cmpT(cmpZ,'แผนก')}</div></div>
 <div class="card"><div class="chd"><div><h2>4. งานแจ้งและงานที่ปิด รายเดือน ปี ${Y+543}</h2><p class="m">ชี้ที่แท่งเพื่อดูตัวเลข</p></div></div>${ins.some(Boolean)||outs.some(Boolean)?(innerWidth<641?monthChart(ins,outs,360,220,Y):monthChart(ins,outs,640,260,Y)):'<p class="empty">ยังไม่มีงานในปีนี้</p>'}</div>
  <div class="card"><div class="chd"><div><h2>5. ความเร็วในการปิดงาน ปี ${Y+543}</h2><p class="m">งานที่แจ้งแต่ละเดือนปิดได้เมื่อไร · ชี้ที่แถบเพื่อดูตัวเลข</p></div></div>${spd}</div>
 <div class="card"><div class="chd"><div><h2>6. ภาระงานช่าง ${mName(RM)}</h2><p class="m">เรียงจากปิดงานมากที่สุด · "ยังเปิดอยู่" คือข้อมูล ณ ตอนนี้</p></div></div>${techLoad(RM)}</div>
  <div class="card"><div class="chd"><div><h2>7. TPM Check Sheet ${mName(RM)}</h2><p class="m">ใบตรวจช่าง Ferrule</p></div>${canView('tpm')?'<button type="button" class="btn sm" id="rTpm">ดูหน้าทบทวน TPM</button>':''}</div>${csHtml}</div></div></div>`;}
function bindReport(){$('#rM').onchange=e=>{RM=e.target.value;route();};if(window.CSAPI)CSAPI.start();if($('#rTpm'))$('#rTpm').onclick=()=>go('tpm');
 const rJobs=()=>DB.jobs.filter(j=>(j.repAt||'').startsWith(RM)).slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
 if($('#rX'))$('#rX').onclick=()=>runFormalExport('xlsx',rJobs(),mName(RM),RM,RM);
 if($('#rPpt'))$('#rPpt').onclick=()=>runFormalExport('pptx',rJobs(),mName(RM),RM,RM);
 if($('#rDoc'))$('#rDoc').onclick=()=>runFormalExport('docx',rJobs(),mName(RM),RM,RM);}

/* ================= หน้า: ภาพรวม ================= */
let HF={p:'month',z:'',c:'',u:''};
/* the period before the chosen one, for "compared with last month" */
function prevRange(){const d=new Date(),y=d.getFullYear(),m=d.getMonth();return HF.p==='month'?[new Date(y,m-1,1),new Date(y,m,1)]:HF.p==='m3'?[new Date(y,m-5,1),new Date(y,m-2,1)]:HF.p==='year'?[new Date(y-1,0,1),new Date(y,0,1)]:null;}
function periodStart(){const d=new Date(),y=d.getFullYear(),m=d.getMonth();return HF.p==='month'?new Date(y,m,1):HF.p==='m3'?new Date(y,m-2,1):HF.p==='year'?new Date(y,0,1):null;}
const inPrev=t=>{const R=prevRange();if(!R||!t)return false;const x=new Date(t);return x>=R[0]&&x<R[1];};
const PREVL={month:'เดือนก่อน',m3:'3 เดือนก่อนหน้า',year:'ปีก่อน'};
const delta=(now_,prev)=>{const L=PREVL[HF.p];if(!L)return '';if(!prev)return `${L}ไม่มีงานแจ้งซ่อม`;const d=Math.round((now_-prev)/prev*100);return d===0?`เท่ากับ${L}`:`${d>0?'+':'−'}${Math.abs(d)}% จาก${L}`;};
/* jobs in the period by factory, shown as 3 sleek CMMS-style Donut Charts split by job type */
function deptPies(L){
 const zones=Object.keys(ZONES).filter(z=>!HF.z||z===HF.z);
 const rows=zones.map(z=>{const js=L.filter(j=>j.z===z),segs=[...CATK,''].map(c=>({c,n:js.filter(j=>catOf(j)===c).length}));return {z,js,segs,done:js.filter(j=>!isOpen(j)).length};});
 const R=52,C=2*Math.PI*R;
 const pie=r=>{
  const tot=r.js.length;
  const active=r.segs.filter(s=>s.n>0);
  const gap=active.length>1?3.2:0;
  let off=0,arcs='';
  if(tot>0){
   active.forEach(s=>{
    const len=(s.n/tot)*C;
    const dash=Math.max(2,len-gap);
    arcs+=`<circle cx="70" cy="70" r="${R}" fill="none" stroke="${CC[s.c]}" stroke-width="15" stroke-dasharray="${dash.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off-gap/2).toFixed(2)}"/>`;
    off+=len;
   });
  }
  const tipLines=[ZDEPT[r.z],tot?`ทั้งหมด ${tot} งาน (เสร็จ ${r.done} · ค้าง ${tot-r.done})`:'ยังไม่มีงานแจ้งซ่อมในช่วงนี้',
   ...active.map(s=>`${CSHORT[s.c]}: ${s.n} งาน (${Math.round(s.n/tot*100)}%)`)];
  return `<button type="button" class="pie-item ${tot?'':'zero'}" data-golist='${JSON.stringify({z:r.z,st:''})}' data-tip="${esc(tipLines.join('\n'))}">
   <svg class="pie-svg" viewBox="0 0 140 140" role="img" aria-label="${esc(ZDEPT[r.z]+' '+tot+' งาน')}">
    ${tot?'':`<circle cx="70" cy="70" r="${R}" fill="none" stroke="var(--hz-track)" stroke-width="15"/>`}
    <g transform="rotate(-90 70 70)">${arcs}</g>
    <text x="70" y="67" text-anchor="middle" class="pie-num">${tot.toLocaleString('th-TH')}</text>
    <text x="70" y="88" text-anchor="middle" class="pie-unit">งาน</text>
   </svg>
   <b class="pie-name">${esc(ZSHORT[r.z]||ZDEPT[r.z])}</b>
   <small class="pie-sub">เสร็จ ${r.done} · ค้าง ${tot-r.done}</small>
  </button>`;
 };
 return `<div class="legend">${CATK.map(c=>`<span><b style="background:${CC[c]}"></b>${CSHORT[c]}</span>`).join('')}</div><div class="pie-grid ${rows.length===1?'one':''}">${rows.map(pie).join('')}</div>`;
}
function inPeriod(t){if(!t)return false;const d=new Date(),y=d.getFullYear(),m=d.getMonth();if(HF.p==='all')return true;if(HF.p==='year')return t.startsWith(String(y));if(HF.p==='month')return t.startsWith(y+'-'+pad(m+1));return new Date(t)>=new Date(y,m-2,1);}
const pLabel=()=>({month:'เดือนนี้',m3:'3 เดือนล่าสุด',year:'ปีนี้',all:'ทั้งหมด'})[HF.p];
const pSep=()=>(/^\d/.test(pLabel())?' ':'')+pLabel(); // 'สรุปผล 3 เดือนล่าสุด' needs a space before the digit
const segP=()=>`<span class="seg">${[['month','เดือนนี้'],['m3','3 เดือน'],['year','ปีนี้'],['all','ทั้งหมด']].map(([k,t])=>`<button type="button" data-p="${k}" class="${HF.p===k?'on':''}">${t}</button>`).join('')}</span>`;
function hbars(rows,max,empty){if(!rows.length||rows.every(r=>!r.v))return `<p class="empty">${empty||'ไม่มีข้อมูลในช่วงที่เลือก'}</p>`;const M=Math.max(1,max||Math.max(...rows.map(r=>r.v)));
 return rows.map(r=>`<div class="hbar" data-tip="${esc(r.tip||'')}" ${r.go?`data-golist='${JSON.stringify(r.go)}'`:''}><span class="cl">${esc(r.l)}</span><div class="bar">${(r.segs||[{v:r.v,c:r.c||PAL[0]}]).filter(s=>s.v>0).map(s=>`<i style="width:${s.v/M*100}%;background:${s.c}"></i>`).join('')}</div><b>${r.v}</b></div>`).join('');}
function monthChart(ins,outs,W=640,H=230,yr=new Date().getFullYear()){const l=30,r=6,t=12,b=26,n=ins.length,M0=Math.max(1,...ins,...outs);const step=M0<=4?1:M0<=10?2:M0<=25?5:M0<=50?10:20,M=Math.ceil(M0/step)*step;
 const cw=(W-l-r)/n,bw=Math.min(16,(cw-8)/2),Y=v=>H-b-(H-t-b)*v/M;let g='';
 for(let v=0;v<=M;v+=step)g+=`<line class="gl" x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l-5}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
 for(let i=0;i<n;i++){const cx=l+cw*i+cw/2;g+=`<g class="g" data-tip="${TH_M[i]} ${yr+543}\nงานเข้า ${ins[i]} งาน\nปิดงาน ${outs[i]} งาน"><rect class="hit" x="${l+cw*i}" y="${t}" width="${cw}" height="${H-t-b}"/>
  <rect x="${cx-bw-1}" y="${Y(ins[i])}" width="${bw}" height="${H-b-Y(ins[i])}" rx="${Math.min(5,bw/2)}" style="fill:var(--chart-2)"/><rect x="${cx+1}" y="${Y(outs[i])}" width="${bw}" height="${H-b-Y(outs[i])}" rx="${Math.min(5,bw/2)}" style="fill:var(--chart-1)"/>
  <text x="${cx}" y="${H-8}" text-anchor="middle">${TH_M[i]}</text></g>`;}
 return `<div class="legend"><span><b style="background:var(--chart-2)"></b>งานเข้า</span><span><b style="background:var(--chart-1)"></b>ปิดงาน</span></div><svg class="mchart" viewBox="0 0 ${W} ${H}">${g}</svg>`;}
/* KPI tile (overview + TPM review): value, unit, label, sub line, colour, optional list filter, alert */
const U=v=>String(v).replace(/(\d+)\s*([^\d\s]+)/g,'$1<small>$2</small>');
const T=(v,u,l,s,c,go,al)=>`<button class="kt ${al?'al':''} ${v===0||v==='–'?'zero':''}" style="--c:${c}" title="${esc(l+' – '+s)}" ${go?`data-golist='${JSON.stringify(go)}'`:''}><span class="kl">${l}</span><span class="kv">${u?`${v}<small>${u}</small>`:U(v)}</span><span class="ks">${s}</span></button>`;
function vHome(){
 const nw=now(),base=DB.jobs.filter(j=>(!HF.z||j.z===HF.z)&&(!HF.c||catOf(j)===HF.c));
 const open=base.filter(isOpen),inP=base.filter(j=>inPeriod(j.repAt)),clP=base.filter(j=>!isOpen(j)&&inPeriod(closedAt(j)));
 const bdOpen=open.filter(isDown),wait=open.filter(j=>curStep(j)==='M1'),waitOver=wait.filter(canAssign);
 const arrP=base.filter(j=>arrived(j)&&inPeriod(j.arrive.t)),respT=arrP.reduce((x,j)=>x+(safeHrs(j.repAt,j.arrive.t)||0),0);
 const fixC=clP.filter(j=>arrived(j)&&!j.cancelled&&j.done.M5),fixT=fixC.reduce((x,j)=>x+(safeHrs(j.arrive.t,j.done.M5.t)||0),0);
 // KPI cell: value in large type, its unit set small beside it; caption turns the alert colour when al>0
 // live queue: only jobs already claimed/assigned (unclaimed M1 jobs stay in "การแจ้งเตือน"), longest running timer first
 const claimedOpen=open.filter(j=>curStep(j)!=='M1');
 const qT=j=>qStage(j).from,QA=claimedOpen.filter(j=>!HF.u||j.iurg===HF.u),Q=QA.slice().sort((a,b)=>qT(a).localeCompare(qT(b))),QN=8;
 // row colour: light yellow waiting to start (<1h), red waiting >=1h, light blue repairing
 const qRow=j=>{const a=AMAP[j.m]||{},sg=qStage(j),dept=deptName(j.dept||ZDEPT[j.z]);return `<button class="qr ${sg.cls} ${j.iurg==='S'?'urg':''}" data-open="${esc(j.id)}"${sg.st==='on'?'':` data-rep="${esc(sg.from)}"`}>
   <span class="qid"><b>${esc(j.id)}</b><small>${shortDT(j.repAt)}</small>${j.iurg==='S'?`<em>${ico('siren')}Super High</em>`:''}</span>
   <span class="qm"><b title="${esc(j.m)}">${esc(j.m)}</b><small title="${esc(a.name||'')}">${esc(a.name||'')}</small></span>
   <span class="qs">${stChip(j)}<span class="qtech">${j.techs.length?teamL(j.techs):'ยังไม่มีช่างรับ'}</span></span>
   <span class="qd" title="${esc(dept)}"><small>แผนก</small><b>${esc(dept.replace(/\s*Production$/i,'')||'–')}</b></span>
   <span class="qt">${tmr(sg.from)}<small>${sg.lbl}</small></span></button>`;};
 const P=pool().filter(j=>userGetsJob(meUser(),j)).sort((a,b)=>b.repAt.localeCompare(a.repAt));
 const cnt={};inP.forEach(j=>cnt[j.m]=(cnt[j.m]||0)+1);
 const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([m,n])=>{const a=AMAP[m]||{};return {l:m,v:n,c:PAL[1],tip:`${m} ${a.name||''}\nแจ้งซ่อม ${n} ครั้ง`,go:{q:m}};});
 return `<div class="hz dash"><div class="hzhead"><div><p class="crumb">ติดตามงาน / ภาพรวม</p><h1>ภาพรวม</h1><p class="sub">งานซ่อมเครื่องจักร – ${thDT(nw)}</p></div>
 <div class="hfil" role="group" aria-label="ตัวกรอง">${segP()}<select id="hZ" aria-label="พื้นที่"><option value="">ทุกพื้นที่</option>${opt(Object.entries(ZONES),HF.z)}</select><select id="hC" aria-label="หมวดงาน"><option value="">ทุกหมวดงาน</option>${opt(CATK.map(c=>[c,c]),HF.c)}</select>${canExport()?`<button type="button" class="btn sm" id="hExp" title="ส่งออกรายงานทางการ Excel / PowerPoint / Word">${ico('doc')}ส่งออกรายงาน</button>`:''}</div></div>
 ${storageOK?'':'<div class="note bad">เชื่อมต่อฐานข้อมูลไม่ได้ – ตรวจสอบอินเทอร์เน็ต แล้วรีเฟรชหน้านี้</div>'}
 <div class="kgrid mt"><section class="kgrp" aria-label="สถานะปัจจุบัน"><header><h2>สถานะปัจจุบัน</h2><span>ข้อมูลเรียลไทม์</span></header><div class="krow">
   ${T(open.length,'งาน','งานซ่อมค้างทั้งหมด','ทุกขั้นตอนที่ยังไม่ปิดงาน','var(--chart-1)',{st:'open'},0)}
   ${T(wait.length,'งาน','รอช่างรับงาน',waitOver.length?`เกินเวลากำหนด ${waitOver.length} งาน`:'ไม่มีงานเกินเวลากำหนด','var(--warn)',{st:'M1'},waitOver.length)}
   ${T(bdOpen.length,'งาน','เครื่องจักรหยุด',bdOpen.length?'Breakdown รอซ่อม':'ไม่มี Breakdown ค้าง','var(--bad)',{st:'bd'},bdOpen.length)}</div></section>
  <section class="kgrp" aria-label="สรุปผล${pSep()}"><header><h2>สรุปผล${pSep()}</h2><span>${esc(HF.z?ZONES[HF.z]:'ทุกพื้นที่')} / ${esc(HF.c||'ทุกหมวดงาน')}</span></header><div class="krow">
   ${T(inP.length,'งาน','งานแจ้งซ่อมทั้งหมด',delta(inP.length,base.filter(j=>inPrev(j.repAt)).length)||`Breakdown ${inP.filter(isDown).length} งาน`,'var(--chart-1)',{st:''},0)}
   ${T(clP.length,'งาน','งานที่ปิดแล้ว',inP.length?`คิดเป็น ${Math.round(inP.filter(j=>!isOpen(j)).length/inP.length*100)}% ของงานแจ้งซ่อม`:'ยังไม่มีงานแจ้งซ่อม','var(--ok)',{st:'closed'},0)}
   ${T(arrP.length?dur(respT):'–','','เวลารอช่างรวม',arrP.length?`จาก ${arrP.length} งานที่ช่างเริ่มซ่อม`:'ยังไม่มีงานที่เริ่มซ่อม','var(--chart-1)',null,0)}
   ${T(fixC.length?dur(fixT):'–','','เวลาซ่อมรวม',fixC.length?`จาก ${fixC.length} งานที่ปิดแล้ว`:'ยังไม่มีงานที่ปิด','var(--chart-1)',null,0)}</div></section></div>
 <div class="cols2 mt dgrid">
  <div class="card qcard"><div class="chd"><div><h2>งานที่ยังเปิด (${QA.length})</h2><p class="m">เรียงจากเวลานานที่สุด นับเวลาสดทุก 20 วินาที</p></div><div class="row qtools"><button type="button" class="btn sm qcap" id="qCap" title="แคปภาพเฉพาะส่วนงานที่ยังเปิด (PNG)" aria-label="แคปภาพเฉพาะส่วนงานที่ยังเปิด (PNG)">${PH_ICO.cam}</button><select id="hU" aria-label="ระดับความเร่งด่วน"><option value="">ทุกระดับ</option>${opt(Object.entries(IURG).map(([k,v])=>[k,v[1]]),HF.u)}</select>${QA.length>QN?`<button class="btn sm" data-golist='{"st":"open"}'>ดูทั้งหมด</button>`:''}</div></div>
   <div class="legend qleg"><span><b style="background:var(--q-wait-dot)"></b>รอเริ่มซ่อม &lt; 1 ชม.</span><span><b style="background:var(--q-late-dot)"></b>รอนาน ≥ 1 ชม.</span><span><b style="background:var(--q-on-dot)"></b>กำลังซ่อม</span></div>
   ${Q.length?`<div class="q">${Q.slice(0,QN).map(qRow).join('')}</div>${QA.length>QN?`<p class="m qmore">และอีก ${QA.length-QN} งาน</p>`:''}`:`<div class="qempty">${ico('done')}<b>${HF.u?'ไม่มีงานค้างในระดับนี้':wait.length?'ยังไม่มีงานที่ช่างรับแล้ว':'ไม่มีงานค้าง'}</b><span>${HF.u?`ไม่มีงานระดับ ${IURG[HF.u][1]} ที่เปิดอยู่`:wait.length?`มีงานใหม่รอช่างกดรับอยู่ ${wait.length} งาน ในช่อง "การแจ้งเตือน"`:'เครื่องจักรทุกเครื่องไม่มีงานซ่อมที่เปิดอยู่'}</span></div>`}</div>
  <div class="card dcard"><div class="chd"><div><h2>ประเภทงาน</h2><p class="m">${pLabel()} แยกตามโรงงาน</p></div></div>${deptPies(inP)}</div>
  <div class="card fcard ${P.length?'on':''}" aria-live="polite"><div class="chd"><div><h2>${P.length?'<span class="adot"></span>':''}การแจ้งเตือน (${P.length})</h2><p class="m">งานที่ยังไม่มีช่างรับ ใหม่สุดขึ้นก่อน</p></div>${P.length?`<button type="button" class="btn sm" id="fAll">${P.length>3?`ดูทั้งหมด ${P.length}`:'ดูทั้งหมด'}</button>`:''}</div>
   ${P.length?`<div class="feed">${P.slice(0,3).map(j=>waitRow(j,nw)).join('')}</div>`:`<div class="qempty sm">${ico('done')}<b>ไม่มีงานรอช่างรับ</b></div>`}</div>
  <div class="card duo"><div><div class="chd"><div><h2>เครื่องที่แจ้งซ่อมบ่อย</h2><p class="m">5 อันดับ ${pLabel()}</p></div></div><div class="hrows">${hbars(top,0,'ยังไม่มีการแจ้งซ่อมในช่วงนี้')}</div></div></div>
 </div></div>`;}
/* one waiting job: id + machine, name/symptom, waiting time, ดูงาน / รับงาน (alert card and its "ดูทั้งหมด" dialog) */
function waitRow(j,nw){const a=AMAP[j.m]||{},late=hrs(j.repAt,nw)>=1;
 return `<div class="fc fr ${late?'overdue':''} ${freshIds.has(j.id)?'flash':''}" data-fcrep="${esc(j.repAt)}"><span class="adot"></span>
  <span class="fr-t"><b>${esc(j.id)} · ${esc(j.m)}</b><small title="${esc((a.name||'')+(j.reqNeed?' · '+j.reqNeed:''))}">${esc(a.name||'')}${j.reqNeed?' · '+esc(j.reqNeed):''}</small></span>
  <span class="fr-w">${tmr(j.repAt)}</span>
  <span class="fr-a"><button type="button" class="btn sm pri" data-open="${esc(j.id)}">ดูงาน</button>${isTech()?`<button type="button" class="btn sm" data-claim="${esc(j.id)}">รับงาน</button>`:''}</span></div>`;}
function allWaitingDialog(){const nw=now(),P=pool().filter(j=>userGetsJob(meUser(),j)).sort((a,b)=>b.repAt.localeCompare(a.repAt));
 const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box wbox" role="dialog" aria-modal="true" aria-labelledby="wTitle"><div class="row between"><h2 id="wTitle">การแจ้งเตือน · งานรอช่างรับ (${P.length})</h2><button type="button" class="btn sm" data-x>ปิด</button></div>
  <p class="m">ใหม่สุดขึ้นก่อน · กด "ดูงาน" เพื่อเปิดใบแจ้งซ่อม</p><div class="feed">${P.length?P.map(j=>waitRow(j,nw)).join(''):'<p class="empty">ไม่มีงานรอช่างรับ</p>'}</div></div>`;
 const close=()=>{d.remove();document.removeEventListener('keydown',esc_);},esc_=e=>{if(e.key==='Escape')close();};
 d.onclick=e=>{if(e.target===d||e.target.closest('[data-x],[data-open],[data-claim]'))setTimeout(close);};document.addEventListener('keydown',esc_);
 document.body.appendChild(d);d.querySelector('[data-x]').focus();}
function bindHome(){if($('#fAll'))$('#fAll').onclick=allWaitingDialog;document.querySelectorAll('.hfil [data-p]').forEach(b=>b.onclick=()=>{HF.p=b.dataset.p;route();});
 $('#hZ').onchange=e=>{HF.z=e.target.value;route();};$('#hC').onchange=e=>{HF.c=e.target.value;route();};$('#hU').onchange=e=>{HF.u=e.target.value;route();};
 if($('#qCap'))$('#qCap').onclick=captureOpenJobs;
 if($('#hExp'))$('#hExp').onclick=()=>exportDialog();
 document.querySelectorAll('[data-golist]').forEach(el=>el.onclick=()=>{const g=JSON.parse(el.dataset.golist);LF={q:g.q||'',st:g.st===undefined?'open':g.st,z:g.z||HF.z,c:HF.c};go('list');});}
let ssLib=null;
const loadScreenshotLib=()=>ssLib=ssLib||new Promise((ok,no)=>{
 if(window.modernScreenshot&&window.modernScreenshot.domToBlob)return ok();
 const urls=['https://cdn.jsdelivr.net/npm/modern-screenshot@4.6.0/dist/index.js','https://unpkg.com/modern-screenshot@4.6.0/dist/index.js'];
 const tryAt=i=>{if(i>=urls.length)return no(new Error('โหลดเครื่องมือแคปภาพไม่สำเร็จ'));const sc=document.createElement('script');sc.src=urls[i];sc.onload=()=>window.modernScreenshot&&window.modernScreenshot.domToBlob?ok():tryAt(i+1);sc.onerror=()=>{sc.remove();tryAt(i+1);};document.head.appendChild(sc);};
 tryAt(0);
}).catch(e=>{ssLib=null;throw e;});
async function captureCurrentPage(){
 const btn=$('#pageCap');if(btn&&btn.disabled)return;
 const modalOpen=$('#modal')&&!$('#modal').hidden&&$('#mbox');
 const target=modalOpen?$('#mbox'):$('#main');if(!target)return;
 if(btn)btn.disabled=true;
 toast(modalOpen?'กำลังแคปภาพใบแจ้งซ่อม...':'กำลังแคปภาพหน้านี้...');
 try{
  await loadScreenshotLib();
  const bg=getComputedStyle(document.body).backgroundColor||'#f4f6fb';
  const isHome=!modalOpen&&curView==='home',isNew=!modalOpen&&curView==='new';
  const opts={scale:2,backgroundColor:bg,timeout:15000,
   filter:el=>!(el&&el.classList&&(el.classList.contains('toast')||el.classList.contains('tip')||el.classList.contains('pops')))};
  if(!modalOpen&&!isHome)opts.style=isNew?{height:'auto',overflow:'visible'}:{zoom:'1',height:'auto',overflow:'visible'};
  const blob=await window.modernScreenshot.domToBlob(target,opts);
  if(!blob)throw new Error('ไม่สามารถสร้างไฟล์ภาพได้');
  const tag=modalOpen&&curJob?curJob:curView;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=`PT-Machine_${tag}_${now().replace(/[:T]/g,'-').slice(0,16)}.png`;
  document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);
  toast('บันทึกภาพ PNG สำเร็จ');
 }catch(err){console.error('Page capture failed:',err);toast('แคปภาพไม่สำเร็จ: '+(err&&err.message?err.message:'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'));}
 finally{if(btn)btn.disabled=false;}
}
function captureOpenJobs(){
 const base=DB.jobs.filter(j=>(!HF.z||j.z===HF.z)&&(!HF.c||catOf(j)===HF.c));
 const open=base.filter(j=>isOpen(j)&&curStep(j)!=='M1'),qT=j=>qStage(j).from;
 const QA=open.filter(j=>!HF.u||j.iurg===HF.u),Q=QA.slice().sort((a,b)=>qT(a).localeCompare(qT(b)));
 const cs=getComputedStyle(document.documentElement),cv=(k,fb)=>cs.getPropertyValue(k).trim()||fb;
 const bg=cv('--panel','#ffffff'),line=cv('--line2','#d8dde6'),ink=cv('--ink','#171a21'),muted=cv('--muted','#647084'),
  bad=cv('--bad','#dc2626'),warn=cv('--warn','#b45309'),claimInk=cv('--q-claim-ink','#c2410c'),accent=cv('--accent','#15366f'),
  pillBg=cv('--bad-soft','#fee2e2'),leadBg=cv('--accent-soft','#e8eef8');
 const font='"IBM Plex Sans Thai",system-ui,sans-serif',mono='"IBM Plex Mono",monospace';
 const W=1040,padX=24,padTop=22,padBot=22,dpr=2;
 const rr=(ctx,x,y,w,h,r)=>{ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();};
 const trunc=(ctx,txt,maxW)=>{txt=String(txt||'');if(ctx.measureText(txt).width<=maxW)return txt;let s=txt;while(s.length>1&&ctx.measureText(s+'…').width>maxW)s=s.slice(0,-1);return s+'…';};
 // measure row heights first
 const rowMeta=Q.map(j=>{
  const a=AMAP[j.m]||{},sg=qStage(j);
  const techs=j.techs&&j.techs.length?j.techs:['ยังไม่มีช่างรับ'];
  const c1H=j.iurg==='S'?62:40,c3H=22+techs.length*19;
  const h=Math.max(66,Math.max(c1H,c3H)+22);
  return {j,a,sg,techs,h};
 });
 const headH=86,gap=8;
 const bodyH=rowMeta.length?rowMeta.reduce((s,r)=>s+r.h,0)+gap*(rowMeta.length-1):96;
 const H=padTop+headH+bodyH+padBot;
 const canvas=document.createElement('canvas');canvas.width=W*dpr;canvas.height=H*dpr;
 const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
 // outer card
 ctx.fillStyle=bg;rr(ctx,0,0,W,H,16);ctx.fill();
 ctx.strokeStyle=line;ctx.lineWidth=1;rr(ctx,.5,.5,W-1,H-1,16);ctx.stroke();
 // header
 ctx.textBaseline='top';ctx.fillStyle=ink;ctx.font=`600 18px ${font}`;
 ctx.fillText(`งานที่ยังเปิด (${QA.length})`,padX,padTop);
 const fil=[HF.z?ZONES[HF.z]:'',HF.c||'',HF.u?(IURG[HF.u]||[])[1]:''].filter(Boolean);
 ctx.fillStyle=muted;ctx.font=`400 13px ${font}`;
 ctx.fillText(`ข้อมูล ณ ${thDT(now())}${fil.length?' · '+fil.join(' / '):''}`,padX,padTop+26);
 // right brand tag
 ctx.textAlign='right';ctx.fillStyle=muted;ctx.font=`500 12.5px ${font}`;
 ctx.fillText('Production Technology (Machine)',W-padX,padTop+4);
 ctx.textAlign='left';
 // 4-dot legend
 const legY=padTop+52;
 const legs=[[cv('--q-wait-dot','#d97706'),'รอเริ่มซ่อม < 1 ชม.'],[cv('--q-late-dot','#dc2626'),'รอนาน ≥ 1 ชม.'],[cv('--q-on-dot','#2563eb'),'กำลังซ่อม']];
 let lx=padX;ctx.font=`400 12px ${font}`;
 legs.forEach(([col,lbl])=>{
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(lx+4.5,legY+7.5,4.5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=muted;ctx.fillText(lbl,lx+14,legY+1);
  lx+=ctx.measureText(lbl).width+30;
 });
 // rows
 let y=padTop+headH;
 if(!rowMeta.length){
  ctx.fillStyle=cv('--panel2','#f8fafc');rr(ctx,padX,y,W-padX*2,88,12);ctx.fill();
  ctx.strokeStyle=line;ctx.lineWidth=1;rr(ctx,padX+.5,y+.5,W-padX*2-1,87,12);ctx.stroke();
  ctx.textAlign='center';ctx.fillStyle=ink;ctx.font=`600 15px ${font}`;
  ctx.fillText(HF.u?'ไม่มีงานค้างในระดับนี้':'ไม่มีงานค้าง',W/2,y+28);
  ctx.fillStyle=muted;ctx.font=`400 13px ${font}`;
  ctx.fillText('เครื่องจักรทุกเครื่องไม่มีงานซ่อมที่เปิดอยู่',W/2,y+52);
  ctx.textAlign='left';
 }else{
  const c1=padX+14,c2=padX+142,c3=padX+438,c4=padX+694,c5=W-padX-14;
  rowMeta.forEach(({j,a,sg,techs,h})=>{
   const st=sg.st;
   const rBg=st==='on'?cv('--q-on-bg','#f0f7ff'):st==='late'?cv('--q-late-bg','#fef2f2'):st==='claim'?cv('--q-claim-bg','#fff5eb'):cv('--q-wait-bg','#fefce8');
   const rBd=st==='on'?cv('--q-on-bd','rgba(21,94,199,.16)'):st==='late'?cv('--q-late-bd','rgba(198,40,40,.18)'):st==='claim'?cv('--q-claim-bd','rgba(217,119,6,.18)'):cv('--q-wait-bd','rgba(161,92,0,.16)');
   ctx.fillStyle=rBg;rr(ctx,padX,y,W-padX*2,h,10);ctx.fill();
   ctx.strokeStyle=rBd;ctx.lineWidth=1;rr(ctx,padX+.5,y+.5,W-padX*2-1,h-1,10);ctx.stroke();
   const ry=y+12;
   // col 1: job id + date + urgency pill
   ctx.fillStyle=ink;ctx.font=`600 14.5px ${mono}`;ctx.fillText(j.id,c1,ry);
   ctx.fillStyle=muted;ctx.font=`400 12px ${font}`;ctx.fillText(shortDT(j.repAt),c1,ry+21);
   if(j.iurg==='S'){
    const uTxt='Super High';ctx.font=`600 11px ${font}`;const uw=ctx.measureText(uTxt).width+16;
    ctx.fillStyle=pillBg;rr(ctx,c1,ry+40,uw,19,99);ctx.fill();
    ctx.fillStyle=bad;ctx.fillText(uTxt,c1+8,ry+43);
   }
   // col 2: machine code + name
   ctx.fillStyle=ink;ctx.font=`600 14.5px ${font}`;ctx.fillText(trunc(ctx,j.m,280),c2,ry);
   ctx.fillStyle=muted;ctx.font=`400 12.5px ${font}`;ctx.fillText(trunc(ctx,a.name||'',280),c2,ry+21);
   // col 3: step + tech team
   const k=curStep(j),stTxt=k?`${k} ${MSTEPS[k][1]}`:'ปิดงาน';
   const dotCol=k==='M1'?cv('--q-claim-dot','#ea580c'):k==='M3'||k==='M4'?warn:accent;
   ctx.fillStyle=dotCol;ctx.beginPath();ctx.arc(c3+4,ry+9,4,0,Math.PI*2);ctx.fill();
   ctx.fillStyle=ink;ctx.font=`600 13.5px ${font}`;ctx.fillText(trunc(ctx,stTxt,230),c3+14,ry+1);
   ctx.font=`400 12.5px ${font}`;
   techs.forEach((tn,idx)=>{
    const ty=ry+22+idx*19;
    ctx.fillStyle=muted;
    const isLead=j.techs.length>1&&idx===0;
    const maxW=isLead?186:236,lbl=trunc(ctx,tn,maxW);
    ctx.fillText(lbl,c3,ty);
    if(isLead){
     const lx2=c3+ctx.measureText(lbl).width+6;
     ctx.fillStyle=leadBg;rr(ctx,lx2,ty-1,34,17,99);ctx.fill();
     ctx.fillStyle=accent;ctx.font=`600 10.5px ${font}`;ctx.fillText('หลัก',lx2+7,ty+1);
     ctx.font=`400 12.5px ${font}`;
    }
   });
   // col 4: dept
   const dept=deptName(j.dept||ZDEPT[j.z]).replace(/\s*Production$/i,'')||'–';
   ctx.fillStyle=muted;ctx.font=`400 11.5px ${font}`;ctx.fillText('แผนก',c4,ry+1);
   ctx.fillStyle=ink;ctx.font=`600 13.5px ${font}`;ctx.fillText(trunc(ctx,dept,115),c4,ry+18);
   // col 5: duration + state
   const elapsed=safeHrs(sg.from,new Date());
   ctx.textAlign='right';
   ctx.fillStyle=st==='late'?bad:st==='claim'?claimInk:st==='wait'?warn:ink;
   ctx.font=`600 15px ${font}`;ctx.fillText(elapsed!=null?dur(elapsed):'–',c5,ry);
   ctx.fillStyle=muted;ctx.font=`400 12px ${font}`;ctx.fillText(sg.lbl,c5,ry+21);
   ctx.textAlign='left';
   y+=h+gap;
  });
 }
 const d=new Date(),p2=n=>String(n).padStart(2,'0');
 const fname=`open-jobs-${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.png`;
 canvas.toBlob(async blob=>{
  if(!blob)return toast('สร้างภาพไม่สำเร็จ');
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  let copied=false;
  try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);copied=true;}}catch(e){}
  toast(copied?'บันทึกภาพงานที่ยังเปิดและคัดลอกลงคลิปบอร์ดแล้ว (วางใน Teams/LINE ได้เลย)':'บันทึกภาพงานที่ยังเปิดแล้ว ('+fname+')');
 },'image/png');
}

/* ================= หน้า: รายการงาน ================= */
let LF={q:'',st:'',z:'',c:''},page=0;const PAGE=50;
const LTABS=[['','ทั้งหมด'],['open','ยังไม่ปิด'],['M1','รอช่างรับ'],['work','กำลังดำเนินการ'],['parts','รออนุมัติ / อะไหล่'],['bd','Breakdown'],['closed','ปิดแล้ว']];
function filtered(st=LF.st){const q=LF.q.trim().toLowerCase();return DB.jobs.filter(j=>{const k=curStep(j);
 if(st==='open'&&!k)return false;if(st==='work'&&!['M2','M5'].includes(k))return false;if(st==='closed'&&k)return false;if(st==='bd'&&!(k&&isDown(j)))return false;if(st==='parts'&&!['M3','M4'].includes(k))return false;
 if(/^M\d$/.test(st)&&k!==st)return false;if(LF.z&&j.z!==LF.z)return false;if(LF.c&&catOf(j)!==LF.c)return false;
 if(q){const a=AMAP[j.m]||{};if(![j.id,j.m,a.name,j.need,j.reqNeed,j.reqName,...j.techs].join(' ').toLowerCase().includes(q))return false;}return true;}).sort((a,b)=>b.repAt.localeCompare(a.repAt));}
function vList(){const L=filtered(),P=L.slice(page*PAGE,page*PAGE+PAGE),pages=Math.max(1,Math.ceil(L.length/PAGE));
 return `<div class="lhead"><div><h1>รายการงาน</h1><p class="sub">กดที่แถวเพื่อเปิดใบแจ้งซ่อม ดูรายละเอียดและอัปเดตขั้นตอน</p></div>${canExport()?`<button class="btn" type="button" id="lX">${ico('doc')}ส่งออกรายงาน</button>`:''}</div>
 <div class="filters card"><label class="q"><span class="vh">ค้นหา</span>${ico('search')}<input type="search" id="lQ" value="${esc(LF.q)}" placeholder="ค้นหาเลขที่ เครื่อง อาการ ผู้แจ้ง หรือช่าง"></label>
  <label><span class="vh">พื้นที่</span><select id="lZ"><option value="">ทุกพื้นที่</option>${opt(Object.entries(ZONES),LF.z)}</select></label>
  <label><span class="vh">หมวดงาน</span><select id="lC"><option value="">ทุกหมวด</option>${opt(CATK.map(c=>[c,c]),LF.c)}</select></label></div>
 <div class="ltabs" role="tablist" aria-label="สถานะงาน">${LTABS.map(([k,t])=>`<button type="button" role="tab" data-lst="${k}" aria-selected="${LF.st===k}" class="${LF.st===k?'on':''}">${t}<b>${filtered(k).length}</b></button>`).join('')}</div>
 <div class="card jlist"><p class="lcount">${L.length} งาน${L.length>PAGE?` · แสดง ${page*PAGE+1}–${page*PAGE+P.length}`:''}</p>${jobTable(P,LF.q||LF.z||LF.c?'ไม่พบงานที่ตรงกับตัวกรอง':'ไม่มีงานในสถานะนี้')}</div>
 ${pages>1?`<div class="pager">หน้า ${page+1}/${pages} <button class="btn sm" id="pgP" ${page?'':'disabled'}>‹</button><button class="btn sm" id="pgN" ${page<pages-1?'':'disabled'}>›</button></div>`:''}`;}
function bindList(){const lx=$('#lX');if(lx)lx.onclick=()=>exportDialog();
const re=()=>{page=0;const p=$('#lQ').selectionStart;route();const q=$('#lQ');q.focus();try{q.setSelectionRange(p,p);}catch(e){}};
 $('#lQ').oninput=e=>{LF.q=e.target.value;re();};[['lZ','z'],['lC','c']].forEach(([id,k])=>$('#'+id).onchange=e=>{LF[k]=e.target.value;page=0;route();});
 document.querySelectorAll('[data-lst]').forEach(b=>b.onclick=()=>{LF.st=b.dataset.lst;page=0;route();});
 if($('#pgP'))$('#pgP').onclick=()=>{page--;route();};if($('#pgN'))$('#pgN').onclick=()=>{page++;route();};}

/* ================= หน้า: ทบทวน TPM =================
   At M5 the technician says whether the breakdown could have been prevented by a TPM check.
   This page turns those answers into what to change in the WI-TPM sheets, and shows this month's Check Sheet progress. */
let TF='year';
const tpmKey=s=>String(s||'').trim().toLowerCase();
function vTpm(){const p0=HF.p;HF.p=TF;const pl=pLabel(),closed=DB.jobs.filter(j=>!isOpen(j)&&!j.cancelled&&inPeriod(closedAt(j)));HF.p=p0;
 const ans=closed.filter(j=>j.tpmChk&&j.tpmChk.rel!=='unsure'),item=ans.filter(j=>j.tpmChk.rel==='item'),nw=ans.filter(j=>j.tpmChk.rel==='new');
 const prev=[...item,...nw],pct=ans.length?Math.round(prev.length/ans.length*100):0,notYet=closed.filter(j=>!j.tpmChk).length;
 const uns=DB.jobs.filter(j=>!isOpen(j)&&!j.cancelled&&j.tpmChk&&j.tpmChk.rel==='unsure');
 // one action per check point: the same point named by several jobs is one change in the sheet
 const acts={};prev.forEach(j=>{const tp=j.tpmChk,k=tp.rel+'|'+(tp.sheet||'')+'|'+tpmKey(tp.part)+'|'+tpmKey(tp.chk);
  const x=acts[k]||(acts[k]={rel:tp.rel,sheet:tp.sheet,part:tp.part,chk:tp.chk,who:tp.who,cur:tp.cur,freq:[],jobs:[]});x.jobs.push(j);if(tp.freq)x.freq.push(tp.freq);});
 const actList=Object.values(acts).map(x=>({...x,last:x.jobs.map(closedAt).sort().pop()})).sort((a,b)=>b.jobs.length-a.jobs.length||b.last.localeCompare(a.last));
 const jobLinks=L=>L.sort((a,b)=>closedAt(b).localeCompare(closedAt(a))).map(j=>`<button type="button" class="tpa-j" data-open="${esc(j.id)}" title="${esc(j.m)} · ปิดงาน ${enD(closedAt(j))}">${esc(j.id)}</button>`).join('');
 // one table row per check point to change in the WI-TPM sheets
 const actHtml=actList.map(x=>{const ms=[...new Set(x.jobs.map(j=>j.m))];
  const how=x.rel==='item'?`ตอนนี้ ${whoT(x.who)} ตรวจทุก ${x.cur} วัน แต่ยังเสีย → ทบทวนรอบหรือวิธีตรวจ`
   :`ช่างเสนอ ${whoT(x.who)} ตรวจทุก ${[...new Set(x.freq)].sort((a,b)=>a-b).join(' / ')} วัน → เพิ่มเป็นจุดตรวจใหม่`;
  return `<tr><td><span class="chip ${x.rel==='item'?'warn':'info'}">${x.rel==='item'?'ตรวจถี่ขึ้น':'เพิ่มจุดตรวจ'}</span></td>
   <td><b class="tpa-t">${esc(x.part)}${x.chk?` – ${esc(x.chk)}`:''}</b><div class="tpa-m">${how}</div></td>
   <td>${x.sheet?esc(x.sheet):'<span class="m">ยังไม่มีใบ</span>'}</td><td class="mono">${ms.map(esc).join(', ')}</td>
   <td class="tpa-c"><b>${x.jobs.length}</b> ครั้ง</td><td class="tpa-d">${enD(x.last)}</td><td><div class="tpa-js">${jobLinks(x.jobs)}</div></td></tr>`;}).join('');
 // machines that broke down for preventable reasons, with their Check Sheet status this month
 const nowD=new Date(),yr=String(nowD.getFullYear()),mo=nowD.getMonth(),CS=window.CSAPI,idx=CS?CS.index():[],normWi=CS?CS.normWi:(x=>x),CS_MONTHS=CS?CS.months:[];
 const csOf=(wi,m)=>idx.find(r=>r.machine===m&&String(r.year)===yr&&normWi(r.wi)===normWi(wi));
 const csState=r=>!r?'<span class="chip">ยังไม่เริ่ม</span>':(r.mChk||[]).includes(mo)?'<span class="chip ok">CHECK แล้ว</span>':(r.mDone||[]).includes(mo)?'<span class="chip info">ช่างเซ็นแล้ว รอ CHECK</span>':'<span class="chip warn">ยังไม่ตรวจเดือนนี้</span>';
 const hasSheet=wi=>!!wi&&!!CS&&CHECKSHEETS.some(c=>normWi(c.wi)===normWi(wi));
 const byM={};prev.forEach(j=>{(byM[j.m]=byM[j.m]||[]).push(j);});
 const mRows=Object.entries(byM).sort((a,b)=>b[1].length-a[1].length).slice(0,8).map(([m,L])=>{const a=AMAP[m]||{};
  return `<tr><td><span class="mono">${esc(m)}</span><div class="m tpv-n">${esc(a.name||'')}</div></td><td class="tpa-c"><b>${L.length}</b></td><td style="white-space:nowrap">${esc(a.tpm||'ไม่มีใบ')}</td>
   <td>${hasSheet(a.tpm)?`<div class="tpv-s">${csState(csOf(a.tpm,m))}<button type="button" class="btn sm" data-cs="${esc(a.tpm)}|${esc(m)}">เปิด Check Sheet</button></div>`:'<span class="m">ไม่มีในระบบ Check Sheet</span>'}</td></tr>`;}).join('');
 // Check Sheet progress (Ferrule technician sheets)
 const sheets=CS&&typeof CHECKSHEETS!=='undefined'?CHECKSHEETS:[],all=sheets.flatMap(c=>CS.machinesForWi(c.wi).map(a=>({wi:c.wi,m:a.id})));
 const cur=all.map(x=>({...x,r:csOf(x.wi,x.m)}));
 const done=cur.filter(x=>x.r&&(x.r.mDone||[]).includes(mo)).length,chk=cur.filter(x=>x.r&&(x.r.mChk||[]).includes(mo)).length;
 const fails=cur.filter(x=>x.r&&x.r.fails>0).sort((a,b)=>b.r.fails-a.r.fails);
 return `<h1>ทบทวน TPM</h1><p class="sub">ตอนปิดงานซ่อม ช่างจะตอบว่า "เหตุเสียนี้ป้องกันได้ด้วยการตรวจ TPM หรือไม่" หน้านี้รวมคำตอบเป็นสิ่งที่ต้องปรับในใบ WI-TPM และติดตามการทำ Check Sheet ประจำเดือน</p>
 <div class="card hfil"><b style="font-size:13.5px">ช่วงเวลา (วันปิดงาน)</b><span class="seg">${[['month','เดือนนี้'],['m3','3 เดือน'],['year','ปีนี้'],['all','ทั้งหมด']].map(([k,t])=>`<button type="button" data-tp="${k}" class="${TF===k?'on':''}">${t}</button>`).join('')}</span></div>
 <section class="kgrp mt" aria-label="ผลการประเมินงานซ่อม"><header><h2>ผลการประเมินงานซ่อม · ${esc(pl)}</h2><span>นับจากงานที่ปิดแล้ว</span></header><div class="krow">
  ${T(closed.length,'งาน','งานซ่อมที่ปิดแล้ว',notYet?`ประเมินแล้ว ${ans.length} · ยังไม่ประเมิน ${notYet}`:`ประเมินแล้ว ${ans.length} งาน`,'var(--chart-1)',null,0)}
  ${T(prev.length,'งาน','ป้องกันได้ด้วย TPM',ans.length?`${pct}% ของงานที่ประเมินแล้ว`:'ยังไม่มีงานที่ประเมิน','var(--bad)',null,prev.length)}
  ${T(item.length,'งาน','ต้องตรวจถี่ขึ้น','มีจุดตรวจอยู่แล้ว แต่ยังเสีย','var(--warn)',null,0)}
  ${T(nw.length,'งาน','ต้องเพิ่มจุดตรวจ','ใบ WI-TPM ยังไม่มีจุดนี้','var(--chart-1)',null,0)}
  ${T(uns.length,'งาน','รอหัวหน้าประเมิน','ช่างตอบว่าไม่แน่ใจ','var(--warn)',null,uns.length)}</div></section>
 ${uns.length?`<div class="card mt"><h2>รอหัวหน้าประเมิน (${uns.length})</h2><p class="m" style="margin-top:-8px">เปิดงานแล้วตอบในกล่อง "ทบทวน TPM" ว่าเหตุเสียป้องกันได้ด้วยการตรวจหรือไม่</p>${jobTable(uns,'')}</div>`:''}
 <div class="card mt"><h2>สิ่งที่ต้องปรับในใบ WI-TPM (${actList.length})</h2><p class="m" style="margin-top:-8px">รวมจุดตรวจเดียวกันไว้ด้วยกัน เรียงจากเสียบ่อยที่สุด · กดเลขที่งานเพื่อดูรายละเอียด</p>
  ${actList.length?`<div class="tw"><table class="tpa even"><colgroup>${'<col>'.repeat(7)}</colgroup><thead><tr><th>สิ่งที่ต้องทำ</th><th>จุดตรวจ</th><th>ใบ WI-TPM</th><th>เครื่อง</th><th class="tpa-c">เสีย</th><th>ล่าสุด</th><th>งานซ่อม</th></tr></thead><tbody>${actHtml}</tbody></table></div>`:'<p class="empty">ยังไม่มีงานที่เหตุเสียป้องกันได้ด้วย TPM ในช่วงที่เลือก</p>'}</div>
 <div class="cols2 mt"><div class="card"><h2>เครื่องที่เสียจากเหตุที่ป้องกันได้</h2><p class="m" style="margin-top:-8px">และสถานะ Check Sheet ของเครื่องนั้นเดือน ${CS_MONTHS[mo]}</p>
   ${mRows?`<div class="tw"><table class="tpv even"><colgroup>${'<col>'.repeat(4)}</colgroup><thead><tr><th>เครื่อง</th><th class="tpa-c">ครั้ง</th><th>ใบตรวจ</th><th>Check Sheet เดือนนี้</th></tr></thead><tbody>${mRows}</tbody></table></div>`:'<p class="empty">ไม่มีในช่วงที่เลือก</p>'}</div>
  <div class="card"><h2>TPM Check Sheet เดือน ${CS_MONTHS[mo]} ${yr}</h2><p class="m" style="margin-top:-8px">ใบตรวจช่าง Ferrule ${sheets.length} แบบฟอร์ม · ${all.length} เครื่อง</p>
   <div class="tpc"><div><b>${done}</b><span>/ ${all.length} เครื่อง</span><small>ช่างตรวจและเซ็น By แล้ว</small><i style="--w:${all.length?done/all.length*100:0}%"></i></div>
    <div><b>${chk}</b><span>/ ${all.length} เครื่อง</span><small>หัวหน้า CHECK แล้ว</small><i style="--w:${all.length?chk/all.length*100:0}%"></i></div></div>
   <h3 class="tpc-h">เครื่องที่มีผล FAIL ปี ${yr} (${fails.length})</h3>
   ${fails.length?`<ul class="tpf">${fails.slice(0,8).map(x=>`<li><span class="mono">${esc(x.m)}</span><span class="m">${esc(x.wi)}</span><span class="chip bad">FAIL ${x.r.fails}</span><button type="button" class="btn sm" data-cs="${esc(x.wi)}|${esc(x.m)}">เปิด</button></li>`).join('')}</ul>`:'<p class="empty">ยังไม่มีผล FAIL ในปีนี้</p>'}</div></div>`;}
function bindTpm(){document.querySelectorAll('[data-tp]').forEach(b=>b.onclick=()=>{TF=b.dataset.tp;route();});
 document.querySelectorAll('[data-cs]').forEach(b=>b.onclick=()=>{const [wi,m]=b.dataset.cs.split('|');if(window.CSAPI&&CSAPI.open(wi,m))go('checksheet');});
 if(window.CSAPI)CSAPI.start();}

/* ================= รูปภาพหน้างาน & Lightbox ================= */
const PHOTO_CACHE={};
const phOf=(j,q)=>((PHOTO_CACHE[j.id]&&PHOTO_CACHE[j.id].items)||[]).filter(p=>(p.tag==='quote')===q);
const photoDT=s=>{if(!s)return '';const d=new Date(s);return isNaN(d)?enDT(s):enDT(loc(d));};
const CAM_OPT={title:'ถ่ายรูปหน้างาน',prefix:'camera',
 meta:p=>{const m=[];if(p.by)m.push('โดย '+p.by);if(p.at)m.push(photoDT(p.at));if(!m.length&&p.name)m.push(p.name);return m;}};
function photoBoxHtml(j){
 const st=PHOTO_CACHE[j.id]||{status:'loading',items:[],err:''},items=phOf(j,false),canAdd=!!(ME&&(isTech()||isSup()));
 const cnt=st.status==='loading'&&!items.length?'…':`(${items.length})`;
 let body='';
 if(st.status==='loading'&&!items.length)body='<p class="m ph-empty">กำลังโหลดรูปภาพ…</p>';
 else if(st.status==='err'&&!items.length)body=`<div class="note bad ph-err"><span>โหลดรูปภาพไม่สำเร็จ: ${esc(st.err||'')}</span><button type="button" class="btn sm" data-phretry>ลองใหม่</button></div>`;
 else if(!items.length)body=`<p class="m ph-empty">ยังไม่มีรูปภาพหน้างาน${canAdd?' · ช่างสามารถถ่ายรูปหรือแนบรูปเพิ่มเติมได้':''}</p>`;
 else body=`<div class="ph-grid">${items.map((p,i)=>`<div class="ph-item"><button type="button" class="ph-tile" data-jlb="${i}" aria-label="ดูรูปที่ ${i+1}"><img src="${p.data}" alt="${esc(p.name||'รูปหน้างาน')}" loading="lazy"></button>${has('admin')?`<button type="button" class="ph-del" data-jphdel="${esc(p.id)}" title="ลบรูปนี้" aria-label="ลบรูปที่ ${i+1}">×</button>`:''}</div>`).join('')}</div>`;
 return `<div class="ph-hd"><h3>รูปภาพหน้างาน <span class="m ph-cnt">${cnt}</span></h3>${canAdd?`<div class="ph-acts"><button type="button" class="btn sm ph-btn" data-jcam>${PH_ICO.cam}<span>ถ่ายรูป</span></button><button type="button" class="btn sm ph-btn" data-jpick>${PH_ICO.img}<span>แนบรูป</span></button><input type="file" id="jPhPick" accept="image/*" multiple hidden></div>`:''}</div>
  <div class="ph-prog" id="jPhProg" role="status" hidden><span id="jPhProgT"></span><div class="ph-pbar"><i id="jPhProgB"></i></div></div>${body}`;
}
function photoSec(j){return `<div class="sec ph-sec" id="phBox" data-job="${esc(j.id)}">${photoBoxHtml(j)}</div>`;}
function paintPhotoBox(jobId){
 if(curJob!==jobId||$('#modal').hidden)return;
 const box=$('#phBox'),j=DB.jobs.find(x=>x.id===jobId);if(!box||!j)return;
 box.innerHTML=photoBoxHtml(j);bindPhotoBox(j);paintQuoteBox(j);
}
function fetchJobPhotos(jobId){
 const prev=PHOTO_CACHE[jobId];
 PHOTO_CACHE[jobId]={status:'loading',items:prev&&prev.items?prev.items:[],err:''};
 FB.photos.list(jobId).then(items=>{
  PHOTO_CACHE[jobId]={status:'ok',items,err:''};paintPhotoBox(jobId);
 }).catch(e=>{
  const keep=PHOTO_CACHE[jobId]&&PHOTO_CACHE[jobId].items||[];
  PHOTO_CACHE[jobId]={status:keep.length?'ok':'err',items:keep,err:FB.msg(e)};paintPhotoBox(jobId);
 });
}
function bindPhotoBox(j){
 const box=$('#phBox');if(!box)return;
 let busy=false;
 const setProg=(txt,pct)=>{const p=box.querySelector('#jPhProg');if(!p)return;p.hidden=!txt;if(txt){box.querySelector('#jPhProgT').textContent=txt;box.querySelector('#jPhProgB').style.width=(pct||0)+'%';}};
 const setBtns=on=>{busy=on;box.querySelectorAll('[data-jcam],[data-jpick]').forEach(b=>b.disabled=on);};
 const uploadReady=async(ready,bad=0)=>{
  if((!ready||!ready.length)&&!bad)return;
  if(busy)return;
  const u=meUser();if(!u)return;
  setBtns(true);
  const by=tName(u)||u.name||u.code;
  let ok=0,fail=0,lastErr='';
  try{
   if(!PHOTO_CACHE[j.id])PHOTO_CACHE[j.id]={status:'ok',items:[],err:''};
   for(let i=0;i<ready.length;i++){
    setProg(`กำลังอัปโหลดรูป ${i+1}/${ready.length}…`,Math.round((i+1)/ready.length*100));
    try{const rec=await FB.photos.add({jobId:j.id,data:ready[i].data,name:ready[i].name,at:new Date().toISOString(),by});PHOTO_CACHE[j.id].status='ok';PHOTO_CACHE[j.id].items.push(rec);ok++;}
    catch(e){fail++;lastErr=FB.msg(e);}
   }
   setProg('',0);setBtns(false);paintPhotoBox(j.id);
   if(ok&&!fail&&!bad)toast(`เพิ่มรูปภาพแล้ว ${ok} รูป`);
   else if(ok)toast(`เพิ่มรูปแล้ว ${ok} รูป (ไม่สำเร็จ ${fail+bad} รูป${lastErr?' · '+lastErr:''})`);
   else toast(lastErr||'ไม่สามารถเพิ่มรูปภาพได้ (รองรับเฉพาะไฟล์รูปภาพ)');
  }catch(e){setProg('',0);setBtns(false);toast(FB.msg(e));}
 };
 const uploadFiles=async list=>{
  const files=[...(list||[])];if(!files.length||busy)return;
  const u=meUser();if(!u)return;
  setBtns(true);
  const ready=[];let bad=0;
  try{
   for(let i=0;i<files.length;i++){
    setProg(`กำลังเตรียมรูป ${i+1}/${files.length}…`,Math.round((i+.5)/files.length*45));
    try{ready.push(await FB.photos.compress(files[i]));}catch(e){bad++;}
   }
  }finally{setBtns(false);}
  await uploadReady(ready,bad);
 };
 const pick=box.querySelector('#jPhPick');
 if(pick)pick.onchange=e=>{const f=e.target.files;uploadFiles(f);e.target.value='';};
 box.onclick=async e=>{
  if(e.target.closest('[data-jcam]')){if(!busy)openCameraModal({onDone:snaps=>uploadReady(snaps)});return;}
  if(e.target.closest('[data-jpick]')){if(!busy&&pick)pick.click();return;}
  if(e.target.closest('[data-phretry]')){fetchJobPhotos(j.id);paintPhotoBox(j.id);return;}
  const del=e.target.closest('[data-jphdel]');
  if(del&&has('admin')){e.stopPropagation();
   if(!await askDialog('<p>ลบรูปภาพนี้ออกจากใบแจ้งซ่อม?</p>','ลบรูป'))return;
   try{await FB.photos.del(del.dataset.jphdel);
    if(PHOTO_CACHE[j.id])PHOTO_CACHE[j.id].items=PHOTO_CACHE[j.id].items.filter(p=>p.id!==del.dataset.jphdel);
    paintPhotoBox(j.id);toast('ลบรูปภาพแล้ว');}catch(err){toast(FB.msg(err));}
   return;}
  const tile=e.target.closest('[data-jlb]');
  if(tile)openLightbox(phOf(j,false),+tile.dataset.jlb);
 };
}

/* ================= ใบเสนอราคา: images and PDFs stored like job photos, with tag 'quote' ================= */
const QT_PDF_MAX=700000; // raw PDF bytes: base64 grows it to ~933KB, under the 950KB photo rule and Firestore's 1 MiB document limit
const fSize=n=>n>=1e6?(n/1e6).toFixed(1)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
const isPdf=p=>/^data:application\/pdf/.test(p.data||'');
function quoteBoxHtml(j){
 const st=PHOTO_CACHE[j.id]||{status:'loading'},items=phOf(j,true),canAdd=canEdit(j);
 const body=st.status==='loading'&&!items.length?'<p class="m ph-empty">กำลังโหลด…</p>'
  :!items.length?`<p class="m ph-empty">ยังไม่มีใบเสนอราคา${canAdd?' · แนบได้หลายไฟล์พร้อมกัน หรือเลือกทั้งโฟลเดอร์':''}</p>`
  :`<div class="ph-grid">${items.map(p=>`<div class="ph-item${isPdf(p)?' qt-pdf':''}">${isPdf(p)
    ?`<button type="button" class="ph-tile qt-file" data-qpdf="${esc(p.id)}" title="เปิด ${esc(p.name)} · ${esc(photoDT(p.at))}${p.by?' · '+esc(p.by):''}"><b>PDF</b><span>${esc(p.name)}</span></button>`
    :`<button type="button" class="ph-tile" data-qimg="${esc(p.id)}" aria-label="ดู ${esc(p.name)}"><img src="${p.data}" alt="${esc(p.name)}" loading="lazy"></button>`}${has('admin')?`<button type="button" class="ph-del" data-qdel="${esc(p.id)}" title="ลบไฟล์นี้" aria-label="ลบ ${esc(p.name)}">×</button>`:''}</div>`).join('')}</div>`;
 return `<div class="ph-hd"><h3>${ico('clip')}ใบเสนอราคา <span class="m ph-cnt">(${items.length})</span></h3>${canAdd?`<div class="ph-acts"><button type="button" class="btn sm ph-btn" data-qpick>${PH_ICO.img}<span>แนบไฟล์ (รูป / PDF)</span></button><button type="button" class="btn sm ph-btn" data-qdir>${ico('open')}<span>เลือกทั้งโฟลเดอร์</span></button><input type="file" id="qtPick" accept="image/*,application/pdf,.pdf" multiple hidden data-nodirty><input type="file" id="qtDir" webkitdirectory multiple hidden data-nodirty></div>`:''}</div>
  ${canAdd?`<p class="m qt-hint">รูปจะถูกย่อให้เล็กลงอัตโนมัติ · PDF ไม่เกิน ${fSize(QT_PDF_MAX)} ต่อไฟล์ (ถ้าใหญ่กว่านี้ ให้บีบอัด PDF หรือแนบเป็นรูปแทน)</p>`:''}
  <div class="ph-prog" id="qtProg" role="status" hidden><span id="qtProgT"></span><div class="ph-pbar"><i id="qtProgB"></i></div></div>${body}`;
}
// shown once the job needs a quotation, or when files were attached anyway
const quoteShown=j=>j.route==='buy'||phOf(j,true).length>0;
function quoteSec(j){return `<div class="sec ph-sec qt-sec" id="qtBox"${quoteShown(j)?'':' hidden'}>${quoteBoxHtml(j)}</div>`;}
function paintQuoteBox(j){const box=$('#qtBox');if(!box)return;box.hidden=!quoteShown(j);box.innerHTML=quoteBoxHtml(j);bindQuoteBox(j);}
function readQuote(file){
 if(/^image\//i.test(file.type))return FB.photos.compress(file);
 if(file.type!=='application/pdf'&&!/\.pdf$/i.test(file.name))return Promise.reject(new Error('รองรับเฉพาะรูปภาพหรือ PDF'));
 if(file.size>QT_PDF_MAX)return Promise.reject(new Error(`${file.name} ใหญ่ ${fSize(file.size)} เกิน ${fSize(QT_PDF_MAX)}`));
 return new Promise((ok,no)=>{const r=new FileReader();r.onerror=()=>no(new Error('อ่านไฟล์ '+file.name+' ไม่ได้'));
  r.onload=()=>ok({name:file.name.slice(0,160),data:String(r.result).replace(/^data:[^;,]*/,'data:application/pdf')});r.readAsDataURL(file);});
}
function openPdf(p){
 const b=atob(p.data.split(',')[1]),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);
 const url=URL.createObjectURL(new Blob([a],{type:'application/pdf'}));
 if(!window.open(url,'_blank')){const l=document.createElement('a');l.href=url;l.download=p.name||'quotation.pdf';l.click();}
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function bindQuoteBox(j){
 const box=$('#qtBox');if(!box)return;
 let busy=false;
 const setProg=(txt,pct)=>{const p=box.querySelector('#qtProg');if(!p)return;p.hidden=!txt;if(txt){box.querySelector('#qtProgT').textContent=txt;box.querySelector('#qtProgB').style.width=(pct||0)+'%';}};
 const upload=async list=>{
  // a folder can hold anything: keep images and PDFs, skip the rest
  const files=[...(list||[])].filter(f=>/^image\//i.test(f.type)||f.type==='application/pdf'||/\.pdf$/i.test(f.name)),skip=(list||[]).length-files.length;
  const u=meUser();if(busy||!u)return;
  if(!files.length){toast('ไม่พบไฟล์รูปภาพหรือ PDF');return;}
  busy=true;box.querySelectorAll('[data-qpick],[data-qdir]').forEach(b=>b.disabled=true);
  const by=tName(u)||u.name||u.code,errs=[];let ok=0;
  if(!PHOTO_CACHE[j.id])PHOTO_CACHE[j.id]={status:'ok',items:[],err:''};
  for(let i=0;i<files.length;i++){
   setProg(`กำลังอัปโหลด ${i+1}/${files.length}…`,Math.round((i+1)/files.length*100));
   try{const f=await readQuote(files[i]);const rec=await FB.photos.add({jobId:j.id,data:f.data,name:f.name,at:new Date().toISOString(),by,tag:'quote'});PHOTO_CACHE[j.id].items.push(rec);ok++;}
   catch(e){errs.push(e.message&&/[฀-๿]/.test(e.message)?e.message:FB.msg(e));}
  }
  busy=false;paintQuoteBox(j);
  const extra=[errs.length?`ไม่สำเร็จ ${errs.length} ไฟล์ (${errs[0]})`:'',skip?`ข้าม ${skip} ไฟล์ที่ไม่ใช่รูป/PDF`:''].filter(Boolean).join(' · ');
  toast((ok?`แนบใบเสนอราคาแล้ว ${ok} ไฟล์`:'แนบไฟล์ไม่สำเร็จ')+(extra?' · '+extra:''));
 };
 [['#qtPick','[data-qpick]'],['#qtDir','[data-qdir]']].forEach(([inp,btn])=>{const el=box.querySelector(inp),b=box.querySelector(btn);if(!el||!b)return;
  b.onclick=()=>{if(!busy)el.click();};el.onchange=e=>{const f=[...e.target.files];e.target.value='';upload(f);};});
 box.onclick=async e=>{
  const items=phOf(j,true),find=id=>items.find(p=>p.id===id);
  const pdf=e.target.closest('[data-qpdf]');if(pdf){const p=find(pdf.dataset.qpdf);if(p)openPdf(p);return;}
  const img=e.target.closest('[data-qimg]');if(img){const ims=items.filter(p=>!isPdf(p));openLightbox(ims,ims.findIndex(p=>p.id===img.dataset.qimg));return;}
  const del=e.target.closest('[data-qdel]');
  if(del&&has('admin')){if(!await askDialog('<p>ลบไฟล์นี้ออกจากใบเสนอราคา?</p>','ลบไฟล์'))return;
   try{await FB.photos.del(del.dataset.qdel);PHOTO_CACHE[j.id].items=PHOTO_CACHE[j.id].items.filter(p=>p.id!==del.dataset.qdel);paintQuoteBox(j);toast('ลบไฟล์แล้ว');}catch(err){toast(FB.msg(err));}}
 };
}

/* ================= รายละเอียดงาน (modal) ================= */
let curJob=null;
document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('[data-open]');if(r&&!e.target.closest('[data-claim]')){openJob(r.dataset.open);}});
function openJob(id){if(!ME){openAfter=id;afterLogin=canView(curView)&&curView!=='new'?curView:'home';showLogin=true;renderShell();return;}if(!dataReady){openAfter=id;return;}if(!DB.jobs.some(x=>x.id===id))return toast('ไม่พบใบแจ้งซ่อม '+id);curJob=id;stepOpen=null;fetchJobPhotos(id);renderJob();$('#modal').hidden=false;}
function closeJob(){closeCameraModal(false);closeLightbox();$('#modal').hidden=true;curJob=null;}
$('#modal').addEventListener('mousedown',e=>{if(e.target.id==='modal')closeJob();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden&&!$('#lightbox'))closeJob();});
const tpmText=tp=>tp.rel==='no'?'ไม่เกี่ยวข้องกับ TPM':tp.rel==='unsure'?'ไม่แน่ใจ – รอหัวหน้าทบทวน':tp.rel==='item'?`เกี่ยวข้อง – มีจุดตรวจอยู่แล้ว: ${tp.part} – ${tp.chk} (${whoT(tp.who)} ทุก ${tp.cur} วัน) ควรทบทวนรอบตรวจ`:`เกี่ยวข้อง – เสนอเพิ่มจุดตรวจใหม่: ${tp.part} ทุก ${tp.freq} วัน (${whoT(tp.who)})`;
function renderJob(){const j=DB.jobs.find(x=>x.id===curJob);if(!j){closeJob();return;}jobDirty=false;const a=AMAP[j.m]||{},k=curStep(j),r=jRoute(j),keepY=$('#modal').scrollTop;
 const steps=MROUTES.buy.map((s,i)=>{const inR=r.includes(s),d=j.done[s];const passed=!inR&&j.done.M5;const can=d||(s==='M3'&&j.cancelled);return `<li class="${d?'d':s===k?'c':''} ${inR?'':'off'} ${passed?'skipd':''} ${can?'sv':''} ${stepOpen===s?'sel':''}"${can?` data-sv="${s}" role="button" tabindex="0" aria-expanded="${stepOpen===s}"`:''}><span>${i+1}</span><em>${MSTEPS[s][0]}${d?`<small class="sdt">${enDT(d.t)}</small>`:inR?'':'<small class="sdt" style="color:var(--muted)">ไม่ต้องทำ</small>'}</em></li>`;}).join('');
 $('#mbox').innerHTML=`<button class="x" data-x aria-label="ปิด">×</button>
 <h2 class="mono">${esc(j.id)}</h2>
 <div class="row">${stChip(j)} ${urgChip(j)} ${j.cat?catChip(j):''} <span class="m">${esc(j.m)} ${esc(a.name||'')} · ${esc(ZONES[j.z]||'')}</span></div>
 <div class="info mt"><div><small>ผู้แจ้ง / แผนก</small>${esc(j.reqName)}${j.dept?` (${esc(deptName(j.dept))})`:''}</div><div><small>วันเวลาที่แจ้ง</small>${enDT(j.repAt)}</div><div><small>หมวดงาน</small>${j.cat?esc(CSHORT[catOf(j)])+(isDown(j)?' (Breakdown)':''):'รอช่างระบุตอนตรวจสอบ'}</div><div><small>รุ่นเครื่อง</small>${esc(a.model||'–')}</div>
  <div><small>ทีมช่าง</small>${j.techs.length?teamL(j.techs):'ยังไม่มีช่างรับ'}</div><div><small>ใบตรวจ TPM</small>${esc(a.tpm||'ยังไม่มี')}</div>
  <div class="span2"><small>สภาพและอาการ</small>${j.reqNeed?`<div>${esc(j.reqNeed)}</div>`:''}${j.need&&j.need!==j.reqNeed?`<div>ช่าง: ${esc(j.need)}</div>`:''}${j.syms&&j.syms.length?`<div class="m">${j.syms.map(s=>esc(SYM[s]||s)).join(' · ')}</div>`:''}</div></div>
 ${timeSec(j)}
 ${photoSec(j)}
 <div class="sec" style="border-color:var(--accent-line)"><div class="row between"><h3>ขั้นตอนงาน</h3>${undoOf(j)&&canEdit(j)?`<button class="btn sm" type="button" data-undo>${ico('undo')}ย้อนกลับขั้นตอนล่าสุด</button>`:''}</div><ol class="steps">${steps}</ol>${stepOpen?stepDetail(j,stepOpen):`<p class="m shint">กดที่ขั้นตอนที่ทำแล้วเพื่อดูข้อมูลที่บันทึกไว้</p>`}</div>
 ${k&&k!=='M1'?teamSec(j):''}
 ${quoteSec(j)}
 ${k?actionSec(j,k):closedSec(j)}
 <div class="sec"><h3>ประวัติ</h3><ol class="log">${j.log.slice().sort((x,y)=>x.t.localeCompare(y.t)).map(l=>`<li>(${enD(l.t)} – ${l.t.slice(11,16)}) ${esc(l.x.replace(/\[\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E42\u0E14\u0E22 /g,'[By '))}</li>`).join('')}</ol></div>
 ${has('admin')?adminSec(j):''}`;
 $('#mbox').querySelector('[data-x]').onclick=closeJob;
 bindJob(j,k);$('#modal').scrollTop=keepY;}
const techRow=(i,v='')=>`<label class="trow"><span>ช่างคนที่ <i>${i+1}</i>${i?'':' <b class="req">*</b>'}</span><span class="tsel"><select name="tech"><option value="">– เลือกช่าง –</option>${TECHS().map(t=>`<option ${v===t?'selected':''}>${esc(t)}</option>`).join('')}</select>${i?`<button type="button" class="ib2" data-deltech aria-label="เอาช่างคนนี้ออก">${ico('x')}</button>`:''}</span></label>`;
const techSel=(n,sel=[])=>[...Array(n).keys()].map(i=>techRow(i,sel[i])).join('');
/* assign form: one technician to start, '+ เพิ่มช่าง' adds more (up to the whole team) */
function wireTechs(f){const box=f.querySelector('.techs');if(!box)return;const add=f.querySelector('[data-addtech]'),renum=()=>{box.querySelectorAll('.trow i').forEach((e,i)=>e.textContent=i+1);add.hidden=box.children.length>=TECHS().length;};
 add.onclick=()=>{box.insertAdjacentHTML('beforeend',techRow(box.children.length));renum();box.lastElementChild.querySelector('select').focus();};
 box.onclick=e=>{const b=e.target.closest('[data-deltech]');if(b){b.closest('.trow').remove();renum();}};renum();}
function teamSec(j){const u=meUser(),tn=tName(u),inT=j.techs.includes(tn),canAdd=inT||isSup(),canLead=j.techs.length>1&&(j.techs[0]===tn||isSup()),rest=TECHS().filter(t=>!j.techs.includes(t));
 return `<div class="sec"><h3>ทีมช่าง (${j.techs.length} คน)</h3><div class="row between"><div class="team">${j.techs.map((t,i)=>i
  ?`<span class="chip${canLead?' has-act':''}"><span>${esc(t)}</span>${canLead?`<button type="button" class="tlead-btn" data-setlead="${esc(t)}" title="โอนช่างหลักให้ ${esc(t)}">โอนหลัก</button><button type="button" class="trem-btn" data-remm="${esc(t)}" title="นำ ${esc(t)} ออกจากงานนี้" aria-label="นำ ${esc(t)} ออกจากงานนี้">×</button>`:''}</span>`
  :`<span class="chip lead">${esc(t)} · หลัก</span>`).join('')}</div>
  <div class="row">${isTech()&&!inT?`<button class="btn sm pri" data-join>ร่วมงานนี้</button>`:''}${inT&&j.techs[0]!==tn?`<button class="btn sm bad" data-quit>ออกจากทีม</button>`:''}
  ${canAdd&&rest.length?`<select id="addM" style="width:auto"><option value="">– เพิ่มสมาชิก –</option>${rest.map(t=>`<option>${esc(t)}</option>`).join('')}</select><button class="btn sm" data-addm>เพิ่ม</button>`:''}</div></div></div>`;}
/* admin only: correct the request details, or delete the job */
function adminSec(j){return `<details class="sec adm"><summary>${ico('edit')}แก้ไขหรือลบงานนี้ (ผู้ดูแลระบบ)</summary>
 <form id="admF" class="g2 mt" novalidate>
  <label>ชื่อผู้แจ้ง<input name="reqName" value="${esc(j.reqName)}"></label>
  <label>วันเวลาที่แจ้ง<input type="datetime-local" name="repAt" value="${esc(j.repAt)}"></label>
  <label>รหัสเครื่อง<input name="m" value="${esc(j.m)}" autocomplete="off"></label>
  <label>ความเร่งด่วน<select name="iurg">${j.iurg?'':'<option value="" selected>– ยังไม่ประเมิน –</option>'}${Object.entries(IURG).map(([k,[t,l]])=>`<option value="${k}" ${j.iurg===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
  <label class="full">สภาพและอาการที่ผู้แจ้งเขียน<textarea name="reqNeed" maxlength="1000" rows="2">${esc(j.reqNeed||'')}</textarea></label>
 </form><div class="ferr" id="admErr" role="alert"></div>
 <div class="actions"><button type="button" class="btn bad" data-adel>ลบงานนี้</button><button type="button" class="btn pri" data-asave>บันทึกการแก้ไข</button></div></details>`;}
function bindAdmin(j){const f=$('#admF');if(!f)return;const by=' [By '+meUser().name+']';
 f.onsubmit=e=>e.preventDefault();
 $('#mbox').querySelector('[data-asave]').onclick=()=>{const v=k=>f.elements[k].value.trim(),a=AMAP[findM(v('m'))],err=t=>$('#admErr').textContent=t;
  const repAt=v('repAt');
  if(!v('reqName'))return err('กรอกชื่อผู้แจ้ง');if(!repAt)return err('ระบุวันเวลาที่แจ้ง');if(repAt>addH(now(),.1))return err('วันเวลาที่แจ้งต้องไม่เป็นอนาคต');
  const evs=[...Object.values(j.done||{}).map(d=>d&&d.t),j.arrive&&j.arrive.t,j.cancelAt].filter(Boolean).sort();
  if(evs.length&&repAt>evs[0])return err('วันเวลาที่แจ้งต้องไม่หลังเวลาดำเนินการขั้นตอนแรก ('+enDT(evs[0])+')');
  if(!a)return err('ไม่พบรหัสเครื่องนี้ในทะเบียน');if(!v('reqNeed'))return err('กรอกสภาพและอาการ');
  const ch=[];if(v('reqName')!==j.reqName)ch.push('ผู้แจ้ง');if(repAt!==j.repAt)ch.push('วันเวลาที่แจ้ง');if(a.id!==j.m)ch.push('เครื่อง '+j.m+' เป็น '+a.id);if(v('iurg')!==j.iurg)ch.push('ความเร่งด่วน');if(v('reqNeed')!==(j.reqNeed||''))ch.push('อาการ');
  if(!ch.length)return err('ยังไม่มีอะไรเปลี่ยน');
  if(j.need===j.reqNeed)j.need=v('reqNeed');
  Object.assign(j,{reqName:v('reqName'),repAt,m:a.id,z:a.z,dept:ZDEPT[a.z]||'',iurg:v('iurg'),reqNeed:v('reqNeed')});
  j.log.push({t:now(),x:'ผู้ดูแลระบบแก้ไข: '+ch.join(', ')+by});save();renderJob();refreshView();toast('บันทึกการแก้ไขแล้ว');};
 $('#mbox').querySelector('[data-adel]').onclick=async()=>{if(!(await askDialog(`<p>ลบงาน <b>${esc(j.id)}</b> ${esc(j.m)} ออกจากระบบ?</p><p class="m">ลบแล้วกู้คืนไม่ได้ ถ้าเป็นงานล่าสุด งานถัดไปจะใช้เลขที่นี้แทน</p>`,'ลบงาน')))return;
  DB.jobs=DB.jobs.filter(x=>x!==j);delete PHOTO_CACHE[j.id];FB.photos.delByJob(j.id).catch(()=>{});save();closeJob();refreshView();toast('ลบงาน '+j.id+' แล้ว');fixCounter(j.id.split('-')[0]);};}
/* after a delete, the next number continues from the highest job still kept (MR26-0001 deleted and nothing after it: the next is MR26-0001 again) */
async function fixCounter(pre){const m=Math.max(0,...DB.jobs.filter(x=>x.id.startsWith(pre+'-')).map(x=>parseInt(x.id.slice(pre.length+1),10)||0));
 const ref=FB.db.collection('counters').doc(pre);
 try{const d=await ref.get();if(!d.exists||d.data().n<=m)return;await ref.set({n:m});}
 catch(e){ // rules published before this change only allow +1 steps: rebuild the counter step by step
  try{await ref.delete();for(let n=1;n<=m;n++)await(n===1?ref.set({n:1}):ref.update({n}));}catch(e2){fbErr(e2);}}}
/* step undo: the newest finished step (or a 'not approved' close) can be taken back to correct it; the form then
   reopens with the saved answers and the original time, and the log keeps both entries */
function undoOf(j){if(j.cancelled)return 'M3';return jRoute(j).filter(s=>j.done[s]).pop()||null;}
async function undoStep(j){const s=undoOf(j);if(!s||!canEdit(j))return;
 const what=j.cancelled?'การไม่อนุมัติ (ปิดงานโดยไม่ดำเนินการ)':`${s} ${MSTEPS[s][0]}`;
 const more=s==='M1'?'<p class="m">ทีมช่างจะถูกล้าง และงานกลับไปรอช่างรับ</p>':s==='M5'||j.cancelled?'<p class="m">งานจะกลับมาเปิดอีกครั้ง ข้อมูลที่กรอกไว้ยังอยู่ในฟอร์มให้แก้ไข</p>':'<p class="m">ข้อมูลที่กรอกไว้ยังอยู่ในฟอร์มให้แก้ไข</p>';
 if(!await askDialog(`<p>ย้อนกลับขั้นตอน <b>${esc(what)}</b> ของงาน ${esc(j.id)}?</p>${more}`,'ย้อนกลับ'))return;
 const u=meUser(),t=now();stepOpen=null;
 if(j.cancelled){const note=(j.fix||'').replace(/^ไม่ดำเนินการ:\s*/,'');j.redo={s:'M3',t:j.cancelAt,dec:'no',note};j.cancelled=false;delete j.cancelAt;j.fix='';}
 else{const pd=j.done[s]||{},pn=pd.note!=null?pd.note:(s==='M2'?logNote(j,'ตรวจสอบแล้ว'):s==='M3'?logNote(j,'ผู้แจ้งอนุมัติค่าใช้จ่าย'):s==='M4'?logNote(j,'ได้รับอะไหล่'):'');
  j.redo={s,t:pd.t,by:pd.by||'',note:pn,...(s==='M3'?{dec:'ok'}:{})};delete j.done[s];if(s==='M1'){j.techs=[];delete j.arrive;}if(s==='M2'&&j.arrive&&j.arrive.via==='M2')delete j.arrive;}
 j.log.push({t,x:`ย้อนกลับขั้นตอน ${what} เพื่อแก้ไขข้อมูล [By ${u.name}]`});save();renderJob();refreshView();toast('ย้อนกลับแล้ว แก้ไขข้อมูลแล้วกดบันทึกอีกครั้ง');}
function canEdit(j){const u=meUser();return isSup()||(isTech()&&j.techs.includes(tName(u)));}
function actionSec(j,k){const u=meUser();
 if(k==='M1'){return `<div class="sec"><h3>ขั้นปัจจุบัน: M1 รอช่างกดรับงาน</h3><p class="m" style="margin:0 0 8px">ช่างที่ว่างกดรับได้เลย รับคนเดียวก็เริ่มงานได้ทันที แล้วค่อยเพิ่มสมาชิกเข้าทีมทีหลัง</p>
  ${isTech()?`<div class="actions" style="margin-top:0"><button class="btn pri" data-claim="${esc(j.id)}">รับงานนี้</button></div>`:'<div class="note">ปุ่ม <b>รับงานนี้</b> จะขึ้นเฉพาะตอนช่าง login ด้วยรหัสของตัวเอง ช่างกดรับได้ที่หน้านี้ ที่หน้า "งานของฉัน" หรือที่กระดิ่งแจ้งเตือนมุมขวาบน</div>'}
  ${isSup()?(canAssign(j)?`<form id="act" novalidate class="mt" style="border-top:1px dashed var(--line);padding-top:10px"><div class="note warn">ยังไม่มีช่างรับงานตามเวลา – หัวหน้างานมอบหมายได้</div><div class="g2 techs mt">${techSel(1)}</div><div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-addtech>${ico('plus')}เพิ่มช่าง</button></div><div class="ferr" id="actErr"></div><div class="actions"><button class="btn pri" type="button" data-act>มอบหมาย</button></div></form>`
   :`<p class="m mt">ถ้าถึง ${thDT(assignAt(j))} ยังไม่มีช่างรับ หัวหน้างานจะมอบหมายได้ (รอ ${DB.cfg.assignAfter[j.iurg]||60} นาที ตามความเร่งด่วน)</p>`):''}</div>`;}
 if(!canEdit(j))return `<div class="sec"><h3>ขั้นปัจจุบัน: ${k} ${MSTEPS[k][0]}</h3><div class="note">${ico('lock')}อัปเดตได้เฉพาะช่างในทีมของงานนี้และหัวหน้างาน${isTech()?' · กด "ร่วมงานนี้" ด้านบนเพื่อเข้าทีม':''}</div></div>`;
 const rd=j.redo&&j.redo.s===k?j.redo:null;
 const byList=[...new Set([...TECHS(),...(j.techs||[]),...(isTech()&&tName(u)?[tName(u)]:[])])];
 const byDef=(rd&&rd.by&&byList.includes(rd.by))?rd.by:(j.techs.includes(tName(u))?tName(u):(j.techs[0]||tName(u)||byList[0]||''));
 const by=`<label><span>ผู้ดำเนินการ <b class="req">*</b></span><select name="by">${opt(byList.map(t=>[t,t]),byDef)}</select></label>`;
 const tm=`<label><span>วันเวลาที่เสร็จขั้นนี้ <b class="req">*</b></span><input type="datetime-local" name="t" value="${rd?rd.t:now()}"></label>`;
 let body='',btn='บันทึก';
 const cls=`<label><span>ประเภทงาน (ช่างยืนยัน) <b class="req">*</b></span></label><div class="choice">${CATS.map(([v,t,s])=>`<label><input type="radio" name="cat" value="${v}" ${catOf(j)===v?'checked':''}><span>${esc(v)}<small>${esc(t)}: ${esc(s)}</small></span></label>`).join('')}</div>
  <label class="downchk"><input type="checkbox" name="down" value="1" ${isDown(j)?'checked':''}> เครื่องหยุด / ผลิตไม่ได้ (Breakdown นับ Downtime)</label>
  <div class="flab mt">อาการที่พบ <span class="m">(เลือกได้หลายข้อ)</span></div><div class="checks symgrid">${SYMS.map(([s,t])=>`<label><input type="checkbox" name="syms" value="${s}" ${(j.syms||[]).includes(s)?'checked':''}> ${esc(t)}</label>`).join('')}</div>
  <label class="mt"><span>รายละเอียดอาการ (แก้ไขเพิ่มเติมได้) <b class="req">*</b></span><textarea name="need" maxlength="1000">${esc(j.need)}</textarea></label>
  <label class="mt"><span>ความเร่งด่วน (Job Level) <b class="req">*</b></span><select name="iurg"><option value="">– เลือกระดับ –</option>${Object.entries(IURG).map(([k2,[t2,l2]])=>`<option value="${k2}" ${j.iurg===k2?'selected':''}>${esc(l2)}</option>`).join('')}</select></label>`;
 if(k==='M2'){body=`${cls}<label class="mt"><span>ผลการตรวจสอบ <b class="req">*</b></span></label><div class="choice"><label><input type="radio" name="route" value="fix" ${j.route!=='buy'?'checked':''}><span>แก้ไขได้ทันที<small>ไม่ต้องซื้ออะไหล่ ไปขั้นซ่อมและปิดงาน</small></span></label><label><input type="radio" name="route" value="buy" ${j.route==='buy'?'checked':''}><span>ต้องซื้ออะไหล่ / มีค่าใช้จ่าย<small>ไปขั้นใบเสนอราคาและอนุมัติ</small></span></label></div>
  <label class="mt">บันทึกการตรวจสอบ<textarea name="note" maxlength="1000">${esc(rd&&rd.note||'')}</textarea></label><div class="g2 mt">${by}${tm}</div>`;btn='บันทึกผลและเริ่มซ่อม';}
 if(k==='M3'){const dec=rd&&rd.dec==='no'?'no':'ok';body=`<label><span>ผลการพิจารณาของผู้แจ้ง <b class="req">*</b></span></label><div class="choice"><label><input type="radio" name="dec" value="ok" ${dec!=='no'?'checked':''}><span>อนุมัติ<small>ไปขั้นสั่งซื้อ</small></span></label><label><input type="radio" name="dec" value="no" ${dec==='no'?'checked':''}><span>ไม่อนุมัติ<small>ปิดงานโดยไม่ดำเนินการ</small></span></label></div><label class="mt">หมายเหตุ / เหตุผล<textarea name="note" maxlength="1000">${esc(rd&&rd.note||'')}</textarea></label><div class="g2 mt">${by}${tm}</div>`;}
 if(k==='M4'){body=`<label>หมายเหตุ (เลข PR / ผู้ขาย)<input type="text" name="note" maxlength="200" value="${esc(rd&&rd.note||'')}"></label><div class="g2 mt">${by}${tm}</div>`;btn='ได้รับอะไหล่แล้ว';}
 if(k==='M5'){body=`<label><span>สาเหตุที่พบ <b class="req">*</b></span><textarea name="rcause" maxlength="1000">${esc(j.rcause||'')}</textarea></label><label class="mt"><span>วิธีแก้ไข <b class="req">*</b></span><textarea name="fix" maxlength="1000">${esc(j.fix&&!j.fix.startsWith('ไม่ดำเนินการ')?j.fix:'')}</textarea></label><div class="mt">${tpmForm(j,true)}</div><div class="g2 mt">${by}${tm}</div>`;btn='ซ่อมเสร็จ ปิดงาน';}
 return `<form class="sec" id="act" novalidate><h3>ขั้นปัจจุบัน: ${k} ${MSTEPS[k][0]}</h3>${body}<div class="ferr mt" id="actErr"></div><div class="actions"><button class="btn pri" type="button" data-act>${btn}</button></div></form>`;}
// label / value list; stacks label over value on phones
const kv=rows=>`<dl class="kvl">${rows.filter(r=>r&&r[1]!=null&&r[1]!=='').map(([l,v])=>`<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const tpmRows=tp=>!tp?[]:tp.rel==='no'?[['TPM','ไม่เกี่ยวข้องกับ TPM']]:tp.rel==='unsure'?[['TPM','ไม่แน่ใจ – รอหัวหน้าทบทวน']]:
 tp.rel==='item'?[['TPM','เกี่ยวข้อง – มีจุดตรวจอยู่แล้ว'],['จุดตรวจ',esc(tp.part+' – '+tp.chk)],['รอบตรวจเดิม',esc(`${whoT(tp.who)} ทุก ${tp.cur} วัน`)],['ข้อเสนอ','ควรทบทวนรอบตรวจ']]:
 [['TPM','เกี่ยวข้อง – เสนอเพิ่มจุดตรวจใหม่'],['จุดตรวจใหม่',esc(tp.part)],['รอบตรวจ',esc(`${whoT(tp.who)} ทุก ${tp.freq} วัน`)]];
// what was answered at a step: saved note first, else the note in that step's log line (jobs saved before notes were stored)
const logNote=(j,pre)=>{const l=(j.log||[]).filter(x=>x.x.startsWith(pre)).pop();if(!l)return '';const m=l.x.replace(/ \[By [^\]]*\]$/,'').split(' – ');return m.length>1?m.slice(1).join(' – '):'';};
function stepDetail(j,s){const d=j.done[s],no=s==='M3'&&j.cancelled;if(!d&&!no)return '';
 const head=[['เวลา',enDT(no?j.cancelAt:d.t)],['ผู้บันทึก',esc(no?'':d.by||'')]];let rows=[];
 if(s==='M1')rows=[['ทีมช่าง',j.techs.length?esc(j.techs.join(', ')):'–']];
 if(s==='M2')rows=[['ประเภทงาน',esc(CSHORT[catOf(j)])+(isDown(j)?' (Breakdown)':'')],['ความเร่งด่วน',esc((IURG[j.iurg]||[])[1]||'–')],
  ['อาการที่พบ',j.syms&&j.syms.length?esc(j.syms.map(x=>SYM[x]||x).join(', ')):''],['รายละเอียดอาการ',esc(j.need||'')],
  ['ผลการตรวจสอบ',j.route==='buy'?'ต้องซื้ออะไหล่ / ส่งใบเสนอราคา':'แก้ไขได้ทันที'],['หมายเหตุ',esc(d.note!=null?d.note:logNote(j,'ตรวจสอบแล้ว'))]];
 if(s==='M3')rows=no?[['ผล','<b class="bad">ไม่อนุมัติ ปิดงาน</b>'],['เหตุผล',esc(j.fix.replace(/^ไม่ดำเนินการ: /,''))]]:[['ผล','อนุมัติค่าใช้จ่าย'],['หมายเหตุ',esc(d.note!=null?d.note:logNote(j,'ผู้แจ้งอนุมัติค่าใช้จ่าย'))]];
 if(s==='M4')rows=[['หมายเหตุ',esc(d.note!=null?d.note:logNote(j,'ได้รับอะไหล่'))]];
 if(s==='M5')rows=[['สาเหตุที่พบ',esc(j.rcause||'')],['วิธีแก้ไข',esc(j.fix||'')],...tpmRows(j.tpmChk)];
 return `<div class="sdet" role="region" aria-label="ข้อมูลขั้นตอน ${s}"><h4>${s} ${MSTEPS[s][0]}</h4>${kv([...head,...rows])}</div>`;}
let stepOpen=null;
function closedSec(j){const tp=j.cancelled?null:j.tpmChk;
 return `<div class="sec csec ${j.cancelled?'no':''}"><div class="chead"><h3>${j.cancelled?'ปิดงานโดยไม่ดำเนินการ':'ปิดงานแล้ว'}</h3><p class="m">${enDT(closedAt(j))} · ใช้เวลารวม ${dur(safeHrs(j.repAt,closedAt(j)))}</p></div>
  ${kv([['สาเหตุที่พบ',esc(j.rcause||'')],[j.cancelled?'เหตุผล':'วิธีแก้ไข',esc(j.cancelled?(j.fix||'').replace(/^ไม่ดำเนินการ: /,''):j.fix||'')],...tpmRows(tp),tp&&tp.reviewBy?['ทบทวนโดย',esc(tp.reviewBy)]:null])}</div>
  ${!j.cancelled&&tp&&tp.rel==='unsure'&&isSup()?`<form class="sec" id="tpmRev" novalidate><h3>ทบทวน TPM (หัวหน้างาน)</h3>${tpmForm(j,false)}<div class="ferr mt" id="revErr"></div><div class="actions"><button class="btn pri" type="button" data-rev>บันทึกผลทบทวน</button></div></form>`:''}`;}

/* ---- TPM ---- */
const TSTEM=['เสียง','สั่น','รั่ว','ร้อน','สึก','หลวม','แตก','ขาด','หัก','สกปรก','ฝุ่น','สนิม','ชำรุด','บิ่น','ร้าว','อุดตัน','ตัน','ซึม','คลอน','ไหม้','ขีดข่วน','ขีดขวน','บุบ','งอ','คด','ตึง','หย่อน','ลื่น','ไม่ทำงาน','ไม่หมุน','ไม่ติด','ค้าง','ช็อต','แรงดัน','ระดับ','น้ำมัน','จาระบี','ลม','น้ำ','ไฟ','สาย','ลูกปืน','สายพาน','ซีล','โซ่','เฟือง','กรอง','ใบมีด','หัวจับ'];
function tpmSuggest(items,text){const T=String(text||'').toLowerCase();if(!T.trim())return [];
 return items.map((it,i)=>{let sc=0;const part=String(it[1]).toLowerCase();part.split(/[^a-z0-9ก-๙]+/).filter(w=>w.length>=3).forEach(w=>{if(T.includes(w))sc+=3;});
  TSTEM.forEach(st=>{if(T.includes(st)&&(String(it[2]).includes(st)||part.includes(st)))sc+=1;});return {i,sc};}).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,3);}
function tpmForm(j,withUnsure){const a=AMAP[j.m]||{},items=tpmItems(a);
 return `<div class="tpmbox"><b>ตรวจสอบความเกี่ยวข้องกับ TPM</b><div class="m">${items.length?`ใบตรวจของเครื่องนี้: <b>${esc(a.tpm)}</b> (${items.length} จุดตรวจ)`:'เครื่องนี้ยังไม่มีใบตรวจ WI-TPM ในระบบ'}</div>
  ${items.length?`<div id="tpmSug" class="sug"></div><details><summary>เปิดดูจุดตรวจทั้งหมดในใบ ${esc(a.tpm)}</summary><div class="tw" style="max-height:260px;margin-top:6px"><table><thead><tr><th>อุปกรณ์</th><th>สิ่งที่ตรวจ</th><th>ผู้ตรวจ</th><th class="num">รอบ (วัน)</th><th></th></tr></thead><tbody>${items.map((it,i)=>`<tr><td>${esc(it[1])}</td><td>${esc(it[2])}</td><td>${whoT(it[0])}</td><td class="num">${it[3]}</td><td><button type="button" class="btn sm" data-pick="${i}">เลือก</button></td></tr>`).join('')}</tbody></table></div></details>`:''}
  <label><span>สาเหตุนี้ป้องกันได้ด้วยการตรวจ TPM หรือไม่ <b class="req">*</b></span></label><div class="choice">
   <label><input type="radio" name="tpmRel" value="item" ${items.length?'':'disabled'}><span>เกี่ยว – มีจุดตรวจนี้อยู่แล้ว<small>ตรวจไม่ถี่พอ หรือตรวจแล้วไม่พบ</small></span></label>
   <label><input type="radio" name="tpmRel" value="new"><span>เกี่ยว – ยังไม่มีจุดตรวจนี้<small>ควรเพิ่มจุดตรวจใหม่${items.length?'ในใบ TPM':' / ทำใบ TPM ให้เครื่องนี้'}</small></span></label>
   <label><input type="radio" name="tpmRel" value="no"><span>ไม่เกี่ยวกับ TPM<small>เช่น อุบัติเหตุ ใช้งานผิดวิธี อะไหล่หมดอายุตามรอบ</small></span></label>
   ${withUnsure?`<label><input type="radio" name="tpmRel" value="unsure"><span>ไม่แน่ใจ – ให้หัวหน้าทบทวน<small>ปิดงานได้เลย งานจะไปอยู่ในรายการรอทบทวน TPM</small></span></label>`:''}</div>
  <div data-tp="item" hidden><label><span>จุดตรวจที่เกี่ยวข้อง <b class="req">*</b></span><select name="tpmItem"><option value="">– เลือกจุดตรวจ –</option>${items.map((it,i)=>`<option value="${i}">${esc(it[1])} – ${esc(it[2])} · ${whoT(it[0])} ทุก ${it[3]} วัน</option>`).join('')}</select></label></div>
  <div data-tp="new" hidden class="g2"><label class="full"><span>จุดตรวจที่ควรเพิ่ม (อุปกรณ์ / สิ่งที่ต้องตรวจ) <b class="req">*</b></span><input type="text" name="tpmNew" placeholder="เช่น สายพาน Spindle – ตรวจรอยแตกและความตึง"></label>
   <label><span>รอบตรวจที่เสนอ (ทุกกี่วัน) <b class="req">*</b></span><input type="text" inputmode="numeric" name="tpmFreqN" placeholder="เช่น 30"></label>
   <label>ผู้ตรวจ<select name="tpmWho"><option value="1">ช่าง</option><option value="0">Operator</option></select></label></div></div>`;}
function readTpm(fd,j){const rel=fd.get('tpmRel'),num=v=>{const n=parseInt(String(v||'').trim(),10);return n>0?n:0;};if(!rel)return {err:'กรุณาเลือกว่าสาเหตุเกี่ยวข้องกับ TPM หรือไม่'};const items=tpmItems(AMAP[j.m]);
 if(rel==='item'){const i=fd.get('tpmItem');if(i===''||i==null)return {err:'กรุณาเลือกจุดตรวจที่เกี่ยวข้อง'};const it=items[+i];return {tp:{rel,sheet:AMAP[j.m].tpm,part:it[1],chk:it[2],who:it[0],cur:it[3]}};}
 if(rel==='new'){const nm=(fd.get('tpmNew')||'').trim(),fq=num(fd.get('tpmFreqN'));if(!nm)return {err:'กรุณาระบุจุดตรวจที่ควรเพิ่ม'};if(!fq)return {err:'กรุณาระบุรอบตรวจเป็นจำนวนวัน'};return {tp:{rel,sheet:(AMAP[j.m]||{}).tpm||'',part:nm,chk:'',who:+fd.get('tpmWho'),cur:0,freq:fq}};}
 return {tp:{rel}};}
function wireTpm(j,form){const box=form&&form.querySelector('.tpmbox');if(!box)return;
 const showSub=v=>box.querySelectorAll('[data-tp]').forEach(d=>d.hidden=d.dataset.tp!==v);box.querySelectorAll('[name=tpmRel]').forEach(r=>r.onchange=()=>showSub(r.value));
 const pick=i=>{const r=box.querySelector('[name=tpmRel][value=item]');r.checked=true;showSub('item');box.querySelector('[name=tpmItem]').value=String(i);const d=box.querySelector('details');if(d)d.open=false;};
 box.onclick=e=>{const b=e.target.closest('[data-pick]');if(b)pick(+b.dataset.pick);};
 const items=tpmItems(AMAP[j.m]),sug=box.querySelector('#tpmSug');
 const upd=()=>{if(!sug)return;const txt=[form.rcause?form.rcause.value:j.rcause,form.fix?form.fix.value:j.fix,j.need,j.reqNeed].join(' '),S2=tpmSuggest(items,txt);
  sug.innerHTML=S2.length?`<div class="m">จุดตรวจในใบนี้ที่อาจเกี่ยวกับสาเหตุ (เดาจากคำที่พิมพ์ ต้องให้ช่างยืนยัน):</div>${S2.map(x=>{const it=items[x.i];return `<button type="button" class="sugi" data-pick="${x.i}"><b>${esc(it[1])}</b> – ${esc(it[2])} <span class="m">· ${whoT(it[0])} ทุก ${it[3]} วัน</span></button>`;}).join('')}`
   :`<div class="m">${txt.trim()?'ไม่พบจุดตรวจที่ใกล้เคียงกับคำที่พิมพ์ ลองเปิดดูรายการทั้งหมดด้านล่าง':'พิมพ์สาเหตุที่พบก่อน ระบบจะช่วยหาจุดตรวจที่อาจเกี่ยวข้อง'}</div>`;};
 ['rcause','fix'].forEach(n=>form[n]&&form[n].addEventListener('input',upd));upd();}

function bindJob(j,k){const mb=$('#mbox');bindPhotoBox(j);bindQuoteBox(j);bindAdmin(j);const ub=mb.querySelector('[data-undo]');if(ub)ub.onclick=()=>undoStep(j);
 mb.querySelectorAll('[data-sv]').forEach(li=>{const go=()=>{stepOpen=stepOpen===li.dataset.sv?null:li.dataset.sv;const y=$('#modal').scrollTop;renderJob();$('#modal').scrollTop=y;const f=mb.querySelector(`[data-sv="${li.dataset.sv}"]`);if(f)f.focus({preventScroll:true});};li.onclick=go;li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}};});
 const f=mb.querySelector('#act');if(f){f.onsubmit=e=>e.preventDefault();wireTechs(f);const dn=f.querySelector('[name=down]');if(dn){const upd=()=>{const c=f.querySelector('[name=cat]:checked');dn.closest('label').hidden=!(c&&c.value==='M/C Repair');};f.addEventListener('change',upd);upd();}f.querySelector('[data-act]').onclick=()=>doAct(j,k,f);wireTpm(j,f);if(k==='M5'&&j.redo&&j.tpmChk){const tp=j.tpmChk,r=f.querySelector(`[name=tpmRel][value="${tp.rel}"]`);if(r){r.checked=true;r.dispatchEvent(new Event('change',{bubbles:true}));}
  const it=tpmItems(AMAP[j.m]||{}),ix=it.findIndex(x=>x[1]===tp.part&&x[2]===tp.chk),sv=(n,v)=>{const e=f.querySelector(`[name=${n}]`);if(e&&v!=null)e.value=v;};
  if(tp.rel==='item'&&ix>=0)sv('tpmItem',ix);if(tp.rel==='new'){sv('tpmNew',tp.part);sv('tpmFreqN',tp.freq);sv('tpmWho',tp.who);}}}
 const rv=mb.querySelector('#tpmRev');if(rv){rv.onsubmit=e=>e.preventDefault();wireTpm(j,rv);rv.querySelector('[data-rev]').onclick=()=>{const rt=readTpm(new FormData(rv),j);if(rt.err){$('#revErr').textContent=rt.err;return;}
  j.tpmChk={...rt.tp,reviewBy:meUser().name};j.log.push({t:now(),x:'ทบทวน TPM: '+tpmText(rt.tp)+' [By '+meUser().name+']'});save();renderJob();refreshView();};}
 if(mb.querySelector('[data-join]'))mb.querySelector('[data-join]').onclick=()=>teamEdit(j,'','join');
 if(mb.querySelector('[data-quit]'))mb.querySelector('[data-quit]').onclick=()=>teamEdit(j,'','quit');
 if(mb.querySelector('[data-addm]'))mb.querySelector('[data-addm]').onclick=()=>{const v=$('#addM').value;if(!v)return toast('เลือกช่างที่จะเพิ่มก่อน');teamEdit(j,v,'add');};
 mb.querySelectorAll('[data-setlead]').forEach(b=>b.onclick=async()=>{
  const target=b.dataset.setlead;if(!target||j.techs[0]===target)return;
  if(!(await askDialog(`<p>โอนช่างหลักของงาน <b>${esc(j.id)}</b> จาก <b>${esc(j.techs[0])}</b> ให้ <b>${esc(target)}</b>?</p><p class="m">${esc(j.techs[0])} จะยังคงอยู่ในทีมช่างของงานนี้ (และสามารถกดออกจากทีมได้ภายหลัง)</p>`,'โอนช่างหลัก')))return;
  teamEdit(j,target,'lead');
 });
 mb.querySelectorAll('[data-remm]').forEach(b=>b.onclick=async()=>{
  const target=b.dataset.remm;if(!target||j.techs[0]===target)return;
  if(!(await askDialog(`<p>นำ <b>${esc(target)}</b> ออกจากทีมช่างของงาน <b>${esc(j.id)}</b>?</p>`,'นำออกจากงาน')))return;
  teamEdit(j,target,'rem');
 });}
function doAct(j,k,f){const u=meUser();if(!u)return;const fd=new FormData(f),ti=f.elements.t,err=f.querySelector('#actErr'),L0=j.log.length;err.textContent='';
 // time left as filled in when the window opened means "now", not the moment the window opened
 const keep=j.redo&&j.redo.s===k,t=!ti||!ti.value||(ti.value===ti.defaultValue&&!keep)?now():ti.value;
 if(t>addH(now(),.1)){err.textContent='เวลาต้องไม่เป็นอนาคต';return;}
 if(t<j.repAt){err.textContent='เวลาต้องไม่ก่อนเวลาที่แจ้งซ่อม';return;}
 if(k==='M5'&&j.arrive&&t<j.arrive.t){err.textContent='เวลาปิดงานต้องไม่ก่อนเวลาเริ่มซ่อม ('+enDT(j.arrive.t)+')';return;}
 const prev=jRoute(j).filter(s=>j.done[s]).map(s=>j.done[s].t).sort().pop();if(prev&&t<prev){err.textContent='เวลาต้องไม่ก่อนขั้นตอนที่แล้ว ('+thDT(prev)+')';return;}
 if(k==='M1'){if(!canAssign(j)){err.textContent='ยังไม่ถึงเวลามอบหมาย ให้ช่างสมัครใจรับก่อน';return;}const v=fd.getAll('tech').filter(Boolean);if(!v.length){err.textContent='เลือกช่างอย่างน้อย 1 คน';return;}if(new Set(v).size!==v.length){err.textContent='เลือกช่างคนเดียวกันซ้ำ';return;}
  j.techs=v;j.done.M1={t,by:v[0]};j.log.push({t,x:'ไม่มีช่างรับงานตามเวลา หัวหน้างานมอบหมาย '+v.join(', ')});teamsSend('assign',j,teamsRecipients('assign',j));}
 const actBy=fd.get('by')||tName(u)||u.name||'';
 if(k==='M2'){if(!fd.get('cat')){err.textContent='กรุณาเลือกประเภทงาน';return;}if(!fd.get('iurg')){err.textContent='กรุณาเลือกความเร่งด่วน (Job Level)';return;}if(!(fd.get('need')||'').trim()){err.textContent='กรุณากรอกรายละเอียดอาการ';return;}
  if(!arrived(j)){j.arrive={t,by:actBy,via:'M2'};j.log.push({t,x:`${actBy} ตรวจสอบที่หน้าเครื่อง (นับเป็นเวลาที่ช่างถึงหน้าเครื่อง) ใช้เวลารอช่าง ${dur(safeHrs(j.repAt,t))}`});}
  j.cat=fd.get('cat');j.iurg=fd.get('iurg');j.down=j.cat==='M/C Repair'&&!!fd.get('down');j.syms=fd.getAll('syms');j.need=fd.get('need').trim();j.route=fd.get('route')||'fix';j.done.M2={t,by:actBy,note:(fd.get('note')||'').trim()};j.log.push({t,x:'ตรวจสอบแล้ว: '+CSHORT[j.cat]+(j.down?' (Breakdown)':'')+' · '+(j.route==='buy'?'ต้องซื้ออะไหล่':'แก้ไขได้ทันที')+(fd.get('note')?' – '+fd.get('note'):'')});}
 if(k==='M3'){if(fd.get('dec')==='no'){if(!(fd.get('note')||'').trim()){err.textContent='กรุณาระบุเหตุผลที่ไม่อนุมัติ';return;}j.cancelled=true;j.cancelAt=t;j.fix='ไม่ดำเนินการ: '+fd.get('note').trim();delete j.tpmChk;j.log.push({t,x:'ผู้แจ้งไม่อนุมัติ ปิดงาน – '+fd.get('note').trim()});}
  else{const nq=phOf(j,true).length;j.done.M3={t,by:actBy,note:(fd.get('note')||'').trim()};j.log.push({t,x:'ผู้แจ้งอนุมัติค่าใช้จ่าย'+(nq?` (ใบเสนอราคา ${nq} ไฟล์)`:'')+(fd.get('note')?' – '+fd.get('note'):'')});}}
 if(k==='M4'){j.done.M4={t,by:actBy,note:(fd.get('note')||'').trim()};j.log.push({t,x:'ได้รับอะไหล่'+(fd.get('note')?' – '+fd.get('note'):'')});}
 if(k==='M5'){const rc=(fd.get('rcause')||'').trim(),fx=(fd.get('fix')||'').trim();if(!rc||!fx){err.textContent='กรุณากรอกสาเหตุที่พบและวิธีแก้ไข';return;}
  const rt=readTpm(fd,j);if(rt.err){err.textContent=rt.err;return;}j.tpmChk=rt.tp;j.log.push({t,x:'TPM: '+tpmText(rt.tp)});
  j.rcause=rc;j.fix=fx;j.done.M5={t,by:actBy};j.log.push({t,x:'ซ่อมเสร็จ ปิดงาน'});
  teamsSend('close',j,teamsRecipients('close',j));}
 delete j.redo;j.log.slice(L0).forEach(l=>l.x+=' [By '+u.name+']');save();renderJob();refreshView();toast('บันทึกแล้ว');}
function claim(id){const u=meUser();if(!u||!isTech())return;const j=DB.jobs.find(x=>x.id===id);if(!j||curStep(j)!=='M1'||j.techs.length){toast('งานนี้มีช่างรับไปแล้ว');refreshView();return;}
 const t=now(),tn=tName(u);j.techs=[tn];j.done.M1={t,by:tn};j.log.push({t,x:tn+' กดรับงาน เริ่มตรวจสอบ'});save();toast(`รับงาน ${j.id} แล้ว เพิ่มสมาชิกเข้าทีมได้ทีหลัง`);
 const p=$('#npanel');if(p)p.remove();openJob(j.id);refreshView();}
function startRepair(id,via){const u=meUser(),j=DB.jobs.find(x=>x.id===id);if(!u||!isTech()||!j||!isOpen(j)||arrived(j))return;const t=now(),tn=tName(u);
 if(curStep(j)==='M1'&&!j.techs.length){j.techs=[tn];j.done.M1={t,by:tn};j.log.push({t,x:tn+' กดรับงาน'});}
 else if(!j.techs.includes(tn)){j.techs.push(tn);j.log.push({t,x:tn+' เข้าร่วมทีม'});}
 j.arrive={t,by:tn,via};j.log.push({t,x:`${tn} เริ่มซ่อมที่หน้าเครื่อง${via==='qr'?' (สแกน QR)':''} ใช้เวลารอช่าง ${dur(hrs(j.repAt,t))}`});
 save();toast(`เริ่มจับเวลาซ่อม ${j.id} แล้ว`);if(!$('#modal').hidden&&curJob===j.id)renderJob();refreshView();}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-start]');if(b){e.stopPropagation();startRepair(b.dataset.start,b.dataset.via||'btn');}});
function jobTimes(j){
 const end=j.done&&j.done.M5&&validT(j.done.M5.t)?j.done.M5.t:'',open=isOpen(j)&&!end&&!j.cancelled,rep=validT(j.repAt)?j.repAt:'',
  m1=j.done&&j.done.M1&&validT(j.done.M1.t)?j.done.M1:null,arr=j.arrive&&validT(j.arrive.t)?j.arrive:null;
 const fig=(l,v,sub,idle=false)=>({l,v,sub,idle});
 let f1;
 if(m1){const h=safeHrs(rep,m1.t);f1=fig('รอช่างกดรับงาน',h!=null?`<b>${dur(h)}</b>`:'<b>–</b>',`${m1.by?esc(m1.by)+' รับงาน ':'รับงาน '}${enDT(m1.t)}`,h==null);}
 else if(open&&!arr){f1=fig('รอช่างกดรับงาน',tmr(rep),'ยังไม่มีช่างรับงาน',!rep);}
 else{f1=fig('รอช่างกดรับงาน','<b>–</b>','ไม่มีข้อมูลรับงาน',true);}
 let f2;
 if(arr){
  const h=m1?safeHrs(m1.t,arr.t):null,sub=`${arr.by?esc(arr.by)+' เริ่ม ':'เริ่ม '}${enDT(arr.t)}${arr.via==='qr'?' (QR)':''}`;
  f2=fig('รอเริ่มซ่อม (หลังรับงาน)',h!=null?`<b>${dur(h)}</b>`:'<b>–</b>',sub,h==null);
 }else if(m1&&open){f2=fig('รอเริ่มซ่อม (หลังรับงาน)',tmr(m1.t),'รอช่างเริ่มซ่อมที่หน้าเครื่อง');}
 else{f2=fig('รอเริ่มซ่อม (หลังรับงาน)','<b>–</b>',open?'รอช่างกดรับงานก่อน':'ไม่มีข้อมูลเริ่มซ่อม',true);}
 let f3;
 if(arr){
  if(open)f3=fig('เวลาซ่อม',tmr(arr.t),'กำลังดำเนินการ');
  else if(end){const h=safeHrs(arr.t,end);f3=fig('เวลาซ่อม',h!=null?`<b>${dur(h)}</b>`:'<b>–</b>',`ปิดงาน ${enDT(end)}`,h==null);}
  else f3=fig('เวลาซ่อม','<b>–</b>',j.cancelled?'ปิดงานโดยไม่ดำเนินการ':'ไม่มีข้อมูลปิดงาน',true);
 }else{f3=fig('เวลาซ่อม','<b>–</b>',open?'ยังไม่เริ่มซ่อม':j.cancelled?'ปิดงานโดยไม่ดำเนินการ':end?`ปิดงาน ${enDT(end)}`:'ไม่มีข้อมูลเริ่มซ่อม',true);}
 return [f1,f2,f3];}
function timeSec(j){const open=isOpen(j),a=arrived(j),figs=jobTimes(j);
 return `<div class="sec tsec"><div class="tgrid">${figs.map(f=>`<div class="tfig${f.idle?' idle':''}"><small>${f.l}</small>${f.v}<span class="m">${f.sub}</span></div>`).join('')}</div>
  ${open&&!a&&isTech()?`<div class="tgo"><button class="btn pri" data-scanstart="${esc(j.id)}">${ico('scan')}สแกน QR เพื่อเริ่มซ่อม</button><button class="btn" data-start="${esc(j.id)}">${ico('timer')}เริ่มซ่อม (ไม่สแกน)</button></div>`:''}</div>`;}
function teamEdit(j,name,act){const u=meUser();if(!u||!isOpen(j))return;const t=now();
 const tn=tName(u);if(act==='join'){if(j.techs.includes(tn))return;j.techs.push(tn);j.log.push({t,x:tn+' เข้าร่วมทีม'});}
 if(act==='add'){if(!name||j.techs.includes(name))return;j.techs.push(name);j.log.push({t,x:tn+' เพิ่ม '+name+' เข้าทีม'});}
 if(act==='quit'){if(j.techs[0]===tn)return;j.techs=j.techs.filter(x=>x!==tn);j.log.push({t,x:tn+' ออกจากทีม'});}
 if(act==='lead'){if(!name||j.techs.length<2||!j.techs.includes(name)||j.techs[0]===name)return;if(j.techs[0]!==tn&&!isSup())return;const prev=j.techs[0];j.techs=[name,...j.techs.filter(x=>x!==name)];j.log.push({t,x:tn===prev?`${prev} โอนช่างหลักให้ ${name}`:`${tn} โอนช่างหลักจาก ${prev} ให้ ${name}`});toast(`โอนช่างหลักให้ ${name} แล้ว`);}
 if(act==='rem'){if(!name||j.techs.length<2||!j.techs.includes(name)||j.techs[0]===name)return;if(j.techs[0]!==tn&&!isSup())return;j.techs=j.techs.filter(x=>x!==name);j.log.push({t,x:`${tn} นำ ${name} ออกจากทีม`});toast(`นำ ${name} ออกจากงานแล้ว`);}
 save();renderJob();refreshView();}
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('[data-claim]');if(c){e.stopPropagation();claim(c.dataset.claim);}});
function refreshView(){const ae=document.activeElement;if(curView==='new'||curView==='checksheet'||($('#main').contains(ae)&&ae.matches('input,textarea,select'))){updateBell();return;}route();}

/* ================= แจ้งเตือน ================= */
function notifs(){const u=meUser();if(!u)return [];const out=[],nw=now(),myPool=pool().filter(j=>userGetsJob(u,j));
 myPool.forEach(j=>{const a=AMAP[j.m]||{};out.push({key:'new:'+j.id,icon:ico(j.iurg==='S'?'siren':'wrench'),t:`แจ้งซ่อมใหม่ ${j.id} รอช่างรับ`,s:`${j.m} ${a.name||''} · ${j.reqNeed||''}`.slice(0,70),id:j.id,claim:isTech(),urgent:j.iurg==='S'?2:0});});
 if(isSup()){myPool.filter(canAssign).forEach(j=>out.push({key:'over:'+j.id,icon:ico('alert'),t:`ไม่มีช่างรับ ${j.id} เกินเวลาแล้ว`,s:`รอมา ${age(hrs(j.repAt,nw))} – หัวหน้ามอบหมายได้`,id:j.id,urgent:2}));
  DB.jobs.filter(j=>!isOpen(j)&&!j.cancelled&&j.tpmChk&&j.tpmChk.rel==='unsure').forEach(j=>out.push({key:'tpm:'+j.id,icon:ico('tpm'),t:`รอทบทวน TPM ${j.id}`,s:'ช่างไม่แน่ใจว่าเกี่ยวกับ TPM หรือไม่',id:j.id}));}
 if(isTech())DB.jobs.filter(j=>isOpen(j)&&j.techs.includes(tName(u))&&j.techs[0]!==tName(u)).forEach(j=>{const l=[...j.log].reverse().find(x=>x.x.includes('เพิ่ม '+tName(u)+' เข้าทีม'));if(l)out.push({key:'add:'+j.id,icon:ico('hardhat'),t:`คุณถูกเพิ่มเข้าทีม ${j.id}`,s:l.x,id:j.id});});
 if(isTech())DB.jobs.filter(j=>isOpen(j)&&j.techs[0]===tName(u)).forEach(j=>{const l=[...j.log].reverse().find(x=>x.x.includes('โอนช่างหลัก')&&x.x.endsWith('ให้ '+tName(u)));if(l)out.push({key:'lead:'+j.id+':'+l.t,icon:ico('hardhat'),t:`คุณได้รับโอนเป็นช่างหลัก ${j.id}`,s:l.x,id:j.id});});
 const seen=new Set(u.seen||[]);out.forEach(n=>n.unseen=!seen.has(n.key));return out.sort((a,b)=>(b.unseen-a.unseen)||((b.urgent||0)-(a.urgent||0)));}
function updateBell(){prunePops();const b=$('#bellN');if(b){const n=notifs().filter(x=>x.unseen).length;b.textContent=n>99?'99+':n;b.hidden=!n;}
 const pb=$('#poolBadge');if(pb){const n=isTech()?pool().length:isSup()?pool().filter(canAssign).length:0;pb.textContent=n;pb.hidden=!n;}}
function markSeen(keys){const u=meUser();if(!u)return;u.seen=[...new Set([...(u.seen||[]),...keys])].slice(-2000);save();updateBell();}
function toggleNotif(){let p=$('#npanel');if(p){p.remove();return;}const L=notifs();p=document.createElement('div');p.id='npanel';p.className='npanel';
 p.innerHTML=`<div class="row between"><b>การแจ้งเตือน</b>${L.some(n=>n.unseen)?'<button class="btn sm" id="nAll">อ่านทั้งหมด</button>':''}</div>
  ${L.length?L.slice(0,40).map(n=>`<div class="row" style="gap:4px;align-items:stretch"><button class="ni ${n.unseen?'new':''} ${n.urgent?'urg':''}" data-n="${esc(n.key)}" data-id="${esc(n.id)}" style="flex:1"><span>${n.icon}</span><span><b>${esc(n.t)}</b><small>${esc(n.s)}</small></span></button>${n.claim?`<button class="btn pri sm" data-claim="${esc(n.id)}" style="align-self:center">รับงาน</button>`:''}</div>`).join(''):'<p class="empty">ไม่มีการแจ้งเตือน</p>'}
  ${'Notification' in window&&Notification.permission==='granted'?'<p class="m" style="margin:6px 0 0">เครื่องนี้เปิดการแจ้งเตือนแล้ว จะเด้งเตือนเมื่อเปิดหน้านี้อยู่</p>':`<button class="btn sm pri" id="nAsk" style="margin-top:8px;width:100%">เปิดการแจ้งเตือนบนเครื่องนี้</button><p class="m" style="margin:6px 0 0">แจ้งเตือนเด้งได้เมื่อเปิดหน้านี้ค้างไว้ iPhone ต้องกด "เพิ่มไปยังหน้าจอโฮม" ก่อน</p>`}`;
 document.body.appendChild(p);
 if($('#nAsk'))$('#nAsk').onclick=e=>{e.stopPropagation();askNotify();};
 if($('#nAll'))$('#nAll').onclick=e=>{e.stopPropagation();markSeen(L.map(n=>n.key));p.remove();toggleNotif();};
 p.querySelectorAll('[data-n]').forEach(b=>b.onclick=e=>{e.stopPropagation();markSeen([b.dataset.n]);p.remove();openJob(b.dataset.id);});
 p.onclick=e=>{if(!e.target.closest('[data-claim]'))e.stopPropagation();};}
document.addEventListener('click',e=>{const p=$('#npanel');if(p&&!p.contains(e.target))p.remove();});
let swReg=null;
if('serviceWorker' in navigator&&/^https:|^http:\/\/localhost/.test(location.href))navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;}).catch(()=>{});
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.open)openJob(e.data.open);});
/* phones only show pop-ups through the service worker; desktops also accept new Notification() */
function notify(title,body,id){try{if(!('Notification' in window)||Notification.permission!=='granted')return;const o={body,tag:id,data:{id},icon:'../shared/apple-touch-icon.png',badge:'../shared/favicon-32.png',vibrate:[200,100,200],renotify:true};
 if(swReg)swReg.showNotification(title,o);else{const n=new Notification(title,o);n.onclick=()=>{window.focus();openJob(id);};}}catch(e){}}
function beep(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=beep.c=beep.c||new C();[0,.22].forEach(d=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,c.currentTime+d);g.gain.exponentialRampToValueAtTime(.25,c.currentTime+d+.02);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+d+.18);o.connect(g).connect(c.destination);o.start(c.currentTime+d);o.stop(c.currentTime+d+.2);});}catch(e){}}
/* new-job pop-ups, bottom right: stay on the Overview until the job is taken or closed, elsewhere for 20 s */
const freshIds=new Set();
function popJob(j){freshIds.add(j.id);setTimeout(()=>freshIds.delete(j.id),15000);if(curView==='home'){refreshView();return;}let w=$('#pops');if(!w){w=document.createElement('div');w.id='pops';w.className='pops';w.setAttribute('aria-live','polite');document.body.appendChild(w);}
 if(w.querySelector(`[data-pop="${CSS.escape(j.id)}"]`))return;const a=AMAP[j.m]||{},el=document.createElement('div');el.className='pop';el.dataset.pop=j.id;el.setAttribute('role','status');
 el.innerHTML=`<span class="adot"></span><div class="popb"><small>ใบแจ้งซ่อมใหม่</small><b>${esc(j.id)} ${esc(j.m)}</b><span>${esc(a.name||'')}</span>${j.reqNeed?`<span class="popn">${esc(j.reqNeed)}</span>`:''}
  <div class="popa"><button class="btn sm pri" data-open="${esc(j.id)}">ดูงาน</button>${isTech()?`<button class="btn sm" data-claim="${esc(j.id)}">รับงาน</button>`:''}</div></div><button class="ib2" data-x aria-label="ปิด">${ico('x')}</button>`;
 w.prepend(el);[...w.children].slice(3).forEach(x=>x.remove());
 const close=()=>el.remove();el.querySelector('[data-x]').onclick=close;el.querySelector('[data-open]').addEventListener('click',close);
 setTimeout(close,20000);}
const prunePops=()=>{const P=new Set(pool().map(j=>j.id));document.querySelectorAll('.pop').forEach(el=>{if(!P.has(el.dataset.pop))el.remove();});};
function askNotify(){if(!('Notification' in window))return toast('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน (iPhone ต้องเพิ่มเว็บไปที่หน้าจอโฮมก่อน)');
 Notification.requestPermission().then(p=>{toast(p==='granted'?'เปิดการแจ้งเตือนบนเครื่องนี้แล้ว':'ยังไม่ได้อนุญาตการแจ้งเตือน เปิดได้ที่การตั้งค่าเว็บไซต์ของเบราว์เซอร์');const q=$('#npanel');if(q){q.remove();toggleNotif();}});}
function checkNew(silent){if(!ME||!dataReady)return;const u=meUser(),myPool=pool().filter(j=>userGetsJob(u,j)),ids=myPool.map(j=>j.id);if(knownPool===null||silent){knownPool=new Set(ids);updateBell();return;}
 const fresh=ids.filter(id=>!knownPool.has(id));knownPool=new Set(ids);
 if(fresh.length){const j=DB.jobs.find(x=>x.id===fresh[0]),a=AMAP[j.m]||{};
  fresh.slice(-3).forEach(id=>popJob(DB.jobs.find(x=>x.id===id)));beep();notify('แจ้งซ่อมใหม่ '+j.id,`${j.m} ${a.name||''}\n${j.reqNeed||''}`,j.id);}
 updateBell();}


/* ================= นำเข้า / นำออก ================= */
const XCOLS=[['เลขที่','id'],['วันเวลาที่แจ้ง',j=>j.repAt.replace('T',' ')],['ผู้แจ้ง','reqName'],['แผนก','dept'],['พื้นที่',j=>ZSHORT[j.z]||''],['รหัสเครื่อง','m'],['ชื่อเครื่อง',j=>(AMAP[j.m]||{}).name||''],
 ['สภาพและอาการ (ผู้แจ้ง)','reqNeed'],['ความเร่งด่วน',j=>(IURG[j.iurg]||[])[1]||''],['หมวดงาน',j=>catOf(j)+(isDown(j)?' (Breakdown)':'')],['อาการ (ช่าง)','need'],['ทีมช่าง',j=>j.techs.join(', ')],['ขั้นตอนปัจจุบัน',j=>{const k=curStep(j);return j.cancelled?'ปิดงาน (ไม่ดำเนินการ)':k?k+' '+MSTEPS[k][1]:'ปิดงาน';}],
 ['เส้นทาง',j=>j.route==='buy'?'ซื้ออะไหล่':'แก้ไขทันที'],...Object.keys(MSTEPS).map(s=>[s+' เสร็จ',j=>j.done[s]?j.done[s].t.replace('T',' '):'']),['วันปิดงาน',j=>closedAt(j).replace('T',' ')],
 ['ใช้เวลารวม (ชม.)',j=>closedAt(j)?Math.round((safeHrs(j.repAt,closedAt(j))||0)*10)/10:''],['สาเหตุที่พบ','rcause'],['วิธีแก้ไข','fix'],['TPM',j=>j.tpmChk?tpmText(j.tpmChk):'']];
const stamp=()=>{const d=new Date();return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;};
function download(blob,name){try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);toast('กำลังดาวน์โหลด '+name);}catch(e){toast('ดาวน์โหลดไม่ได้ – เปิดไฟล์ HTML ในเบราว์เซอร์โดยตรง');}}
/* the Excel library (~900 KB) loads only when someone exports */
let xlsxLib=null;
const loadXLSX=()=>xlsxLib=xlsxLib||new Promise((ok,no)=>{if(window.XLSX)return ok();const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=ok;sc.onerror=()=>{xlsxLib=null;sc.remove();no();};document.head.appendChild(sc);});
async function exportX(rows){const data=[XCOLS.map(c=>c[0]),...rows.map(j=>XCOLS.map(([,f])=>typeof f==='function'?f(j):(j[f]??'')))];
 try{await loadXLSX();}catch(e){}
 if(window.XLSX){const ws=XLSX.utils.aoa_to_sheet(data),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'RepairRequests');const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});download(new Blob([out],{type:'application/octet-stream'}),`MachineRepair-${stamp()}.xlsx`);}
 else{const csv='﻿'+data.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');download(new Blob([csv],{type:'text/csv'}),`MachineRepair-${stamp()}.csv`);toast('ไม่มีการเชื่อมต่ออินเทอร์เน็ต – บันทึกเป็น CSV แทน');}}
function vData(){return `<h1>นำเข้า / นำออก</h1><p class="sub">งานทั้งหมด ${DB.jobs.length} งาน · ข้อมูลเก็บบนเซิร์ฟเวอร์ Firebase ควรสำรองเป็นไฟล์เป็นประจำ</p>
 ${storageOK?'':'<div class="note bad">เชื่อมต่อฐานข้อมูลไม่ได้ – ตรวจสอบอินเทอร์เน็ต แล้วรีเฟรชหน้านี้</div>'}
 <div class="card qrlink"><div><h2 style="margin:0">สติกเกอร์ QR เครื่องจักร</h2><p class="m" style="margin:2px 0 0">ติดที่ตัวเครื่อง ช่างสแกนด้วยกล้องมือถือเพื่อเปิดงานของเครื่องนั้นและกดเริ่มซ่อม</p></div><button class="btn pri" id="toQr">${ico('phone')}พิมพ์สติกเกอร์ QR</button></div>
 <div class="cols mt"><div class="card"><h2>ส่งออกรายงานทางการ (Excel / PowerPoint / Word)</h2><p class="m" style="margin-top:-6px">สร้างรายงานพร้อมกราฟ ตารางสรุป KPI แยกแผนก/หมวดงาน ภาระงานช่าง และข้อเสนอ TPM (ข้อมูลทั้งหมดในระบบ ${DB.jobs.length} งาน)</p>
   <div class="exp-btns"><button type="button" class="btn exp-xl" id="xXl">${ico('sheet')}Excel (.xlsx)</button><button type="button" class="btn exp-ppt" id="xPpt">${ico('slides')}PowerPoint (.pptx)</button><button type="button" class="btn exp-doc" id="xDoc">${ico('doc')}Word (.docx)</button><button type="button" class="btn" id="xDlg">เลือกเดือน / ตัวกรอง</button></div></div>
  <div class="card"><h2>${has('admin')?'สำรอง / กู้คืน':'สำรองข้อมูล'}</h2><p class="m" style="margin-top:-6px">"สำรองข้อมูล" เก็บใบแจ้งซ่อม ประวัติ รายชื่อผู้ใช้ การตั้งค่า และ Check Sheet ทั้งหมด (รวมเอกสารที่เก็บไว้และลายเซ็น)${has('admin')?' ใช้กู้คืนได้':''} · "สำรองรูปภาพ" เก็บรูปของใบแจ้งซ่อมแยกเป็นอีกไฟล์ (ไฟล์ใหญ่) · ฟรี ไม่ต้องอัปเกรดแพ็กเกจ เก็บไฟล์ไว้ใน Drive ของบริษัททุกสิ้นเดือน</p>
   <div class="row"><button class="btn pri" id="bJ">${ico('save')}สำรองข้อมูล (.json)</button><button class="btn" id="bP">${ico('save')}สำรองรูปภาพ (.json)</button>${has('admin')?`<label class="btn" style="flex-direction:row;font-size:14px;color:var(--ink)">${ico('open')}กู้คืน<input type="file" id="rJ" accept=".json" hidden></label>`:''}</div>
   <p class="m">สำรองล่าสุด: ${DB.cfg.backupAt?thDT(DB.cfg.backupAt):'ยังไม่เคย'}</p></div>
  ${has('admin')?`<div class="card"><h2>ล้างข้อมูลงานทั้งหมด</h2><p class="m" style="margin-top:-6px">ลบใบแจ้งซ่อมทุกใบ (ผู้ใช้และการตั้งค่ายังอยู่) เลขที่จะเริ่ม 0001 ใหม่</p><button class="btn bad" id="rS">ล้างข้อมูลงาน</button></div>`:''}</div>`;}
async function syncCounters(jobs){if(!has('admin'))return;const max={};
 (jobs||[]).forEach(j=>{const m=String(j&&j.id||'').match(/^([A-Za-z]+\d+)-(\d+)$/);if(!m)return;const n=parseInt(m[2],10)||0;if(n>(max[m[1]]||0))max[m[1]]=n;});
 try{const snap=await FB.db.collection('counters').get(),b=FB.db.batch();
  snap.forEach(d=>{if(!(d.id in max))b.delete(d.ref);});
  Object.entries(max).forEach(([pre,n])=>b.set(FB.db.collection('counters').doc(pre),{n}));
  await b.commit();}catch(e){fbErr(e);}}
function bindData(){$('#toQr').onclick=()=>go('qr');
 const allSorted=()=>DB.jobs.slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
 const allLbl=()=>`ข้อมูลทั้งหมด (${DB.jobs.length} งาน)`;
 $('#xXl').onclick=()=>runFormalExport('xlsx',allSorted(),allLbl(),'all_'+now().slice(0,10));
 $('#xPpt').onclick=()=>runFormalExport('pptx',allSorted(),allLbl(),'all_'+now().slice(0,10));
 $('#xDoc').onclick=()=>runFormalExport('docx',allSorted(),allLbl(),'all_'+now().slice(0,10));
 $('#xDlg').onclick=()=>exportDialog('all');
 /* backup = jobs, users, settings + every Machine document in "store" except the job chunks (Check Sheets, filed copies, signatures) */
 $('#bJ').onclick=async()=>{const b=$('#bJ');b.disabled=true;toast('กำลังรวบรวมข้อมูล...');
  try{const s=await FB.db.collection('store').where(FB.FP.documentId(),'>=','md__').where(FB.FP.documentId(),'<','md_`').get(),store={};
   s.forEach(d=>{if(!d.id.startsWith('md__jobs__'))store[d.id]=d.data();});
   if(has('admin')){DB.cfg.backupAt=now();save();}
   download(new Blob([JSON.stringify({...DB,users:DB.users.map(userDoc),store})],{type:'application/json'}),`MachineRepair-backup-${stamp()}.json`);
   toast(`สำรองแล้ว: ใบแจ้งซ่อม ${DB.jobs.length} ใบ · ข้อมูล Check Sheet ${Object.keys(store).length} รายการ`);if(has('admin'))route();}
  catch(e){fbErr(e);}finally{b.disabled=false;}};
 /* photos are large: read 100 at a time and build the file in pieces */
 $('#bP').onclick=async()=>{const b=$('#bP');b.disabled=true;let n=0,last=null;const parts=['['];
  try{const q=FB.db.collection('photos').where('jobId','>=','MR').where('jobId','<','MS').orderBy('jobId');
   while(true){const s=await(last?q.startAfter(last):q).limit(100).get();if(s.empty)break;
    s.docs.forEach(d=>{parts.push((n++?',':'')+JSON.stringify({id:d.id,...d.data()}));});last=s.docs[s.docs.length-1];toast(`กำลังสำรองรูป ${n} รูป...`);if(s.size<100)break;}
   parts.push(']');download(new Blob(parts,{type:'application/json'}),`MachineRepair-photos-${stamp()}.json`);toast(`สำรองรูปแล้ว ${n} รูป`);}
  catch(e){fbErr(e);}finally{b.disabled=false;}};
 if($('#rJ'))$('#rJ').onchange=e=>{if(!has('admin'))return;const f=e.target.files[0];e.target.value='';if(!f)return;const r=new FileReader();r.onload=async()=>{try{const x=JSON.parse(r.result);if(!Array.isArray(x.jobs))throw 0;
  if(!await askDialog(`<h2 style="margin:0 0 8px">กู้คืนข้อมูล?</h2><p>ข้อมูลปัจจุบันจะถูกแทนที่ด้วยไฟล์ ${esc(f.name)} (${x.jobs.length} งาน)</p>`,'กู้คืน'))return;
  DB.jobs=x.jobs;if(x.cfg)DB.cfg=cfgOf({...x.cfg,setupDone:true});save();await syncCounters(DB.jobs);
  // Check Sheet documents from a full backup, written back 400 per batch
  const ids=Object.keys(x.store||{}).filter(id=>/^md__/.test(id)&&!id.startsWith('md__jobs__'));
  for(let i=0;i<ids.length;i+=400){const bt=FB.db.batch();ids.slice(i,i+400).forEach(id=>bt.set(FB.db.collection('store').doc(id),x.store[id]));await bt.commit();}route();toast(`กู้คืนใบแจ้งซ่อม การตั้งค่า${ids.length?` และ Check Sheet ${ids.length} รายการ`:''}แล้ว (บัญชีผู้ใช้ไม่ถูกแทนที่)`);}catch(err){toast('ไฟล์ไม่ถูกต้อง');}};r.readAsText(f);};
 if($('#rS'))$('#rS').onclick=async()=>{if(!await askDialog(`<h2 style="margin:0 0 8px">ล้างข้อมูลงานทั้งหมด?</h2><p>ใบแจ้งซ่อม ${DB.jobs.length} ใบจะถูกลบ และกู้คืนไม่ได้ ถ้าไม่ได้สำรองไว้</p>`,'ล้างข้อมูล'))return;DB.jobs=[];Object.keys(PHOTO_CACHE).forEach(k=>delete PHOTO_CACHE[k]);save();FB.db.collection('counters').get().then(s=>s.forEach(d=>{if(/^MR\d{2}$/.test(d.id))d.ref.delete();})).catch(fbErr);FB.photos.delByApp('md').catch(fbErr);route();toast('ล้างข้อมูลงานแล้ว');};}

/* ================= จัดการผู้ใช้ ================= */
let uEdit=null,uQ='',uDeptF='';
function userDeptOpts(cur){
 const all=[...USER_DEPTS];if(cur&&!all.includes(cur))all.push(cur);
 return `<option value="">– เลือกแผนก –</option>${all.map(d=>`<option value="${esc(d)}" ${cur===d?'selected':''}>${esc(d)}</option>`).join('')}`;
}
function vUsers(){
 const A=DB.cfg,GR=A.gradeRoles||DEF_GRADE_ROLES;
 const q=uQ.toLowerCase();
 const L=DB.users.filter(x=>{
  if(uDeptF==='__none'&&(x.dept||''))return false;
  if(uDeptF&&uDeptF!=='__none'&&(x.dept||'')!==uDeptF)return false;
  return !q||`${x.code} ${x.name} ${x.dept||''} ${x.team||''} ${x.position||''} ${x.grade||''} ${x.teams||''}`.toLowerCase().includes(q);
 }).sort((a,b)=>(a.dept||'zzz').localeCompare(b.dept||'zzz')||(GRADES.indexOf(a.grade)<0?99:GRADES.indexOf(a.grade))-(GRADES.indexOf(b.grade)<0?99:GRADES.indexOf(b.grade))||a.name.localeCompare(b.name));
 const allDepts=[...new Set([...USER_DEPTS,...DB.users.map(u=>u.dept||'').filter(Boolean)])];
 return `<h1>จัดการผู้ใช้</h1><p class="sub">ลงทะเบียนผู้ใช้ กำหนดแผนก ระดับ ตำแหน่ง และสิทธิ์ · รีเซ็ต PIN · ปลดล็อก · ประวัติการเข้าใช้</p>
 <div class="card" id="uForm"><h2>${uEdit?'แก้ไขผู้ใช้ '+esc(uEdit):'เพิ่มผู้ใช้'}</h2>
  <div class="g4">
   <label>รหัสพนักงาน<input id="uCode" inputmode="numeric" placeholder="เช่น 10234"></label>
   <label class="span2">ชื่อที่แสดง<input id="uName" placeholder="เช่น สมชาย ใจดี"></label>
   <label>PIN เริ่มต้น (6 หลัก)<input id="uPin" inputmode="numeric" type="password" placeholder="เว้นว่าง = สุ่มให้" pattern="[0-9]*" autocomplete="off" data-pin></label>
   <label>แผนก<select id="uDept">${userDeptOpts('')}</select></label>
   <label>ระดับ<select id="uGrade"><option value="">— เลือก —</option>${GRADES.map(g=>`<option>${g}</option>`).join('')}</select></label>
   <label class="span2">ชื่อตำแหน่ง<input id="uPos" placeholder="เช่น PRO TECHNOLOGY TECHNICIAN"></label>
   <label>ชื่อในทีม (ช่างซ่อมบำรุง)<input id="uTeam" placeholder="เว้นว่าง = ไม่ใช่ช่าง"></label>
   <label class="span2">อีเมล Teams / แจ้งเตือน<input id="uMail" type="email" inputmode="email" autocomplete="off" placeholder="เว้นว่าง = ไม่รับแจ้งเตือนทาง Teams / อีเมล"></label>
   <label class="full">สิทธิ์ <span class="m" style="font-weight:400">(เลือกระดับแล้วระบบติ๊กให้ตามตั้งค่าด้านล่าง แก้เองได้)</span><span class="checks" id="uRoles">${GROLES().map(k=>`<label><input type="checkbox" value="${k}">${ROLES[k]}</label>`).join('')}</span><span class="m" id="uOwner" hidden>บัญชีผู้ดูแลระบบ มีสิทธิ์ทุกอย่างอยู่แล้ว ไม่เปลี่ยนตามระดับ</span></label>
  </div>
  <div id="uMsg" class="mt"></div>
  <div class="actions">${uEdit?'<button class="btn" id="uCancel">ยกเลิกการแก้ไข</button>':''}<button class="btn pri" id="uSave">${uEdit?'บันทึกการแก้ไข':'สร้างบัญชี'}</button></div></div>

 <div class="card mt"><div class="row between uhead"><h2 style="margin:0">รายชื่อผู้ใช้ (${L.length}${L.length!==DB.users.length?' / '+DB.users.length:''})</h2><div class="row ufil"><select id="uDeptF" aria-label="กรองตามแผนก"><option value="">ทุกแผนก</option>${allDepts.map(d=>`<option value="${esc(d)}" ${uDeptF===d?'selected':''}>${esc(d)}</option>`).join('')}<option value="__none" ${uDeptF==='__none'?'selected':''}>ยังไม่ระบุแผนก</option></select><input id="uQ" placeholder="ค้นหารหัส / ชื่อ / แผนก / ตำแหน่ง" value="${esc(uQ)}"></div></div>
 <div class="tw mt"><table class="utab"><thead><tr><th>ผู้ใช้</th><th>แผนก</th><th>ระดับ</th><th>ชื่อตำแหน่ง</th><th>ชื่อในทีม</th><th>อีเมล Teams / แจ้งเตือน</th><th>สิทธิ์</th><th class="ctr">สถานะ</th><th>เข้าใช้ล่าสุด</th><th class="num">จัดการ</th></tr></thead><tbody>
 ${L.map(x=>`<tr>
  <td><div class="uwho"><span class="uav">${esc(Chrome.initials(x.name))}</span><div class="uwho-t"><b title="${esc(x.name)}">${esc(x.name)}</b>${x.code===ME?' <span class="me">(Me)</span>':''}<div class="m">${esc(x.code)}</div></div></div></td>
  <td><select data-ud="${esc(x.code)}" title="${esc(x.dept||'ยังไม่ระบุแผนก')}" aria-label="แผนกของ ${esc(x.name)}">${userDeptOpts(x.dept||'')}</select></td>
  <td><select data-ug="${esc(x.code)}" aria-label="ระดับของ ${esc(x.name)}">${['',...GRADES].map(g=>`<option value="${g}" ${(x.grade||'')===g?'selected':''}>${g||'–'}</option>`).join('')}</select></td>
  <td><input data-up="${esc(x.code)}" value="${esc(x.position||'')}" title="${esc(x.position||'')}" placeholder="–" aria-label="ชื่อตำแหน่งของ ${esc(x.name)}"></td>
  <td><input data-ut="${esc(x.code)}" value="${esc(x.team||'')}" title="${esc(x.team||'')}" placeholder="–" aria-label="ชื่อในทีมของ ${esc(x.name)}"></td>
  <td><input data-um="${esc(x.code)}" type="email" inputmode="email" value="${esc(x.teams||'')}" title="${esc(x.teams||'')}" placeholder="–" aria-label="อีเมลแจ้งเตือนของ ${esc(x.name)}"></td>
  <td><div class="uroles">${x.roles.map(r=>`<span class="chip ${r==='admin'?'ok':r==='supervisor'?'warn':'info'}">${ROLES[r]||r}</span>`).join('')}</div></td>
  <td class="ctr"><div class="ustat">${isLocked(x.code)?`<button class="ust bad" data-uu="${esc(x.code)}" title="กดเพื่อปลดล็อก">ล็อกอยู่</button>`:x.code===ME?'<span class="ust on">ใช้งาน</span>':`<button class="ust ${x.active?'on':''}" data-ua="${esc(x.code)}" title="${x.active?'กดเพื่อปิดใช้งาน':'กดเพื่อเปิดใช้งาน'}">${x.active?'ใช้งาน':'ปิดอยู่'}</button>`}${x.mustChange&&!isLocked(x.code)?'<small>รอตั้ง PIN</small>':''}</div></td>
  <td class="m ulast">${x.lastLogin?thDT(loc(new Date(x.lastLogin))):'ยังไม่เคย'}</td>
  <td class="num nowrap uact"><button class="ib2" data-ue="${esc(x.code)}" title="แก้ไข" aria-label="แก้ไข ${esc(x.name)}">${ico('edit')}</button><button class="ib2" data-ur="${esc(x.code)}" title="รีเซ็ต PIN" aria-label="รีเซ็ต PIN ของ ${esc(x.name)}">${ico('key')}</button>${x.code!==ME?`<button class="ib2 bad" data-ux="${esc(x.code)}" title="${x.lastLogin?'ลบไม่ได้เพราะเคยเข้าใช้แล้ว กดเพื่อปิดใช้งานแทน':'ลบ'}" aria-label="ลบ ${esc(x.name)}">${ico('trash')}</button>`:''}</td></tr>`).join('')||'<tr><td colspan="10" class="m">ไม่พบผู้ใช้</td></tr>'}
 </tbody></table></div>
 <p class="m">แก้แผนก ระดับ ตำแหน่ง ชื่อในทีม หรืออีเมลในตารางได้เลย ระบบบันทึกทันที และกำหนดแผนกที่จะรับการแจ้งเตือนได้ที่หน้า "ตั้งค่า" · บัญชีที่เคยเข้าใช้แล้วลบไม่ได้ ให้ปิดใช้งานแทน</p></div>

 <div class="cols2 mt">
 <div class="card"><h2>ตั้งค่าการลงทะเบียนและความปลอดภัย</h2>
  <div class="g2">
   <label>ความยาว PIN<select id="cPinLen" disabled><option value="6" selected>6 หลัก (ตามระบบล็อกอิน Firebase)</option></select></label>
   <label>กรอก PIN ผิดกี่ครั้งจึงล็อก<select id="cFail">${[3,5,10].map(n=>`<option ${A.maxFail===n?'selected':''}>${n}</option>`).join('')}</select></label>
   <label>ออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน<select id="idle">${[1,5,15,30,60].map(n=>`<option value="${n}" ${+A.idleMin===n?'selected':''}>${n} นาที</option>`).join('')}<option value="0" ${+A.idleMin===0?'selected':''}>ไม่ออกจากระบบอัตโนมัติ</option></select></label>
   <label>ผู้ใช้ใหม่ / ถูกรีเซ็ต PIN<select id="cForce"><option value="1" ${A.forceChange!==false?'selected':''}>บังคับตั้ง PIN ใหม่ตอนเข้าครั้งแรก</option><option value="0" ${A.forceChange===false?'selected':''}>ไม่บังคับ</option></select></label>
  </div>
  <p class="m" style="margin:6px 0 0">ยกเว้นหน้าภาพรวมบนจอใหญ่ (จอแสดงผลในแผนก) จะไม่ออกจากระบบเอง · เลือก "ไม่ออกจากระบบอัตโนมัติ" หากต้องการให้อยู่ในระบบตลอด</p>
  <h3 class="h4">สิทธิ์เริ่มต้นตามระดับ</h3>
  <div class="tw"><table class="qt"><thead><tr><th>ระดับ</th>${GROLES().map(k=>`<th style="text-align:center">${ROLES[k]}</th>`).join('')}</tr></thead><tbody>
  ${GRADES.map(g=>`<tr><td><b>${g}</b></td>${GROLES().map(k=>`<td style="text-align:center"><input type="checkbox" data-gr="${g}:${k}" aria-label="${g} ${esc(ROLES[k]||k)}" ${(GR[g]||[]).includes(k)?'checked':''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="m">ใช้ติ๊กให้อัตโนมัติตอนเพิ่มผู้ใช้หรือเปลี่ยนระดับ ใครมีชื่อในทีมจะได้สิทธิ์ "ช่างซ่อมบำรุง" เพิ่มเอง ผู้ดูแลระบบมีบัญชีเดียว (${OWNER}) และไม่ขึ้นกับระดับ</p>
  <div class="actions"><button class="btn pri" id="cSave">บันทึกการตั้งค่า</button></div></div>
 <div class="card"><h2>ประวัติการเข้าใช้ (ล่าสุด 30 ครั้ง)</h2><div class="tw" style="max-height:420px;overflow:auto"><table><tbody>${DB.loginLog.slice(0,30).map(l=>{const x=DB.users.find(u=>u.code===l.code);return `<tr><td class="m" style="white-space:nowrap">${thDT(loc(new Date(l.at)))}</td><td>${esc(l.code)} ${x?esc(x.name):''}</td><td>${l.ok?'<span class="chip ok">สำเร็จ</span>':'<span class="chip bad">ไม่สำเร็จ</span>'}</td><td class="m">${esc(l.why)}</td></tr>`;}).join('')||'<tr><td class="m">ยังไม่มีประวัติ</td></tr>'}</tbody></table></div></div>
 </div>`;}
async function newPin(x,pin,isNew){let acc;
 try{acc=await FB.createAccount(x.code,pin,isNew?'':'r'+Date.now().toString(36));}catch(e){if(!isNew||!/email-already-in-use/.test(e.code||''))throw e;acc=await FB.createAccount(x.code,pin,'r'+Date.now().toString(36));}
 x.uid=acc.uid;x.email=acc.email;x.mustChange=DB.cfg.forceChange!==false;
 const b=FB.db.batch();b.set(FB.db.collection('users').doc(x.code),userDoc(x));b.set(FB.db.collection('logins').doc(x.code),{name:x.name,email:acc.email,active:x.active!==false,locked:false,fails:0},{merge:true});await b.commit();
 lastUsers[x.code]=canon(userDoc(x));if(isNew&&!DB.users.some(u=>u.code===x.code))DB.users.push(x);
 if(isNew)logLogin(x.code,true,'ลงทะเบียนผู้ใช้ใหม่');}
const activeAdmins=()=>DB.users.filter(u=>u.active&&u.roles.includes('admin'));
function renameTech(oldN,newN){if(!oldN||!newN||oldN===newN)return;DB.jobs.forEach(j=>{j.techs=j.techs.map(t=>t===oldN?newN:t);Object.values(j.done).forEach(d=>{if(d&&d.by===oldN)d.by=newN;});if(j.arrive&&j.arrive.by===oldN)j.arrive.by=newN;});}
let llAt=0;
function bindUsers(){
 if(Date.now()-llAt>60000){llAt=Date.now();FB.db.collection('loginLog').orderBy('at','desc').limit(30).get().then(q=>{DB.loginLog=q.docs.map(d=>d.data());if(curView==='users')refreshView();}).catch(fbErr);}
 const A=DB.cfg;
 const genPin=()=>{let p;do{p=String(Math.floor(100000+Math.random()*900000));}while(weakPin(p,'x'));return p;};
 const showPin=(x,p,what)=>askDialog(`<h2 style="margin:0 0 6px">${what}</h2><p>รหัส <b>${esc(x.code)}</b> ${esc(x.name)}</p><p>PIN เริ่มต้น: <b style="font-size:26px;letter-spacing:4px">${p}</b></p><p class="m">แจ้ง PIN นี้กับผู้ใช้${A.forceChange!==false?' ระบบจะให้ตั้ง PIN ใหม่ตอนเข้าครั้งแรก':''} · ปิดหน้าต่างนี้แล้วจะดู PIN นี้อีกไม่ได้</p>`,'รับทราบ');
 const fill=()=>{const g=$('#uGrade').value,t=$('#uTeam').value.trim();if((!g&&!t)||!$('#uOwner').hidden)return;const r=gradeRoles(g,t);$('#uRoles').querySelectorAll('input').forEach(c=>c.checked=r.includes(c.value));};
 $('#uGrade').onchange=fill;$('#uTeam').onchange=fill;
 if(uEdit){const x=DB.users.find(u=>u.code===uEdit);if(x){$('#uCode').value=x.code;$('#uCode').disabled=true;$('#uName').value=x.name;$('#uDept').innerHTML=userDeptOpts(x.dept||'');$('#uGrade').value=x.grade||'';$('#uPos').value=x.position||'';$('#uTeam').value=x.team||'';$('#uMail').value=x.teams||'';$('#uPin').placeholder='เว้นว่าง = ไม่เปลี่ยน';$('#uRoles').querySelectorAll('input').forEach(c=>c.checked=x.roles.includes(c.value));if(x.roles.includes('admin')){$('#uRoles').hidden=true;$('#uOwner').hidden=false;}}}
 if($('#uCancel'))$('#uCancel').onclick=()=>{uEdit=null;route();};
 $('#uDeptF').onchange=e=>{uDeptF=e.target.value;route();};
 $('#uQ').oninput=e=>{uQ=e.target.value;const p=e.target.selectionStart;route();const i=$('#uQ');i.focus();try{i.setSelectionRange(p,p);}catch(err){}};
 const teamTaken=(t,code)=>t&&DB.users.some(u=>u.code!==code&&tName(u).toLowerCase()===t.toLowerCase());
 $('#uSave').onclick=async()=>{
  const code=$('#uCode').value.trim(),name=$('#uName').value.trim(),dept=$('#uDept').value,pin=$('#uPin').value.trim(),grade=$('#uGrade').value,position=$('#uPos').value.trim(),team=$('#uTeam').value.trim(),teams=$('#uMail').value.trim(),roles=[...$('#uRoles').querySelectorAll('input:checked')].map(c=>c.value);
  const msg=t=>$('#uMsg').innerHTML=`<div class="note bad">${t}</div>`;
  if(!/^\d{3,10}$/.test(code))return msg('รหัสพนักงานต้องเป็นตัวเลข 3–10 หลัก');if(!name)return msg('กรอกชื่อที่แสดง');const isOwner=!!uEdit&&DB.users.some(u=>u.code===uEdit&&u.roles.includes('admin'));if(isOwner)roles.splice(0,roles.length,'admin');if(!roles.length)return msg('เลือกสิทธิ์อย่างน้อย 1 อย่าง');
  if(!isOwner&&teamTaken(team||name,uEdit||code)&&roles.includes('tech'))return msg('ชื่อในทีมนี้ซ้ำกับช่างคนอื่น ใช้ชื่อที่ไม่ซ้ำกัน');
  if(pin){const w=weakPin(pin,code);if(w)return msg(w);}
  if(teams&&!/^\S+@\S+\.\S+$/.test(teams))return msg('อีเมลแจ้งเตือนไม่ถูกต้อง');
  const sv=$('#uSave');sv.disabled=true;const done=()=>{sv.disabled=false;};
  if(uEdit){const x=DB.users.find(u=>u.code===uEdit);if(uEdit===ME&&!roles.includes('admin')){done();return msg('เอาสิทธิ์ผู้ดูแลระบบออกจากตัวเองไม่ได้');}
   if(x.roles.includes('admin')&&!roles.includes('admin')&&activeAdmins().length<2){done();return msg('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');}
   if(pin){if(x.code===ME){done();return msg('เปลี่ยน PIN ของตัวเองที่ปุ่ม "เปลี่ยน PIN" ด้านบน');}try{await newPin(x,pin);}catch(e){done();return msg(FB.msg(e));}}
   const oldT=tName(x);Object.assign(x,{name,dept,grade,position,team,teams,roles});renameTech(oldT,tName(x));
   save();done();uEdit=null;renderShell();toast('บันทึกแล้ว');return;}
  if(DB.users.some(u=>u.code===code)){done();return msg('มีรหัสพนักงานนี้แล้ว');}
  const p=pin||genPin();const x={code,name,dept,grade,position,team,teams,roles,active:true,mustChange:A.forceChange!==false,created:new Date().toISOString(),lastLogin:'',seen:[]};
  try{await newPin(x,p,true);}catch(e){done();return msg(FB.msg(e));}
  save();done();route();toast('สร้างบัญชีแล้ว');if(!pin)showPin(x,p,'สร้างบัญชีแล้ว');};
 document.querySelectorAll('[data-ud]').forEach(s=>s.onchange=()=>{const x=DB.users.find(u=>u.code===s.dataset.ud);x.dept=s.value;save();toast('บันทึกแผนกของ '+x.name+' แล้ว');});
 document.querySelectorAll('[data-ug]').forEach(s=>s.onchange=async()=>{const x=DB.users.find(u=>u.code===s.dataset.ug);x.grade=s.value;if(x.roles.includes('admin')){save();route();return toast('บันทึกระดับแล้ว');}
  const r=gradeRoles(x.grade,x.team);const same=r.slice().sort().join()===x.roles.slice().sort().join();
  if(!same&&x.grade&&(await askDialog(`<p>ปรับสิทธิ์ของ <b>${esc(x.name)}</b> ตามระดับ ${x.grade} เป็น: ${r.map(k=>ROLES[k]).join(', ')}?</p>`,'ปรับสิทธิ์'))){
   if(x.code===ME&&!r.includes('admin'))toast('คงสิทธิ์ผู้ดูแลระบบของตัวเองไว้');else if(x.roles.includes('admin')&&!r.includes('admin')&&activeAdmins().length<2)toast('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');else x.roles=r;}
  save();route();toast('บันทึกระดับแล้ว');});
 document.querySelectorAll('[data-um]').forEach(i=>i.onchange=()=>{const x=DB.users.find(u=>u.code===i.dataset.um),v=i.value.trim();if(v&&!/^\S+@\S+\.\S+$/.test(v)){toast('อีเมล Teams ไม่ถูกต้อง');i.value=x.teams||'';return;}x.teams=v;save();toast(v?'บันทึกอีเมล Teams แล้ว':'ปิดการแจ้งเตือน Teams ของ '+x.name+' แล้ว');});
 document.querySelectorAll('[data-up]').forEach(i=>i.onchange=()=>{const x=DB.users.find(u=>u.code===i.dataset.up);x.position=i.value.trim();save();toast('บันทึกตำแหน่งแล้ว');});
 document.querySelectorAll('[data-ut]').forEach(i=>i.onchange=()=>{const x=DB.users.find(u=>u.code===i.dataset.ut),v=i.value.trim();if(teamTaken(v||x.name,x.code)){toast('ชื่อในทีมนี้ซ้ำกับช่างคนอื่น');i.value=x.team||'';return;}
  const oldT=tName(x);x.team=v;if(x.roles.includes('admin')){renameTech(oldT,tName(x));save();route();return toast('บันทึกแล้ว');}if(x.team&&!x.roles.includes('tech'))x.roles.push('tech');if(!x.team&&!(DB.cfg.gradeRoles[x.grade]||[]).includes('tech'))x.roles=x.roles.filter(r=>r!=='tech');if(!x.roles.length)x.roles=['viewer'];
  renameTech(oldT,tName(x));save();route();toast('บันทึกแล้ว');});
 document.querySelectorAll('[data-ur]').forEach(b=>b.onclick=async()=>{const x=DB.users.find(u=>u.code===b.dataset.ur);if(!(await askDialog(`<p>รีเซ็ต PIN ของ <b>${esc(x.name)}</b>?</p>`,'รีเซ็ต')))return;if(x.code===ME)return toast('เปลี่ยน PIN ของตัวเองที่ปุ่ม "เปลี่ยน PIN" ด้านบน');const p=genPin();try{await newPin(x,p);}catch(e){return toast(FB.msg(e));}logLogin(x.code,true,'ผู้ดูแลรีเซ็ต PIN');save();route();showPin(x,p,'รีเซ็ต PIN แล้ว');});
 document.querySelectorAll('[data-uu]').forEach(b=>b.onclick=()=>{const x=DB.users.find(u=>u.code===b.dataset.uu);FB.db.collection('logins').doc(x.code).update({locked:false,fails:0}).then(()=>{logLogin(x.code,true,'ผู้ดูแลปลดล็อก');toast('ปลดล็อกแล้ว');}).catch(fbErr);});
 document.querySelectorAll('[data-ua]').forEach(b=>b.onclick=()=>{const x=DB.users.find(u=>u.code===b.dataset.ua);if(x.active&&x.roles.includes('admin')&&activeAdmins().length<2)return toast('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');
  x.active=!x.active;logLogin(x.code,true,x.active?'เปิดใช้งาน':'ปิดใช้งาน');save();route();toast(x.active?'เปิดใช้งานแล้ว':'ปิดใช้งานแล้ว');});
 document.querySelectorAll('[data-ue]').forEach(b=>b.onclick=()=>{uEdit=b.dataset.ue;route();$('#uForm').scrollIntoView({behavior:'smooth'});});
 document.querySelectorAll('[data-ux]').forEach(b=>b.onclick=async()=>{const x=DB.users.find(u=>u.code===b.dataset.ux);
  if(x.lastLogin||DB.jobs.some(j=>j.techs.includes(tName(x)))){askDialog(`<p><b>${esc(x.name)}</b> เคยเข้าใช้ระบบหรือมีชื่ออยู่ในงานแล้ว จึงลบไม่ได้ เพื่อให้ประวัติงานยังแสดงชื่อ</p><p>ต้องการปิดใช้งานแทนหรือไม่?</p>`,'ปิดใช้งาน').then(ok=>{if(ok){if(x.roles.includes('admin')&&activeAdmins().length<2)return toast('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');x.active=false;save();route();toast('ปิดใช้งานแล้ว');}});return;}
  if(x.roles.includes('admin')&&activeAdmins().length<2)return toast('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');
  if(!(await askDialog(`<p>ลบบัญชี <b>${esc(x.code)} ${esc(x.name)}</b>?</p>`,'ลบ')))return;DB.users=DB.users.filter(u=>u.code!==x.code);logLogin(x.code,true,'ลบผู้ใช้');save();route();toast('ลบแล้ว');});
 $('#cSave').onclick=()=>{A.pinLen='6';A.maxFail=+$('#cFail').value;A.idleMin=+$('#idle').value;A.forceChange=$('#cForce').value==='1';
  const GR={};GRADES.forEach(g=>GR[g]=[]);document.querySelectorAll('[data-gr]').forEach(c=>{if(c.checked){const [g,k]=c.dataset.gr.split(':');GR[g].push(k);}});A.gradeRoles=GR;save();route();toast('บันทึกการตั้งค่าแล้ว');};}

/* ================= ตั้งค่า ================= */
function vSettings(){const A=DB.cfg.assignAfter;
 return `<h1>ตั้งค่า</h1><p class="sub">กติกาการรับงาน</p>
 <div class="card"><h2>เวลารอให้ช่างสมัครใจรับงาน ก่อนหัวหน้ามอบหมายได้ (นาที)</h2><div class="g4">${Object.entries(IURG).map(([k,[t,l]])=>`<label>${l}<small class="m" style="font-weight:400">${esc(t)}</small><input type="number" min="1" data-aa="${k}" value="${A[k]}"></label>`).join('')}</div></div>
 ${teamsSettings()}
 <p class="m">ตั้งค่าการเข้าสู่ระบบ ความยาว PIN และสิทธิ์ตามระดับ อยู่ที่หน้า "จัดการผู้ใช้"</p>
 <div class="actions"><button class="btn" id="sDef">คืนค่าเริ่มต้น</button><button class="btn pri" id="sSave">บันทึกการตั้งค่า</button></div>`;}
function bindSettings(){
 const readDepts=ev=>[...document.querySelectorAll(`[data-td="${ev}"]:checked`)].map(c=>c.value);
 const syncDeptSum=ev=>{
  const el=document.getElementById(ev==='new'?'tSumNew':'tSumClose');if(!el)return;
  const list=readDepts(ev),same=!!$(ev==='new'?'#tSameNew':'#tSameClose')?.checked,tech=!!$(ev==='new'?'#tTechNew':'#tTechClose')?.checked,R=teamsBook();
  if(!list.length&&!same&&!tech){el.textContent='ยังไม่ได้เลือกผู้รับ (จะไม่ส่งแจ้งเตือนเหตุการณ์นี้)';return;}
  const fixed=R.filter(x=>list.includes(x.d||'__none')||(tech&&x.t));
  const parts=[];
  if(same)parts.push('ผู้ใช้ในแผนกของเครื่องจักรที่แจ้ง (Ferrule / Optical / Motor)');
  if(list.length||tech)parts.push(`ผู้รับทุกงาน (แผนกที่เลือก${tech?' + ทีมช่าง':''}): ${fixed.length} คน`);
  el.textContent=parts.join(' · ');
 };
 document.querySelectorAll('[data-td],#tSameNew,#tSameClose,#tTechNew,#tTechClose').forEach(el=>el.addEventListener('change',()=>{syncDeptSum('new');syncDeptSum('close');}));
 $('#sSave').onclick=()=>{document.querySelectorAll('[data-aa]').forEach(i=>{const v=parseInt(i.value,10);if(v>0)DB.cfg.assignAfter[i.dataset.aa]=v;});
  const u=$('#tUrl').value.trim(),mu=$('#mUrl').value.trim();
  if(u&&!/^https:\/\/\S+$/.test(u)){$('#tUrl').classList.add('err');$('#tUrl').focus();return toast('ลิงก์ Webhook ของ Teams ต้องขึ้นต้นด้วย https://');}
  if(mu&&!/^https:\/\/\S+$/.test(mu)){$('#mUrl').classList.add('err');$('#mUrl').focus();return toast('ลิงก์ Webhook สำหรับอีเมลต้องขึ้นต้นด้วย https://');}
  DB.cfg.teamsUrl=u;DB.cfg.mailUrl=mu;
  DB.cfg.teamsOn={new:$('#tNew').checked,assign:$('#tAsg').checked,close:$('#tClose').checked};
  DB.cfg.teamsDepts={new:readDepts('new'),close:readDepts('close')};
  DB.cfg.teamsSameDept={new:$('#tSameNew').checked,close:$('#tSameClose').checked};
  DB.cfg.teamsTech={new:$('#tTechNew').checked,close:$('#tTechClose').checked};
  DB.cfg.teamsRouteV=2;
  save();route();toast('บันทึกการตั้งค่าแล้ว');};
 $('#sDef').onclick=()=>{DB.cfg.assignAfter={...DEF_CFG.assignAfter};save();route();toast('คืนค่าเริ่มต้นแล้ว');};
 const sampleClosedJob=()=>{
  const real=DB.jobs.find(j=>!isOpen(j)&&!j.cancelled&&j.done&&j.done.M5);
  if(real)return real;
  const a=ASSETS[0],t0=addH(now(),-3),t1=addH(now(),-2.8),t2=addH(now(),-2.5),t5=now();
  return {id:'MR26-TEST',m:a.id,z:a.z,dept:ZDEPT[a.z],reqName:(meUser()||{}).name||'ผู้แจ้งตัวอย่าง',repAt:t0,cat:'M/C Repair',down:false,iurg:'Q',
   syms:['stop'],reqNeed:'เครื่อง Alarm',need:'เครื่อง Alarm',route:'buy',techs:['Nanthapong S.'],
   arrive:{t:t2,by:'Nanthapong S.',via:'M2'},rcause:'น็อตเป็นสนิม',fix:'ซื้อน็อตใหม่มาใส่ให้',
   tpmChk:{rel:'item',part:'Machine body , บริเวณโดยรอบ',chk:'มีสิ่งสกปรก, คราบเปื้อน, สนิม',who:0,cur:1,review:true},
   done:{M1:{t:t1,by:'Nanthapong S.'},M2:{t:t2,by:'Nanthapong S.',note:''},M5:{t:t5,by:'Nanthapong S.'}}};
 };
 const setTestMsg=(cls,txt)=>{const el=$('#tTestMsg');if(!el)return;el.className='ttest-msg '+(cls||'');el.textContent=txt;el.hidden=!txt;};
 $('#tTest').onclick=async()=>{const btn=$('#tTest'),u=$('#tUrl').value.trim(),me=meUser()||{};
  if(!/^https:\/\/\S+$/.test(u)){setTestMsg('bad','กรุณาใส่ลิงก์ Webhook ของ Teams ที่ขึ้นต้นด้วย https:// ก่อน');return toast('ใส่ลิงก์ Webhook ของ Teams ก่อน');}
  if(!me.teams){setTestMsg('bad','ยังไม่ได้ใส่อีเมลของคุณในหน้า "จัดการผู้ใช้"');return toast('ใส่อีเมลของคุณในหน้า "จัดการผู้ใช้" ก่อน');}
  btn.disabled=true;setTestMsg('','กำลังส่งข้อความทดสอบไปที่ '+me.teams+' ...');toast('กำลังส่งข้อความทดสอบ...');
  try{
   const keep=DB.cfg.teamsUrl;DB.cfg.teamsUrl=u;const a=ASSETS[0];
   const ok=await Promise.resolve(teamsSend('test',{id:'TEST',m:a.id,z:a.z,dept:ZDEPT[a.z],reqNeed:'ข้อความทดสอบ ไม่ใช่งานจริง',iurg:'O',reqName:me.name,repAt:now(),techs:[]},[me.teams]));
   DB.cfg.teamsUrl=keep;
   const msg=ok?'ส่งข้อความทดสอบไปที่ '+me.teams+' แล้ว (ตรวจสอบในแชต Microsoft Teams)':'ส่งไม่สำเร็จ — ตรวจสอบลิงก์ Webhook ว่าคัดลอกครบ และโฟลว์ใน Power Automate เปิดใช้งาน (On) อยู่';
   setTestMsg(ok?'ok':'bad',msg);toast(msg);
  }catch(err){setTestMsg('bad','เกิดข้อผิดพลาด: '+(err&&err.message||err));toast('เกิดข้อผิดพลาดในการส่งข้อความทดสอบ');}
  finally{btn.disabled=false;}};
 $('#tTestClose').onclick=async()=>{const btn=$('#tTestClose'),u=$('#tUrl').value.trim(),mu=$('#mUrl').value.trim(),me=meUser()||{};
  if(!/^https:\/\/\S+$/.test(u)&&!/^https:\/\/\S+$/.test(mu)){setTestMsg('bad','กรุณาใส่ลิงก์ Webhook (Teams หรือ อีเมล) อย่างน้อย 1 ช่องก่อน');return toast('ใส่ลิงก์ Webhook (Teams หรือ อีเมล) อย่างน้อย 1 ช่องก่อน');}
  if(!me.teams){setTestMsg('bad','ยังไม่ได้ใส่อีเมลของคุณในหน้า "จัดการผู้ใช้"');return toast('ใส่อีเมลของคุณในหน้า "จัดการผู้ใช้" ก่อน');}
  btn.disabled=true;setTestMsg('','กำลังส่งการ์ดปิดงานทดสอบไปที่ '+me.teams+' ...');toast('กำลังส่งการ์ดปิดงานทดสอบ...');
  try{
   const kU=DB.cfg.teamsUrl,kM=DB.cfg.mailUrl;DB.cfg.teamsUrl=u;DB.cfg.mailUrl=mu;
   const ok=await Promise.resolve(teamsSend('testClose',sampleClosedJob(),[me.teams]));
   DB.cfg.teamsUrl=kU;DB.cfg.mailUrl=kM;
   const msg=ok?'ส่งการ์ดสรุปปิดงานไปที่ '+me.teams+' แล้ว (ตรวจสอบในแชต Teams และอีเมล Outlook)':'ส่งไม่สำเร็จ — ตรวจสอบลิงก์ Webhook และโฟลว์ใน Power Automate เปิดใช้งาน (On) อยู่';
   setTestMsg(ok?'ok':'bad',msg);toast(msg);
  }catch(err){setTestMsg('bad','เกิดข้อผิดพลาด: '+(err&&err.message||err));toast('เกิดข้อผิดพลาดในการส่งการ์ดทดสอบ');}
  finally{btn.disabled=false;}};
 $('#tPreviewClose').onclick=()=>{try{const {emailHtml}=teamsCard('close',sampleClosedJob());
  const d=document.createElement('div');d.className='dlg';
  d.innerHTML=`<div class="box"><h2 style="margin:0 0 10px">ตัวอย่างการ์ดแจ้งเตือนปิดงาน (ส่งเข้าอีเมล / Teams)</h2><div class="eprev">${emailHtml}</div><div class="actions"><button type="button" class="btn pri" data-a="1">ปิด</button></div></div>`;
  d.onclick=e=>{if(e.target===d||e.target.dataset.a!==undefined)d.remove();};
  document.body.appendChild(d);}catch(err){setTestMsg('bad','เปิดตัวอย่างไม่สำเร็จ: '+(err&&err.message||err));toast('เปิดตัวอย่างการ์ดไม่สำเร็จ');}};
 $('#tCopy').onclick=()=>{try{navigator.clipboard.writeText($('#tSchema').textContent).then(()=>toast('คัดลอก Schema แล้ว'));}catch(e){}};}
const TEAMS_SCHEMA=JSON.stringify({type:'object',properties:{event:{type:'string'},title:{type:'string'},subject:{type:'string'},text:{type:'string'},url:{type:'string'},html:{type:'string'},emailHtml:{type:'string'},recipients:{type:'string'},emails:{type:'array',items:{type:'string'}},card:{type:'object'}}},null,2);
function teamsSettings(){
 const c=DB.cfg,on=c.teamsOn||{},td=c.teamsDepts||{},sd=c.teamsSameDept||{},tt=c.teamsTech||{},R=teamsBook();
 const allDepts=[...new Set([...USER_DEPTS,...R.map(x=>x.d||'').filter(Boolean)])];
 const deptCnt=d=>R.filter(x=>(x.d||'')===(d==='__none'?'':d)).length;
 const techCnt=R.filter(x=>x.t).length;
 const deptPicker=(ev,sel,same,sameLabel,tech,techLabel)=>{
  const list=Array.isArray(sel)?sel:[];
  const opts=[...allDepts.map(d=>[d,d,deptCnt(d)]),['__none','ยังไม่ระบุแผนก',deptCnt('__none')]];
  const fixedCnt=R.filter(x=>list.includes(x.d||'__none')||(tech&&x.t)).length;
  const sumId=ev==='new'?'tSumNew':'tSumClose';
  const sumParts=[];
  if(same)sumParts.push('ผู้ใช้ในแผนกของเครื่องจักรที่แจ้ง (Ferrule / Optical / Motor)');
  if(list.length||tech)sumParts.push(`ผู้รับทุกงาน (แผนกที่เลือก${tech?' + ทีมช่าง':''}): ${fixedCnt} คน`);
  const sumTxt=sumParts.length?sumParts.join(' · '):'ยังไม่ได้เลือกผู้รับ (จะไม่ส่งแจ้งเตือนเหตุการณ์นี้)';
  return `<div class="tdept">
   <div class="tdept-lbl">แผนกที่รับแจ้งเตือนทุกงาน (ไม่จำกัดโรงงาน)</div>
   <div class="checks tdept-grid">${opts.map(([v,lbl,cnt])=>`<label class="tdept-opt"><input type="checkbox" data-td="${ev}" value="${esc(v)}" ${list.includes(v)?'checked':''}><span>${esc(lbl)}</span><em class="tdept-cnt">${cnt}</em></label>`).join('')}</div>
   <label class="tsame"><input type="checkbox" id="${ev==='new'?'tSameNew':'tSameClose'}" ${same?'checked':''}><span>${sameLabel}</span></label>
   <label class="tsame"><input type="checkbox" id="${ev==='new'?'tTechNew':'tTechClose'}" ${tech?'checked':''}><span>${techLabel} (${techCnt} คนที่มีอีเมล)</span></label>
   <p class="m tdept-sum" id="${sumId}">${sumTxt}</p>
  </div>`;
 };
 return `<div class="card mt"><h2>แจ้งเตือนผ่าน Microsoft Teams และอีเมล</h2>
 <p class="m" style="margin-top:-4px">ส่งใบแจ้งซ่อมใหม่ มอบหมายงาน และสรุปผลการปิดงาน (M5) เข้าแชต Teams / อีเมล Outlook ตามแผนกที่กำหนด (ตั้งแผนกและอีเมลของแต่ละคนในหน้า "จัดการผู้ใช้")</p>
 <div class="g2 mt">
  <label>ลิงก์ Webhook ของ Teams / Power Automate<input id="tUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://… (คัดลอกจาก Workflow ใน Teams)" value="${esc(c.teamsUrl||'')}"></label>
  <label>ลิงก์ Webhook สำหรับส่งอีเมลแยก (ไม่บังคับ)<input id="mUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="เว้นว่าง = ใช้ Workflow เดียวกันด้านซ้าย" value="${esc(c.mailUrl||'')}"></label>
 </div>
 <div class="tsec-list mt">
  <div class="tsec-box">
   <label class="tchk-hd"><input type="checkbox" id="tNew" ${on.new?'checked':''}><span class="tchk-txt"><b>1. มีใบแจ้งซ่อมใหม่</b><small>แจ้งเตือนเฉพาะแผนกที่แจ้ง (Ferrule / Optical / Motor) พร้อม Production Technology และทีมช่างทุกคน</small></span></label>
   ${deptPicker('new',td.new,sd.new!==false,'ส่งถึงผู้ใช้ในแผนกเดียวกับเครื่องจักรที่แจ้งด้วยอัตโนมัติ (Ferrule → Ferrule, Optical → Optical, Motor → Motor)',tt.new!==false,'ส่งถึงทีมช่างซ่อมบำรุงทุกคนด้วยอัตโนมัติ (ทุกแผนกเครื่องจักร)')}
  </div>
  <div class="tsec-box">
   <label class="tchk-hd"><input type="checkbox" id="tAsg" ${on.assign?'checked':''}><span class="tchk-txt"><b>2. หัวหน้ามอบหมายงาน</b><small>ส่งตรงถึงช่างที่ถูกมอบหมายงานในใบแจ้งซ่อมนั้น</small></span></label>
  </div>
  <div class="tsec-box">
   <label class="tchk-hd"><input type="checkbox" id="tClose" ${on.close!==false?'checked':''}><span class="tchk-txt"><b>3. ช่างซ่อมเสร็จและปิดงานแล้ว (M5)</b><small>ส่งอีเมลและแชตสรุปปิดงาน (ใบงาน, M2 และ M5) เฉพาะแผนกที่แจ้งซ่อมเข้ามา</small></span></label>
   ${deptPicker('close',td.close,sd.close!==false,'ส่งถึงผู้ใช้ในแผนกเดียวกับเครื่องจักรที่ปิดงานด้วยอัตโนมัติ (Ferrule → Ferrule, Optical → Optical, Motor → Motor)',!!tt.close,'ส่งสำเนาถึงทีมช่างซ่อมบำรุงทุกคนด้วย')}
  </div>
 </div>
 <div class="trec-bar mt"><b>รายชื่อที่มีอีเมลในระบบ (${R.length} คน):</b> <span>${R.length?R.map(x=>esc(x.n)+(x.d?` [${esc(x.d.replace(/\s*Production$/i,''))}]`:'')).join(', '):'ยังไม่มีใครใส่อีเมลในหน้าจัดการผู้ใช้'}</span></div>
 <div class="actions tact">
  <button type="button" class="btn" id="tTest">${ico('bell')}ส่งข้อความทดสอบแจ้งซ่อมถึงฉัน</button>
  <button type="button" class="btn" id="tTestClose">${ico('check')}ส่งการ์ดปิดงานทดสอบถึงฉัน</button>
  <button type="button" class="btn" id="tPreviewClose">ดูตัวอย่างการ์ดปิดงาน</button>
 </div>
 <div id="tTestMsg" class="ttest-msg" role="status" aria-live="polite" hidden></div>
 <details class="tguide mt"><summary>วิธีตั้งค่า Power Automate ส่งเข้า Teams และ/หรือ อีเมล Outlook (ทำครั้งเดียว)</summary><ol>
  <li>ใน Teams / Power Automate สร้างโฟลว์ด้วยทริกเกอร์ <b>When a Teams webhook request is received</b> (หรือ <b>When a HTTP request is received</b>) ตั้ง "Who can trigger" เป็น <b>Anyone</b></li>
  <li>เพิ่มขั้น <b>Parse JSON</b> ช่อง Content ใส่ <code>triggerBody()</code> ช่อง Schema วางข้อความด้านล่าง</li>
  <li>เพิ่มขั้น <b>Apply to each</b> เลือกค่า <code>emails</code> จาก Parse JSON</li>
  <li><b>ถ้าต้องการส่งเข้าแชต Teams:</b> ข้างใน Apply to each เพิ่ม <b>Post message in a chat or channel</b> (Post as = Flow bot, Post in = Chat with Flow bot, Recipient = <code>item()</code>, Message = <code>triggerBody()?['html']</code>)</li>
  <li><b>ถ้าต้องการส่งเข้าอีเมล Outlook (เช่นตอนปิดงาน):</b> เพิ่ม <b>Condition</b> ตรวจ <code>triggerBody()?['event']</code> เท่ากับ <code>close</code> (หรือส่งทุกเหตุการณ์) แล้วใส่ <b>Send an email (V2)</b>: To = <code>item()</code>, Subject = <code>triggerBody()?['subject']</code>, Body = <code>triggerBody()?['emailHtml']</code> (หรือสร้างแยกอีก Flow แล้วนำลิงก์มาวางในช่อง "ลิงก์ Webhook สำหรับส่งอีเมลแยก")</li>
  <li>กดบันทึก คัดลอก HTTP URL มาวางด้านบน กด "บันทึกการตั้งค่า" แล้วลองกด "ส่งการ์ดปิดงานทดสอบถึงฉัน"</li></ol>
  <div class="row between"><b style="font-size:13px">Schema สำหรับ Parse JSON</b><button type="button" class="btn sm" id="tCopy">คัดลอก</button></div><pre id="tSchema">${esc(TEAMS_SCHEMA)}</pre></details></div>`;}

/* ================= start ================= */
load();
const hashView=()=>{let h=(location.hash||'').slice(1);try{h=decodeURIComponent(h);}catch(e){}if(h.startsWith('m=')){scanM=findM(h.slice(2))||h.slice(2);return 'scan';}if(h.startsWith('j=')){openAfter=h.slice(2);if(!ME){afterLogin='home';showLogin=true;}return 'home';}return VIEWS[h]?h:'';};
const startView=hashView();if(startView&&canView(startView))curView=startView;else if(!startView&&location.hash)try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
window.addEventListener('hashchange',()=>{const v=hashView();if(openAfter){if(ME&&dataReady){if(v&&v!==curView)go(v);else{const id=openAfter;openAfter='';if(location.hash.startsWith('#j='))try{history.replaceState(null,'','#'+curView);}catch(e){}openJob(id);}}else if(ME){if(v&&v!==curView)go(v);}else{afterLogin=v||'home';showLogin=true;renderShell();}return;}if(v&&(v!==curView||v==='scan'))go(v);});
renderShell();
FB.db.collection('config').doc('app').onSnapshot(d=>{const raw=d.exists?d.data():{};DB.cfg=cfgOf(raw);lastCfg=raw.teamsRouteV===2?canon(DB.cfg):'';onRemote();},fbErr);
/* เปิดหน้าเว็บใหม่: ถ้ายังล็อกอินค้างอยู่ ตรวจบัญชีแล้วเข้าระบบให้ */
FB.auth.onAuthStateChanged(async user=>{if(loggingIn)return;
 if(!user){if(ME){ME=null;stopData();DB.users=[];renderShell();}FB.ready();return;}
 if(ME)return;const code=FB.codeOf(user);
 try{const [ud,ld,cd]=await Promise.all([FB.db.collection('users').doc(code).get(),FB.db.collection('logins').doc(code).get(),FB.db.collection('config').doc('app').get()]);const u=ud.exists&&ud.data(),L=ld.exists&&ld.data();
  if(cd.exists){DB.cfg=cfgOf(cd.data());lastCfg=canon(DB.cfg);}
  if(!u||!u.active||u.uid!==user.uid||(L&&L.locked)){await FB.auth.signOut();return;}
  if(u.mustChange&&DB.cfg.forceChange!==false){lgCode=code;LG={...(L||{}),name:u.name,email:u.email,user:u};lgStage='new';lgPin='';lgMsg='';showLogin=true;if(startView&&startView!=='new')afterLogin=startView;renderShell();FB.ready();return;}
  DB.users=[u];showLogin=false;lgStage='code';lgPin='';lgMsg='';LG=null;startSession(code);startData();curView=startView&&canView(startView)?startView:'home';renderShell();}
 catch(e){FB.ready();fbErr(e);}});
/* left menu: hide or show, remembered on this device */
function setNav(hide){document.documentElement.classList.toggle('nav-off',hide);const b=document.getElementById('navTg');if(b){b.innerHTML=ico('panel');const t=hide?'แสดงเมนูด้านซ้าย':'ซ่อนเมนูด้านซ้าย';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',String(!hide));}try{localStorage.setItem('md-nav',hide?'off':'on');}catch(e){}if(typeof reqFitZoom==='function')reqFitZoom();}
(function(){let v=null;try{v=localStorage.getItem('md-nav');}catch(e){}setNav(v==='off');const b=document.getElementById('navTg');if(b)b.onclick=()=>setNav(!document.documentElement.classList.contains('nav-off'));})();
function setTheme(d){document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';const b=document.getElementById('thm');if(b){b.innerHTML=ico(d?'sun':'moon');b.title=d?'เปลี่ยนเป็นโหมดกลางวัน':'เปลี่ยนเป็นโหมดกลางคืน';}try{localStorage.setItem('pt-theme',d?'dark':'light');}catch(e){}}
(function(){let t=null;try{t=localStorage.getItem('pt-theme');}catch(e){}setTheme(t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches));const b=document.getElementById('thm');if(b)b.onclick=()=>setTheme(!document.documentElement.classList.contains('dark'));})();

/* phones: wide tables become one card per row, each cell labelled with its column header, so nothing scrolls sideways */
function cardify(root){root.querySelectorAll('table:not(.jtab):not(.cs-tbl):not(.cardt)').forEach(t=>{const hr=t.tHead&&t.tHead.rows[t.tHead.rows.length-1];if(!hr)return;
 const H=[];[...hr.cells].forEach(c=>{for(let i=0;i<(c.colSpan||1);i++)H.push(c.textContent.trim());});
 t.classList.add('cardt');[...t.tBodies].forEach(b=>[...b.rows].forEach(r=>{let k=0;[...r.cells].forEach(c=>{c.dataset.l=H[k]||'';if(!c.textContent.trim()&&!c.querySelector('input,select,button,textarea'))c.classList.add('blank');k+=c.colSpan||1;});if([...r.cells].slice(1).every(c=>c.classList.contains('blank')))r.classList.add('blankrow');}));});}
{let q=0;const run=()=>{q=0;cardify(document);};new MutationObserver(()=>{if(!q)q=requestAnimationFrame(run);}).observe(document.body,{childList:true,subtree:true});}

/* ================= Microsoft Teams & Email notifications =================
   The app posts to a Teams/Power Automate "Workflows" webhook URL (and optional mailUrl set in Settings);
   the workflow sends the Teams chat message and/or Outlook email to each recipient. */
function teamsBook(){return DB.users.filter(u=>u.active!==false&&/\S+@\S+\.\S+/.test(u.teams||'')).map(u=>({n:tName(u),e:u.teams.trim(),d:u.dept||'',t:isGlobalTech(u)}));}
function teamsRecipients(ev,j){
 const c=DB.cfg,book=DB.users.length?teamsBook():(c.teamsTo||[]);
 if(ev==='assign')return book.filter(x=>(j.techs||[]).includes(x.n)).map(x=>x.e);
 const sel=(c.teamsDepts&&Array.isArray(c.teamsDepts[ev]))?c.teamsDepts[ev]:[];
 const same=!!(c.teamsSameDept&&c.teamsSameDept[ev]);
 const tech=!!(c.teamsTech&&c.teamsTech[ev]);
 const jDept=normDept(j&&(j.dept||ZDEPT[j.z])||'');
 if(!sel.length&&!same&&!tech)return [];
 return [...new Set(book.filter(x=>{
  const ud=x.d||'',und=normDept(ud);
  if(sel.includes(ud||'__none'))return true;
  if(tech&&x.t)return true;
  if(same&&jDept&&und&&und===jDept)return true;
  return false;
 }).map(x=>x.e))];
}
function closeJobDetails(j){
 const a=AMAP[j.m]||{},dept=deptName(j.dept||ZDEPT[j.z])||'–',urg=(IURG[j.iurg]||[])[1]||'–';
 const cat=j.cat?CSHORT[catOf(j)]+(isDown(j)?' (Breakdown)':''):'–';
 const m2=j.done&&j.done.M2,m5=j.done&&j.done.M5;
 const syms=(j.syms||[]).map(s=>SYM[s]||s).join(', ');
 const infoRows=[
  ['เลขที่ใบแจ้งซ่อม',j.id],
  ['สถานะ','ปิดงานแล้ว (สำเร็จ)'],
  ['เครื่องจักร',`${j.m} ${a.name||''}`.trim()+(ZONES[j.z]?' · '+ZONES[j.z]:'')],
  ['รุ่นเครื่อง',a.model||'–'],
  ['หมวดงาน / ความเร่งด่วน',`${cat} · ${urg}`],
  ['ผู้แจ้ง / แผนก',`${j.reqName||'–'} (${dept})`],
  ['วันเวลาที่แจ้ง',enDT(j.repAt)],
  ['ทีมช่าง',j.techs&&j.techs.length?j.techs.join(', '):'–'],
  ['ใบตรวจ TPM',a.tpm||'ไม่มี'],
  ['สภาพและอาการที่แจ้ง',j.reqNeed||'–']
 ];
 const m2Rows=m2?[
  ['เวลา',enDT(m2.t)],
  ['ผู้บันทึก',m2.by||'–'],
  ['ประเภทงาน',cat],
  ['ความเร่งด่วน',urg],
  ...(syms?[['อาการที่พบ',syms]]:[]),
  ['รายละเอียดอาการ',j.need||'–'],
  ['ผลการตรวจสอบ',j.route==='buy'?'ต้องซื้ออะไหล่ / ส่งใบเสนอราคา':'แก้ไขได้ทันที'],
  ...(m2.note?[['บันทึกการตรวจสอบ',m2.note]]:[])
 ]:[];
 const tp=j.tpmChk;
 const tpmPlain=!tp?[]:tp.rel==='no'?[['TPM','ไม่เกี่ยวข้องกับ TPM']]:tp.rel==='unsure'?[['TPM','ไม่แน่ใจ – รอหัวหน้าทบทวน']]:
  tp.rel==='item'?[['TPM','เกี่ยวข้อง – มีจุดตรวจอยู่แล้ว'],['จุดตรวจ',`${tp.part} – ${tp.chk}`],['รอบตรวจเดิม',`${whoT(tp.who)} ทุก ${tp.cur} วัน`],...(tp.review?[['ข้อเสนอ','ควรทบทวนรอบตรวจ']]:[])]:
  [['TPM','เกี่ยวข้อง – เสนอเพิ่มจุดตรวจใหม่'],['จุดตรวจใหม่',tp.part],['รอบตรวจ',`${whoT(tp.who)} ทุก ${tp.freq} วัน`]];
 const m5Rows=m5?[
  ['เวลา',enDT(m5.t)],
  ['ผู้บันทึก',m5.by||'–'],
  ['สาเหตุที่พบ',j.rcause||'–'],
  ['วิธีแก้ไข',j.fix||'–'],
  ...tpmPlain
 ]:[];
 const ts=jobTimes(j),figs=Array.isArray(ts)?ts:(ts&&ts.figs)||[];
 const strip=s=>String(s||'').replace(/<[^>]+>/g,'').trim();
 const timeCards=figs.map(f=>({l:f.l,v:strip(f.v)||'–',sub:strip(f.sub)||''}));
 const timeRows=timeCards.map(f=>[f.l,f.v+(f.sub?' ('+f.sub+')':'')]);
 return {a,dept,urg,cat,infoRows,m2Rows,m5Rows,timeRows,timeCards};
}
const EMAIL_DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const EMAIL_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function emailDateLong(s){
 if(!validT(s))return '–';
 const d=new Date(s);
 let h=d.getHours(),ampm=h>=12?'PM':'AM';h=h%12||12;
 return `${EMAIL_DAYS[d.getDay()]}, ${EMAIL_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} ${h}:${pad(d.getMinutes())} ${ampm}`;
}
function emailDateShort(s){
 if(!validT(s))return '–';
 const d=new Date(s);
 return `${pad(d.getDate())}-${EN_M[d.getMonth()]}-${d.getFullYear()}`;
}
function emailDateTime(s){
 if(!validT(s))return '–';
 const d=new Date(s);
 return `${pad(d.getDate())}-${EN_M[d.getMonth()]}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function emailReqMail(name){
 if(!name||!DB||!Array.isArray(DB.users))return '';
 const q=String(name).trim().toLowerCase();
 const u=DB.users.find(x=>x&&x.teams&&(String(x.name||'').trim().toLowerCase()===q||tName(x).toLowerCase()===q));
 return u?u.teams.trim():'';
}
function orbrayEmailShell({docTitle,subtitle,reqName,reqEmail,createdAt,sections,link,linkLabel}){
 const kv=(lbl,val)=>`<div style="font-size:13.5px;line-height:1.72;color:#201f1e;margin:0"><strong style="font-style:italic;color:#111111;font-weight:700">${esc(lbl)} :</strong> ${esc(val)}</div>`;
 const sigRow=r=>`<div style="font-size:13.5px;line-height:1.72;color:#201f1e;margin:0"><strong style="font-style:italic;color:#111111;font-weight:700">${esc(r.role)} :</strong> ${esc(r.name)}${r.date?` <strong style="font-style:italic;color:#111111;font-weight:700">Date :</strong> ${esc(r.date)}`:''}${r.note?` <span style="color:#605e5c;font-size:12.5px">(${esc(r.note)})</span>`:''}</div>`;
 const renderSec=sec=>{
  const lines=(sec||[]).filter(Boolean);if(!lines.length)return '';
  return lines.map(item=>item.role?sigRow(item):kv(item[0],item[1])).join('');
 };
 const bodySecs=(sections||[]).map(renderSec).filter(Boolean).join('<div style="height:1px;background:#d2d2d2;margin:16px 0;font-size:0;line-height:0">&nbsp;</div>');
 const reqHtml=reqName?`<div style="font-size:13.5px;line-height:1.62;color:#201f1e;margin:0 0 2px">Requested by <strong style="color:#111111;font-weight:700">${esc(reqName)}</strong>${reqEmail?` &lt;<a href="mailto:${esc(reqEmail)}" style="color:#0000ee;text-decoration:underline">${esc(reqEmail)}</a>&gt;`:''}</div>`:'';
 const dtHtml=createdAt?`<div style="font-size:13.5px;line-height:1.62;margin:0 0 8px"><span style="color:#767676;display:inline-block;margin-right:10px">Date Created</span><span style="color:#201f1e">${esc(emailDateLong(createdAt))}</span></div>`:'';
 return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f5f6f8;border-collapse:collapse;font-family:'Segoe UI','IBM Plex Sans Thai',Tahoma,Arial,sans-serif;color:#201f1e">
 <tr><td align="center" style="padding:10px 8px;border:0">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border:1px solid #e6e6e6;border-collapse:collapse">
   <tr>
    <td align="center" style="padding:14px 28px 12px;background:#ffffff;border:0;border-bottom:1px solid #ececec;text-align:center">
     <div style="font-family:Georgia,'Times New Roman',Times,serif;font-size:28px;line-height:1;color:#15366f;letter-spacing:.2px">Orbray</div>
     <div style="font-size:9px;color:#1d3b6e;margin-top:2px;letter-spacing:.15px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.2">(Thailand) Co., Ltd.</div>
    </td>
   </tr>
   <tr>
    <td align="left" style="padding:24px 28px 22px;background:#ffffff;border:0;text-align:left">
     <div style="text-align:center;font-size:21px;font-weight:700;color:#323130;line-height:1.35;margin:0 0 22px;letter-spacing:-.2px">${esc(docTitle)}</div>
     <div style="font-size:18px;font-weight:400;color:#0078d4;line-height:1.35;margin:0 0 8px">${esc(subtitle||'Machine Maintenance | Production Technology')}</div>
     ${reqHtml}
     ${dtHtml}
     ${bodySecs}
     <div style="border-top:1px solid #ececec;margin-top:18px;padding-top:12px;font-size:12.5px;color:#605e5c;line-height:1.5">
      <a href="${esc(link)}" style="color:#0078d4;text-decoration:underline;font-weight:600">${esc(linkLabel||'Open Job Request')} &rarr;</a>
      <span style="color:#c8c6c4;margin:0 8px">|</span>
      <span>Orbray (Thailand) Co., Ltd. · Production Technology (Machine)</span>
     </div>
    </td>
   </tr>
  </table>
 </td></tr>
</table>`;
}
function closeEmailHtml(j,det,link){
 const m1=j.done&&j.done.M1&&validT(j.done.M1.t)?j.done.M1:null;
 const m2=j.done&&j.done.M2&&validT(j.done.M2.t)?j.done.M2:null;
 const arr=j.arrive&&validT(j.arrive.t)?j.arrive:null;
 const m5=j.done&&j.done.M5&&validT(j.done.M5.t)?j.done.M5:null;
 const shortDept=(ZSHORT[j.z]||det.dept||'').replace(/\s*Production$/i,'').trim().toUpperCase();
 const docTitle=`${j.id} Machine Repair ${j.m}${shortDept?' '+shortDept:''} : Completed`;
 const mcLabel=`${j.m}${det.a.name?' — '+det.a.name:''}`;
 const deptLabel=(det.dept&&det.dept!=='–'?det.dept:ZONES[j.z]||'–').toUpperCase();
 const syms=(j.syms||[]).map(s=>SYM[s]||s).join(', ');
 const routeTxt=j.route==='buy'?'ต้องซื้ออะไหล่ / ส่งใบเสนอราคา':'แก้ไขได้ทันที';
 const inspParts=[syms,j.need&&j.need!==j.reqNeed?j.need:''].filter(Boolean);
 const inspTxt=m2?(inspParts.length?`${inspParts.join(' — ')} (${routeTxt})`:routeTxt):'';
 const tp=j.tpmChk;
 const tpmTxt=!tp?'':tp.rel==='no'?'ไม่เกี่ยวข้องกับ TPM':tp.rel==='unsure'?'ไม่แน่ใจ – รอหัวหน้าทบทวน':
  tp.rel==='item'?`เกี่ยวข้อง – มีจุดตรวจอยู่แล้ว (${tp.part} – ${tp.chk}, ${whoT(tp.who)} ทุก ${tp.cur} วัน${tp.review?', ควรทบทวนรอบตรวจ':''})`:
  `เกี่ยวข้อง – เสนอเพิ่มจุดตรวจใหม่ (${tp.part}, ${whoT(tp.who)} ทุก ${tp.freq} วัน)`;
 const wait1=det.timeCards&&det.timeCards[0]&&det.timeCards[0].v!=='–'?`รอช่างรับงาน ${det.timeCards[0].v}`:'';
 const wait2=det.timeCards&&det.timeCards[1]&&det.timeCards[1].v!=='–'?`รอเริ่มซ่อม ${det.timeCards[1].v}`:'';
 const repT=det.timeCards&&det.timeCards[2]&&det.timeCards[2].v!=='–'?`เวลาซ่อม ${det.timeCards[2].v}`:'';
 const sec1=[
  ['ID',j.id],
  ['Dept',deptLabel],
  ['Machine',mcLabel],
  det.a.model?['Model',det.a.model]:null,
  ['Category',`${det.cat} · ${det.urg}`],
  ['IssueDate',emailDateShort(j.repAt)],
  m5?['CompleteDate',emailDateShort(m5.t)]:null
 ];
 const sec2=[
  ['Symptom',j.reqNeed||'–'],
  inspTxt?['Inspection (M2)',inspTxt]:null,
  m2&&m2.note?['M2 Note',m2.note]:null,
  ['Root Cause',j.rcause||'–'],
  ['Action',j.fix||'–'],
  tpmTxt?['TPM Review',tpmTxt]:null
 ];
 const startRec=arr||m2;
 const sec3=[
  ['Technician',j.techs&&j.techs.length?j.techs.join(', '):'–'],
  {role:'Requester',name:j.reqName||'–',date:emailDateTime(j.repAt)},
  m1?{role:'Accepted (M1)',name:m1.by||'–',date:emailDateTime(m1.t),note:wait1}:null,
  startRec?{role:'Started Repair (M2)',name:startRec.by||'–',date:emailDateTime(startRec.t),note:wait2}:null,
  m5?{role:'Completed (M5)',name:m5.by||'–',date:emailDateTime(m5.t),note:repT}:null
 ];
 return orbrayEmailShell({
  docTitle,
  subtitle:'Machine Maintenance | Production Technology',
  reqName:j.reqName||'–',
  reqEmail:emailReqMail(j.reqName),
  createdAt:j.repAt,
  sections:[sec1,sec2,sec3],
  link,
  linkLabel:`Open Job Request ${j.id}`
 });
}
function eventEmailHtml(ev,j,link){
 const a=AMAP[j.m]||{},dept=deptName(j.dept||ZDEPT[j.z])||'–',urg=(IURG[j.iurg]||[])[1]||'–';
 const cat=j.cat?CSHORT[catOf(j)]+(isDown(j)?' (Breakdown)':''):'–';
 const shortDept=(ZSHORT[j.z]||dept||'').replace(/\s*Production$/i,'').trim().toUpperCase();
 const st=ev==='assign'?'Assigned':ev==='test'?'Test Notification':'New Request';
 const docTitle=`${j.id} Machine Repair ${j.m}${shortDept?' '+shortDept:''} : ${st}`;
 const sec1=[
  ['ID',j.id],
  ['Dept',dept.toUpperCase()],
  ['Machine',`${j.m}${a.name?' — '+a.name:''}`],
  a.model?['Model',a.model]:null,
  ['Category',`${cat} · ${urg}`],
  ['IssueDate',emailDateShort(j.repAt)]
 ];
 const sec2=[
  ['Symptom',j.reqNeed||'–'],
  j.techs&&j.techs.length?['Technician',j.techs.join(', ')]:null
 ];
 const sec3=[
  {role:'Requester',name:j.reqName||'–',date:emailDateTime(j.repAt)}
 ];
 return orbrayEmailShell({
  docTitle,
  subtitle:'Machine Maintenance | Production Technology',
  reqName:j.reqName||'–',
  reqEmail:emailReqMail(j.reqName),
  createdAt:j.repAt,
  sections:[sec1,sec2,sec3],
  link,
  linkLabel:`Open Job Request ${j.id}`
 });
}
function teamsCard(ev,j){const a=AMAP[j.m]||{},link=location.origin+location.pathname+'#j='+encodeURIComponent(j.id);
 if(ev==='close'||ev==='testClose'){
  const det=closeJobDetails(j);
  const title=`${ev==='testClose'?'[ทดสอบ] ':''}ปิดงานซ่อมสำเร็จ ${j.id} · ${j.m}${a.name?' '+a.name:''}`;
  const facts=[...det.infoRows,...det.m2Rows.map(([k,v])=>['M2 '+k,v]),...det.m5Rows.map(([k,v])=>['M5 '+k,v])];
  const card={type:'AdaptiveCard',$schema:'http://adaptivecards.io/schemas/adaptive-card.json',version:'1.4',
   body:[
    {type:'TextBlock',text:title,weight:'Bolder',size:'Medium',wrap:true,color:'Good'},
    {type:'FactSet',facts:det.infoRows.map(([t,v])=>({title:t,value:String(v)}))},
    ...(det.m2Rows.length?[{type:'TextBlock',text:'M2 ตรวจสอบหาสาเหตุ',weight:'Bolder',spacing:'Medium',separator:true},{type:'FactSet',facts:det.m2Rows.map(([t,v])=>({title:t,value:String(v)}))}]:[]),
    ...(det.m5Rows.length?[{type:'TextBlock',text:'M5 ซ่อมและปิดงาน',weight:'Bolder',spacing:'Medium',separator:true},{type:'FactSet',facts:det.m5Rows.map(([t,v])=>({title:t,value:String(v)}))}]:[])
   ],
   actions:[{type:'Action.OpenUrl',title:`เปิดใบแจ้งซ่อม ${j.id}`,url:link}]};
  const ul=rows=>rows.map(([k,v])=>`${esc(k)}: <b>${esc(v)}</b>`).join('<br>');
  const html=`<b>${esc(title)}</b><br>`+
   `${ul(det.infoRows.slice(2))}`+
   (det.m2Rows.length?`<br><br><b>M2 ตรวจสอบหาสาเหตุ</b><br>${ul(det.m2Rows)}`:'')+
   (det.m5Rows.length?`<br><br><b>M5 ซ่อมและปิดงาน</b><br>${ul(det.m5Rows)}`:'')+
   `<br><br><a href="${esc(link)}">เปิดดูใบแจ้งซ่อม ${esc(j.id)}</a>`;
  const emailHtml=closeEmailHtml(j,det,link);
  const text=[title,'','[ข้อมูลใบแจ้งซ่อม]',...det.infoRows.map(([k,v])=>`${k}: ${v}`),
   ...(det.m2Rows.length?['','[M2 ตรวจสอบหาสาเหตุ]',...det.m2Rows.map(([k,v])=>`${k}: ${v}`)]:[]),
   ...(det.m5Rows.length?['','[M5 ซ่อมและปิดงาน]',...det.m5Rows.map(([k,v])=>`${k}: ${v}`)]:[]),
   '',link].join('\n');
  return {title,link,facts,card,html,emailHtml,text};
 }
 const title=ev==='assign'?`มอบหมายงาน ${j.id} ให้คุณ`:ev==='test'?'ทดสอบการแจ้งเตือนจาก Machine':`แจ้งซ่อมใหม่ ${j.id}`,
  facts=[['เครื่อง',`${j.m} ${a.name||''}`.trim()],['แผนก',j.dept||ZDEPT[j.z]||'–'],['อาการ',j.reqNeed||'–'],['ความเร่งด่วน',(IURG[j.iurg]||[])[1]||'–'],['ผู้แจ้ง',j.reqName||'–'],['เวลาแจ้ง',enDT(j.repAt)]];
 const card={type:'AdaptiveCard',$schema:'http://adaptivecards.io/schemas/adaptive-card.json',version:'1.4',
  body:[{type:'TextBlock',text:title,weight:'Bolder',size:'Medium',wrap:true,color:j.iurg==='S'?'Attention':'Default'},{type:'FactSet',facts:facts.map(([t,v])=>({title:t,value:String(v)}))}],
  actions:[{type:'Action.OpenUrl',title:'เปิดใบแจ้งซ่อม',url:link}]};
 // chat message: Teams builds the phone notification preview from the first lines, so they carry the event + machine.
 // One short "label: value" per line so nothing wraps mid-sentence on a phone screen.
 const soft=t=>String(t||'').replace(/\b[A-Z]{4,}\b/g,w=>w[0]+w.slice(1).toLowerCase());
 const head=ev==='assign'?'มอบหมายงานให้คุณ':ev==='test'?'ทดสอบการแจ้งเตือน':(j.iurg==='S'?'แจ้งซ่อมด่วน':'แจ้งซ่อมใหม่');
 const catTxt=j.cat?CSHORT[catOf(j)]+(isDown(j)?' (เครื่องหยุด)':''):'';
 const urgTxt=(IURG[j.iurg]||[])[1]||'';
 const line=(k,v)=>v?`${k}: <b>${esc(v)}</b><br>`:'';
 const html=`<b>${head} · ${esc(j.m)}</b><br>`+
  (a.name?`${esc(soft(a.name))}<br>`:'')+
  `<br>`+
  line('อาการ',j.reqNeed||'–')+
  line('แผนก',deptName(j.dept||ZDEPT[j.z])||ZSHORT[j.z]||'–')+
  line('ประเภทงาน',catTxt)+
  line('ความเร่งด่วน',urgTxt)+
  line('ผู้แจ้ง',j.reqName||'–')+
  line('เวลาแจ้ง',enDT(j.repAt))+
  line('เลขที่',j.id)+
  `<br><a href="${esc(link)}">เปิดใบแจ้งซ่อม ${esc(j.id)} →</a>`;
 return {title,link,facts,card,html,emailHtml:eventEmailHtml(ev,j,link),text:facts.map(([t,v])=>t+': '+v).join('\n')};}
function teamsSend(ev,j,to){const c=DB.cfg,url=(c.teamsUrl||'').trim(),mUrl=(c.mailUrl||'').trim();
 const isTest=ev==='test'||ev==='testClose',isClose=ev==='close'||ev==='testClose';
 if(!isTest&&!(c.teamsOn||{})[ev])return false;
 const emails=[...new Set((to||[]).filter(Boolean))];if(!emails.length)return false;
 const {title,link,facts,card,html,emailHtml,text}=teamsCard(ev,j);
 const body={event:ev==='testClose'?'close':ev,title,subject:title,html,emailHtml,text,url:link,recipients:emails.join(';'),emails,
  job:{id:j.id,machine:j.m,dept:j.dept||ZDEPT[j.z]||'',symptom:j.reqNeed||'',urgency:(IURG[j.iurg]||[])[1]||'',reporter:j.reqName||'',reportedAt:j.repAt,techs:j.techs||[],
   rcause:j.rcause||'',fix:j.fix||'',closedAt:j.done&&j.done.M5?j.done.M5.t:''},
  card,type:'message',attachments:[{contentType:'application/vnd.microsoft.card.adaptive',contentUrl:null,content:card}]};
 const targets=[];
 if(/^https:\/\//.test(url))targets.push(url);
 if(isClose&&/^https:\/\//.test(mUrl)&&mUrl!==url)targets.push(mUrl);
 if(!targets.length)return false;
 const payload=JSON.stringify(body);
 try{return Promise.all(targets.map(u=>fetch(u,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:payload}).then(r=>r.ok,()=>false))).then(rs=>rs.some(Boolean));}catch(e){return false;}}
