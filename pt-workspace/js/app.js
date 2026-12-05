/* Production Technology (Design) – Production Job Request & Workflow Application
   Shares Firebase Auth, users, logins, config/app, and /photos with Machine (machine-dashboard).
   Stores live Design jobs in Firestore store/ds__jobs__* with atomic server counters (FR-J26-001, etc.). */

/* ================= Date & String Helpers ================= */
const TODAY = new Date(); TODAY.setHours(0,0,0,0);
const pad = n => String(n).padStart(2,'0');
const pad3 = n => String(n).padStart(3,'0');
const iso = x => x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());
const parseD = s => { const [y,m,d] = String(s||'').slice(0,10).split('-').map(Number); return new Date(y||2026,(m||1)-1,d||1); };
const dOff = n => { const x = new Date(TODAY); x.setDate(x.getDate()+n); return iso(x); };
const addDays = (s,n) => { const x = parseD(s); x.setDate(x.getDate()+n); return iso(x); };
const diff = (a,b) => Math.round((parseD(a)-parseD(b))/86400000);
const TODAY_S = iso(TODAY);
const locDT = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const nowL = (addMin=0) => { const x = new Date(); if(addMin) x.setMinutes(x.getMinutes()+addMin); return locDT(x); };
const hrs = (a,b) => (new Date(b)-new Date(a))/3600000;
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TH_MF = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const MON_EN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const thDate = s => { if(!s) return '–'; const x = parseD(s); return isNaN(x)?'–':`${x.getDate()} ${TH_M[x.getMonth()]} ${String(x.getFullYear()+543).slice(2)}`; };
const thDT = s => { if(!s) return '–'; const t = String(s); return t.length>10 ? `${thDate(t.slice(0,10))} ${t.slice(11,16)}` : thDate(t); };
const enDT = s => { if(!s) return '–'; const t = String(s); if(t.length<10) return '–'; const y=t.slice(0,4),m=+t.slice(5,7)-1,dd=+t.slice(8,10); return `${dd} ${MON_EN[m]||''} ${y}${t.length>10?' ('+t.slice(11,16)+')':''}`; };
const durTxt = h => { if(!Number.isFinite(h)||h<0) return '–'; const m=Math.round(h*60); if(m<60) return m+' นาที'; if(m<2880) return Math.floor(m/60)+' ชม. '+pad(m%60)+' นาที'; return Math.floor(m/1440)+' วัน '+Math.floor((m%1440)/60)+' ชม.'; };
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = s => document.querySelector(s);
const $id = id => document.getElementById(id);
const opt = (arr,sel) => arr.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(l)}</option>`).join('');

/* ================= Design Workflow Constants ================= */
const TEAMS = {1:'Design Team', 2:'Tooling Team', 4:'Supplier'};
const STEPS = {
 '01':{n:'Requirement Analysis – วิเคราะห์ความต้องการและเลือกวิธีดำเนินการ',m:[1,2],s:[],ph:4,inc:'ทำความเข้าใจคำขอ ประเมินความเร่งด่วน กำหนดผู้รับผิดชอบ และเลือก In-house / Outsource / All'},
 '02':{n:'Concept Design – ออกแบบแนวคิด',m:[1],s:[2],ph:0,inc:'2.2.0 รวบรวมและศึกษารายละเอียด, 2.2.1 สังเคราะห์ความคิด, 2.2.2 ออกแบบเบื้องต้นและปรับปรุง'},
 '03':{n:'Design Approval – ผู้แจ้งประเมินความเสี่ยงและอนุมัติแบบ',m:[1],s:[2],ph:0,inc:'2.2.4 User ประเมินความเสี่ยง'},
 '04':{n:'Detailed Drawing – จัดทำแบบรายละเอียด',m:[1],s:[2],ph:0,inc:'2.2.3 เพิ่มรายละเอียดและสร้างแบบภาพ (Drawing, Parts List)'},
 '05':{n:'Quotation Request – ขอใบเสนอราคาและส่งให้ผู้แจ้ง',m:[1],s:[],ph:2,inc:'2.3.0–2.3.2 สั่งผลิตภายนอก ขอใบเสนอราคาจากจัดซื้อ จัดส่งใบเสนอราคา'},
 '06':{n:'Quotation Approval – ผู้แจ้งพิจารณาราคา',m:[1],s:[],ph:2,inc:'2.3.3 User พิจารณาราคา'},
 '07':{n:'Supplier Processing – สั่งซื้อและรับสินค้าจากผู้ขาย',m:[1,4],s:[],ph:2,inc:'2.3.4 ขอรหัสสั่งซื้อ, 2.3.5 ออกเอกสารขอซื้อ, 2.3.6 Supplier ดำเนินการ, 2.3.7 ส่งมอบ / เบิกของ'},
 '08':{n:'In-house Fabrication – ขึ้นรูปชิ้นงานภายในแผนก',m:[],s:[],flex:true,ph:1,inc:'2.1.0–2.1.4 สั่งผลิตภายใน จัดลำดับ เตรียมวัสดุ ขึ้นรูปชิ้นงาน'},
 '09':{n:'Verification – สร้างต้นแบบและทดสอบ',m:[1,2],s:[],ph:3,inc:'3 สร้างต้นแบบ, 4 ทดสอบการใช้งาน'},
 '10':{n:'Finished – ส่งมอบผลิตภัณฑ์และปิดงาน',m:[1,2],s:[],ph:3,inc:'5 ส่งผลิตภัณฑ์ให้ผู้ใช้งาน, 6 สิ้นสุดการดำเนินการ'}
};
const PHASES = ['ออกแบบ','ผลิตภายใน','ผลิตภายนอก','ตรวจสอบ / ส่งมอบ','วิเคราะห์ความต้องการ'];
const ROUTES = {
 DI:{n:'ออกแบบ แล้วผลิตภายใน',s:['01','02','03','04','08','09','10']},
 DE:{n:'ออกแบบ แล้วสั่งผลิตภายนอก',s:['01','02','03','04','05','06','07','09','10']},
 DX:{n:'ออกแบบ แล้วผลิตแบบผสม (ภายใน + ภายนอก)',s:['01','02','03','04','05','06','07','08','09','10']},
 II:{n:'ผลิตภายในโดยตรง',s:['01','08','10']},
 EE:{n:'สั่งผลิตภายนอกโดยตรง',s:['01','05','06','07','09','10']},
 AC:{n:'งานภายใน (เอกสาร / กิจกรรม)',s:['01','10']},
 IX:{n:'ผลิตแบบผสมโดยตรง (ซื้อวัสดุ / สั่งบางส่วน + ผลิตเอง)',s:['01','05','06','07','08','09','10']}
};
function pickRoute(hasD,sj,code){
 const D=['02','03','04'].includes(code)||hasD, buy=['05','06','07'].includes(code);
 let k=D?(sj==='02 Outsource'?'DE':sj==='All'||sj==='-'?'DX':'DI'):(sj==='02 Outsource'?'EE':sj==='All'?'IX':'II');
 if(buy&&k==='DI')k='DX'; if(buy&&k==='II')k='IX'; if(code==='08'&&k==='DE')k='DX'; if(code==='08'&&k==='EE')k='IX';
 if(code&&!ROUTES[k].s.includes(code))k=Object.keys(ROUTES).find(x=>ROUTES[x].s.includes(code))||k;
 return k;
}
const JT_BY_CAT = {
 '01 Job Request':[['1.1','Design & Fabrication'],['1.2','Modification'],['1.3','Repair'],['1.4','Quantity Increase'],['1.5','Assembly & Installation'],['1.6','Simulation']],
 '02 Improvement':[['2.1','Design & Fabrication'],['2.2','Modification'],['2.3','Program Revision']],
 '03 Layout':[['3.1','Concept Design'],['3.2','Layout Drawing Revision']]
};
const JT = Object.fromEntries(Object.values(JT_BY_CAT).flat());
const JT_CAT = Object.fromEntries(Object.entries(JT_BY_CAT).flatMap(([c,a])=>a.map(([k])=>[k,c])));
const DESIGN_JT = ['1.1','2.1','3.1'], INTERNAL_CATS = ['04 Project','05 Document','06 Activity'], REQ_CATS = ['01 Job Request','02 Improvement','03 Layout'];
const CAT_HINT = {
 '01 Job Request':'ทำชิ้นงาน อุปกรณ์ หรือซ่อมของเดิม ให้การผลิตทำงานได้ตามปกติ',
 '02 Improvement':'ทำให้ดีกว่าเดิมและวัดผลได้ เช่น ลดเวลา ลดของเสีย เพิ่มความปลอดภัย',
 '03 Layout':'ออกแบบแนวคิดผังพื้นที่ หรือปรับ Drawing ผัง (การย้ายหรือติดตั้งเครื่องจริง ให้แจ้งซ่อมบำรุงในระบบ Machine)',
 '04 Project':'งานขนาดใหญ่ หลายขั้นตอน ใช้เวลานาน มีงานย่อยภายใต้โครงการได้',
 '05 Document':'ผลลัพธ์เป็นเอกสาร เช่น Drawing มาตรฐาน WI รายงาน',
 '06 Activity':'อบรม กิจกรรม 5ส การตรวจประเมิน และกิจกรรมของแผนก'
};
const jtName = c => JT[c] ? c+' '+JT[c] : c;
const hasDesign = jt => (jt||[]).some(c=>DESIGN_JT.includes(c));
const OLD_MAP = {'01 Job Request':{D:'1.1',M:'1.2',R:'1.3',I:'1.4',A:'1.5',S:'1.6'},'02 Improvement':{D:'2.1',M:'2.2',A:'2.1',I:'2.1',R:'2.2'},'03 Layout':{D:'3.1',L:'3.1',A:'3.2',I:'3.2',R:'3.2'}};
function mapOldJT(cat,codes){
 const M=OLD_MAP[cat]; if(!M) return {jt:[],review:false};
 const out=[]; let review=false;
 codes.forEach(c=>{const v=M[c];if(v){if(!out.includes(v))out.push(v);}else review=true;});
 if(cat==='02 Improvement'&&!codes.includes('D')&&codes.some(c=>['A','I','R'].includes(c)))review=true;
 if(cat==='03 Layout'&&codes.some(c=>['A','I','R'].includes(c)))review=true;
 return {jt:out,review};
}
const routeKeys = j => ['05 Document','06 Activity'].includes(j.cat)?['AC','DI','II']:hasDesign(j.jt)||j.cat==='04 Project'?['DI','DE','DX','II','EE','IX']:['II','EE','IX','DI','DE','DX'];
const IURG = {S:['ด้านความปลอดภัย, กระบวนการผลิต',4],Q:['ด้านคุณภาพ, กำหนดส่งลูกค้า',3],E:['ปรับปรุงประสิทธิภาพ',2],O:['อื่นๆ ไม่เร่งด่วน',1]};
const URG = {4:['Super High','bad','หยุดการผลิต / ความปลอดภัย ต้องทำทันที'],3:['High','warn','กระทบการผลิต'],2:['Medium','info','ต้องการภายในกำหนด'],1:['Low','idle','ทำตามคิวปกติ']};
const ZONES = {A:'Ferrule Production Area',B:'Optical (Fiber) Production Area',E:'Motor Production Area'};
const ZSHORT = {A:'Ferrule',B:'Optical',E:'Motor'};
const ZDEPT = {A:'01 Ferrule Production',B:'02 Optical Production',E:'04 Motor Production'};
const DEPT_AREA = {'01 Ferrule Production':'A','02 Optical Production':'B','04 Motor Production':'E'};
const DEPTS = ['01 Ferrule Production','02 Optical Production','03 Medical Production','04 Motor Production','05 Indirect','06 Pro. Technology','07 Special'];
const DEPT_PRE = {'01 Ferrule Production':'FR','02 Optical Production':'OPT','03 Medical Production':'MD','04 Motor Production':'GM','05 Indirect':'OTH','06 Pro. Technology':'PT','07 Special':'SP'};
const CATS = ['01 Job Request','02 Improvement','03 Layout','04 Project','05 Document','06 Activity'];
const SUBS = ['00 Not Started','01 Requirement Analysis','02 Concept Design','03 Design Approval','04 Detailed Drawing','05 Quotation Request','06 Quotation Approval','07 Supplier Processing','08 In-house Fabrication','09 Verification','10 Finished','Pending','Cancelled'];
const SUB_MAP = Object.fromEntries(Object.keys(STEPS).map(k=>[k,SUBS.find(x=>x.startsWith(k))]));
SUB_MAP['10'] = '09 Verification';
const SECTIONS = ['S0','S1','S2'];
const RECENT_N = 4;
const PIE_CATS = [['01 Job Request','Job Request','var(--chart-1)'],['02 Improvement','Improvement','var(--dot-warn)'],['03 Layout','Layout','#0ea5a4'],['internal','งานภายใน (04–06)','var(--dot-idle)']];
const PAL = ['#4472c4','#e46c1f','#5f9e3c','#c0504d','#8064a2','#2e8b8b','#f2b705','#7f8c8d','#d16ba5','#3b5b7a','#9c7a3c'];
const ASSETS = (typeof ASSET_LIST!=='undefined'?ASSET_LIST:[]).map(([id,code,name,model,maker,wi,line,z])=>({id,code,name,model,maker,wi,line,z}));
const AMAP = Object.fromEntries(ASSETS.map(a=>[a.id,a]));
const asset = id => AMAP[id]||null;
const PH_ICO = {
 cam:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
 img:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
 flip:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
 prev:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
 next:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
};

/* ================= State, Firebase Storage & Auth ================= */
const OWNER = '20523';
const hashN = s => [...String(s||'')].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const DS = FB.Store('ds',{
 maps:{jobs:{id:o=>o.id, chunk:id=>{const m=String(id||'').match(/(\d{2})-\d+$/);return 'y'+(m?m[1]:String(TODAY.getFullYear()).slice(2))+'_'+(hashN(id)%8);}}},
 blobs:['audit5s']
});
let DB = {jobs:[], users:[], cfg:{idleMin:15,maxFail:5,forceChange:true}, audit5s:['2026-05','2026-06','2026-09'], actions:[]};
let ME = null, MEU = null, dataReady = false, storageOK = true, unsub = [];
let showLogin = false, lgStage = 'code', lgCode = '', lgMsg = '', lgBusy = false, LG = null, afterLogin = '', openAfter = '';
let lastDone = null, lastPhotoRes = null, newPhotos = [], phSeq = 0;
let PHOTO_CACHE = {};
let lastActTime = Date.now();
const UI = {view:'request', modal:null, edit:null, skip:null, chPage:1, mSel:null, mDim:'cat', mDim3:'cat', cohTbl:true, stall:14, repM:'',
 HF:{p:'month', z:'', c:'', u:''}, F:{q:'', sel:{}}, slHide:true, my:{dept:'', name:'', st:'act'}};

/* Role & dynamic team helpers */
const meUser = () => MEU || DB.users.find(u=>u.code===ME) || null;
const hasRole = r => { const u=meUser(); return !!(u && (u.roles||[]).includes(r)); };
const isAdmin = () => hasRole('admin');
const isSup = () => hasRole('supervisor') || isAdmin();
const isDesignStaff = () => hasRole('design') || hasRole('tooling') || isSup();
const tName = u => u ? (u.team || u.name || u.code) : '';
const DESIGN_TEAM = () => {
 const live = DB.users.filter(u=>u.active!==false && (u.roles||[]).includes('design')).map(tName);
 return [...new Set(live)].sort();
};
const TOOLING_TEAM = () => {
 const live = DB.users.filter(u=>u.active!==false && (u.roles||[]).includes('tooling')).map(tName);
 return [...new Set(live)].sort();
};
const SUPPORT_TEAM = () => {
 const live = DB.users.filter(u=>u.active!==false && (u.roles||[]).some(r=>['design','tooling','supervisor','admin'].includes(r))).map(tName);
 return [...new Set(live)].sort();
};
const ALL_PEOPLE = () => [...new Set([...SUPPORT_TEAM(), ...DB.jobs.flatMap(j=>[j.designer,j.toolman,j.support,...(j.by||[])]).filter(x=>x&&x!=='-'&&x!=='All')])].sort();
const canView = v => {
 if(v==='request') return true;
 if(!ME) return false;
 if(v==='data') return isAdmin();
 if(v==='internal') return isDesignStaff();
 if(v==='mgmt') return isDesignStaff();
 return ['dash','list','my'].includes(v);
};

/* Activity tracker & shared idle auto-logout (respects 0 = never logout) */
['click','keydown','pointerdown','touchstart'].forEach(ev=>document.addEventListener(ev,()=>{lastActTime=Date.now();},{passive:true}));
const wallMode = () => UI.view==='dash' && matchMedia('(min-width:1100px) and (min-height:650px)').matches;
setInterval(()=>{
 const lim = DB.cfg.idleMin===undefined||DB.cfg.idleMin===null ? 15 : +DB.cfg.idleMin;
 if(ME && lim>0 && !wallMode() && Date.now()-lastActTime > lim*60000) logoutDS(`ออกจากระบบอัตโนมัติ (ไม่ได้ใช้งาน ${lim} นาที)`);
}, 15000);

function normalizeJob(j){
 if(!j.user) j.user={name:'-',date:j.created||TODAY_S,area:'-',dept:''};
 if(!j.iurg) j.iurg=({4:'S',3:'Q',2:'E',1:'O'})[j.urg]||'O';
 if(!j.cat) j.cat='01 Job Request';
 if(j.hold===undefined) j.hold='';
 if(j.designer===undefined) j.designer='';
 if(j.toolman===undefined) j.toolman='';
 if(j.support===undefined) j.support='';
 if(j.cost===undefined) j.cost=0;
 if(j.costNote===undefined) j.costNote='';
 if(!Array.isArray(j.qfiles)) j.qfiles=[];
 if(!Array.isArray(j.dfiles)) j.dfiles=[];
 if(j.qnote===undefined) j.qnote='';
 if(!Array.isArray(j.by)) j.by=[];
 if(!Array.isArray(j.log)) j.log=[];
 if(!j.route||!ROUTES[j.route]) j.route=hasDesign(j.jt)?'DI':'II';
 if(!Array.isArray(j.times)){
  const r=ROUTES[j.route].s; j.times=[];
  for(let i=0;i<(j.step||0);i++) j.times[i]=(j.created||TODAY_S)+'T09:00';
 }
 syncStep(j);
 return j;
}
function normalizeAll(){
 if(!Array.isArray(DB.jobs)) DB.jobs=[];
 if(!Array.isArray(DB.audit5s)||!DB.audit5s.length) DB.audit5s=['2026-05','2026-06','2026-09'];
 DB.jobs.forEach(normalizeJob);
}
function fbErr(e){
 console.error(e);
 if(/permission-denied/.test((e&&e.code)||'')&&!ME) return;
 storageOK=false; toast(FB.msg(e)); render();
}
function save(){
 if(!ME||!dataReady||!isDesignStaff()) return Promise.resolve();
 return DS.save(DB).catch(fbErr);
}
/* Atomic server counter + single-job transaction (works both logged-out and signed-in) */
async function addDesignJob(j){
 const pre = (DEPT_PRE[j.user&&j.user.dept]||'PT') + '-J' + String((j.created||TODAY_S).slice(2,4));
 const ref = FB.db.collection('counters').doc(pre);
 const id = await FB.db.runTransaction(async tx=>{
  const d = await tx.get(ref);
  const n = (d.exists ? (d.data().n||0) : 0) + 1;
  tx.set(ref, {n});
  j.id = pre + '-' + pad3(n);
  DS.addOne('jobs', j, tx);
  return j.id;
 });
 if(!DB.jobs.some(x=>x.id===id)) DB.jobs.push(normalizeJob(j));
 return id;
}
async function syncDesignCounters(jobs){
 if(!isAdmin()) return;
 const mx = {};
 (jobs||[]).forEach(j=>{
  const m = String(j.id||'').match(/^([A-Z]{2,4}-J\d{2})-(\d+)$/);
  if(m) mx[m[1]] = Math.max(mx[m[1]]||0, parseInt(m[2],10)||0);
 });
 await Promise.all(Object.entries(mx).map(([pre,n])=>FB.db.collection('counters').doc(pre).set({n}).catch(fbErr)));
}
async function fixDesignCounter(pre){
 if(!isAdmin()||!/^[A-Z]{2,4}-J\d{2}$/.test(pre)) return;
 const m = Math.max(0, ...DB.jobs.filter(x=>x.id.startsWith(pre+'-')).map(x=>parseInt(x.id.slice(pre.length+1),10)||0));
 try{
  const ref = FB.db.collection('counters').doc(pre);
  const d = await ref.get();
  if(!d.exists||d.data().n<=m) return;
  await ref.set({n:m});
 }catch(e){fbErr(e);}
}

/* Auto-merge Viewer approval/comment actions from /designActions when Design staff is online */
async function flushDesignActions(){
 if(!isDesignStaff()||!dataReady||!DB.actions.length) return;
 let changed=false;
 const doneIds=[];
 for(const act of DB.actions){
  const j=DB.jobs.find(x=>x.id===act.jobId);
  if(!j){ doneIds.push(act._docId); continue; }
  if(act.type==='comment'){
   const txt=`ข้อความจากผู้แจ้ง (${act.by}): ${act.note||''}`;
   if(!j.log.some(l=>l.d===act.at&&l.t===txt)){ j.log.push({d:act.at,t:txt}); changed=true; }
   doneIds.push(act._docId);
  }else if(act.type==='approve03'||act.type==='approve06'){
   const want=act.type==='approve03'?'03':'06';
   if(!isDone(j)&&!j.hold&&cur(j)===want){
    const r=route(j), i=j.step;
    j.by=j.by||[]; j.by[i]=act.by; j.times[i]=act.at;
    j.log.push({d:act.at,t:`เสร็จ (${want}) ${STEPS[want].n} โดย ${act.by} (อนุมัติโดยผู้แจ้ง)`});
    syncStep(j); changed=true;
   }
   doneIds.push(act._docId);
  }
 }
 if(changed) await save();
 for(const docId of doneIds){ FB.db.collection('designActions').doc(docId).delete().catch(()=>{}); }
}

function stopData(){
 unsub.forEach(f=>{try{f();}catch(e){}}); unsub=[];
 dataReady=false; DB.jobs=[]; DB.users=[]; DB.actions=[];
}
let pendingRender=false;
function remoteRender(){
 const a=document.activeElement;
 if(a&&a.matches&&a.matches('input,textarea,select')&&(a.closest('main')||a.closest('#modal'))){pendingRender=true;return;}
 render();
}
document.addEventListener('focusout',()=>{if(pendingRender)setTimeout(()=>{const a=document.activeElement;if(!(a&&a.matches&&a.matches('input,textarea,select'))){pendingRender=false;render();}},0);});

function startData(){
 stopData();
 unsub.push(FB.db.collection('users').onSnapshot(s=>{
  DB.users=s.docs.map(d=>d.data());
  const curU=DB.users.find(u=>u.code===ME);
  if(curU){
   MEU=curU;
   if(!curU.active){logoutDS('บัญชีนี้ถูกปิดใช้งาน');return;}
   renderTopWho();
  }
  remoteRender();
 },fbErr));
 unsub.push(DS.listen(d=>{
  DS.apply(DB,d); normalizeAll(); dataReady=true; storageOK=true;
  flushDesignActions();
  if(openAfter){
   const id=openAfter; openAfter='';
   if(location.hash.startsWith('#j=')) try{history.replaceState(null,'','#'+UI.view);}catch(e){}
   if(DB.jobs.some(x=>x.id===id)) openJob(id);
  }
  remoteRender(); FB.ready();
 },e=>{FB.ready();fbErr(e);}));
 unsub.push(FB.db.collection('designActions').onSnapshot(s=>{
  DB.actions=s.docs.map(d=>({_docId:d.id,...d.data()})).sort((a,b)=>(a.at||'').localeCompare(b.at||''));
  if(isDesignStaff()&&dataReady&&DB.actions.length) flushDesignActions();
  else remoteRender();
 },()=>{}));
}

/* ================= Derived Job Metrics ================= */
const route = j => (ROUTES[j.route]||ROUTES.DI).s;
const isDone = j => j.step >= route(j).length;
function syncStep(j){ const r=route(j); let i=0; while(i<r.length && j.times[i]) i++; j.step=i; }
const jobStart = j => j.createdAt || ((j.created||TODAY_S)+'T08:00');
const prevDone = (j,i) => { let t=''; for(let k=0;k<i;k++) if(j.times[k]&&j.times[k]>t) t=j.times[k]; return t||jobStart(j); };
const skipped = j => route(j).filter((_,i)=>i>j.step&&j.times[i]).length;
const cur = j => isDone(j)?null:route(j)[j.step];
const pct = j => { if(isDone(j)||j.hold==='cancel') return 100; const c=cur(j); return c?(+c)*10:0; };
const daysLeft = j => j.due ? diff(j.due, TODAY_S) : null;
const doneAt = j => isDone(j) ? (j.times.filter(Boolean).sort().at(-1)||'') : '';
const closeAt = j => isDone(j) ? doneAt(j) : j.hold==='cancel' ? (j.cancelAt||'') : '';
const isActive = j => !isDone(j) && j.hold!=='cancel';
const subJob = j => j.sj || (['DI','II'].includes(j.route)?'01 In-house':['DE','EE'].includes(j.route)?'02 Outsource':'All');
const mName = x => x.m&&asset(x.m) ? `${x.m} ${asset(x.m).name}` : (x.mname||'–');
const mModel = x => x.m&&asset(x.m) ? (asset(x.m).code||asset(x.m).id) : (x.model||'–');
const zoneOf = j => {
 if(j.m&&asset(j.m)) return asset(j.m).z;
 if(j.user&&DEPT_AREA[j.user.dept]) return DEPT_AREA[j.user.dept];
 const a=j.user&&j.user.area||'';
 return Object.keys(ZONES).find(k=>ZONES[k]===a)||'';
};
const deptShort = d => String(d||'').replace(/^\d+\s+/,'').replace(/\s*Production$/i,'')||'–';
const ptWaitApproval = j => {
 if(!isActive(j)||j.hold) return false;
 const c=cur(j); if(!['03','06'].includes(c)) return false;
 return !DB.actions.some(a=>a.jobId===j.id && a.type===(c==='03'?'approve03':'approve06'));
};
function subStatus(j){
 if(j.hold==='cancel') return ['Cancelled'];
 if(j.hold==='pending') return ['Pending'];
 if(isDone(j)) return ['10 Finished'];
 if(j.step===0 && !j.designer && !j.toolman) return ['00 Not Started'];
 return [SUB_MAP[cur(j)] || '01 Requirement Analysis'];
}
function flag(j){
 if(j.hold==='cancel') return {t:'Cancelled',c:''};
 if(j.hold==='pending'&&!isDone(j)) return {t:'Pending',c:'warn'};
 if(isDone(j)) return {t:'เสร็จสิ้น',c:'ok'};
 const dl=daysLeft(j);
 if(dl===null) return {t:'ไม่มีกำหนดเสร็จ',c:''};
 if(dl<0) return {t:`เกินกำหนด ${-dl} วัน`,c:'bad'};
 if(dl<=3&&pct(j)<70) return {t:'เสี่ยงล่าช้า',c:'warn'};
 return {t:'ตามแผน',c:'info'};
}
const prio = (a,b) => ((isDone(a)||a.hold==='cancel')-(isDone(b)||b.hold==='cancel')) || ((a.hold==='pending')-(b.hold==='pending')) || (b.urg-a.urg) || ((a.due||'9999')<(b.due||'9999')?-1:(a.due||'9999')>(b.due||'9999')?1:0);
function qStageDesign(j){
 const dl=daysLeft(j), unassigned=!j.designer&&!j.toolman;
 if(dl!==null && dl<0) return {cls:'late',st:'late',val:`เลย ${-dl} วัน`,lbl:'เกินกำหนด'};
 if(ptWaitApproval(j)) return {cls:'wait',st:'wait',val:cur(j)==='03'?'รออนุมัติแบบ':'รออนุมัติราคา',lbl:'รอผู้แจ้ง'};
 if(j.hold==='pending') return {cls:'wait',st:'wait',val:'พักงาน',lbl:'Pending'};
 if(unassigned) return {cls:'claim',st:'claim',val:dl!=null?`เหลือ ${dl} วัน`:`${Math.max(0,diff(TODAY_S,j.created))} วัน`,lbl:'รอมอบหมาย'};
 if(dl!==null && dl<=3) return {cls:'wait',st:'wait',val:dl===0?'ครบกำหนดวันนี้':`เหลือ ${dl} วัน`,lbl:'ใกล้กำหนด'};
 return {cls:'on',st:'on',val:dl!==null?`เหลือ ${dl} วัน`:`${pct(j)}%`,lbl:'กำลังดำเนินการ'};
}

/* UI badge helpers */
const chip = (t,c='') => `<span class="chip ${c}">${esc(t)}</span>`;
const uChip = u => { const x=URG[u]||URG[2]; return chip(x[0],x[1]); };
const subChip = j => subStatus(j).map(s=>chip(s,s==='10 Finished'?'ok':s==='Cancelled'?'':s==='Pending'?'warn':'sub')).join(' ');
const tb = id => `<span class="tb t${id}" title="${TEAMS[id]||''}">${id}</span>`;
const stepOf = (j,code) => STEPS[code]||{n:code,m:[],s:[],ph:0,inc:''};
const teamB = s => s.flex?'<span class="tb tf">ใครก็ได้</span>':(s.m||[]).map(tb).join('')+(s.s||[]).map(i=>`<span class="tb t${i} sub" title="สนับสนุน: ${TEAMS[i]}">${i}</span>`).join('');
const kpi = (l,v,c) => `<div class="kpi" style="--c:${c}"><span class="l">${l}</span><span class="v">${v}</span></div>`;
let toastTimer=null;
function toast(m){const el=$id('toast');if(!el)return;el.textContent=m;el.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('on'),3600);}

/* ================= Live Camera & Lightbox (Machine Parity) ================= */
let camState=null, camShotSeq=0, lbState=null;
function captureVideoFrame(video){
 const sw=video&&video.videoWidth, sh=video&&video.videoHeight;
 if(!sw||!sh) throw new Error('กล้องยังไม่พร้อมถ่ายภาพ');
 const renderF=(edge,q)=>{
  const sc=Math.min(1,edge/Math.max(sw,sh));
  const w=Math.max(1,Math.round(sw*sc)), h=Math.max(1,Math.round(sh*sc));
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const x=c.getContext('2d'); x.fillStyle='#ffffff'; x.fillRect(0,0,w,h); x.drawImage(video,0,0,w,h);
  return {data:c.toDataURL('image/jpeg',q),w,h};
 };
 const tries=[[1500,0.74],[1500,0.62],[1500,0.52],[1200,0.64],[960,0.56],[720,0.5],[600,0.45]];
 let out=renderF(tries[0][0],tries[0][1]);
 for(let i=1;i<tries.length&&out.data.length>700000;i++) out=renderF(tries[i][0],tries[i][1]);
 if(out.data.length>=940000) throw new Error('รูปภาพมีขนาดใหญ่เกินไป');
 const d=new Date(), p2=n=>String(n).padStart(2,'0');
 const name=`design-cam-${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${++camShotSeq}.jpg`;
 return {data:out.data,name,w:out.w,h:out.h,bytes:out.data.length};
}
function closeCameraModal(commit=false){
 const st=camState; if(!st) return;
 camState=null; st.closed=true;
 if(st.stream){try{st.stream.getTracks().forEach(t=>t.stop());}catch(e){} st.stream=null;}
 const v=st.el&&st.el.querySelector('#camVid'); if(v){try{v.srcObject=null;}catch(e){}}
 if(st.el) st.el.remove();
 document.removeEventListener('keydown',st.onKey,true);
 window.removeEventListener('pagehide',st.onHide);
 if(commit&&st.onDone&&st.snaps.length) st.onDone(st.snaps.slice());
}
function openCameraModal(opt={}){
 closeCameraModal(false);
 const el=document.createElement('div'); el.id='camModal'; el.className='cam';
 el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','กล้องถ่ายรูปหน้างาน');
 el.innerHTML=`<div class="cam-top">
   <div class="cam-hd"><span class="cam-title">ถ่ายรูปหน้างาน / แบบร่าง</span><span class="cam-cnt" id="camCnt" hidden></span></div>
   <div class="cam-top-r">
    <button type="button" class="cam-ib" id="camFlip" title="สลับกล้อง" aria-label="สลับกล้อง" hidden>${PH_ICO.flip}</button>
    <button type="button" class="lb-x" id="camClose" aria-label="ปิดกล้อง">×</button>
   </div>
  </div>
  <div class="cam-stage">
   <video id="camVid" class="cam-vid" autoplay playsinline muted></video>
   <div class="cam-frame" id="camFrame" hidden></div>
   <div class="cam-flash" id="camFlash"></div>
   <div class="cam-msg" id="camMsg"><div class="cam-msg-t" id="camMsgT">กำลังเปิดกล้อง…</div><button type="button" class="btn sm pri" id="camRetry" hidden>ลองเปิดกล้องใหม่</button></div>
  </div>
  <div class="cam-bar">
   <div class="cam-side"><button type="button" class="cam-last" id="camLast" hidden aria-label="ดูรูปที่เพิ่งถ่าย"><img id="camLastImg" alt=""><span id="camLastCnt"></span></button></div>
   <button type="button" class="cam-shutter" id="camSnap" disabled aria-label="ถ่ายรูป"><i></i></button>
   <div class="cam-side right"><button type="button" class="cam-done" id="camDone">ยกเลิก</button></div>
  </div>`;
 document.body.appendChild(el);
 const vid=el.querySelector('#camVid'),frame=el.querySelector('#camFrame'),flash=el.querySelector('#camFlash'),
  msg=el.querySelector('#camMsg'),msgT=el.querySelector('#camMsgT'),retry=el.querySelector('#camRetry'),
  snap=el.querySelector('#camSnap'),flip=el.querySelector('#camFlip'),doneBtn=el.querySelector('#camDone'),
  cntEl=el.querySelector('#camCnt'),lastBtn=el.querySelector('#camLast'),lastImg=el.querySelector('#camLastImg'),lastCnt=el.querySelector('#camLastCnt');
 let facing='environment',devices=[],devIdx=-1,ready=false;
 const st={el,stream:null,snaps:[],onSnap:opt.onSnap,onDone:opt.onDone,closed:false,onKey:null,onHide:null};
 camState=st;
 const stopStream=()=>{if(st.stream){try{st.stream.getTracks().forEach(t=>t.stop());}catch(e){}st.stream=null;}vid.srcObject=null;ready=false;snap.disabled=true;frame.hidden=true;};
 const camErrMsg=e=>{
  const n=e&&e.name||'';
  if(n==='NotAllowedError'||n==='PermissionDeniedError') return 'ไม่ได้รับอนุญาตให้เปิดกล้อง — กรุณากดอนุญาตสิทธิ์กล้องที่เบราว์เซอร์แล้วลองใหม่';
  if(n==='NotFoundError'||n==='DevicesNotFoundError') return 'ไม่พบกล้องในอุปกรณ์นี้ — หากต้องการเลือกไฟล์รูปภาพ ให้ใช้ปุ่ม "แนบรูปภาพ" ด้านขวา';
  if(n==='NotReadableError'||n==='TrackStartError') return 'ไม่สามารถเปิดกล้องได้ อาจมีแอปหรือแท็บอื่นใช้งานกล้องอยู่';
  if(n==='SecurityError') return 'เบราว์เซอร์ไม่อนุญาตให้เปิดกล้องบนการเชื่อมต่อที่ไม่ปลอดภัย (ต้องใช้ HTTPS)';
  return 'ไม่สามารถเปิดกล้องได้'+(e&&e.message?' ('+e.message+')':'');
 };
 const updateCount=()=>{
  const n=st.snaps.length;
  cntEl.hidden=!n; cntEl.textContent=`ถ่ายแล้ว ${n} รูป`;
  lastBtn.hidden=!n; if(n){lastImg.src=st.snaps[n-1].data;lastCnt.textContent=n;}
  doneBtn.textContent=n?`เสร็จสิ้น (${n})`:'ยกเลิก'; doneBtn.classList.toggle('has',n>0);
 };
 async function startCam(useDevId){
  stopStream(); msg.hidden=false; retry.hidden=true; msgT.textContent='กำลังเปิดกล้อง…';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){msgT.textContent='เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องสด (ต้องเปิดผ่าน HTTPS) — ใช้ปุ่ม "แนบรูปภาพ" แทนได้';return;}
  const want=useDevId?{video:{deviceId:{exact:useDevId},width:{ideal:1920},height:{ideal:1080}},audio:false}:{video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}},audio:false};
  let s=null;
  try{s=await navigator.mediaDevices.getUserMedia(want);}
  catch(e){
   if(e&&(e.name==='OverconstrainedError'||e.name==='ConstraintNotSatisfiedError')){try{s=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}catch(e2){e=e2;}}
   if(!s){if(!st.closed){msgT.textContent=camErrMsg(e);retry.hidden=false;}return;}
  }
  if(st.closed){try{s.getTracks().forEach(t=>t.stop());}catch(e){}return;}
  st.stream=s; vid.srcObject=s;
  try{await vid.play();}catch(e){}
  const onReady=()=>{if(st.closed||ready)return;if(vid.videoWidth&&vid.videoHeight){ready=true;msg.hidden=true;frame.hidden=false;snap.disabled=false;}};
  vid.onloadedmetadata=onReady; vid.onplaying=onReady; onReady(); setTimeout(onReady,300);
  try{
   const all=await navigator.mediaDevices.enumerateDevices();
   devices=all.filter(d=>d.kind==='videoinput');
   const track=s.getVideoTracks()[0],curId=track&&track.getSettings?track.getSettings().deviceId:'';
   if(curId) devIdx=devices.findIndex(d=>d.deviceId===curId);
   flip.hidden=devices.length<2;
  }catch(e){flip.hidden=true;}
 }
 const doSnap=()=>{
  if(!ready||st.closed) return;
  try{
   const photo=captureVideoFrame(vid);
   flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
   st.snaps.push(photo); updateCount();
   if(st.onSnap) st.onSnap(photo);
  }catch(e){toast(e.message||'ถ่ายรูปไม่สำเร็จ');}
 };
 st.onKey=e=>{
  if(!$id('camModal')||$id('lightbox')) return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeCameraModal(true);}
  else if((e.key===' '||e.key==='Enter')&&ready&&document.activeElement!==el.querySelector('#camClose')&&document.activeElement!==flip&&document.activeElement!==doneBtn&&document.activeElement!==lastBtn){e.preventDefault();doSnap();}
 };
 st.onHide=()=>closeCameraModal(false);
 document.addEventListener('keydown',st.onKey,true); window.addEventListener('pagehide',st.onHide);
 snap.onclick=doSnap; el.querySelector('#camClose').onclick=()=>closeCameraModal(true); doneBtn.onclick=()=>closeCameraModal(true); retry.onclick=()=>startCam();
 flip.onclick=()=>{if(devices.length>1){devIdx=(devIdx+1+devices.length)%devices.length;startCam(devices[devIdx].deviceId);}else{facing=facing==='environment'?'user':'environment';startCam();}};
 lastBtn.onclick=()=>{if(st.snaps.length)openLightbox(st.snaps,st.snaps.length-1);};
 startCam();
}
function closeLightbox(){
 const el=$id('lightbox'); if(el) el.remove();
 if(lbState){document.removeEventListener('keydown',lbState.onKey,true); lbState=null;}
}
function openLightbox(items,startIdx=0){
 if(!items||!items.length) return;
 closeLightbox();
 let idx=((startIdx%items.length)+items.length)%items.length;
 const el=document.createElement('div'); el.id='lightbox'; el.className='lb';
 el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','ดูรูปภาพขนาดเต็ม');
 el.innerHTML=`<div class="lb-top"><span class="lb-cnt" id="lbCnt"></span><span class="lb-meta" id="lbMeta"></span><button type="button" class="lb-x" id="lbClose" aria-label="ปิด">×</button></div>
  <div class="lb-stage" id="lbStage">
   ${items.length>1?`<button type="button" class="lb-nav lb-prev" id="lbPrev" aria-label="รูปก่อนหน้า">${PH_ICO.prev}</button>`:''}
   <img class="lb-img" id="lbImg" alt="">
   ${items.length>1?`<button type="button" class="lb-nav lb-next" id="lbNext" aria-label="รูปถัดไป">${PH_ICO.next}</button>`:''}
  </div>
  ${items.length>1?`<div class="lb-strip" id="lbStrip">${items.map((p,i)=>`<button type="button" class="lb-th" data-lbi="${i}" aria-label="รูปที่ ${i+1}"><img src="${p.data}" alt=""></button>`).join('')}</div>`:''}`;
 document.body.appendChild(el);
 const paint=()=>{
  const p=items[idx], img=el.querySelector('#lbImg');
  img.src=p.data; img.alt=p.name||`รูปที่ ${idx+1}`;
  el.querySelector('#lbCnt').textContent=`${idx+1} / ${items.length}`;
  const meta=[]; if(p.tag==='draw')meta.push('[แบบ]'); else if(p.tag==='quote')meta.push('[ใบเสนอราคา]');
  if(p.by)meta.push('โดย '+p.by); if(p.at){const d=new Date(p.at);meta.push(isNaN(d)?enDT(p.at):enDT(locDT(d)));} if(!meta.length&&p.name)meta.push(p.name);
  el.querySelector('#lbMeta').textContent=meta.join(' · ');
  el.querySelectorAll('.lb-th').forEach((b,i)=>{b.classList.toggle('on',i===idx);if(i===idx)b.scrollIntoView({block:'nearest',inline:'center'});});
 };
 const step=d=>{idx=(idx+d+items.length)%items.length;paint();};
 const onKey=e=>{
  if(!$id('lightbox')) return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeLightbox();}
  else if(items.length>1&&e.key==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();step(-1);}
  else if(items.length>1&&e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();step(1);}
 };
 lbState={onKey}; document.addEventListener('keydown',onKey,true);
 el.querySelector('#lbClose').onclick=closeLightbox;
 if(items.length>1){el.querySelector('#lbPrev').onclick=e=>{e.stopPropagation();step(-1);};el.querySelector('#lbNext').onclick=e=>{e.stopPropagation();step(1);};}
 el.querySelector('#lbStage').onclick=e=>{if(e.target.id==='lbStage')closeLightbox();};
 const strip=el.querySelector('#lbStrip'); if(strip) strip.onclick=e=>{const b=e.target.closest('[data-lbi]');if(b){idx=+b.dataset.lbi;paint();}};
 let tx0=null;
 el.querySelector('#lbStage').addEventListener('touchstart',e=>{if(e.touches.length===1)tx0=e.touches[0].clientX;},{passive:true});
 el.querySelector('#lbStage').addEventListener('touchend',e=>{if(tx0===null||items.length<2)return;const dx=e.changedTouches[0].clientX-tx0;tx0=null;if(Math.abs(dx)>45)step(dx<0?1:-1);},{passive:true});
 paint(); el.querySelector('#lbClose').focus();
}

/* ================= Top Bar, Sidebar & Login Modal ================= */
function renderTopWho(){
 const w=$id('who'); if(!w) return;
 const links=`<a class="ib" href="../index.html" title="หน้าแรก" aria-label="กลับหน้าแรก">${ico('home')}</a><a class="ib" href="../machine-dashboard/index.html" title="สลับไป Machine (ทีมซ่อมบำรุง)" aria-label="สลับไประบบ Machine">${ico('wrench')}</a>`;
 if(!ME){
  w.innerHTML=`${links}<button class="btn sm pri" id="wLogin" type="button">เข้าสู่ระบบ</button>`;
  $id('wLogin').onclick=()=>{showLogin=true;lgStage='code';lgMsg='';afterLogin='dash';renderLogin();};
  return;
 }
 const u=meUser()||{name:ME,code:ME,roles:[]};
 const extra=[...(isAdmin()?[{id:'wUsers',ic:'users',t:'จัดการผู้ใช้ (ระบบร่วม)'}]:[]),{id:'wOut',ic:'logout',t:'ออกจากระบบ',cls:'danger'}];
 w.innerHTML=`${links}${isAdmin()?Chrome.previewBtn():''}${Chrome.userMenu(u,extra)}`;
 Chrome.bindMenu();
 if($id('wUsers')) $id('wUsers').onclick=()=>{location.href='../machine-dashboard/index.html#users';};
 if($id('wOut')) $id('wOut').onclick=()=>logoutDS();
 if($id('mobPrev')) $id('mobPrev').onclick=Chrome.mobilePreview;
}
function renderNav(){
 const nav=$id('nav'); if(!nav) return;
 const groups=[];
 if(ME){
  const main=[['dash','overview','ภาพรวม'],['list','list','รายการงานทั้งหมด'],['my','track','ติดตาม / อนุมัติงาน']];
  if(isDesignStaff()) main.push(['mgmt','mgmt','การบริหารงานและรายงาน']);
  groups.push(['ติดตามและจัดการงาน', main]);
 }
 const req=[['request','plus','แจ้งงานออกแบบและผลิต']];
 if(ME&&isDesignStaff()) req.push(['internal','pencil','สร้างงานภายใน (04–06)']);
 groups.push(['สร้างคำขอ', req]);
 if(ME&&isAdmin()) groups.push(['ผู้ดูแลระบบ',[['data','data','นำเข้า / สำรองข้อมูล']]]);

 const sel=`<label class="navsel"><span class="sr-only">เมนู</span><select aria-label="เมนู" onchange="go(this.value)">${groups.map(([g,items])=>`<optgroup label="${g}">${items.map(([v,,t])=>`<option value="${v}" ${UI.view===v?'selected':''}>${t}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
 nav.innerHTML=sel+groups.map(([g,items])=>`<div class="grp">${g}</div>`+items.map(([v,ic,t])=>`<a class="${UI.view===v?'on':''}" onclick="go('${v}')" tabindex="0" onkeydown="if(event.key==='Enter')go('${v}')"><span class="ic">${ico(ic)}</span>${t}</a>`).join('')).join('')
  +`<div class="navhelp"><div class="grp" style="padding-top:6px">คู่มือ</div><a onclick="openFlow()" tabindex="0" onkeydown="if(event.key==='Enter')openFlow()"><span class="ic">${ico('help')}</span>Flow งานออกแบบและผลิต</a>${!ME?`<a onclick="showLogin=true;lgStage='code';lgMsg='';afterLogin='dash';renderLogin()" tabindex="0"><span class="ic">${ico('lock')}</span>เข้าสู่ระบบ (สำหรับทีมงาน)</a>`:''}</div>`;
}
function renderLogin(){
 const box=$id('loginBox'); if(!box) return;
 box.hidden=!showLogin;
 if(!showLogin){box.innerHTML='';return;}
 if(lgStage==='new'){
  box.innerHTML=`<div class="lbox"><div class="lhead-box"><img class="lmark" src="../shared/favicon.svg" alt=""><div><h2>ตั้ง PIN ใหม่ (6 หลัก)</h2><p class="sub">${esc((LG&&LG.name)||lgCode)} · บัญชีนี้ต้องเปลี่ยน PIN ก่อนเข้าใช้งาน</p></div></div>
   <form id="lForm" novalidate style="display:grid;gap:10px">
    <label class="f">PIN ใหม่ (6 หลัก)<input id="lNew1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
    <label class="f">ยืนยัน PIN ใหม่<input id="lNew2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
    <div class="lerr" id="lErr" role="alert">${esc(lgMsg)}</div>
    <div class="actions"><button type="button" class="btn" id="lBack">ออกจากระบบ</button><button type="submit" class="btn pri" id="lGo">บันทึก PIN ใหม่</button></div>
   </form></div>`;
  ['lNew1','lNew2'].forEach(id=>$id(id).addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);}));
  $id('lBack').onclick=()=>logoutDS();
  $id('lForm').onsubmit=async e=>{
   e.preventDefault(); if(lgBusy) return;
   const p1=$id('lNew1').value, p2=$id('lNew2').value;
   if(!/^\d{6}$/.test(p1)){lgMsg='PIN ต้องเป็นตัวเลข 6 หลัก';renderLogin();return;}
   if(p1!==p2){lgMsg='PIN ทั้งสองช่องไม่ตรงกัน';renderLogin();return;}
   lgBusy=true; $id('lGo').disabled=true;
   try{
    await FB.auth.currentUser.updatePassword(p1);
    await FB.db.collection('users').doc(lgCode).update({mustChange:false});
    lgBusy=false; showLogin=false; lgStage='code'; lgMsg='';
    ME=lgCode; MEU={...(LG&&LG.user||{}),mustChange:false};
    renderTopWho(); startData(); UI.view=afterLogin&&canView(afterLogin)?afterLogin:'dash'; afterLogin=''; renderLogin(); render(); toast('ตั้ง PIN ใหม่แล้ว');
   }catch(err){lgBusy=false;lgMsg=FB.msg(err);renderLogin();}
  };
  $id('lNew1').focus();
  return;
 }
 box.innerHTML=`<div class="lbox"><div class="lhead-box"><img class="lmark" src="../shared/favicon.svg" alt=""><div><h2>Production Technology (Design)</h2><p class="sub">เข้าสู่ระบบด้วยรหัสพนักงานและ PIN 6 หลัก (บัญชีเดียวกับ Machine)</p></div></div>
  <form id="lForm" novalidate style="display:grid;gap:10px">
   <label class="f">รหัสพนักงาน<input id="lCode" inputmode="numeric" autocomplete="username" value="${esc(lgCode)}"></label>
   <label class="f">PIN 6 หลัก<input id="lPin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></label>
   <div class="lerr" id="lErr" role="alert">${esc(lgMsg)}</div>
   <div class="actions"><button type="button" class="btn" id="lCancel">กลับหน้าแจ้งงาน</button><button type="submit" class="btn pri" id="lGo">เข้าสู่ระบบ</button></div>
  </form></div>`;
 $id('lPin').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);});
 $id('lCancel').onclick=()=>{showLogin=false;lgMsg='';renderLogin();};
 $id('lForm').onsubmit=async e=>{
  e.preventDefault(); if(lgBusy) return;
  const code=$id('lCode').value.trim(), pin=$id('lPin').value; lgCode=code;
  const fail=t=>{lgMsg=t;lgBusy=false;renderLogin();};
  if(!/^\d{3,10}$/.test(code)) return fail('รหัสพนักงานต้องเป็นตัวเลข 3–10 หลัก');
  if(!/^\d{6}$/.test(pin)) return fail('PIN ต้องเป็นตัวเลข 6 หลัก');
  lgBusy=true; $id('lGo').disabled=true; $id('lErr').textContent='';
  let L=null;
  try{const d=await FB.db.collection('logins').doc(code).get(); L=d.exists?d.data():null;}catch(err){return fail(FB.msg(err));}
  if(!L) return fail('ไม่พบรหัสพนักงานนี้');
  if(!L.active) return fail('บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแลระบบ');
  if(L.locked) return fail('บัญชีถูกล็อกเพราะกรอก PIN ผิดหลายครั้ง ติดต่อผู้ดูแลระบบ');
  try{await FB.auth.signInWithEmailAndPassword(L.email,pin); lgBusy=false;}
  catch(err){
   if(/wrong-password|invalid-credential|invalid-login-credentials|user-not-found/.test(err.code||'')){
    const mf=DB.cfg.maxFail||5, f=(L.fails||0)+1, canLock=code!==OWNER, lock=canLock&&f>=mf;
    FB.db.collection('logins').doc(code).update(lock?{fails:f,locked:true}:{fails:f}).catch(()=>{});
    return fail(lock?`กรอก PIN ผิด ${mf} ครั้ง บัญชีถูกล็อกแล้ว ติดต่อผู้ดูแลระบบ`:!canLock?'PIN ไม่ถูกต้อง':`PIN ไม่ถูกต้อง (เหลืออีก ${mf-f} ครั้งก่อนบัญชีถูกล็อก)`);
   }
   return fail(FB.msg(err));
  }
 };
 ($id('lCode').value?$id('lPin'):$id('lCode')).focus();
}
function logoutDS(msg){
 ME=null; MEU=null; stopData(); closeCameraModal(false); closeLightbox(); closeModal();
 showLogin=false; lgStage='code'; lgMsg=''; LG=null; afterLogin=''; openAfter='';
 UI.view='request';
 FB.auth.signOut().catch(()=>{});
 renderTopWho(); renderLogin(); render();
 if(msg) toast(msg);
}

/* ================= View 1: Public Design Request Form ================= */
function vRequest(){
 if(lastDone){
  const j=DB.jobs.find(x=>x.id===lastDone)||lastDone;
  const pr=lastPhotoRes&&lastPhotoRes.jobId===j.id?lastPhotoRes:null;
  const phNote=pr&&pr.total?(pr.failed.length
   ?`<div class="note warn" style="text-align:left;margin:12px 0"><div>บันทึกใบแจ้งงานแล้ว แต่อัปโหลดรูปไม่สำเร็จ ${pr.failed.length} จาก ${pr.total} รูป</div><div style="margin-top:8px"><button class="btn sm pri" id="dRetryPh" type="button">ลองอัปโหลดรูปที่เหลือ (${pr.failed.length} รูป)</button></div></div>`
   :`<div class="note ok" style="text-align:left;margin:12px 0">แนบรูปภาพหน้างานแล้ว ${pr.ok} รูป</div>`):'';
  return `<div class="card done-card"><div class="ok-ic">${ico('check')}</div><h1 style="margin:0">ส่งคำขอแจ้งงานออกแบบแล้ว</h1><p class="m" style="margin:4px 0 6px">เลขที่ใบงาน</p>
   <div class="bigno" id="dNo">${esc(j.id)}</div>
   <div><button class="btn sm" id="dCopy" type="button">คัดลอกเลขที่ใบงาน</button></div>
   <div class="info">
    <div><small>ผู้แจ้ง / แผนก</small>${esc(j.user.name)} (${esc(j.user.dept)})</div>
    <div><small>เครื่องจักร</small>${esc(mName(j))}</div>
    <div><small>Category</small>${esc(j.cat)}</div>
    <div><small>ต้องการภายใน</small>${thDate(j.due)}</div>
    <div class="wide"><small>ความต้องการ</small>${esc(j.need)}</div>
   </div>${phNote}
   <div class="actions" style="justify-content:center">${ME?`<button class="btn" type="button" onclick="openJob('${esc(j.id)}')">เปิดดูใบงาน</button>`:''}<button class="btn pri" id="dNew" type="button">แจ้งงานใบใหม่</button></div></div>`;
 }
 return `<h1>แจ้งงานออกแบบและผลิต</h1><p class="sub">สำหรับส่งคำขอถึงทีม Design · ไม่ต้องเข้าสู่ระบบ · บันทึกแล้วระบบจะรันเลขที่ใบงานให้อัตโนมัติ</p>
 <form class="card mt" id="rf" novalidate style="max-width:980px">
  <div class="rf-sec"><h2><span class="sn">1</span>ข้อมูลผู้แจ้ง</h2>
   <div class="fgrid">
    <label class="f"><span class="flb">ชื่อ-นามสกุล<b class="reqm">*</b></span><input name="uname" autocomplete="name" value="${esc(MEU?MEU.name:'')}"></label>
    <label class="f"><span class="flb">วันที่แจ้ง<b class="reqm">*</b></span><input name="date" type="date" value="${TODAY_S}"></label>
    <label class="f"><span class="flb">แผนก<b class="reqm">*</b></span><select name="dept" id="rfDept"><option value="">– เลือกแผนก –</option>${opt(DEPTS.map(x=>[x,x]),'')}</select></label>
    <label class="f"><span class="flb">พื้นที่<b class="reqm">*</b></span><select name="area" id="rfArea"><option value="">– เลือกพื้นที่ –</option>${opt(Object.values(ZONES).map(z=>[z,z]),'')}<option value="อื่น ๆ">อื่น ๆ</option></select></label>
   </div>
  </div>
  <div class="rf-sec"><h2><span class="sn">2</span>ข้อมูลเครื่องจักร / อุปกรณ์</h2>
   <div class="fgrid-mc">
    <label class="f wide"><span class="flb">รหัส / ชื่อเครื่องจักร<b class="reqm">*</b></span>
     <div class="cbx"><input type="text" name="mq" id="rfMq" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="rfMList" autocomplete="off" placeholder="พิมพ์รหัสหรือชื่อเครื่อง (เช่น CTS-009) หรือเลือก 'อื่น ๆ / ไม่อยู่ในทะเบียน'"><input type="hidden" name="m" id="rfM"><ul id="rfMList" class="cblist" role="listbox" hidden></ul></div>
    </label>
    <label class="f" id="wMname" hidden><span class="flb">ระบุชื่อเครื่องจักร / อุปกรณ์<b class="reqm">*</b></span><input name="mname" placeholder="เช่น โต๊ะประกอบ, Jig ตรวจสอบ"></label>
    <label class="f"><span class="flb">Machine Code / รุ่น<b class="reqm">*</b></span><input name="model" id="rfModel" placeholder="เลือกเครื่องแล้วเติมอัตโนมัติ หรือกรอกเอง"></label>
   </div>
   <div class="note mt" id="rfMinfo" style="margin-top:8px">ยังไม่ได้เลือกเครื่อง (พิมพ์เพื่อค้นหา หรือเลือก "อื่น ๆ / ไม่อยู่ในทะเบียน")</div>
  </div>
  <div class="rf-sec"><h2><span class="sn">3</span>รายละเอียดความต้องการและรูปภาพหน้างาน</h2>
   <div class="fgrid">
    <label class="f"><span class="flb">Category<b class="reqm">*</b></span><select name="cat" id="rfCat"><option value="">– เลือก Category –</option>${opt(REQ_CATS.map(x=>[x,x]),'')}</select><span class="hint" id="catHint">เลือก Category ก่อน แล้วจึงเลือก Job Type</span></label>
    <label class="f"><span class="flb">จำนวน<b class="reqm">*</b></span><input name="qty" type="number" min="1" value="1"></label>
    <label class="f"><span class="flb">ต้องการภายในวันที่<b class="reqm">*</b></span><input name="due" type="date" value="${dOff(14)}"></label>
    <div class="f wide" style="font-size:13.5px;font-weight:600;color:var(--muted)"><span class="flb">Job Type (เลือกได้หลายข้อ)<b class="reqm">*</b></span>
     <div class="jtg" id="gJt">${Object.entries(JT_BY_CAT).map(([c,a])=>`<span class="jtc" data-cat="${c}" hidden>${a.map(([k,v])=>`<label class="sw"><input type="checkbox" name="jt" value="${k}"> ${k} ${v}</label>`).join('')}</span>`).join('')}<span class="m" id="jtEmpty">เลือก Category ก่อน</span></div>
    </div>
    <label class="f wide"><span class="flb">ความต้องการ<b class="reqm">*</b></span><textarea name="need" maxlength="1000" placeholder="อธิบายชิ้นงาน อุปกรณ์ การปรับปรุง หรือผังพื้นที่ที่ต้องการ"></textarea></label>
    <label class="f wide"><span class="flb">สาเหตุเบื้องต้น<b class="reqm">*</b> <span class="hint">(ทำไมจึงเกิดปัญหาหรือต้องการทำชิ้นงานนี้)</span></span><textarea name="cause" maxlength="1000" placeholder="เช่น ชิ้นส่วนสึกหรอจนชิ้นงานติดขัด เกิดซ้ำทุกกะ"></textarea></label>
   </div>
   <div class="ph-block">
    <div class="ph-head"><span class="ph-label">รูปภาพหน้างาน / แบบร่าง <span class="m">(ไม่บังคับ · แนบได้ไม่จำกัด)</span></span><span class="ph-cnt" id="phCnt" hidden></span></div>
    <div class="ph-bar">
     <button type="button" class="btn ph-btn" id="phCamBtn">${PH_ICO.cam}<span>ถ่ายรูปหน้างาน</span></button>
     <button type="button" class="btn ph-btn" id="phPickBtn">${PH_ICO.img}<span>แนบรูปภาพ</span></button>
     <input type="file" id="phPick" accept="image/*" multiple hidden>
    </div>
    <div class="ph-prog" id="phProg" role="status" hidden><span id="phProgT"></span><div class="ph-pbar"><i id="phProgB"></i></div></div>
    <div class="ph-grid" id="phGrid" hidden></div>
   </div>
  </div>
  <div class="rf-sec"><h2><span class="sn">4</span>การประเมินเบื้องต้น</h2>
   <div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);margin-bottom:6px"><span class="flb">ประเมินความเร่งด่วนเบื้องต้น (Initial Urgency)<b class="reqm">*</b></span></div>
   <div class="opts" id="gUrg">${Object.entries(IURG).map(([k,v])=>`<label class="opt"><input type="radio" name="iurg" value="${k}"><span><b>${v[0]}</b><small>Job Level เริ่มต้น: ${URG[v[1]][0]} (ทีม Design ปรับได้ภายหลัง)</small></span></label>`).join('')}</div>
   <label class="sw" style="margin:14px 0 0"><input type="checkbox" name="src5s"> งานนี้เกิดจากรอบตรวจ 5ส</label>
   <div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);margin:14px 0 6px"><span class="flb">แก้ไข TPM หรือไม่<b class="reqm">*</b></span></div>
   <div class="opts" id="gTpm"><label class="opt"><input type="radio" name="tpm" value="1"><span><b>ใช่</b><small>เป็นการแก้ไขจากกิจกรรม TPM (เช่น ป้าย F-Tag)</small></span></label><label class="opt"><input type="radio" name="tpm" value="0"><span><b>ไม่ใช่</b></span></label></div>
  </div>
  <div class="actions"><button type="button" class="btn" id="rfReset">ล้างฟอร์ม</button><button type="submit" class="btn pri" id="rfGo">ส่งคำขอแจ้งงาน</button></div>
 </form>`;
}
function bindRequest(){
 if($id('dNew')){
  $id('dNew').onclick=()=>{lastDone=null;lastPhotoRes=null;newPhotos=[];render();};
  $id('dCopy').onclick=()=>{const t=$id('dNo').textContent;try{navigator.clipboard.writeText(t).then(()=>toast('คัดลอก '+t+' แล้ว'));}catch(e){}};
  if($id('dRetryPh')&&lastPhotoRes){
   $id('dRetryPh').onclick=async()=>{
    const btn=$id('dRetryPh'), pr=lastPhotoRes, todo=pr.failed.slice(); if(!todo.length) return;
    btn.disabled=true; const still=[];
    for(let i=0;i<todo.length;i++){
     btn.textContent=`กำลังอัปโหลดรูป ${i+1}/${todo.length}…`;
     try{await FB.photos.add({jobId:pr.jobId,data:todo[i].photo.data,name:todo[i].photo.name,at:new Date().toISOString(),by:pr.by,tag:'req'}); pr.ok++;}
     catch(e){still.push({photo:todo[i].photo,err:FB.msg(e)});}
    }
    pr.failed=still; toast(still.length?`อัปโหลดไม่สำเร็จ ${still.length} รูป`:`อัปโหลดรูปครบแล้ว (${pr.ok} รูป)`); render();
   };
  }
  return;
 }
 const f=$id('rf'); if(!f) return;
 const mq=$id('rfMq'), mHid=$id('rfM'), mL=$id('rfMList'), mInfo=$id('rfMinfo'), wMname=$id('wMname'), mModelIn=$id('rfModel');
 let mHits=[], mAct=-1, phBusy=false;
 const zScope=()=>{const a=$id('rfArea').value; return Object.keys(ZONES).find(k=>ZONES[k]===a)||'';};
 const mOpen=on=>{mL.hidden=!on; mq.setAttribute('aria-expanded',on?'true':'false'); if(!on) mAct=-1;};
 const mPaint=()=>{mL.querySelectorAll('[role=option]').forEach((li,i)=>li.classList.toggle('act',i===mAct));};
 const mRender=()=>{
  const q=mq.value.trim().toLowerCase(), zs=zScope();
  mHits=ASSETS.filter(a=>(!zs||a.z===zs)&&(!q||a.id.toLowerCase().includes(q)||a.name.toLowerCase().includes(q))).slice(0,50);
  const items=[{id:'_other',name:'อื่น ๆ / ไม่อยู่ในทะเบียน',z:''},...mHits];
  mL.innerHTML=items.map((a,i)=>`<li role="option" data-id="${esc(a.id)}"><b>${a.id==='_other'?'อื่น ๆ':esc(a.id)}</b><span>${esc(a.name)}</span><small>${esc(ZSHORT[a.z]||'')}</small></li>`).join('');
  mAct=q&&mHits.length?1:-1; mOpen(true); mPaint();
 };
 const mPick=id=>{
  mHid.value=id;
  if(id==='_other'){
   mq.value='อื่น ๆ / ไม่อยู่ในทะเบียน'; wMname.hidden=false; mModelIn.value=''; mInfo.textContent='กรอกชื่อเครื่องจักร / อุปกรณ์ และรุ่นในช่องด้านบน';
  }else{
   const a=asset(id); if(!a) return;
   mq.value=`${a.id}  ${a.name}`; wMname.hidden=true; mModelIn.value=a.code||a.id;
   if(!$id('rfArea').value&&ZONES[a.z]) $id('rfArea').value=ZONES[a.z];
   mInfo.innerHTML=`<b>${esc(a.id)}</b> ${esc(a.name)} · รุ่น ${esc(a.model||'–')} · ${esc(ZONES[a.z]||'')}`;
  }
  mq.classList.remove('err'); mOpen(false);
 };
 mq.addEventListener('focus',mRender);
 mq.addEventListener('input',()=>{mHid.value='';mRender();});
 mq.addEventListener('keydown',e=>{
  const opts=[...mL.querySelectorAll('[role=option]')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(mL.hidden)return mRender();if(!opts.length)return;mAct=(mAct+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;mPaint();}
  else if(e.key==='Enter'&&!mL.hidden&&opts[mAct]){e.preventDefault();mPick(opts[mAct].dataset.id);}
  else if(e.key==='Escape'&&!mL.hidden){e.preventDefault();mOpen(false);}
 });
 mL.addEventListener('pointerdown',e=>{const li=e.target.closest('[data-id]');if(!li)return;e.preventDefault();mPick(li.dataset.id);});
 mq.addEventListener('blur',()=>setTimeout(()=>mOpen(false),140));
 $id('rfDept').onchange=()=>{const z=DEPT_AREA[$id('rfDept').value]; if(z&&!$id('rfArea').value) $id('rfArea').value=ZONES[z];};
 $id('rfCat').onchange=()=>{
  const c=$id('rfCat').value;
  f.querySelectorAll('.jtc').forEach(g=>{const on=g.dataset.cat===c;g.hidden=!on;if(!on)g.querySelectorAll('input').forEach(x=>x.checked=false);});
  $id('jtEmpty').hidden=!!c; $id('catHint').textContent=c?CAT_HINT[c]:'เลือก Category ก่อน แล้วจึงเลือก Job Type';
 };
 /* Photo queue (live camera + gallery) */
 const phGrid=$id('phGrid'),phCnt=$id('phCnt'),phProg=$id('phProg'),phProgT=$id('phProgT'),phProgB=$id('phProgB');
 const setPhProg=(txt,pct)=>{phProg.hidden=!txt;if(txt){phProgT.textContent=txt;phProgB.style.width=(pct||0)+'%';}};
 const setPhBusy=on=>{phBusy=on;['#phCamBtn','#phPickBtn','#rfGo','#rfReset'].forEach(s=>{const el=$(s);if(el)el.disabled=on;});};
 const paintPhotos=()=>{
  phCnt.hidden=!newPhotos.length; phCnt.textContent=`แนบแล้ว ${newPhotos.length} รูป`;
  phGrid.hidden=!newPhotos.length;
  phGrid.innerHTML=newPhotos.map((p,i)=>`<div class="ph-item"><button type="button" class="ph-tile" data-nlb="${i}"><img src="${p.data}" alt="${esc(p.name)}"></button><button type="button" class="ph-del" data-ndel="${p.id}" title="ลบรูปนี้">×</button></div>`).join('');
 };
 const queueFiles=async list=>{
  const files=[...(list||[])]; if(!files.length||phBusy) return;
  setPhBusy(true); let fail=0;
  try{for(let i=0;i<files.length;i++){
   setPhProg(`กำลังเตรียมรูป ${i+1}/${files.length}…`,Math.round((i+.5)/files.length*100));
   try{const r=await FB.photos.compress(files[i]); newPhotos.push({id:++phSeq,...r}); paintPhotos();}catch(e){fail++;}
  }}finally{setPhProg('',0);setPhBusy(false);}
  if(fail) toast(`ไม่สามารถอ่านไฟล์รูปได้ ${fail} ไฟล์`);
 };
 $id('phCamBtn').onclick=()=>{if(!phBusy)openCameraModal({onSnap:p=>{newPhotos.push({id:++phSeq,...p});paintPhotos();}});};
 $id('phPickBtn').onclick=()=>{if(!phBusy)$id('phPick').click();};
 $id('phPick').onchange=e=>{queueFiles(e.target.files);e.target.value='';};
 phGrid.onclick=e=>{
  const del=e.target.closest('[data-ndel]'); if(del){if(phBusy)return;newPhotos=newPhotos.filter(p=>p.id!==+del.dataset.ndel);paintPhotos();return;}
  const tile=e.target.closest('[data-nlb]'); if(tile) openLightbox(newPhotos,+tile.dataset.nlb);
 };
 paintPhotos();
 $id('rfReset').onclick=()=>{if(confirm('ล้างข้อมูลที่กรอกไว้ทั้งหมด?')){newPhotos=[];render();}};
 f.onsubmit=async e=>{
  e.preventDefault(); if(phBusy) return;
  f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
  const E=f.elements, need=['uname','date','dept','area','cat','qty','due','need','cause'];
  if(!mHid.value){mq.classList.add('err');}
  if(mHid.value==='_other') need.push('mname');
  if(!mModelIn.value.trim()) need.push('model');
  const miss=need.filter(k=>!String(E[k].value||'').trim()||(k==='qty'&&!(+E.qty.value>0)));
  miss.forEach(k=>E[k].classList.add('err'));
  if(!mHid.value) miss.push('m');
  if(!f.querySelector('[name=jt]:checked')){$id('gJt').classList.add('err');miss.push('jt');}
  if(!f.querySelector('[name=iurg]:checked')){$id('gUrg').classList.add('err');miss.push('iurg');}
  if(!f.querySelector('[name=tpm]:checked')){$id('gTpm').classList.add('err');miss.push('tpm');}
  if(miss.length){toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง`);const first=f.querySelector('.err');first&&first.scrollIntoView({block:'center'});return;}
  setPhBusy(true);
  try{
   const jt=[...f.querySelectorAll('[name=jt]:checked')].map(x=>x.value);
   const iurg=f.querySelector('[name=iurg]:checked').value;
   const other=mHid.value==='_other';
   const at=E.date.value+'T'+nowL(0).slice(11);
   const j={
    id:'', cat:E.cat.value, jt, sec:'', support:'', route:hasDesign(jt)?'DI':'II',
    src5s:!!f.querySelector('[name=src5s]:checked'), tpm:f.querySelector('[name=tpm]:checked').value==='1',
    iurg, urg:IURG[iurg][1], m:other?'':mHid.value, mname:other?E.mname.value.trim():'', model:mModelIn.value.trim(),
    qty:+E.qty.value, need:E.need.value.trim(), cause:E.cause.value.trim(), due:E.due.value,
    created:E.date.value, createdAt:at, step:0, times:[], by:[], hold:'', designer:'', toolman:'',
    cost:0, costNote:'', qfiles:[], dfiles:[], qnote:'',
    user:{name:E.uname.value.trim(), date:E.date.value, area:E.area.value, dept:E.dept.value},
    log:[{d:at, t:`สร้างคำขอแจ้งงานโดย ${E.uname.value.trim()}`}]
   };
   const id=await addDesignJob(j);
   let ok=0; const failed=[];
   if(newPhotos.length){
    for(let i=0;i<newPhotos.length;i++){
     setPhProg(`กำลังอัปโหลดรูป ${i+1}/${newPhotos.length}…`,Math.round((i+1)/newPhotos.length*100));
     try{await FB.photos.add({jobId:id,data:newPhotos[i].data,name:newPhotos[i].name,at:new Date().toISOString(),by:j.user.name,tag:'req'});ok++;}
     catch(err){failed.push({photo:newPhotos[i],err:FB.msg(err)});}
    }
    lastPhotoRes={jobId:id,total:newPhotos.length,ok,failed,by:j.user.name};
   }else lastPhotoRes=null;
   lastDone=j; newPhotos=[]; setPhProg('',0); setPhBusy(false);
   render(); window.scrollTo(0,0); toast(`ส่งคำขอ ${id} แล้ว`);
  }catch(err){setPhProg('',0);setPhBusy(false);toast(FB.msg(err));}
 };
}

/* ================= Slicers (Shared by List & Analytics) ================= */
function slVal(j,k){
 switch(k){
  case 'cat': return j.cat;
  case 'dept': return j.user.dept;
  case 'sub': return subStatus(j);
  case 'lvl': return String(j.urg);
  case 'subjob': return subJob(j);
  case 'des': return j.designer||'-';
  case 'tool': return j.toolman||'-';
  case 'finM': return closeAt(j)?'M'+closeAt(j).slice(5,7):'blank';
  case 'sec': return j.sec||'-';
  case 'jt': return (j.jt&&j.jt.length)?j.jt:['-'];
  case 'sup': return j.support||'-';
  case 'cost': return j.cost>0?'y':'n';
  case 'iurg': return j.iurg;
  case 'src': return j.src5s===true?'y':j.src5s===false?'n':'u';
 }
}
function slMatch(j,k,sel){
 if(!sel||!sel.length) return true;
 if(k==='reg'){
  const ys=sel.filter(v=>v[0]==='Y'), ms=sel.filter(v=>v[0]==='M');
  return (!ys.length||ys.includes('Y'+j.created.slice(0,4)))&&(!ms.length||ms.includes('M'+j.created.slice(5,7)));
 }
 return [].concat(slVal(j,k)).some(v=>sel.includes(v));
}
const SLICERS = [
 {k:'reg',t:'Register',c:'#4472c4',w:2,items:()=>[...[...new Set(DB.jobs.map(j=>j.created.slice(0,4)))].sort().map(y=>['Y'+y,y]),...MON_EN.map((m,i)=>['M'+pad(i+1),m])]},
 {k:'sec',t:'Section',c:'#4472c4',w:1,items:()=>SECTIONS.map(x=>[x,x])},
 {k:'cat',t:'Category',c:'#5b9bd5',w:1,items:()=>CATS.map(x=>[x,x])},
 {k:'dept',t:'Department',c:'#5f9e3c',w:1,items:()=>DEPTS.map(x=>[x,x])},
 {k:'sub',t:'Sub Status',c:'#e46c1f',w:3,items:()=>SUBS.map(x=>[x,x])},
 {k:'jt',t:'Job Type',c:'#2e8b8b',w:2,items:()=>[...Object.keys(JT).map(k=>[k,jtName(k)]),['-','- (04–06 / ไม่ระบุ)']]},
 {k:'src',t:'ที่มาของงาน',c:'#7a4fa3',w:1,items:()=>[['y','จากรอบตรวจ 5ส'],['n','งานปกติ'],['u','ไม่ระบุ']]},
 {k:'iurg',t:'Initial Urgency',c:'#c0504d',w:1,items:()=>Object.entries(IURG).map(([k,v])=>[k,v[0]])},
 {k:'lvl',t:'Job Level',c:'#f2b705',tc:'#22303a',w:1,items:()=>[4,3,2,1].map(u=>[String(u),URG[u][0]])},
 {k:'subjob',t:'Sub Job',c:'#f2b705',tc:'#22303a',w:1,items:()=>[['-','-'],['01 In-house','01 In-house'],['02 Outsource','02 Outsource'],['All','All']]},
 {k:'des',t:'Design Team',c:'#7f8c8d',w:2,items:()=>[['-','-'],['All','All'],...[...new Set([...DESIGN_TEAM(),...DB.jobs.map(j=>j.designer).filter(x=>x&&x!=='All')])].sort().map(x=>[x,x])]},
 {k:'tool',t:'Tooling Team',c:'#7f8c8d',w:2,items:()=>[['-','-'],['All','All'],...[...new Set([...TOOLING_TEAM(),...DB.jobs.map(j=>j.toolman).filter(x=>x&&x!=='All')])].sort().map(x=>[x,x])]},
 {k:'sup',t:'Support By',c:'#7f8c8d',w:2,items:()=>[['-','-'],...ALL_PEOPLE().map(x=>[x,x])]},
 {k:'finM',t:'Finished Month',c:'#5a7394',w:3,items:()=>[...MON_EN.map((m,i)=>['M'+pad(i+1),m]),['blank','(ยังไม่เสร็จ)']]},
 {k:'cost',t:'ค่าใช้จ่าย',c:'#7a4fa3',w:1,items:()=>[['y','มีค่าใช้จ่าย'],['n','ไม่มีค่าใช้จ่าย']]}
];
function fJobs(except,withSearch){
 const sel=UI.F.sel, q=withSearch?UI.F.q.trim().toLowerCase():'';
 return DB.jobs.filter(j=>SLICERS.every(s=>s.k===except||slMatch(j,s.k,sel[s.k]))&&(!q||[j.id,j.need,j.user.name,mName(j),j.cause,j.designer,j.toolman,j.support,j.user.dept].join(' ').toLowerCase().includes(q)));
}
function slCount(k,v,base){return base.filter(j=>k==='reg'?(v[0]==='Y'?j.created.slice(0,4)===v.slice(1):j.created.slice(5,7)===v.slice(1)):[].concat(slVal(j,k)).includes(v)).length;}
function tog(k,v){const a=UI.F.sel[k]=UI.F.sel[k]||[];const i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);render();}
function clrS(k){if(k)UI.F.sel[k]=[];else UI.F.sel={};render();}
function slicerPanel(){
 const nAct=SLICERS.filter(s=>(UI.F.sel[s.k]||[]).length).length;
 return `<div class="slbar"><div class="row between"><b>ตัวกรอง (Slicers)</b><div class="row">${nAct?`<span class="m">ใช้งานอยู่ ${nAct} ตัวกรอง</span><button class="btn sm" onclick="clrS()">ล้างทั้งหมด</button>`:'<span class="m">คลิกเพื่อกรองหลายมิติแบบ Excel</span>'}<button class="btn sm" onclick="UI.slHide=!UI.slHide;render()">${UI.slHide?'แสดงตัวกรอง ▾':'ซ่อนตัวกรอง ▴'}</button></div></div>
 ${UI.slHide?'':`<div class="slicers">${SLICERS.map(s=>{const sel=UI.F.sel[s.k]||[],base=fJobs(s.k);
  return `<div class="slc w${s.w}" style="--sc:${s.c};--stc:${s.tc||'#fff'}"><div class="slh"><b>${s.t}</b><button class="slx" ${sel.length?'':'disabled'} onclick="clrS('${s.k}')" title="ล้าง ${s.t}">✕</button></div>
  <div class="slg" style="grid-template-columns:repeat(${s.w},minmax(0,1fr))">${s.items().map(([v,l])=>{const n=slCount(s.k,v,base),on=sel.includes(v);
   return `<button class="sli ${sel.length?(on?'on':'off'):'all'}${!n&&!on?' empty':''}" onclick="tog('${s.k}','${esc(v)}')" title="${esc(l)}: ${n} งาน">${esc(l)}</button>`;}).join('')}</div></div>`;}).join('')}</div>`}</div>`;
}

/* ================= View 2: Machine-Style Overview Dashboard ================= */
function inPeriod(t){
 if(!t) return false;
 const y=TODAY.getFullYear(), m=TODAY.getMonth();
 if(UI.HF.p==='all') return true;
 if(UI.HF.p==='year') return t.startsWith(String(y));
 if(UI.HF.p==='month') return t.startsWith(y+'-'+pad(m+1));
 return parseD(t)>=new Date(y,m-2,1);
}
const pLabel = () => ({month:'เดือนนี้',m3:'3 เดือนล่าสุด',year:'ปีนี้',all:'ทั้งหมด'})[UI.HF.p]||'เดือนนี้';
function deptPiesDesign(L){
 const zones=Object.keys(ZONES).filter(z=>!UI.HF.z||z===UI.HF.z);
 const catOfPie=j=>INTERNAL_CATS.includes(j.cat)?'internal':j.cat;
 const C=2*Math.PI*35;
 const rows=zones.map(z=>{
  const js=L.filter(j=>zoneOf(j)===z);
  const segs=PIE_CATS.map(([k,lbl,col])=>({k,lbl,col,n:js.filter(j=>catOfPie(j)===k).length}));
  return {z,js,segs,done:js.filter(isDone).length};
 });
 const pie=r=>{
  const tot=r.js.length; let off=0, arcs='';
  if(tot>0){
   r.segs.filter(s=>s.n>0).forEach(s=>{
    const len=(s.n/tot)*C;
    arcs+=`<circle cx="50" cy="50" r="35" fill="none" stroke="${s.col}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
    off+=len;
   });
  }
  const tip=[ZONES[r.z],tot?`ทั้งหมด ${tot} งาน (เสร็จ ${r.done} · ค้าง ${tot-r.done})`:'ยังไม่มีงานในช่วงนี้',...r.segs.filter(s=>s.n>0).map(s=>`${s.lbl}: ${s.n} งาน (${Math.round(s.n/tot*100)}%)`)];
  return `<button type="button" class="pie-item ${tot?'':'zero'}" onclick="UI.F.sel={dept:['${ZDEPT[r.z]}']};go('list')" data-tip="${esc(tip.join('\n'))}">
   <svg class="pie-svg" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="35" fill="none" stroke="var(--hz-track)" stroke-width="18"/>
    <g transform="rotate(-90 50 50)">${arcs}</g>
    <text x="50" y="48" text-anchor="middle" class="pie-num">${tot}</text>
    <text x="50" y="63" text-anchor="middle" class="pie-unit">งาน</text>
   </svg>
   <b class="pie-name">${esc(ZSHORT[r.z])}</b>
   <small class="pie-sub">เสร็จ ${r.done} · ค้าง ${tot-r.done}</small>
  </button>`;
 };
 return `<div class="legend">${PIE_CATS.map(([,l,c])=>`<span><b style="background:${c}"></b>${l}</span>`).join('')}</div><div class="pie-grid ${rows.length===1?'one':''}">${rows.map(pie).join('')}</div>`;
}
function captureOpenDesignJobs(){
 const HF=UI.HF;
 const base=DB.jobs.filter(j=>(!HF.z||zoneOf(j)===HF.z)&&(!HF.c||j.cat===HF.c));
 const Q=base.filter(isActive).filter(j=>!HF.u||String(j.urg)===String(HF.u)).sort(prio);
 const cs=getComputedStyle(document.documentElement), cv=(k,fb)=>cs.getPropertyValue(k).trim()||fb;
 const bg=cv('--panel','#ffffff'),line=cv('--line2','#d8dde6'),ink=cv('--ink','#171a21'),muted=cv('--muted','#647084'),
  bad=cv('--bad','#dc2626'),warn=cv('--warn','#b45309'),claimInk=cv('--q-claim-ink','#c2410c'),pillBg=cv('--bad-soft','#fee2e2');
 const font='"IBM Plex Sans Thai",system-ui,sans-serif', mono='"IBM Plex Mono",monospace';
 const W=1040, padX=24, padTop=22, padBot=22, dpr=2;
 const rr=(ctx,x,y,w,h,r)=>{ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();};
 const trunc=(ctx,txt,maxW)=>{txt=String(txt||'');if(ctx.measureText(txt).width<=maxW)return txt;let s=txt;while(s.length>1&&ctx.measureText(s+'…').width>maxW)s=s.slice(0,-1);return s+'…';};
 const rowH=72, headH=86, gap=8;
 const bodyH=Q.length?Q.length*rowH+gap*(Q.length-1):96;
 const H=padTop+headH+bodyH+padBot;
 const canvas=document.createElement('canvas'); canvas.width=W*dpr; canvas.height=H*dpr;
 const ctx=canvas.getContext('2d'); ctx.scale(dpr,dpr);
 ctx.fillStyle=bg; rr(ctx,0,0,W,H,16); ctx.fill();
 ctx.strokeStyle=line; ctx.lineWidth=1; rr(ctx,.5,.5,W-1,H-1,16); ctx.stroke();
 ctx.textBaseline='top'; ctx.fillStyle=ink; ctx.font=`600 18px ${font}`;
 ctx.fillText(`งานที่ยังเปิด (${Q.length})`, padX, padTop);
 const fil=[HF.z?ZONES[HF.z]:'', HF.c||'', HF.u?(URG[HF.u]||[])[0]:''].filter(Boolean);
 ctx.fillStyle=muted; ctx.font=`400 13px ${font}`;
 ctx.fillText(`ข้อมูล ณ ${thDT(nowL(0))}${fil.length?' · '+fil.join(' / '):''}`, padX, padTop+26);
 ctx.textAlign='right'; ctx.fillStyle=muted; ctx.font=`500 12.5px ${font}`;
 ctx.fillText('Production Technology (Design)', W-padX, padTop+4); ctx.textAlign='left';
 const legY=padTop+52;
 const legs=[[cv('--q-claim-dot','#ea580c'),'รอมอบหมาย'],[cv('--q-wait-dot','#e5a000'),'รออนุมัติ / ใกล้กำหนด'],[cv('--q-late-dot','#d93025'),'เกินกำหนด'],[cv('--q-on-dot','#2b7de9'),'กำลังดำเนินการ']];
 let lx=padX; ctx.font=`400 12px ${font}`;
 legs.forEach(([col,lbl])=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(lx+4.5,legY+7.5,4.5,0,Math.PI*2);ctx.fill();ctx.fillStyle=muted;ctx.fillText(lbl,lx+14,legY+1);lx+=ctx.measureText(lbl).width+28;});
 let y=padTop+headH;
 if(!Q.length){
  ctx.fillStyle=cv('--panel2','#f8fafc'); rr(ctx,padX,y,W-padX*2,88,12); ctx.fill();
  ctx.textAlign='center'; ctx.fillStyle=ink; ctx.font=`600 15px ${font}`; ctx.fillText('ไม่มีงานค้างในเงื่อนไขนี้',W/2,y+34); ctx.textAlign='left';
 }else{
  const c1=padX+14, c2=padX+144, c3=padX+454, c4=padX+704, c5=W-padX-14;
  Q.forEach(j=>{
   const sg=qStageDesign(j), st=sg.st;
   const rBg=st==='on'?cv('--q-on-bg','#f0f7ff'):st==='late'?cv('--q-late-bg','#fef2f2'):st==='claim'?cv('--q-claim-bg','#fff5eb'):cv('--q-wait-bg','#fefce8');
   const rBd=st==='on'?cv('--q-on-bd','rgba(21,94,199,.16)'):st==='late'?cv('--q-late-bd','rgba(198,40,40,.18)'):st==='claim'?cv('--q-claim-bd','rgba(217,119,6,.18)'):cv('--q-wait-bd','rgba(161,92,0,.16)');
   ctx.fillStyle=rBg; rr(ctx,padX,y,W-padX*2,rowH,10); ctx.fill();
   ctx.strokeStyle=rBd; ctx.lineWidth=1; rr(ctx,padX+.5,y+.5,W-padX*2-1,rowH-1,10); ctx.stroke();
   const ry=y+11;
   ctx.fillStyle=ink; ctx.font=`600 13.5px ${mono}`; ctx.fillText(j.id,c1,ry);
   ctx.fillStyle=muted; ctx.font=`400 11.5px ${font}`; ctx.fillText(thDate(j.created),c1,ry+20);
   if(j.urg===4){ctx.font=`600 10.5px ${font}`;const uw=ctx.measureText('Super High').width+14;ctx.fillStyle=pillBg;rr(ctx,c1,ry+37,uw,18,99);ctx.fill();ctx.fillStyle=bad;ctx.fillText('Super High',c1+7,ry+39);}
   ctx.fillStyle=ink; ctx.font=`600 13.5px ${font}`; ctx.fillText(trunc(ctx,j.need,296),c2,ry);
   ctx.fillStyle=muted; ctx.font=`400 12px ${font}`; ctx.fillText(trunc(ctx,`${j.cat} · ${mName(j)}`,296),c2,ry+21);
   const c=cur(j), stepLbl=c?`(${c}) ${STEPS[c].n.split(' – ')[1]||STEPS[c].n}`:'ปิดงาน';
   const who=[j.designer,j.toolman].filter(Boolean).join(', ')||'ยังไม่มีผู้รับผิดชอบ';
   ctx.fillStyle=ink; ctx.font=`600 12.5px ${font}`; ctx.fillText(trunc(ctx,stepLbl,236),c3,ry+1);
   ctx.fillStyle=muted; ctx.font=`400 12px ${font}`; ctx.fillText(trunc(ctx,who,236),c3,ry+21);
   ctx.fillStyle=muted; ctx.font=`400 11px ${font}`; ctx.fillText('แผนก',c4,ry+1);
   ctx.fillStyle=ink; ctx.font=`600 13px ${font}`; ctx.fillText(trunc(ctx,deptShort(j.user.dept),108),c4,ry+18);
   ctx.textAlign='right';
   ctx.fillStyle=st==='late'?bad:st==='claim'?claimInk:st==='wait'?warn:ink;
   ctx.font=`600 14px ${font}`; ctx.fillText(sg.val,c5,ry);
   ctx.fillStyle=muted; ctx.font=`400 11.5px ${font}`; ctx.fillText(sg.lbl,c5,ry+21);
   ctx.textAlign='left';
   y+=rowH+gap;
  });
 }
 const d=new Date(), p2=n=>String(n).padStart(2,'0');
 const fname=`design-open-jobs-${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.png`;
 canvas.toBlob(async blob=>{
  if(!blob) return toast('สร้างภาพไม่สำเร็จ');
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  let copied=false;
  try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);copied=true;}}catch(e){}
  toast(copied?'บันทึกภาพงานที่ยังเปิดและคัดลอกลงคลิปบอร์ดแล้ว (วางใน Teams/LINE ได้เลย)':'บันทึกภาพงานที่ยังเปิดแล้ว ('+fname+')');
 },'image/png');
}

/* Monthly analytics charts (preserved from pt-workspace, safe on empty data) */
const DIMS = {
 cat:{t:'Category',items:()=>CATS,val:j=>[j.cat],sk:'cat'},
 jt:{t:'Job Type',items:()=>Object.keys(JT),val:j=>(j.jt&&j.jt.length)?j.jt:['-'],sk:'jt',lbl:k=>k==='-'?'- (04–06 / ไม่ระบุ)':jtName(k)},
 dept:{t:'Department',items:()=>DEPTS,val:j=>[j.user.dept],sk:'dept'},
 iurg:{t:'Initial Urgency',items:()=>Object.keys(IURG),val:j=>[j.iurg],sk:'iurg',lbl:k=>IURG[k]?IURG[k][0]:k}
};
const DIMS3 = {...DIMS, sj:{t:'Sub Job',items:()=>['01 In-house','02 Outsource','All','-'],val:j=>[subJob(j)],sk:'subjob'}};
function monthData(base,k){
 const end=k+'-31', reg=base.filter(j=>j.created.slice(0,7)===k);
 const closed=base.filter(j=>closeAt(j).slice(0,7)===k), canc=closed.filter(j=>j.hold==='cancel'), fin=closed.filter(isDone);
 const same=fin.filter(j=>j.created.slice(0,7)===k), old=fin.filter(j=>j.created.slice(0,7)!==k);
 const backlog=base.filter(j=>j.created<=end&&(!closeAt(j)||closeAt(j).slice(0,10)>end)).length;
 return {k,reg,closed,canc,fin,same,old,backlog};
}
function monthChart(md,selK){
 const W=760,H=260,L=34,R=10,T=22,B=34,n=Math.max(1,md.length),gw=(W-L-R)/n,bw=Math.min(26,gw*0.3);
 const mx=Math.max(5,...md.map(m=>Math.max(m.reg.length,m.closed.length,m.backlog))); const top=Math.ceil(mx/10)*10;
 const y=v=>T+(H-T-B)*(1-v/top);
 let g=''; for(let v=0;v<=top;v+=top/5) g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${Math.round(v)}</text>`;
 const pts=md.map((m,i)=>[L+gw*i+gw/2,y(m.backlog)]);
 const bars=md.map((m,i)=>{
  const cx=L+gw*i+gw/2,x1=cx-bw-2,x2=cx+2,on=m.k===selK,a=m.same.length,b=m.old.length,c=m.canc.length;
  const seg=(x,v0,v,cls,tip)=>v?`<rect x="${x}" y="${y(v0+v)}" width="${bw}" height="${y(v0)-y(v0+v)}" class="${cls}"><title>${tip}</title></rect>`:'';
  return `<g class="mg${on?' on':''}" onclick="UI.mSel=UI.mSel==='${m.k}'?null:'${m.k}';render()">
   <rect x="${L+gw*i+2}" y="${T-14}" width="${gw-4}" height="${H-T-B+42}" class="hit"/>
   ${seg(x1,0,m.reg.length,'b-reg',`งานเข้า ${m.reg.length}`)}<text x="${x1+bw/2}" y="${y(m.reg.length)-4}" class="vl" text-anchor="middle">${m.reg.length||''}</text>
   ${seg(x2,0,a,'b-same',`เสร็จเดือนนี้ ${a}`)}${seg(x2,a,b,'b-old',`เคลียร์ค้าง ${b}`)}${seg(x2,a+b,c,'b-can',`Cancelled ${c}`)}
   <text x="${x2+bw/2}" y="${y(a+b+c)-4}" class="vl" text-anchor="middle">${a+b+c||''}</text>
   <text x="${cx}" y="${H-B+18}" class="ax${on?' axon':''}" text-anchor="middle">${MON_EN[+m.k.slice(5)-1]}</text></g>`;
 }).join('');
 const line=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" class="bl"/>`+pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="bld"><title>งานค้างสิ้นเดือน ${md[i].backlog}</title></circle>`).join('');
 return `<div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}">${g}${bars}${line}</svg></div>
 <div class="legend"><span><b style="background:var(--info)"></b>งานเข้า</span><span><b style="background:var(--ok)"></b>เสร็จในเดือน</span><span><b style="background:#9fd3ae"></b>เคลียร์ค้าง</span><span><b style="background:var(--idle)"></b>Cancelled</span><span><b style="background:#e46c1f;height:3px;vertical-align:3px"></b>งานค้างสิ้นเดือน</span></div>`;
}
function shareBlock(title,list,dim,mk,mode){
 const D=DIMS[dim],c={}; list.forEach(j=>D.val(j).forEach(v=>c[v]=(c[v]||0)+1));
 const keys=[...D.items(),...Object.keys(c).filter(k=>!D.items().includes(k))].filter(k=>c[k]), n=list.length;
 if(!n) return `<div><h4>${title} (0)</h4><p class="empty">ไม่มีงาน</p></div>`;
 const lb=k=>D.lbl?D.lbl(k):k, col=k=>PAL[(D.items().indexOf(k)+PAL.length)%PAL.length];
 return `<div><h4>${title} (${n} งาน)</h4><div class="sbarx">${keys.map(k=>`<i style="flex:${c[k]};background:${col(k)}" title="${esc(lb(k))}: ${c[k]}"></i>`).join('')}</div>
  <ul class="shl">${keys.sort((a,b)=>c[b]-c[a]).map(k=>`<li onclick="drill('${D.sk}','${esc(k)}','${mk}','${mode}')"><b style="background:${col(k)}"></b><span>${esc(lb(k))}</span><em>${c[k]}</em><small>${Math.round(c[k]/n*100)}%</small></li>`).join('')}</ul></div>`;
}
function drill(sk,v,mk,mode){UI.F.sel={};UI.F.sel[sk]=[v];if(mk.length===4){if(mode==='reg')UI.F.sel.reg=['Y'+mk];}else if(mode==='reg')UI.F.sel.reg=['Y'+mk.slice(0,4),'M'+mk.slice(5)];else UI.F.sel.finM=['M'+mk.slice(5)];go('list');}
function monthPanel(m,dim){
 const lbl=m.k.length===4?'ทั้งปี '+(+m.k+543):TH_MF[+m.k.slice(5)-1]+' '+(+m.k.slice(0,4)+543);
 return `<div class="mpanel"><div class="row between"><h3 style="margin:0">สัดส่วนงาน${m.k.length===4?'':'เดือน'} ${lbl}</h3>
  <div class="seg">${Object.entries(DIMS).map(([k,d])=>`<button class="${dim===k?'on':''}" onclick="UI.mDim='${k}';render()">${d.t}</button>`).join('')}</div></div>
  <p class="note" style="margin:6px 0 10px">งานเข้า ${m.reg.length} งาน | ปิดงาน ${m.closed.length} งาน | งานค้าง ${m.backlog} งาน</p>
  <div class="cols2">${shareBlock('งานเข้า',m.reg,dim,m.k,'reg')}${shareBlock('งานที่ปิด',m.closed,dim,m.k,'fin')}</div></div>`;
}
function cohortData(base,Y){
 const ks=[]; if(base.some(j=>+j.created.slice(0,4)<Y)) ks.push('prev');
 const lastM=Y===TODAY.getFullYear()?TODAY.getMonth()+1:12; for(let m=1;m<=lastM;m++) ks.push(Y+'-'+pad(m));
 return ks.map(k=>{
  const list=base.filter(j=>k==='prev'?+j.created.slice(0,4)<Y:j.created.slice(0,7)===k);
  const fin=list.filter(isDone), can=list.filter(j=>j.hold==='cancel'), open=list.filter(isActive);
  const lt=fin.map(j=>Math.max(0,diff(doneAt(j).slice(0,10),j.created))).sort((a,b)=>a-b);
  return {k,lbl:k==='prev'?'ยกมา':MON_EN[+k.slice(5)-1],list,fin,can,open,pct:list.length?Math.round((fin.length+can.length)/list.length*100):null,med:lt.length?(lt.length%2?lt[(lt.length-1)/2]:Math.round((lt[lt.length/2-1]+lt[lt.length/2])/2)):null};
 });
}
function tog5s(k){if(!isDesignStaff())return toast('ปรับเดือน 5ส ได้เฉพาะทีม Design / หัวหน้างาน');const a=DB.audit5s=DB.audit5s||[];const i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);a.sort();save();render();}
function cohortChart(cd,Y){
 const W=760,H=270,L=34,R=10,T=34,B=34,n=Math.max(1,cd.length),gw=(W-L-R)/n,bw=Math.min(34,gw*0.55);
 const A=DB.audit5s||[], curK=TODAY.getFullYear()+'-'+pad(TODAY.getMonth()+1), full=cd.filter(c=>c.k!=='prev'&&c.k!==curK);
 const mean=a=>a.length?a.reduce((x,c)=>x+c.list.length,0)/a.length:null;
 const avgN=mean(full.filter(c=>!A.includes(c.k))), avgA=mean(full.filter(c=>A.includes(c.k))), avgAll=mean(full);
 const top=Math.ceil(Math.max(5,...cd.map(c=>c.list.length),avgA||0)/10)*10, y=v=>T+(H-T-B)*(1-v/top);
 let g=''; for(let v=0;v<=top;v+=top/5) g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${Math.round(v)}</text>`;
 const bars=cd.map((c,i)=>{
  const cx=L+gw*i+gw/2,x=cx-bw/2,a=c.fin.length,b=c.can.length,o=c.open.length,aud=A.includes(c.k);
  const seg=(v0,v,cls,tip)=>v?`<rect x="${x}" y="${y(v0+v)}" width="${bw}" height="${y(v0)-y(v0+v)}" class="${cls}"><title>${tip}</title></rect>`:'';
  const pc=c.pct===null?'':c.pct+'%', cls=c.pct===null?'':c.pct>=90?'pk-ok':c.pct>=70?'pk-mid':'pk-low';
  return `<g class="mg" onclick="drillReg('${c.k}',${Y})"><rect x="${L+gw*i+2}" y="${T-28}" width="${gw-4}" height="${H-T-B+58}" class="hit${aud?' aud':''}"/>
   ${seg(0,a,'b-same',`สำเร็จ ${a}`)}${seg(a,b,'b-can',`Cancelled ${b}`)}${seg(a+b,o,'b-open',`ยังไม่เสร็จ ${o}`)}
   <text x="${cx}" y="${y(c.list.length)-6}" class="pk ${cls}" text-anchor="middle">${pc}</text>
   ${aud?`<text x="${cx}" y="${y(c.list.length)-21}" class="a5" text-anchor="middle">5ส</text>`:''}
   <text x="${cx}" y="${H-B+16}" class="ax" text-anchor="middle">${c.lbl}</text><text x="${cx}" y="${H-B+29}" class="ax" text-anchor="middle">(${c.list.length})</text></g>`;
 }).join('');
 const hl=(v,cls,t)=>v===null?'':`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="${cls}"/><text x="${W-R-4}" y="${y(v)-6}" class="${cls}t" text-anchor="end">${t}</text>`;
 const lines=A.length&&avgA!==null&&avgN!==null?hl(avgN,'avgl',`เดือนปกติ ${avgN.toFixed(1)}`)+hl(avgA,'avga',`เดือน 5ส ${avgA.toFixed(1)}`):hl(avgAll,'avgl',`เฉลี่ย ${avgAll===null?'':avgAll.toFixed(1)}/เดือน`);
 const chips=`<div class="a5bar"><span>รอบตรวจ 5ส ปี ${Y+543}:</span>${MON_EN.map((m,i)=>{const k=Y+'-'+pad(i+1);return `<button class="${A.includes(k)?'on':''}" onclick="tog5s('${k}')">${m}</button>`;}).join('')}</div>`;
 return `<div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}">${g}${bars}${lines}</svg></div>${chips}
 <div class="legend"><span><b style="background:var(--ok)"></b>สำเร็จ (10 Finished)</span><span><b style="background:var(--idle)"></b>Cancelled</span><span><b style="background:#f0a35e"></b>ยังไม่เสร็จ</span></div>`;
}
function drillReg(k,Y){const keep={...UI.F.sel};delete keep.reg;delete keep.finM;keep.reg=k==='prev'?[...new Set(DB.jobs.map(j=>j.created.slice(0,4)).filter(y=>+y<Y))].map(y=>'Y'+y):['Y'+k.slice(0,4),'M'+k.slice(5)];UI.F.sel=keep;go('list');}
function drillType(sk,v,Y){UI.F.sel={[sk]:[v],reg:['Y'+Y]};go('list');}
function typePage(base,Y){
 const dim=UI.mDim3||'cat', D=DIMS3[dim], yrJobs=base.filter(j=>+j.created.slice(0,4)===Y);
 const lastM=Y===TODAY.getFullYear()?TODAY.getMonth()+1:12, months=[]; for(let m=1;m<=lastM;m++) months.push(Y+'-'+pad(m));
 const cnt=list=>{const c={};list.forEach(j=>D.val(j).forEach(v=>c[v]=(c[v]||0)+1));return c;};
 const tot=cnt(yrJobs), keys=[...D.items(),...Object.keys(tot).filter(k=>!D.items().includes(k))].filter(k=>tot[k]);
 const lb=k=>D.lbl?D.lbl(k):k, col=k=>{const i=D.items().indexOf(k);return i<0?'#b0b7bb':PAL[i%PAL.length];};
 const sum=keys.reduce((a,k)=>a+tot[k],0)||1;
 const C=2*Math.PI*72; let off=0, arcs='';
 keys.forEach(k=>{const len=(tot[k]/sum)*C; arcs+=`<circle cx="110" cy="110" r="72" fill="none" stroke="${col(k)}" stroke-width="34" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" class="arc" onclick="drillType('${D.sk}','${esc(k)}',${Y})"><title>${esc(lb(k))}: ${tot[k]} (${Math.round(tot[k]/sum*100)}%)</title></circle>`; off+=len;});
 const donut=`<svg viewBox="0 0 220 220" class="donut"><circle cx="110" cy="110" r="72" fill="none" stroke="var(--hz-track)" stroke-width="34"/><g transform="rotate(-90 110 110)">${arcs}</g><text x="110" y="106" text-anchor="middle" class="dn1">${yrJobs.length}</text><text x="110" y="126" text-anchor="middle" class="dn2">งานเข้าปี ${Y+543}</text></svg>`;
 const legend=`<ul class="shl">${keys.slice().sort((a,b)=>tot[b]-tot[a]).map(k=>`<li onclick="drillType('${D.sk}','${esc(k)}',${Y})"><b style="background:${col(k)}"></b><span>${esc(lb(k))}</span><em>${tot[k]}</em><small>${Math.round(tot[k]/(dim==='jt'?yrJobs.length||1:sum)*100)}%</small></li>`).join('')}</ul>`;
 return `<div class="row between" style="margin-top:8px"><span class="m">สัดส่วนของงานที่รับเข้าในปี ${Y+543}</span>
  <div class="seg">${Object.entries(DIMS3).map(([k,d])=>`<button class="${dim===k?'on':''}" onclick="UI.mDim3='${k}';render()">${d.t}</button>`).join('')}</div></div>
  <div class="dwrap mt">${donut}${legend}</div>`;
}

function vDash(){
 const HF=UI.HF;
 const base=DB.jobs.filter(j=>(!HF.z||zoneOf(j)===HF.z)&&(!HF.c||j.cat===HF.c));
 const open=base.filter(isActive), inP=base.filter(j=>inPeriod(j.created)), clP=base.filter(j=>!isActive(j)&&inPeriod(closeAt(j)));
 const waitApp=open.filter(ptWaitApproval), unassigned=open.filter(j=>!j.designer&&!j.toolman), over=open.filter(j=>j.due&&daysLeft(j)<0);
 const costP=inP.reduce((s,j)=>s+(j.cost||0),0);
 const QA=open.filter(j=>!HF.u||String(j.urg)===String(HF.u)), Q=QA.slice().sort(prio), QN=10;
 const T=(v,u,l,s,c,fn,al)=>`<button type="button" class="kt ${al?'al':''} ${v===0||v==='–'?'zero':''}" style="--c:${c}" onclick="${fn||''}"><span class="kl">${l}</span><span class="kv">${v}${u?`<small>${u}</small>`:''}</span><span class="ks">${s}</span></button>`;
 const qRow=j=>{
  const sg=qStageDesign(j), c=cur(j), stepLbl=c?`(${c}) ${STEPS[c].n.split(' – ')[1]||STEPS[c].n}`:'ปิดงาน';
  const who=[j.designer,j.toolman].filter(Boolean).join(', ')||'ยังไม่มีผู้รับผิดชอบ';
  return `<button type="button" class="qr ${sg.cls}" onclick="openJob('${esc(j.id)}')">
   <span class="qid"><b>${esc(j.id)}</b><small>${thDate(j.created)}</small>${j.urg===4?`<em>${ico('siren')}Super High</em>`:''}</span>
   <span class="qm"><b title="${esc(j.need)}">${esc(j.need)}</b><small title="${esc(mName(j))}">${esc(j.cat)} · ${esc(mName(j))}</small></span>
   <span class="qs"><b>${esc(stepLbl)}</b><small>${esc(who)}</small></span>
   <span class="qd"><small>แผนก</small><b>${esc(deptShort(j.user.dept))}</b></span>
   <span class="qt"><b>${esc(sg.val)}</b><small>${esc(sg.lbl)}</small></span>
  </button>`;
 };
 const alerts=[...waitApp.map(j=>({j,tag:cur(j)==='03'?'รออนุมัติแบบ (03)':'รออนุมัติราคา (06)',act:'approve'})),
  ...unassigned.filter(j=>!waitApp.includes(j)).map(j=>({j,tag:'รอมอบหมายผู้รับผิดชอบ',act:'open'}))].slice(0,5);
 // Monthly chart card data
 const Y=TODAY.getFullYear(), lastM=TODAY.getMonth()+1, months=[];
 for(let m=1;m<=lastM;m++) months.push(Y+'-'+pad(m));
 const md=months.map(k=>monthData(base,k)), selK=UI.mSel&&months.includes(UI.mSel)?UI.mSel:null, dim=UI.mDim||'cat', page=UI.chPage||1;
 const selM=selK?md.find(m=>m.k===selK):{k:String(Y),reg:md.flatMap(m=>m.reg),closed:md.flatMap(m=>m.closed),canc:md.flatMap(m=>m.canc),fin:md.flatMap(m=>m.fin),same:md.flatMap(m=>m.same),old:md.flatMap(m=>m.old),backlog:base.filter(isActive).length};
 const ppl=[...DESIGN_TEAM().map(p=>[p,'des',1]),...TOOLING_TEAM().map(p=>[p,'tool',2])].map(([p,k,t])=>[p,k,t,open.filter(j=>(k==='des'?j.designer:j.toolman)===p).length]), pmx=Math.max(1,...ppl.map(x=>x[3]));

 return `<div class="hzhead"><div><p class="crumb">ติดตามงาน / ภาพรวม</p><h1>ภาพรวมงานออกแบบและผลิต</h1><p class="sub">ข้อมูลเรียลไทม์ ณ ${thDT(nowL(0))}</p></div>
  <div class="hfil">
   <span class="seg">${[['month','เดือนนี้'],['m3','3 เดือน'],['year','ปีนี้'],['all','ทั้งหมด']].map(([k,t])=>`<button type="button" class="${HF.p===k?'on':''}" onclick="UI.HF.p='${k}';render()">${t}</button>`).join('')}</span>
   <select onchange="UI.HF.z=this.value;render()" aria-label="พื้นที่"><option value="">ทุกพื้นที่</option>${opt(Object.entries(ZONES),HF.z)}</select>
   <select onchange="UI.HF.c=this.value;render()" aria-label="Category"><option value="">ทุก Category</option>${opt(CATS.map(c=>[c,c]),HF.c)}</select>
  </div></div>
 ${storageOK?'':'<div class="note bad">เชื่อมต่อฐานข้อมูลไม่ได้ – ตรวจสอบอินเทอร์เน็ต แล้วรีเฟรชหน้านี้</div>'}
 <div class="kgrid">
  <section class="kgrp"><header><h2>สถานะปัจจุบัน</h2><span>ข้อมูลเรียลไทม์</span></header><div class="krow">
   ${T(open.length,'งาน','งานค้างทั้งหมด','ทุกขั้นตอนที่ยังไม่ปิด','var(--chart-1)',"UI.F.sel={sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('list')",0)}
   ${T(unassigned.length,'งาน','รอมอบหมาย',unassigned.length?'ยังไม่มีผู้รับผิดชอบ':'มอบหมายครบแล้ว','var(--q-claim-ink)',"UI.F.sel={sub:['00 Not Started']};go('list')",unassigned.length)}
   ${T(waitApp.length,'งาน','รออนุมัติ 03/06',waitApp.length?'รอผู้แจ้งพิจารณา':'ไม่มีงานรออนุมัติ','var(--warn)',"go('my')",waitApp.length)}
   ${T(over.length,'งาน','เกินกำหนดส่ง',over.length?'เลย SS. Finish Plan':'ไม่มีงานเลยกำหนด','var(--bad)',"UI.F.sel={sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('list')",over.length)}
  </div></section>
  <section class="kgrp"><header><h2>สรุปผล${pLabel()}</h2><span>${esc(HF.z?ZONES[HF.z]:'ทุกพื้นที่')} / ${esc(HF.c||'ทุกหมวด')}</span></header><div class="krow">
   ${T(inP.length,'งาน','งานแจ้งทั้งหมด','รวมทุก Category','var(--chart-1)',"UI.F.sel={};go('list')",0)}
   ${T(clP.length,'งาน','ปิดงานแล้ว',inP.length?`คิดเป็น ${Math.round(inP.filter(j=>!isActive(j)).length/inP.length*100)}% ของงานช่วงนี้`:'ยังไม่มีงาน','var(--ok)',"UI.F.sel={sub:['10 Finished']};go('list')",0)}
   ${T(costP?costP.toLocaleString('th-TH'):'0','฿','ค่าใช้จ่ายรวม',`จาก ${inP.filter(j=>j.cost>0).length} งานที่มีค่าใช้จ่าย`,'var(--chart-1)',"UI.F.sel={cost:['y']};go('list')",0)}
  </div></section>
 </div>

 <div class="dgrid mt">
  <div class="card">
   <div class="chd"><div><h2>งานที่ยังเปิด (${QA.length})</h2><p class="m">เรียงตามความเร่งด่วนและกำหนดส่ง</p></div>
    <div class="qtools">
     <button type="button" class="btn sm qcap" onclick="captureOpenDesignJobs()" title="แคปภาพงานที่ยังเปิดเป็นไฟล์ PNG">${PH_ICO.cam}<span>แคปภาพ</span></button>
     <select onchange="UI.HF.u=this.value;render()" aria-label="ระดับความเร่งด่วน"><option value="">ทุกระดับ</option>${opt([4,3,2,1].map(u=>[u,URG[u][0]]),HF.u)}</select>
     ${QA.length>QN?`<button type="button" class="btn sm" onclick="UI.F.sel={sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('list')">ดูทั้งหมด</button>`:''}
    </div>
   </div>
   <div class="qleg"><span><b style="background:var(--q-claim-dot)"></b>รอมอบหมาย</span><span><b style="background:var(--q-wait-dot)"></b>รออนุมัติ / ใกล้กำหนด</span><span><b style="background:var(--q-late-dot)"></b>เกินกำหนด</span><span><b style="background:var(--q-on-dot)"></b>กำลังดำเนินการ</span></div>
   ${Q.length?`<div class="q">${Q.slice(0,QN).map(qRow).join('')}</div>${QA.length>QN?`<p class="m qmore">และอีก ${QA.length-QN} งาน (กด "แคปภาพ" จะรวมทุกงานทั้งหมด)</p>`:''}`
    :`<div class="qempty">${ico('done')}<b>ไม่มีงานค้าง</b><span>งานออกแบบและผลิตทุกใบเสร็จสิ้นแล้ว หรือยังไม่มีคำขอใหม่</span></div>`}
  </div>

  <div class="dright">
   <div class="card">
    <div class="chd"><div><h2>ประเภทงาน</h2><p class="m">${pLabel()} แยกตามโรงงาน</p></div></div>
    ${deptPiesDesign(inP)}
   </div>
   <div class="card">
    <div class="chd"><div><h2>รายการรอติดตาม (${alerts.length})</h2><p class="m">งานรออนุมัติ (03/06) และงานรอมอบหมาย</p></div></div>
    ${alerts.length?`<div class="feed">${alerts.map(({j,tag})=>`<div class="fc"><div class="fc-hd"><span class="adot"></span><b>${esc(j.id)} · ${esc(j.need)}</b><small>${esc(tag)}</small></div><div class="fc-meta">${esc(deptShort(j.user.dept))} · ${esc(mName(j))} · กำหนด ${thDate(j.due)}</div><div class="popa"><button class="btn sm pri" onclick="openJob('${esc(j.id)}')">ดูงาน</button></div></div>`).join('')}</div>`
     :`<div class="qempty">${ico('done')}<b>ไม่มีรายการค้างอนุมัติหรือรอมอบหมาย</b></div>`}
   </div>
  </div>
 </div>

 <div class="card mt">
  <div class="row between"><h3 style="margin:0">${page===1?'งานที่เข้ามาแต่ละเดือน สำเร็จไปแล้วกี่ %':page===2?'งานเข้า งานเสร็จ และงานค้าง รายเดือน':'สัดส่วนงานแต่ละประเภท'} ปี ${Y+543}</h3>
   <div class="seg"><button ${page===1?'class="on"':''} onclick="UI.chPage=1;render()">หน้า 1</button><button ${page===2?'class="on"':''} onclick="UI.chPage=2;render()">หน้า 2</button><button ${page===3?'class="on"':''} onclick="UI.chPage=3;render()">หน้า 3</button></div>
  </div>
  ${page===1?cohortChart(cohortData(base,Y),Y):page===3?typePage(base,Y):monthChart(md,selK)+monthPanel(selM,dim)}
 </div>

 ${ppl.length?`<div class="card mt"><h3 style="margin:0 0 10px">ภาระงานในมือรายบุคคล (จากทีม Design / Tooling ในระบบ)</h3>
  ${ppl.map(([p,k,t,n])=>`<div class="hbar sbar" onclick="UI.F.sel={${k}:['${esc(p)}'],sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('list')" title="คลิกเพื่อดูรายการงาน"><span>${tb(t)}${esc(p)}</span><div class="prog"><i style="width:${n/pmx*100}%;background:var(--t${t})"></i></div><b>${n}</b></div>`).join('')}
  <p class="note" style="margin:8px 0 0">เพิ่มหรือแก้รายชื่อทีม Design / Tooling ได้ในหน้า "จัดการผู้ใช้" (ติ๊กสิทธิ์ ทีม Design หรือ ทีม Tooling)</p></div>`:''}`;
}

/* ================= View 3: Job List + Slicers ================= */
function jobRow(j){
 const c=cur(j), st=c?stepOf(j,c):null, f=flag(j), p=pct(j);
 return `<tr class="click" onclick="openJob('${esc(j.id)}')"><td class="id">${esc(j.id)}<div class="m">${esc(subJob(j))}</div></td>
 <td><div class="t clamp" title="${esc(j.need)}">${esc(j.need)}</div><div class="m">${esc(j.cat)} | ${esc(j.user.dept)} | ${esc((j.jt||[]).map(jtName).join(', ')||'-')}</div><div class="m">${uChip(j.urg)} ${j.tpm?chip('TPM','tpm'):''}</div></td>
 <td>${subChip(j)}${skipped(j)?' '+chip('ข้ามขั้นตอน '+skipped(j),'info'):''}<div class="m">${c?`(${c}) ${st.n}`:thDT(doneAt(j))}</div></td>
 <td style="white-space:nowrap">${c&&j.hold!=='cancel'?teamB(st):''}<div class="m">${tb(1)}${esc(j.designer||'-')}</div><div class="m">${tb(2)}${esc(j.toolman||'-')}</div></td>
 <td><div class="pw"><div class="prog"><i style="width:${p}%"></i></div><span>${p}%</span></div></td>
 <td style="white-space:nowrap">${thDate(j.created)}<div class="m">ถึง ${thDate(j.due)}</div></td>
 <td style="white-space:nowrap">${j.cost>0?j.cost.toLocaleString('th-TH')+' ฿':'<span class="m">–</span>'}</td><td>${chip(f.t,f.c)}</td></tr>`;
}
function jobTable(list){
 if(!list.length) return `<p class="empty">ไม่มีรายการที่ตรงกับเงื่อนไข</p>`;
 return `<div class="tw"><table><thead><tr><th>เลขที่</th><th>ความต้องการ</th><th>Sub Status / ขั้นตอน</th><th>ผู้รับผิดชอบ</th><th>ความคืบหน้า</th><th>แจ้ง / กำหนดเสร็จ</th><th>ค่าใช้จ่าย</th><th>สถานะ</th></tr></thead><tbody>${list.map(jobRow).join('')}</tbody></table></div>`;
}
function vList(){
 return `<h1>รายการงานทั้งหมด</h1><p class="sub">กรองหลายมิติด้วยตัวกรองด้านบน หรือค้นหาจากเลขที่ ความต้องการ ผู้แจ้ง เครื่องจักร หรือผู้รับผิดชอบ</p>
 ${slicerPanel()}
 <div class="card mt"><div class="filters" style="grid-template-columns:1fr"><input type="search" id="lSearch" placeholder="ค้นหาเลขที่, ความต้องการ, เครื่องจักร, ผู้แจ้ง, ทีมงาน..." value="${esc(UI.F.q)}" oninput="UI.F.q=this.value;fillJobs()" aria-label="ค้นหา"></div><div id="jl"></div></div>`;
}
function fillJobs(){
 const el=$id('jl'); if(!el) return;
 const l=fJobs(null,true).sort(prio), sum=l.reduce((a,j)=>a+(j.cost||0),0);
 el.innerHTML=`<p class="note" style="margin:0 0 8px">พบ ${l.length} งาน${sum?` · ค่าใช้จ่ายรวม ${sum.toLocaleString('th-TH')} บาท`:''}</p>`+jobTable(l);
}

/* ================= View 4: My Requests & Approvals (03/06) ================= */
const stepShort = code => (STEPS[code].n.split(' – ')[1]||STEPS[code].n).replace(/^ผู้แจ้ง/,'');
const trkPT = j => [{t:'รับเรื่อง',d:true},...route(j).map((c,i)=>({t:stepShort(c),d:!!j.times[i],c:!isDone(j)&&i===j.step&&!j.hold}))];
const trkBar = items => `<ol class="trk2">${items.map(x=>`<li class="${x.d?'d':x.c?'c':''}"><span>${x.d?'✓':''}</span><em>${esc(x.t)}</em></li>`).join('')}</ol>`;
function myStatPT(j){
 if(j.hold==='cancel') return ['ยกเลิกแล้ว',''];
 if(isDone(j)) return ['เสร็จแล้ว','ok'];
 if(j.hold==='pending') return ['พักงานชั่วคราว','warn'];
 if(ptWaitApproval(j)) return ['รอคุณพิจารณา','bad'];
 return ['กำลังดำเนินการ','info'];
}
function vMy(){
 const M=UI.my;
 const P=DB.jobs.filter(j=>!j.internal&&(!M.dept||j.user.dept===M.dept)&&(!M.name||j.user.name===M.name));
 const names=[...new Set(DB.jobs.filter(x=>!x.internal&&(!M.dept||x.user.dept===M.dept)&&x.user.name&&x.user.name!=='-').map(x=>x.user.name))].sort();
 const wait=P.filter(ptWaitApproval).length, act=P.filter(isActive).length, done=P.filter(isDone).length;
 const st=M.st||'act';
 const L=P.filter(x=>st==='all'||(st==='wait'&&ptWaitApproval(x))||(st==='act'&&isActive(x))||(st==='done'&&!isActive(x)))
  .sort((a,b)=>(ptWaitApproval(b)-ptWaitApproval(a))||(isActive(b)-isActive(a))||((b.createdAt||b.created)||'').localeCompare((a.createdAt||a.created)||''));
 return `<h1>ติดตามและอนุมัติงาน</h1><p class="sub">ดูความคืบหน้าคำขอ อนุมัติแบบ (ขั้น 03) อนุมัติใบเสนอราคา (ขั้น 06) และส่งข้อความถึงทีม Design</p>
 <div class="card mt"><div class="fgrid">
  <label class="f">แผนก<select onchange="UI.my.dept=this.value;UI.my.name='';render()">${opt([['','ทุกแผนก'],...DEPTS.map(x=>[x,x])],M.dept)}</select></label>
  <label class="f">ชื่อผู้แจ้ง<select onchange="UI.my.name=this.value;render()">${opt([['','ทุกคนในแผนก'],...names.map(x=>[x,x])],M.name)}</select></label>
  <div class="f" style="justify-content:flex-end"><button class="btn pri" onclick="go('request')">+ แจ้งงานใหม่</button></div>
 </div></div>
 <div class="kpis mt">${kpi('รอพิจารณาอนุมัติ',wait,'var(--bad)')}${kpi('กำลังดำเนินการ',act,'var(--info)')}${kpi('เสร็จแล้ว',done,'var(--ok)')}${kpi('ทั้งหมด',P.length,'var(--hz-ink)')}</div>
 <div class="row mt"><div class="seg">${[['wait','รออนุมัติ'],['act','กำลังดำเนินการ'],['done','เสร็จ / ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button class="${st===k?'on':''}" onclick="UI.my.st='${k}';render()">${t}</button>`).join('')}</div></div>
 ${L.length?L.slice(0,60).map(j=>{
  const [t,cl]=myStatPT(j), dl=daysLeft(j), who=[j.designer,j.toolman].filter(Boolean).join(', '), wMe=ptWaitApproval(j);
  return `<div class="card mt mycard ${wMe?'wait':''}"><div class="row between"><div><span class="id">${esc(j.id)}</span> ${chip(t,cl)}</div><b class="mypct">${pct(j)}%</b></div>
   <h3 class="clamp" style="margin:6px 0 2px">${esc(j.need)}</h3>
   <p class="m" style="margin:0">${esc(j.cat)} | แจ้งเมื่อ ${thDate(j.created)} | ผู้รับผิดชอบ: ${esc(who||'รอมอบหมาย')} | กำหนดเสร็จ: ${j.due?thDate(j.due)+(isActive(j)&&dl!=null?(dl<0?` <b style="color:var(--bad)">(เลย ${-dl} วัน)</b>`:` (อีก ${dl} วัน)`):''):'ยังไม่กำหนด'}</p>
   <div class="tw">${trkBar(trkPT(j))}</div>
   ${wMe?`<div class="decf"><b>${cur(j)==='03'?'ทีมออกแบบส่งแบบให้พิจารณาความเสี่ยงและอนุมัติ':'ทีมออกแบบส่งใบเสนอราคาให้พิจารณา'}</b>
    ${cur(j)==='06'&&j.qnote?`<p class="m" style="margin:4px 0">${esc(j.qnote)}</p>`:''}
    <div class="actions" style="margin-top:6px"><button class="btn sm" onclick="openJob('${esc(j.id)}')">ดูรายละเอียด / ส่งความเห็น</button><button class="btn sm pri" onclick="userApproveDesign('${esc(j.id)}')">${cur(j)==='03'?'อนุมัติแบบ (03)':'อนุมัติราคา (06)'}</button></div></div>`:''}
   <div class="row between" style="margin-top:6px"><span class="m">อัปเดตล่าสุด ${thDT((j.log||[]).map(x=>x.d||'').sort().at(-1)||'')}</span><button class="lnk" onclick="openJob('${esc(j.id)}')">ดูรายละเอียดและรูปแนบ</button></div></div>`;
 }).join(''):'<p class="empty mt">ไม่มีคำขอในหมวดนี้</p>'}`;
}
async function userApproveDesign(id){
 const j=DB.jobs.find(x=>x.id===id); if(!j||!ptWaitApproval(j)) return;
 const c=cur(j), u=meUser(), by=u?(u.name||u.code):'ผู้แจ้ง', at=nowL(0);
 if(!confirm(`ยืนยัน${c==='03'?'อนุมัติแบบ (03)':'อนุมัติใบเสนอราคา (06)'} สำหรับงาน ${j.id}?`)) return;
 if(isDesignStaff()){
  const i=j.step; j.by=j.by||[]; j.by[i]=by; j.times[i]=at;
  j.log.push({d:at,t:`เสร็จ (${c}) ${STEPS[c].n} โดย ${by} (อนุมัติ)`});
  syncStep(j); await save(); render(); toast(`${j.id}: อนุมัติขั้น (${c}) แล้ว`);
  return;
 }
 try{
  await FB.db.collection('designActions').add({jobId:j.id,type:c==='03'?'approve03':'approve06',by,code:ME,note:'',at});
  toast(`${j.id}: บันทึกการอนุมัติแล้ว ทีม Design จะดำเนินการขั้นต่อไป`);
 }catch(err){toast(FB.msg(err));}
}

/* ================= View 5: Internal Job Creation (04–06) ================= */
function vInternal(){
 const projects=DB.jobs.filter(j=>j.cat==='04 Project'&&isActive(j));
 const des=DESIGN_TEAM(), tool=TOOLING_TEAM(), ppl=ALL_PEOPLE();
 return `<h1>สร้างงานภายในแผนก</h1><p class="sub">สำหรับงาน 04 Project, 05 Document และ 06 Activity สร้างโดยทีม Design / หัวหน้างาน</p>
 <form class="card mt" id="nf" onsubmit="submitInternal(event)" novalidate style="max-width:920px">
  <fieldset><legend>ประเภทงาน</legend><div class="opts">${INTERNAL_CATS.map(c=>`<label class="opt"><input type="radio" name="icat" value="${c}" ${c==='04 Project'?'checked':''}><span><b>${c}</b><small>${CAT_HINT[c]}</small></span></label>`).join('')}</div></fieldset>
  <fieldset><legend>รายละเอียด</legend><div class="fgrid">
   <label class="f wide"><span class="flb">ชื่องาน / รายละเอียด<b class="reqm">*</b></span><textarea name="need" placeholder="เช่น ระบบ CMMS ของแผนก, Revise WI-PT-013, อบรม PLC"></textarea></label>
   <label class="f"><span class="flb">ผู้สร้างงาน<b class="reqm">*</b></span><input name="by" list="intPpl" value="${esc(tName(meUser()))}"><datalist id="intPpl">${ppl.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label>
   <label class="f"><span class="flb">${tb(1)}Design Team</span><select name="des">${opt([['','-'],['All','All'],...des.map(x=>[x,x])],'')}</select></label>
   <label class="f"><span class="flb">${tb(2)}Tooling Team</span><select name="tool">${opt([['','-'],['All','All'],...tool.map(x=>[x,x])],'')}</select></label>
   <label class="f">Section<select name="sec">${opt([['','-'],...SECTIONS.map(x=>[x,x])],'')}</select></label>
   <label class="f">Job Level<select name="urg">${opt([4,3,2,1].map(u=>[u,URG[u][0]]),2)}</select></label>
   <label class="f"><span class="flb">กำหนดเสร็จ (SS. Finish Plan)<b class="reqm">*</b></span><input type="date" name="due" value="${dOff(30)}"></label>
   <label class="f">อยู่ภายใต้โครงการ (ถ้ามี)<select name="parent">${opt([['','-'],...projects.map(p=>[p.id,p.id+' '+p.need.slice(0,40)])],'')}</select></label>
  </div></fieldset>
  <div class="actions"><button type="submit" class="btn pri" id="nfGo">สร้างงานภายใน</button></div>
 </form>`;
}
async function submitInternal(e){
 e.preventDefault(); const f=e.target, E=f.elements;
 f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
 const miss=['need','by','due'].filter(k=>!String(E[k].value||'').trim());
 miss.forEach(k=>E[k].classList.add('err'));
 if(miss.length) return toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง`);
 const btn=$id('nfGo'); if(btn) btn.disabled=true;
 try{
  const cat=f.querySelector('[name=icat]:checked').value, at=nowL(0), urg=+E.urg.value;
  const j={
   id:'', cat, jt:[], need:E.need.value.trim(), sec:E.sec.value, designer:E.des.value, toolman:E.tool.value, support:'', parent:E.parent.value,
   internal:true, urg, iurg:({4:'S',3:'Q',2:'E',1:'O'})[urg], route:cat==='04 Project'?'DI':'AC', step:0, times:[], by:[], hold:'', due:E.due.value,
   cost:0, costNote:'', qfiles:[], dfiles:[], qnote:'', m:'', mname:'', model:'', cause:'', qty:1, tpm:false, src5s:false,
   created:at.slice(0,10), createdAt:at, user:{name:E.by.value.trim(), date:at.slice(0,10), area:'-', dept:'06 Pro. Technology'},
   log:[{d:at,t:`สร้างงานภายในแผนก (${cat}) โดย ${E.by.value.trim()}`}]
  };
  const id=await addDesignJob(j);
  go('list'); openJob(id); toast(`สร้างงานภายใน ${id} แล้ว`);
 }catch(err){toast(FB.msg(err));if(btn)btn.disabled=false;}
}

/* ================= View 6: Management & Printable Monthly Report ================= */
const lastActD = j => ((j.times||[]).filter(Boolean).sort().at(-1)||jobStart(j)).slice(0,10);
const idleD = j => Math.max(0, diff(TODAY_S, lastActD(j)));
const median = a => { if(!a.length) return null; const s=a.slice().sort((x,y)=>x-y), n=s.length; return n%2?s[(n-1)/2]:Math.round((s[n/2-1]+s[n/2])/2); };
function vMgmt(){
 const Y=TODAY.getFullYear(), curK=Y+'-'+pad(TODAY.getMonth()+1), J=DB.jobs, A=DB.audit5s||[];
 const full=[]; for(let m=1;m<=TODAY.getMonth()+1;m++) full.push(Y+'-'+pad(m));
 const inM=k=>J.filter(j=>j.created.slice(0,7)===k).length, outM=k=>J.filter(j=>closeAt(j).slice(0,7)===k).length;
 const intake=full.map(inM), closed=full.map(outM), avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
 const recent=full.slice(-RECENT_N), thr=avg(closed.slice(-RECENT_N)), inN=avg(intake);
 const open=J.filter(isActive), fin=J.filter(isDone);
 const ppl=[...DESIGN_TEAM().map(p=>[p,1]),...TOOLING_TEAM().map(p=>[p,2])].map(([p,t])=>{
  const mine=j=>(t===1?j.designer:j.toolman)===p;
  const load=open.filter(mine).length, done=J.filter(j=>isDone(j)&&mine(j)&&recent.includes(doneAt(j).slice(0,7))).length, rate=done/(recent.length||1);
  return {p,t,load,rate,months:rate?load/rate:null};
 });
 const bySub=SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x)).map(x=>{
  const L=open.filter(j=>subStatus(j).includes(x)), d=L.map(idleD);
  return {x,n:L.length,med:median(d),max:d.length?Math.max(...d):null};
 }).filter(r=>r.n);
 const N=UI.stall||14, al=[];
 open.forEach(j=>{
  const r=[], dl=daysLeft(j), id=idleD(j);
  if(j.due&&dl<0) r.push(['เกินกำหนด '+(-dl)+' วัน','bad',3]);
  else if(j.due&&dl<=7&&pct(j)<70) r.push([`ใกล้กำหนด (${dl} วัน) ความคืบหน้า ${pct(j)}%`,'warn',2]);
  if(id>=N&&j.hold!=='pending') r.push([`ไม่เคลื่อนไหว ${id} วัน`,id>=N*3?'bad':'warn',id>=N*3?3:2]);
  if(!j.designer&&!j.toolman) r.push(['ยังไม่มีผู้รับผิดชอบ','',1]);
  if(r.length) al.push({j,r,sev:Math.max(...r.map(x=>x[2])),id});
 });
 al.sort((a,b)=>b.sev-a.sev||b.id-a.id);
 const rk=(UI.repM&&full.includes(UI.repM))?UI.repM:curK;
 const reg=J.filter(j=>j.created.slice(0,7)===rk), cl=J.filter(j=>closeAt(j).slice(0,7)===rk), finM=cl.filter(isDone), canM=cl.filter(j=>j.hold==='cancel');
 const end=rk+'-31', bl=J.filter(j=>j.created<=end&&(!closeAt(j)||closeAt(j).slice(0,10)>end)).length;
 const coh=reg.length?Math.round(reg.filter(j=>!isActive(j)).length/reg.length*100):0;
 const lbl=TH_MF[+rk.slice(5)-1]+' '+(+rk.slice(0,4)+543);
 const by=(list,fn)=>{const c={};list.forEach(j=>{const v=fn(j)||'–';c[v]=(c[v]||0)+1;});return Object.entries(c).sort((a,b)=>b[1]-a[1]);};
 return `<h1>การบริหารงานและรายงาน</h1><p class="sub">วิเคราะห์จากข้อมูลจริงทั้งหมด ${J.length} งาน ณ วันที่ ${thDate(TODAY_S)}</p>
 <div class="kpis mt">${kpi('งานในมือตอนนี้',open.length,'var(--info)')}${kpi('งานเข้าเฉลี่ย/เดือน',inN.toFixed(1),'#d0312d')}${kpi('ปิดงานเฉลี่ย/เดือน',thr.toFixed(1),'var(--ok)')}${kpi('ปิดงานสะสมทั้งหมด',fin.length,'var(--hz-ink)')}${kpi('งานที่ต้องจัดการ',al.filter(a=>a.sev>=2).length,'var(--warn)')}</div>

 <div class="card mt"><h3>1. ภาระงานรายบุคคล (ทีม Design & Tooling)</h3>
  ${ppl.length?`<div class="tw"><table class="qt"><thead><tr><th>ชื่อ</th><th class="num">งานในมือ</th><th class="num">ปิดเฉลี่ย/เดือน</th><th class="num">เวลาเคลียร์โดยประมาณ</th><th>สถานะ</th></tr></thead><tbody>
   ${ppl.map(r=>`<tr class="click" onclick="UI.F.sel={${r.t===1?'des':'tool'}:['${esc(r.p)}'],sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('list')"><td>${tb(r.t)}${esc(r.p)}</td><td class="num">${r.load}</td><td class="num">${r.rate.toFixed(1)}</td><td class="num">${r.months===null?'–':r.months.toFixed(1)+' เดือน'}</td><td>${r.months===null?'':r.months>=2?chip('ภาระสูง','bad'):r.months>=1?chip('ค่อนข้างแน่น','warn'):chip('ปกติ','ok')}</td></tr>`).join('')}
  </tbody></table></div>`:'<p class="empty">ยังไม่มีผู้ใช้ที่ติ๊กสิทธิ์ "ทีม Design" หรือ "ทีม Tooling" ในหน้าจัดการผู้ใช้</p>'}</div>

 <div class="card mt"><h3>2. จุดที่งานติดค้าง (Bottleneck)</h3>
  ${bySub.length?`<div class="tw"><table class="qt"><thead><tr><th>Sub Status</th><th class="num">จำนวนงาน</th><th style="width:40%">ค้างมาแล้ว (มัธยฐาน)</th><th class="num">นานสุด</th></tr></thead><tbody>
   ${(()=>{const mx=Math.max(1,...bySub.map(r=>r.med||0));return bySub.sort((a,b)=>(b.med||0)-(a.med||0)).map(r=>`<tr class="click" onclick="UI.F.sel={sub:['${esc(r.x)}']};go('list')"><td>${esc(r.x)}</td><td class="num">${r.n}</td><td><div class="pw"><div class="prog"><i style="width:${(r.med||0)/mx*100}%;background:${r.med>=60?'var(--bad)':r.med>=21?'var(--warn)':'var(--ok)'}"></i></div><span>${r.med} วัน</span></div></td><td class="num">${r.max} วัน</td></tr>`).join('');})()}
  </tbody></table></div>`:'<p class="empty">ไม่มีงานค้าง</p>'}</div>

 <div class="card mt"><h3>3. งานที่ต้องติดตาม (${al.length})</h3>
  <p class="note" style="margin:0 0 10px">ไม่เคลื่อนไหวเกิน <select onchange="UI.stall=+this.value;render()" style="width:auto;padding:2px 6px">${opt([7,14,30,60].map(v=>[v,v+' วัน']),N)}</select></p>
  ${al.length?`<div class="tw"><table class="qt"><thead><tr><th>เลขที่</th><th>งาน</th><th>Sub Status</th><th>ผู้รับผิดชอบ</th><th>ประเด็น</th></tr></thead><tbody>
   ${al.map(a=>`<tr class="click" onclick="openJob('${esc(a.j.id)}')"><td class="id">${esc(a.j.id)}</td><td><div class="clamp">${esc(a.j.need)}</div></td><td>${subChip(a.j)}</td><td style="white-space:nowrap">${esc(a.j.designer||'-')} / ${esc(a.j.toolman||'-')}</td><td>${a.r.map(x=>chip(x[0],x[1])).join(' ')}</td></tr>`).join('')}
  </tbody></table></div>`:'<p class="empty">ไม่มีงานที่ต้องจัดการ</p>'}</div>

 <div class="card mt"><div class="row between"><h3 style="margin:0">4. รายงานประจำเดือน</h3>
  <div class="row"><select onchange="UI.repM=this.value;render()" style="width:auto">${opt(full.slice().reverse().map(k=>[k,TH_MF[+k.slice(5)-1]+' '+(+k.slice(0,4)+543)]),rk)}</select><button class="btn sm pri" onclick="window.print()">พิมพ์ / PDF</button></div></div>
  <div id="mrep" class="mrep mt"><div class="row between"><div><b style="font-size:17px">รายงานผลการดำเนินงานออกแบบและผลิต ประจำเดือน ${lbl}</b><div class="m">Production Technology (Design) | ณ วันที่ ${thDate(TODAY_S)}</div></div><span class="plate">PT</span></div>
   <div class="kpis mt">${kpi('งานเข้า',reg.length,'var(--info)')}${kpi('ปิดงาน',cl.length,'var(--ok)')}${kpi('% สำเร็จของเดือนนี้',coh+'%','var(--accent-line)')}${kpi('งานค้าง ณ สิ้นเดือน',bl,'var(--warn)')}</div>
   <div class="cols2 mt">
    <div><h4>งานเข้าแยกตามแผนก</h4>${by(reg,j=>j.user.dept).map(([x,n])=>`<div class="hbar"><span>${esc(x)}</span><div class="prog"><i style="width:${n/(reg.length||1)*100}%;background:var(--info)"></i></div><b>${n}</b></div>`).join('')||'<p class="m">–</p>'}</div>
    <div><h4>งานเข้าแยกตาม Category</h4>${by(reg,j=>j.cat).map(([x,n])=>`<div class="hbar"><span>${esc(x)}</span><div class="prog"><i style="width:${n/(reg.length||1)*100}%;background:var(--t4)"></i></div><b>${n}</b></div>`).join('')||'<p class="m">–</p>'}</div>
   </div></div></div>`;
}

/* ================= View 7: Admin Data Management ================= */
function convertHistoricalImport(){
 if(typeof IMPORT==='undefined'||!Array.isArray(IMPORT)) return [];
 const LVN={'Super High':4,'High':3,'Medium':2,'Low':1};
 return IMPORT.map(([id,created,sec,dept,cat,detail,jt,sj,lv,des,tool,sup,status,sub,act,plan,fm])=>{
  const codes=jt==='-'?[]:jt.split('-').map(x=>x.trim()).filter(Boolean), hasD=codes.includes('D'), urg=LVN[lv]||2, mj=mapOldJT(cat,codes);
  const code=(sub.match(/^\d\d/)||[''])[0], rt=pickRoute(hasD,sj,code);
  const j={id,imp:true,created,createdAt:created+'T08:30',sec,cat,need:detail,jt:mj.jt,jtOld:jt,jtReview:mj.review,sj,urg,iurg:({4:'S',3:'Q',2:'E',1:'O'})[urg],
   designer:des==='-'?'':des,toolman:tool==='-'?'':tool,support:sup==='-'?'':sup,hold:'',route:rt,step:0,times:[],by:[],
   due:plan||'',cost:0,costNote:'',qfiles:[],dfiles:[],qnote:'',m:'',mname:'',model:'',cause:'',qty:1,tpm:false,
   user:{name:'-',date:created,area:'-',dept},log:[{d:created+'T08:30',t:'นำเข้าจากประวัติ WORK_FOLLOW_UP_LIST_2026D.xlsx'}]};
  const r=ROUTES[rt].s; let nD=0;
  if(sub==='10 Finished') nD=r.length;
  else if(sub==='Cancel'){j.hold='cancel';j.cancelAt=(act||created)+'T17:00';}
  else if(sub==='Pending'){j.hold='pending';nD=1;}
  else if(code) nD=Math.max(0,r.indexOf(code));
  let end=(act&&act>=created)?act:created;
  if(fm&&(sub==='10 Finished'||sub==='Cancel')&&end.slice(0,7)!==fm) end=fm+'-15'<created?created:fm+'-15';
  if(sub==='Cancel') j.cancelAt=end+'T17:00';
  const span=Math.max(0,diff(end,created));
  for(let i=0;i<nD;i++){
   const day=nD===1?span:Math.round(span*(i+1)/nD);
   j.times[i]=(i===nD-1?end:addDays(created,day))+'T'+(i===nD-1?'16:30':pad(9+i%7)+':00');
   const st=STEPS[r[i]]; j.by[i]=code==='08'||st.flex?(j.toolman||j.designer):st.m.includes(1)?j.designer:j.toolman;
  }
  j.step=nD;
  if(nD) j.log.push({d:j.times[nD-1],t:`สถานะตามไฟล์ประวัติ: ${status} / ${sub}`});
  return normalizeJob(j);
 });
}
function vData(){
 const impCount=typeof IMPORT!=='undefined'&&Array.isArray(IMPORT)?IMPORT.length:0;
 return `<h1>จัดการข้อมูลระบบ Design</h1><p class="sub">สำหรับผู้ดูแลระบบ (Admin) · จัดการเฉพาะข้อมูลฝั่ง Design (ไม่กระทบข้อมูลระบบ Machine)</p>
 <div class="dtools mt">
  <div class="card"><div><h3>นำเข้าข้อมูลประวัติเดิม (${impCount} งาน)</h3><p class="m">นำเข้าประวัติงานจากไฟล์ WORK_FOLLOW_UP_LIST_2026D.xlsx ที่ฝังไว้ในระบบ (ข้ามเลขที่ใบงานที่มีอยู่แล้วอัตโนมัติ และซิงก์ตัวนับเลขใบงานให้รันต่อทันที)</p></div>
   <div><button type="button" class="btn pri" id="btnImpHist" ${impCount?'':'disabled'}>${ico('open')}นำเข้าประวัติ ${impCount} งาน</button></div></div>
  <div class="card"><div><h3>สำรองและกู้คืนไฟล์ JSON</h3><p class="m">งาน Design ปัจจุบันในระบบ: <b>${DB.jobs.length}</b> งาน · สำรองเก็บเป็นไฟล์ .json หรือกู้คืนจากไฟล์สำรอง (ซิงก์ตัวนับให้อัตโนมัติ)</p></div>
   <div class="row"><button type="button" class="btn" id="btnBk">${ico('save')}สำรอง .json</button><label class="btn" style="cursor:pointer">${ico('open')}กู้คืน .json<input type="file" id="inRes" accept=".json,application/json" hidden></label></div></div>
  <div class="card"><div><h3>ล้างข้อมูลงาน Design ทั้งหมด</h3><p class="m">ลบงาน Design (${DB.jobs.length} งาน), รูปภาพของงาน Design และรีเซ็ตตัวนับเลขใบงาน Design กลับเป็น 001 (ไม่กระทบงานซ่อมของ Machine)</p></div>
   <div><button type="button" class="btn bad" id="btnWipe">${ico('trash')}ล้างข้อมูลงาน Design ทั้งหมด</button></div></div>
 </div>`;
}
function bindData(){
 if($id('btnImpHist')) $id('btnImpHist').onclick=async()=>{
  const hist=convertHistoricalImport(), exist=new Set(DB.jobs.map(j=>j.id)), fresh=hist.filter(j=>!exist.has(j.id));
  if(!fresh.length) return toast('ข้อมูลประวัติทั้งหมดอยู่ในระบบแล้ว');
  if(!confirm(`นำเข้าข้อมูลประวัติเพิ่ม ${fresh.length} งาน (ข้ามที่ซ้ำ ${hist.length-fresh.length} งาน) และซิงก์ตัวนับเลขใบงาน?`)) return;
  DB.jobs.push(...fresh); await save(); await syncDesignCounters(DB.jobs); render(); toast(`นำเข้าประวัติแล้ว ${fresh.length} งาน`);
 };
 if($id('btnBk')) $id('btnBk').onclick=()=>{
  const blob=new Blob([JSON.stringify({app:'design',exportedAt:new Date().toISOString(),jobs:DB.jobs,audit5s:DB.audit5s},null,2)],{type:'application/json'});
  const u=URL.createObjectURL(blob), a=document.createElement('a'); a.href=u; a.download=`pt-design-backup-${TODAY_S}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),4000); toast('ดาวน์โหลดไฟล์สำรองแล้ว');
 };
 if($id('inRes')) $id('inRes').onchange=e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  const r=new FileReader();
  r.onload=async()=>{
   try{
    const x=JSON.parse(r.result); if(!x||!Array.isArray(x.jobs)) throw new Error('invalid');
    if(!confirm(`กู้คืนงาน Design ${x.jobs.length} งาน? (จะแทนที่ข้อมูลงาน Design ปัจจุบันทั้งหมด)`)) return;
    DB.jobs=x.jobs.map(normalizeJob); if(Array.isArray(x.audit5s)) DB.audit5s=x.audit5s;
    await save(); await syncDesignCounters(DB.jobs); render(); toast(`กู้คืนข้อมูลแล้ว ${DB.jobs.length} งาน`);
   }catch(err){toast('ไฟล์สำรองไม่ถูกต้อง');}
  };
  r.readAsText(f);
 };
 if($id('btnWipe')) $id('btnWipe').onclick=async()=>{
  if(!confirm(`ยืนยันล้างข้อมูลงาน Design ทั้งหมด ${DB.jobs.length} งาน และรีเซ็ตเลขใบงาน Design กลับเป็น 001? (ข้อมูลฝั่ง Machine จะไม่ถูกลบ)`)) return;
  DB.jobs=[]; PHOTO_CACHE={}; await save();
  FB.db.collection('counters').get().then(s=>s.forEach(d=>{if(/^[A-Z]{2,4}-J\d{2}$/.test(d.id))d.ref.delete();})).catch(fbErr);
  FB.photos.delByApp('ds').catch(fbErr);
  FB.db.collection('designActions').get().then(s=>s.forEach(d=>d.ref.delete())).catch(()=>{});
  render(); toast('ล้างข้อมูลงาน Design และรีเซ็ตตัวนับเรียบร้อยแล้ว');
 };
}

/* ================= Job Detail Modal (10 Steps + Photos + Links + Roles) ================= */
function openJob(id){ UI.edit=null; UI.skip=null; UI.modal={k:'job',id}; fetchJobPhotos(id); renderModal(); }
function openFlow(){ UI.modal={k:'flow'}; renderModal(); }
function closeModal(){ closeCameraModal(false); closeLightbox(); UI.modal=null; const md=$id('modal'); if(md) md.hidden=true; }
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&UI.modal&&!$id('lightbox')&&!$id('camModal')) closeModal();});

function fetchJobPhotos(jobId){
 const prev=PHOTO_CACHE[jobId];
 PHOTO_CACHE[jobId]={status:'loading',items:prev&&prev.items?prev.items:[],err:''};
 FB.photos.list(jobId).then(items=>{
  PHOTO_CACHE[jobId]={status:'ok',items,err:''};
  if(UI.modal&&UI.modal.k==='job'&&UI.modal.id===jobId) renderModal();
 }).catch(e=>{
  const keep=PHOTO_CACHE[jobId]&&PHOTO_CACHE[jobId].items||[];
  PHOTO_CACHE[jobId]={status:keep.length?'ok':'err',items:keep,err:FB.msg(e)};
  if(UI.modal&&UI.modal.k==='job'&&UI.modal.id===jobId) renderModal();
 });
}
async function uploadJobPhotos(jobId, readyList, tag='req'){
 if(!readyList||!readyList.length) return;
 const u=meUser(); if(!u) return;
 const by=tName(u)||u.name||u.code;
 if(!PHOTO_CACHE[jobId]) PHOTO_CACHE[jobId]={status:'ok',items:[],err:''};
 let ok=0, fail=0;
 toast(`กำลังอัปโหลดรูป ${readyList.length} รูป…`);
 for(const p of readyList){
  try{
   const rec=await FB.photos.add({jobId,data:p.data,name:p.name,at:new Date().toISOString(),by,tag});
   PHOTO_CACHE[jobId].status='ok'; PHOTO_CACHE[jobId].items.push(rec); ok++;
  }catch(e){fail++;}
 }
 if(UI.modal&&UI.modal.k==='job'&&UI.modal.id===jobId) renderModal();
 toast(fail?`อัปโหลดสำเร็จ ${ok} รูป (พลาด ${fail} รูป)`:`เพิ่มรูปภาพแล้ว ${ok} รูป`);
}
async function pickJobPhotoFiles(jobId, files, tag='req'){
 const list=[...(files||[])]; if(!list.length) return;
 const ready=[]; let bad=0;
 for(const f of list){ try{ready.push(await FB.photos.compress(f));}catch(e){bad++;} }
 if(ready.length) await uploadJobPhotos(jobId, ready, tag);
 if(bad) toast(`อ่านไฟล์ไม่ได้ ${bad} ไฟล์ (รองรับเฉพาะรูปภาพ)`);
}
async function delJobPhoto(jobId, pid){
 if(!isAdmin()||!confirm('ลบรูปภาพนี้ออกจากใบงาน?')) return;
 try{
  await FB.photos.del(pid);
  if(PHOTO_CACHE[jobId]) PHOTO_CACHE[jobId].items=PHOTO_CACHE[jobId].items.filter(p=>p.id!==pid);
  renderModal(); toast('ลบรูปภาพแล้ว');
 }catch(err){toast(FB.msg(err));}
}

/* External link + image attachments for Drawing (02/04) and Quotation (05/06) */
function attachPanel(j, kind){
 const isQ = kind==='quote', files = isQ?(j.qfiles||[]):(j.dfiles||[]);
 const phs = ((PHOTO_CACHE[j.id]||{}).items||[]).filter(p=>p.tag===kind);
 const canEd = isDesignStaff();
 const safeHref = u => /^https?:\/\//i.test(u||'') ? u : '';
 const title = isQ ? 'ใบเสนอราคา (Quotation)' : 'แบบร่าง / Drawing';
 return `<li class="xp"><div class="xbox"><b>${title}</b> ${isQ?'<span class="m">(แนบลิงก์ SharePoint/OneDrive หรืออัปโหลดรูปใบเสนอราคาอย่างน้อย 1 รายการก่อนปิดขั้น 05)</span>':'<span class="m">(แนบลิงก์ CAD / SharePoint หรือรูปภาพแบบ)</span>'}
  ${files.length?`<ul class="files">${files.map((f,k)=>`<li><span class="fi">${ico('clip')}</span>${safeHref(f.url)?`<a class="fn" href="${esc(safeHref(f.url))}" target="_blank" rel="noopener">${esc(f.name||f.url)}</a>`:`<span class="fn">${esc(f.name)}</span>`}<span class="m">${f.at?thDT(f.at):''}</span>${canEd?`<button class="lnk" onclick="delAttachLink('${esc(j.id)}','${kind}',${k})">ลบ</button>`:''}</li>`).join('')}</ul>`:''}
  ${phs.length?`<div class="ph-grid" style="margin-top:8px">${phs.map((p,i)=>`<div class="ph-item"><button type="button" class="ph-tile" onclick="openJobLightbox('${esc(j.id)}','${esc(p.id)}')"><img src="${p.data}" alt="${esc(p.name)}"></button>${isAdmin()?`<button type="button" class="ph-del" onclick="delJobPhoto('${esc(j.id)}','${esc(p.id)}')">×</button>`:''}</div>`).join('')}</div>`:''}
  ${!files.length&&!phs.length?'<p class="m" style="margin:6px 0">ยังไม่มีไฟล์หรือลิงก์แนบ</p>':''}
  ${canEd?`<div class="lnk-add">
   <label class="f">ชื่อเอกสาร<input id="an-${kind}-${esc(j.id)}" placeholder="${isQ?'เช่น ใบเสนอราคา Supplier A':'เช่น Drawing Rev.1 (PDF/CAD)'}"></label>
   <label class="f">ลิงก์ SharePoint / OneDrive (https://…)<input id="au-${kind}-${esc(j.id)}" type="url" placeholder="https://namikiprecision.sharepoint.com/..."></label>
   <button type="button" class="btn sm" onclick="addAttachLink('${esc(j.id)}','${kind}')">+ เพิ่มลิงก์</button>
  </div>
  <div class="ph-acts" style="margin-top:8px">
   <button type="button" class="btn sm ph-btn" onclick="openCameraModal({onDone:s=>uploadJobPhotos('${esc(j.id)}',s,'${kind}')})">${PH_ICO.cam}<span>ถ่ายรูป${isQ?'ใบเสนอราคา':'แบบ'}</span></button>
   <label class="btn sm ph-btn" style="cursor:pointer">${PH_ICO.img}<span>อัปโหลดรูป</span><input type="file" accept="image/*" multiple hidden onchange="pickJobPhotoFiles('${esc(j.id)}',this.files,'${kind}');this.value=''"></label>
  </div>`:''}
  ${isQ?`<label class="f" style="margin-top:10px">คำอธิบายใบเสนอราคา<textarea id="qn-${esc(j.id)}" ${canEd?'':'disabled'} placeholder="เช่น เปรียบเทียบ Supplier, ระยะเวลาส่งมอบ">${esc(j.qnote||'')}</textarea></label>${canEd?`<div class="actions" style="margin-top:6px"><button type="button" class="btn sm" onclick="saveQNote('${esc(j.id)}')">บันทึกคำอธิบาย</button></div>`:''}`:''}
 </div></li>`;
}
function addAttachLink(id,kind){
 if(!isDesignStaff()) return;
 const j=DB.jobs.find(x=>x.id===id); if(!j) return;
 const nEl=$id(`an-${kind}-${id}`), uEl=$id(`au-${kind}-${id}`);
 const name=(nEl&&nEl.value.trim())||'', url=(uEl&&uEl.value.trim())||'';
 if(!/^https?:\/\/\S+$/i.test(url)) return toast('กรุณาใส่ลิงก์ที่ขึ้นต้นด้วย https://');
 const arr=kind==='quote'?(j.qfiles=j.qfiles||[]):(j.dfiles=j.dfiles||[]);
 const at=nowL(0); arr.push({name:name||url.slice(0,50), url, at});
 j.log.push({d:at,t:`แนบลิงก์${kind==='quote'?'ใบเสนอราคา':'แบบ'}: ${name||url}`});
 save(); renderModal(); toast('เพิ่มลิงก์เอกสารแล้ว');
}
function delAttachLink(id,kind,k){
 if(!isDesignStaff()) return;
 const j=DB.jobs.find(x=>x.id===id); if(!j) return;
 const arr=kind==='quote'?j.qfiles:j.dfiles; if(!arr||!arr[k]) return;
 if(!confirm('ลบลิงก์ '+(arr[k].name||arr[k].url)+'?')) return;
 const rm=arr.splice(k,1)[0];
 j.log.push({d:nowL(0),t:`ลบลิงก์เอกสาร: ${rm.name||rm.url}`});
 save(); renderModal();
}
function saveQNote(id){
 if(!isDesignStaff()) return;
 const j=DB.jobs.find(x=>x.id===id), v=($id('qn-'+id).value||'').trim();
 if(!j||v===(j.qnote||'')) return;
 j.qnote=v; j.log.push({d:nowL(0),t:'บันทึกคำอธิบายใบเสนอราคา'}); save(); renderModal(); toast('บันทึกคำอธิบายแล้ว');
}
function openJobLightbox(jobId, photoId){
 const items=((PHOTO_CACHE[jobId]||{}).items)||[];
 const idx=Math.max(0, items.findIndex(p=>p.id===photoId));
 openLightbox(items, idx);
}

function mJob(j){
 const r=route(j), p=pct(j), f=flag(j), c=cur(j), canEd=isDesignStaff();
 const ed=UI.edit&&UI.edit.id===j.id?UI.edit.i:-1, sk=UI.skip&&UI.skip.id===j.id?UI.skip.i:-1;
 let lastPh=-1;
 const steps=r.map((code,i)=>{
  const s=stepOf(j,code), state=j.times[i]?'done':(i===j.step?'cur':''); let h='';
  if(s.ph!==lastPh){lastPh=s.ph; h=`<li class="ph">${PHASES[s.ph]}</li>`;}
  let tm='';
  if(state==='done'){
   const t=j.times[i], prev=prevDone(j,i), dd=hrs(prev,t), by=(j.by||[])[i]||'';
   tm=(canEd&&ed===i)?`<div class="tedit"><input type="datetime-local" id="te-${i}" value="${t||''}"><input id="tb-${i}" list="people" value="${esc(by)}" placeholder="ผู้ดำเนินการ"><button class="btn sm pri" onclick="saveTime('${esc(j.id)}',${i})">บันทึก</button><button class="btn sm" onclick="UI.edit=null;renderModal()">ยกเลิก</button><button class="lnk" onclick="unmark('${esc(j.id)}',${i})">ลบขั้นตอนนี้</button></div>`
    :`<div class="tdone">เสร็จ ${t?thDT(t):'(ไม่มีเวลา)'}${by?' โดย '+esc(by):''} <span>${i>j.step?'บันทึกข้ามขั้นตอน':dd<0?'ทำควบคู่กับขั้นก่อนหน้า':'ใช้เวลา '+durTxt(dd)}</span>${canEd?` <button class="lnk" onclick="UI.edit={id:'${esc(j.id)}',i:${i}};renderModal()">แก้ไข</button>`:''}</div>`;
  }
  if(state==='cur') tm=`<div class="tdone cur">เริ่มนับตั้งแต่ ${thDT(prevDone(j,i))}</div>`;
  if(canEd&&!state&&!j.hold&&code==='08'){
   tm=sk===i?`<div class="tedit skipf"><input id="sb-${i}" list="people" placeholder="ผู้ขึ้นรูป *"><input type="datetime-local" id="st-${i}" value="${nowL(0)}"><button class="btn sm pri" onclick="saveSkip('${esc(j.id)}',${i})">บันทึกว่าเสร็จ</button><button class="btn sm" onclick="UI.skip=null;renderModal()">ยกเลิก</button></div>`
    :`<div><button class="lnk skipb" onclick="UI.skip={id:'${esc(j.id)}',i:${i}};UI.edit=null;renderModal()">${ico('skip')}บันทึกข้ามขั้นตอน (ขึ้นรูปเสร็จก่อนได้)</button></div>`;
  }
  const extraPanel=(code==='02'||code==='04')&&(i<=j.step||j.times[i])?(code==='02'?attachPanel(j,'draw'):''):(code==='05'&&(i<=j.step||j.times[i]||sk===i)?attachPanel(j,'quote'):'');
  return h+`<li class="st ${state}${i===r.length-1?' last':''}"><span class="sd">${state==='done'?'✓':i+1}</span><div><b><span class="code">(${code})</span>${s.n}</b><small>ครอบคลุม: ${s.inc}</small>${tm}</div><div style="white-space:nowrap">${teamB(s)}</div></li>${extraPanel}`;
 }).join('');

 const stPh=PHOTO_CACHE[j.id]||{status:'loading',items:[],err:''}, phItems=stPh.items||[];
 const phBody=stPh.status==='loading'&&!phItems.length?'<p class="ph-empty">กำลังโหลดรูปภาพ…</p>'
  :stPh.status==='err'&&!phItems.length?`<div class="note bad">โหลดรูปไม่สำเร็จ: ${esc(stPh.err)} <button type="button" class="btn sm" onclick="fetchJobPhotos('${esc(j.id)}')">ลองใหม่</button></div>`
  :!phItems.length?`<p class="ph-empty">ยังไม่มีรูปภาพหน้างาน${canEd?' · กดปุ่มด้านบนเพื่อถ่ายหรือแนบรูปเพิ่ม':''}</p>`
  :`<div class="ph-grid">${phItems.map((ph,i)=>`<div class="ph-item"><button type="button" class="ph-tile" onclick="openJobLightbox('${esc(j.id)}','${esc(ph.id)}')"><img src="${ph.data}" alt="${esc(ph.name)}" loading="lazy"></button>${ph.tag==='draw'?'<span class="ph-tag">แบบ</span>':ph.tag==='quote'?'<span class="ph-tag">เสนอราคา</span>':''}${isAdmin()?`<button type="button" class="ph-del" onclick="delJobPhoto('${esc(j.id)}','${esc(ph.id)}')" title="ลบรูปนี้">×</button>`:''}</div>`).join('')}</div>`;

 const desList=[...new Set([...DESIGN_TEAM(),...(j.designer&&j.designer!=='All'?[j.designer]:[])])];
 const toolList=[...new Set([...TOOLING_TEAM(),...(j.toolman&&j.toolman!=='All'?[j.toolman]:[])])];
 const supList=[...new Set([...SUPPORT_TEAM(),...(j.support?[j.support]:[])])];
 const pendingActs=DB.actions.filter(a=>a.jobId===j.id);
 const last=j.step===r.length-1, total=isDone(j)?durTxt(hrs(jobStart(j),doneAt(j))):'';

 return `<div class="row"><span class="id">${esc(j.id)}</span>${uChip(j.urg)}${j.tpm?chip('แก้ไข TPM','tpm'):''}${chip(f.t,f.c)}</div>
 <h2>${esc(j.need)}</h2>
 <div class="info">
  <div><small>ผู้แจ้ง</small>${esc(j.user.name)}</div><div><small>วันที่แจ้ง</small>${thDT(jobStart(j))}</div>
  <div><small>พื้นที่</small>${esc(j.user.area)}</div><div><small>แผนก</small>${esc(j.user.dept)}</div>
  <div><small>เครื่องจักร</small>${esc(mName(j))}</div><div><small>Machine Code</small>${esc(mModel(j))}</div>
  <div class="wide"><small>Job Type</small>${JT_BY_CAT[j.cat]?`<div class="jtg">${JT_BY_CAT[j.cat].map(([k,v])=>`<label class="sw"><input type="checkbox" name="mjt-${esc(j.id)}" value="${k}" ${(j.jt||[]).includes(k)?'checked':''} ${canEd?`onchange="setJT('${esc(j.id)}')"`:'disabled'}> ${k} ${v}</label>`).join('')}</div>`:'<span class="m">งานภายใน (ไม่มี Job Type)</span>'}</div>
  <div><small>จำนวน</small>${j.qty}</div><div><small>Initial Urgency</small>${esc(IURG[j.iurg]?IURG[j.iurg][0]:'–')}</div>
  <div><small>Sub Status / Sub Job</small>${subChip(j)} ${esc(subJob(j))}</div>
  <div><small>กำหนดเสร็จ</small>${j.due?thDate(j.due):'ยังไม่กำหนด'}${total?` · ใช้เวลา ${total}`:''}</div>
  <div class="wide"><small>สาเหตุเบื้องต้น</small>${esc(j.cause||'–')}</div>
 </div>

 <div class="sec">
  <div class="ph-hd"><h3>รูปภาพทั้งหมด <span class="m ph-cnt">(${phItems.length})</span></h3>
   ${canEd?`<div class="ph-acts"><button type="button" class="btn sm ph-btn" onclick="openCameraModal({onDone:s=>uploadJobPhotos('${esc(j.id)}',s,'req')})">${PH_ICO.cam}<span>ถ่ายรูป</span></button><label class="btn sm ph-btn" style="cursor:pointer">${PH_ICO.img}<span>แนบรูป</span><input type="file" accept="image/*" multiple hidden onchange="pickJobPhotoFiles('${esc(j.id)}',this.files,'req');this.value=''"></label></div>`:''}
  </div>${phBody}
 </div>

 ${canEd?`<div class="costrow">
  <label class="f">Category<select onchange="setCat('${esc(j.id)}',this.value)">${opt(CATS.map(x=>[x,x]),j.cat)}</select></label>
  <label class="f">Job Level<select onchange="setJ('${esc(j.id)}','urg',+this.value)">${opt([4,3,2,1].map(u=>[u,URG[u][0]]),j.urg)}</select></label>
  <label class="f"><span class="flb">${tb(1)}Design Team</span><select onchange="setJ('${esc(j.id)}','designer',this.value)">${opt([['','-'],['All','All'],...desList.map(x=>[x,x])],j.designer)}</select></label>
  <label class="f"><span class="flb">${tb(2)}Tooling Team</span><select onchange="setJ('${esc(j.id)}','toolman',this.value)">${opt([['','-'],['All','All'],...toolList.map(x=>[x,x])],j.toolman)}</select></label>
  <label class="f">Support By<select onchange="setJ('${esc(j.id)}','support',this.value)">${opt([['','-'],...supList.map(x=>[x,x])],j.support||'')}</select></label>
  <label class="f">กำหนดเสร็จ<input type="date" value="${j.due||''}" onchange="setJ('${esc(j.id)}','due',this.value)"></label>
  <label class="f">Section<select onchange="setJ('${esc(j.id)}','sec',this.value)">${opt([['','-'],...SECTIONS.map(x=>[x,x])],j.sec||'')}</select></label>
 </div>
 <div class="costrow">
  <label class="f">ค่าใช้จ่าย (บาท)<input id="j-cost" type="number" min="0" step="1" value="${j.cost||''}" placeholder="0"></label>
  <label class="f" style="flex:2">รายละเอียดค่าใช้จ่าย<input id="j-cnote" value="${esc(j.costNote||'')}" placeholder="เช่น ใบเสนอราคา Supplier ค่าวัสดุ"></label>
  <button type="button" class="btn" onclick="saveCost('${esc(j.id)}')">บันทึกค่าใช้จ่าย</button>
 </div>`:''}

 ${ptWaitApproval(j)?`<div class="sec xbox" style="margin-top:12px"><b>${c==='03'?'รอผู้แจ้งอนุมัติแบบ (ขั้น 03)':'รอผู้แจ้งอนุมัติใบเสนอราคา (ขั้น 06)'}</b>
  <div class="actions" style="margin-top:8px;justify-content:flex-start"><button type="button" class="btn pri" onclick="userApproveDesign('${esc(j.id)}')">${c==='03'?'อนุมัติแบบ (03)':'อนุมัติราคา (06)'}</button></div></div>`:''}

 <div class="flowwrap">
  <div class="gauge"><div class="v">${p}%</div><div class="l">${isDone(j)?'ปิดงานเรียบร้อย':`ขั้นที่ ${j.step+1} จาก ${r.length}`}</div>
   <div class="prog"><i style="width:${p}%"></i></div>
   <div class="l">เส้นทางงาน</div>
   ${(()=>{const ok=routeKeys(j).filter(k=>routeOk(j,k));return `<select onchange="setRoute('${esc(j.id)}',this.value)" ${!canEd||ok.length<2?'disabled':''}>${opt(ok.map(k=>[k,ROUTES[k].n]),j.route)}</select>`;})()}
  </div>
  <ol class="flow"><li class="st done reg"><span class="sd">✓</span><div><b><span class="code">(00)</span>Registration – รับงาน</b><small>บันทึกเมื่อแจ้งงาน ${thDT(jobStart(j))}</small></div><div></div></li>${steps}</ol>
 </div>

 ${canEd?`<div class="actions">
  ${isDone(j)?'':j.hold?`<button type="button" class="btn" onclick="setHold('${esc(j.id)}','')">ดำเนินการต่อ</button>`:`<button type="button" class="btn" onclick="setHold('${esc(j.id)}','pending')">พักงาน (Pending)</button><button type="button" class="btn" onclick="setHold('${esc(j.id)}','cancel')">ยกเลิกงาน</button>`}
  <button type="button" class="btn" onclick="advance('${esc(j.id)}',-1)" ${j.step===0||j.hold==='cancel'?'disabled':''}>ย้อนกลับ 1 ขั้น</button>
  ${isDone(j)?'':`<label class="f at">ผู้ดำเนินการ<input id="j-by" list="people" value="${esc(tName(meUser()))}"></label><label class="f at">วันเวลาที่เสร็จ<input type="datetime-local" id="j-at" value="${nowL(0)}"></label>`}
  <datalist id="people">${ALL_PEOPLE().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <button type="button" class="btn pri" onclick="advance('${esc(j.id)}',1)" ${isDone(j)||j.hold?'disabled':''}>${isDone(j)?'ปิดงานแล้ว':last?'ปิดงาน (10 Finished)':`บันทึกว่าเสร็จ: (${c})`}</button>
 </div>`:''}

 ${isActive(j)?`<div class="sec" style="margin-top:12px"><b>ส่งความเห็น / บันทึกเพิ่มเติม</b>
  <div class="row mt" style="align-items:stretch"><input id="jCmt" placeholder="เช่น ขอปรับขนาด, อัปเดตกำหนดส่ง..." style="flex:1"><button type="button" class="btn" onclick="sendJobComment('${esc(j.id)}')">ส่งข้อความ</button></div></div>`:''}

 ${isAdmin()?`<details class="sec" style="margin-top:12px"><summary>${ico('trash')}จัดการใบงาน (ผู้ดูแลระบบ)</summary>
  <div class="actions" style="justify-content:flex-start;margin-top:8px"><button type="button" class="btn bad" onclick="deleteDesignJob('${esc(j.id)}')">ลบใบงาน ${esc(j.id)} ถาวร</button></div></details>`:''}

 <details class="sec" style="margin-top:12px"><summary>ประวัติการดำเนินงาน (${j.log.length+pendingActs.length})</summary>
  <ul class="log">${[...j.log,...pendingActs.map(a=>({d:a.at,t:a.type==='comment'?`ข้อความจาก ${a.by}: ${a.note}`:`อนุมัติขั้น ${a.type.slice(-2)} โดย ${a.by} (รอซิงก์)`}))].sort((a,b)=>(b.d||'').localeCompare(a.d||'')).map(l=>`<li>${thDT(l.d)} – ${esc(l.t)}</li>`).join('')}</ul>
 </details>`;
}

/* Job mutations (guarded by isDesignStaff / isAdmin) */
function setJ(id,k,v){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;j[k]=v;j.log.push({d:nowL(0),t:`ปรับ ${k} เป็น ${v||'-'} [By ${tName(meUser())}]`});save();render();toast('บันทึกแล้ว');}
function setJT(id){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;const v=[...document.querySelectorAll(`[name="mjt-${id}"]:checked`)].map(x=>x.value);j.jt=v;j.log.push({d:nowL(0),t:`เปลี่ยน Job Type: ${v.map(jtName).join(', ')||'-'}`});save();render();}
function setCat(id,v){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;j.cat=v;j.jt=(j.jt||[]).filter(c=>JT_CAT[c]===v);j.log.push({d:nowL(0),t:`เปลี่ยน Category เป็น ${v}`});save();render();}
function setHold(id,v){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;if(v==='cancel'&&!confirm(`ยกเลิกงาน ${j.id}?`))return;j.hold=v;j.cancelAt=v==='cancel'?nowL(0):'';j.log.push({d:nowL(0),t:v==='cancel'?'ยกเลิกงาน':v==='pending'?'พักงาน (Pending)':'ดำเนินการต่อ'});save();render();toast('อัปเดตสถานะแล้ว');}
function saveCost(id){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;const v=$id('j-cost').value===''?0:+$id('j-cost').value,n=($id('j-cnote').value||'').trim();if(!(v>=0))return toast('ค่าใช้จ่ายต้องไม่ติดลบ');j.cost=v;j.costNote=n;j.log.push({d:nowL(0),t:`บันทึกค่าใช้จ่าย ${v.toLocaleString('th-TH')} บาท`});save();render();toast('บันทึกค่าใช้จ่ายแล้ว');}
function routeOk(j,k){const a=route(j),b=ROUTES[k].s;return b.length>j.step&&a.every((c,i)=>!j.times[i]||b[i]===c);}
function setRoute(id,k){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;j.route=k;j.sj='';j.log.push({d:nowL(0),t:'เปลี่ยนเส้นทางงาน: '+ROUTES[k].n});save();render();}
function checkTime(j,v){if(!v)return 'กรุณาระบุวันเวลา';if(v<jobStart(j))return 'เวลาต้องไม่ก่อนเวลาที่แจ้งงาน';if(v>nowL(5))return 'เวลาต้องไม่อยู่ในอนาคต';return '';}
function markDone(j,i,v,by,skip){
 const r=route(j), sc=r[i], er=checkTime(j,v);
 if(er){toast(er);return true;}
 const qPhotos=((PHOTO_CACHE[j.id]||{}).items||[]).filter(p=>p.tag==='quote');
 if(sc==='05'&&!((j.qfiles&&j.qfiles.length)||qPhotos.length)){toast('กรุณาแนบลิงก์หรือรูปใบเสนอราคาอย่างน้อย 1 รายการก่อนปิดขั้น 05');return true;}
 if(sc==='08'&&!by){toast('กรุณาระบุชื่อผู้ดำเนินการขึ้นรูป');return true;}
 j.by=j.by||[]; j.by[i]=by; j.times[i]=v;
 j.log.push({d:v,t:`${skip?'บันทึกข้ามขั้นตอน: ':''}เสร็จ (${sc}) ${STEPS[sc].n}${by?' โดย '+by:''}`});
 syncStep(j); return false;
}
function advance(id,dir){
 if(!isDesignStaff()) return;
 const j=DB.jobs.find(x=>x.id===id), r=route(j); if(!j) return;
 UI.edit=null; UI.skip=null;
 if(j.hold&&dir>0) return toast('งานถูกพักหรือยกเลิกอยู่ กด "ดำเนินการต่อ" ก่อน');
 if(dir>0&&!isDone(j)){
  const v=($id('j-at')&&$id('j-at').value)||nowL(0), by=($id('j-by')&&$id('j-by').value.trim())||tName(meUser());
  if(markDone(j,j.step,v,by,false)) return;
  toast(isDone(j)?`${j.id} ปิดงานเรียบร้อยแล้ว`:`บันทึกแล้ว ไปขั้น (${r[j.step]})`);
 }
 if(dir<0&&j.step>0){const i=j.step-1;j.times[i]='';if(j.by)j.by[i]='';syncStep(j);j.log.push({d:nowL(0),t:`ย้อนกลับขั้นตอน (${r[i]})`});toast(`ย้อนกลับไปขั้น (${r[i]})`);}
 save(); render();
}
function saveSkip(id,i){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j||route(j)[i]!=='08')return;if(markDone(j,i,$id('st-'+i).value,$id('sb-'+i).value.trim(),true))return;UI.skip=null;save();render();toast('บันทึกข้ามขั้นตอน (08) แล้ว');}
function unmark(id,i){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j||!confirm('ลบการบันทึกขั้นตอนนี้?'))return;j.times[i]='';if(j.by)j.by[i]='';syncStep(j);j.log.push({d:nowL(0),t:`ลบการบันทึกขั้น (${route(j)[i]})`});UI.edit=null;save();render();}
function saveTime(id,i){if(!isDesignStaff())return;const j=DB.jobs.find(x=>x.id===id);if(!j)return;const v=$id('te-'+i).value,bv=$id('tb-'+i).value.trim(),er=checkTime(j,v);if(er)return toast(er);j.times[i]=v;j.by=j.by||[];j.by[i]=bv;j.log.push({d:nowL(0),t:`แก้ไขเวลาขั้น (${route(j)[i]})`});UI.edit=null;save();render();toast('แก้ไขแล้ว');}
async function sendJobComment(id){
 const inp=$id('jCmt'), v=(inp&&inp.value||'').trim(); if(!v) return toast('พิมพ์ข้อความก่อนส่ง');
 const j=DB.jobs.find(x=>x.id===id); if(!j) return;
 const by=tName(meUser())||ME||'ผู้ใช้', at=nowL(0);
 if(isDesignStaff()){ j.log.push({d:at,t:`ข้อความ (${by}): ${v}`}); await save(); renderModal(); toast('บันทึกข้อความแล้ว'); return; }
 try{ await FB.db.collection('designActions').add({jobId:id,type:'comment',by,code:ME,note:v,at}); inp.value=''; toast('ส่งข้อความถึงทีม Design แล้ว'); }catch(err){toast(FB.msg(err));}
}
async function deleteDesignJob(id){
 if(!isAdmin()||!confirm(`ยืนยันลบใบงาน ${id} ถาวร?`)) return;
 DB.jobs=DB.jobs.filter(x=>x.id!==id); delete PHOTO_CACHE[id];
 await save(); FB.photos.delByJob(id).catch(()=>{});
 const m=id.match(/^([A-Z]{2,4}-J\d{2})-\d+$/); if(m) fixDesignCounter(m[1]);
 closeModal(); render(); toast(`ลบใบงาน ${id} แล้ว`);
}

/* Flow Help Modal */
function flowPT(){
 const FA={req:['ผู้แจ้ง','#2e6da4'],pt:['ทีมออกแบบและผลิต','#d98a00'],user:['User (ผู้แจ้ง) ตัดสินใจ','#7a4fa3']};
 const fbox=(w,t,d,tag)=>`<div class="fb" style="--fc:${FA[w][1]}"><div class="fbw">${FA[w][0]}${tag?` <span class="fbt">${tag}</span>`:''}</div><b>${t}</b>${d?`<small>${d}</small>`:''}</div>`;
 const farr=t=>`<div class="fa">↓${t?` <span>${t}</span>`:''}</div>`;
 return `<h2>Flow การทำงาน: ระบบ Design (10 ขั้นตอน)</h2>
 <div class="fcol">
  ${fbox('req','กรอกแบบฟอร์มแจ้งงาน (ไม่ต้องล็อกอิน)','เลือก Category 01–03, Job Type, ถ่ายรูปหรือแนบรูปหน้างานได้ไม่จำกัด','00 Not Started')}${farr()}
  ${fbox('pt','01 Requirement Analysis','กำหนดผู้รับผิดชอบ (Design / Tooling), ตั้ง Job Level, กำหนดเสร็จ และเลือกเส้นทางงาน','01')}${farr('ถ้าต้องออกแบบ')}
  <div class="fgrp"><div class="fgl">ช่วงออกแบบ</div>${fbox('pt','02 Concept Design','ออกแบบแนวคิดและแนบลิงก์/รูปแบบ','02')}${farr()}${fbox('user','03 Design Approval','ผู้แจ้งประเมินความเสี่ยงและกดอนุมัติแบบ','03')}${farr()}${fbox('pt','04 Detailed Drawing','เขียนแบบรายละเอียด Drawing / Parts List','04')}</div>${farr()}
  <div class="fsplit f3">
   <div class="fgrp"><div class="fgl">In-house</div>${fbox('pt','08 In-house Fabrication','ขึ้นรูปชิ้นงานภายในแผนก','08')}</div>
   <div class="fgrp"><div class="fgl">Outsource</div>${fbox('pt','05 Quotation Request','แนบใบเสนอราคา','05')}${farr()}${fbox('user','06 Quotation Approval','ผู้แจ้งอนุมัติราคา','06')}${farr()}${fbox('pt','07 Supplier Processing','สั่งซื้อและรับของ','07')}</div>
   <div class="fgrp"><div class="fgl">All (ผสม)</div>${fbox('pt','05–07 จัดซื้อ + 08 ผลิตเอง','สามารถบันทึก 08 ข้ามขั้นตอนได้เมื่อมีวัสดุพร้อม','05–08')}</div>
  </div>${farr()}
  ${fbox('pt','09 Verification – ทดสอบ','สร้างต้นแบบและทดสอบการใช้งาน','09')}${farr()}
  ${fbox('pt','10 Finished – ส่งมอบและปิดงาน','ส่งมอบให้ผู้ใช้งานและปิดงาน','10')}
 </div>`;
}

function renderModal(){
 const md=$id('modal'), b=$id('mbody'); if(!md||!b) return;
 if(!UI.modal){md.hidden=true;return;}
 let html='';
 if(UI.modal.k==='job'){const j=DB.jobs.find(x=>x.id===UI.modal.id); html=j?mJob(j):'<p class="empty">ไม่พบใบงานนี้</p>';}
 if(UI.modal.k==='flow') html=flowPT();
 const wasHidden=md.hidden; b.innerHTML=html; md.hidden=false;
 if(wasHidden) md.scrollTop=0;
}

/* ================= Router & Global Tooltip ================= */
function go(v){
 if(!canView(v)){
  if(!ME){afterLogin=v;showLogin=true;lgStage='code';lgMsg='';renderLogin();return;}
  toast('บัญชีนี้ไม่มีสิทธิ์เข้าถึงหน้านี้'); return;
 }
 UI.view=v;
 if(location.hash!=='#'+v) try{history.replaceState(null,'','#'+v);}catch(e){}
 render(); try{window.scrollTo(0,0);}catch(e){}
}
function render(){
 if(!canView(UI.view)) UI.view=ME?'dash':'request';
 renderNav();
 const V={request:vRequest, dash:vDash, list:vList, my:vMy, internal:vInternal, mgmt:vMgmt, data:vData};
 $id('main').innerHTML=(V[UI.view]||vRequest)();
 if(UI.view==='request') bindRequest();
 if(UI.view==='list') fillJobs();
 if(UI.view==='data') bindData();
 if(UI.modal) renderModal();
}

/* Hover tooltip for [data-tip] */
document.addEventListener('pointerover',e=>{
 const el=e.target.closest&&e.target.closest('[data-tip]'), tip=$id('gTip');
 if(!el||!tip||!el.dataset.tip) return;
 tip.textContent=el.dataset.tip; tip.hidden=false;
 const r=el.getBoundingClientRect();
 tip.style.left=Math.min(window.innerWidth-tip.offsetWidth-12, Math.max(12, r.left+r.width/2-tip.offsetWidth/2))+'px';
 tip.style.top=Math.max(12, r.top-tip.offsetHeight-8)+'px';
});
document.addEventListener('pointerout',e=>{if(e.target.closest&&e.target.closest('[data-tip]')){$id('gTip').hidden=true;}});

/* Sidebar toggle & Dark/Light theme (shared pt-theme preference with Machine) */
function setNav(hide){
 document.documentElement.classList.toggle('nav-off',hide);
 const b=$id('navTg');
 if(b){b.innerHTML=ico('panel');const t=hide?'แสดงเมนูด้านซ้าย':'ซ่อนเมนูด้านซ้าย';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',String(!hide));}
 try{localStorage.setItem('ds-nav',hide?'off':'on');}catch(e){}
}
(function(){let v=null;try{v=localStorage.getItem('ds-nav');}catch(e){}setNav(v==='off');const b=$id('navTg');if(b)b.onclick=()=>setNav(!document.documentElement.classList.contains('nav-off'));})();
function setTheme(d){
 document.documentElement.classList.toggle('dark',d);
 document.documentElement.dataset.theme=d?'dark':'light';
 const b=$id('thm'); if(b){b.innerHTML=ico(d?'sun':'moon');b.title=d?'เปลี่ยนเป็นโหมดกลางวัน':'เปลี่ยนเป็นโหมดกลางคืน';}
 try{localStorage.setItem('pt-theme',d?'dark':'light');}catch(e){}
}
(function(){let t=null;try{t=localStorage.getItem('pt-theme');}catch(e){}setTheme(t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches));const b=$id('thm');if(b)b.onclick=()=>setTheme(!document.documentElement.classList.contains('dark'));})();

/* Hash & Auth Boot */
const hashView=()=>{
 let h=(location.hash||'').slice(1); try{h=decodeURIComponent(h);}catch(e){}
 if(h.startsWith('j=')){openAfter=h.slice(2); if(!ME){afterLogin='dash';showLogin=true;} return 'dash';}
 return ['request','dash','list','my','internal','mgmt','data'].includes(h)?h:'';
};
const startView=hashView();
if(startView&&canView(startView)) UI.view=startView;
window.addEventListener('hashchange',()=>{
 const v=hashView();
 if(openAfter){
  if(ME&&dataReady){const id=openAfter;openAfter='';if(DB.jobs.some(x=>x.id===id))openJob(id);}
  else if(!ME){showLogin=true;renderLogin();}
  return;
 }
 if(v&&v!==UI.view) go(v);
});

renderTopWho(); render(); renderLogin();
FB.db.collection('config').doc('app').onSnapshot(d=>{if(d.exists)DB.cfg={...DB.cfg,...d.data()};},()=>{});
FB.auth.onAuthStateChanged(async user=>{
 if(!user){
  if(ME){ME=null;MEU=null;stopData();UI.view='request';}
  renderTopWho(); render(); FB.ready(); return;
 }
 const code=FB.codeOf(user);
 try{
  const [ud,ld,cd]=await Promise.all([FB.db.collection('users').doc(code).get(),FB.db.collection('logins').doc(code).get(),FB.db.collection('config').doc('app').get()]);
  const u=ud.exists&&ud.data(), L=ld.exists&&ld.data();
  if(cd.exists) DB.cfg={...DB.cfg,...cd.data()};
  if(!u||!u.active||u.uid!==user.uid||(L&&L.locked)){await FB.auth.signOut();toast('บัญชีนี้ใช้งานไม่ได้ ติดต่อผู้ดูแลระบบ');FB.ready();return;}
  if(u.mustChange&&DB.cfg.forceChange!==false){
   lgCode=code; LG={...(L||{}),name:u.name,user:u}; lgStage='new'; lgMsg=''; showLogin=true;
   renderLogin(); FB.ready(); return;
  }
  ME=code; MEU=u; showLogin=false; lgStage='code'; lgMsg=''; LG=null;
  if(L&&L.fails) FB.db.collection('logins').doc(code).update({fails:0}).catch(()=>{});
  renderTopWho(); renderLogin(); startData();
  const target=afterLogin||startView||'dash'; afterLogin='';
  UI.view=canView(target)?target:'dash'; render();
 }catch(e){FB.ready();toast(FB.msg(e));}
});

/* Mobile table cardify */
function cardify(root){
 root.querySelectorAll('table:not(.cardt)').forEach(t=>{
  const hr=t.tHead&&t.tHead.rows[t.tHead.rows.length-1]; if(!hr) return;
  const H=[]; [...hr.cells].forEach(c=>{for(let i=0;i<(c.colSpan||1);i++)H.push(c.textContent.trim());});
  t.classList.add('cardt');
  [...t.tBodies].forEach(b=>[...b.rows].forEach(r=>{let k=0;[...r.cells].forEach(c=>{c.dataset.l=H[k]||'';k+=c.colSpan||1;});}));
 });
}
{let q=0;const run=()=>{q=0;cardify(document);};new MutationObserver(()=>{if(!q)q=requestAnimationFrame(run);}).observe(document.body,{childList:true,subtree:true});}
