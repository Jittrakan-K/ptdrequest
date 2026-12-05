/* TPM Operation Standard Check Sheet (Technician) — QR-PT-046-D
   Interactive digital check sheet with 12-month PASS/FAIL/Not Operate ticks,
   editable header metadata, 2-line digital signatures (Name + DD-MMM-YY),
   editable Abnormal/Action log, real-time Firestore sync, and A4 Landscape print. */

(function(){
const CS_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const CS_EN_M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const normWi=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const safeKey=s=>String(s||'').trim().replace(/[^A-Za-z0-9_-]/g,'_')||'X';
const sigDateNow=()=>{const d=new Date();return `${String(d.getDate()).padStart(2,'0')}-${CS_EN_M[d.getMonth()]}-${String(d.getFullYear()).slice(-2)}`;};
const canEditCS=()=>isTech()||isSup();
const canCheckSign=()=>{
 const u=meUser();if(!u)return false;
 if(isSup())return true;
 return ['G1','G2','G3','G4','G5','G6'].includes(String(u.grade||'').toUpperCase());
};

let csWi=(CHECKSHEETS&&CHECKSHEETS[0]?CHECKSHEETS[0].wi:'');
let csMachine='';
let csYear=String(new Date().getFullYear());
let csQ='';
let csRec=null;
let csUnsub=null;
let csIndexUnsub=null;
let csIndex={}; // docId -> summary { wi, machine, year, mDone:[...], mChk:[...], fails:n }
let csSaveTimer=0;
let csSaving=false;
let csDirty=false;

function machinesForWi(wi){
 const nw=normWi(wi);
 const list=(typeof ASSETS!=='undefined'?ASSETS:[]).filter(a=>normWi(a.tpm)===nw);
 return list.sort((a,b)=>a.id.localeCompare(b.id));
}
function sheetOf(wi){return (CHECKSHEETS||[]).find(x=>x.wi===wi)||CHECKSHEETS[0]||null;}
function docIdOf(wi,mc,yr){return `md__cs__${safeKey(wi)}__${safeKey(mc||'DEFAULT')}__${safeKey(yr)}`;}

function blankRec(sh,mc,yr){
 const defCode=mc||(sh.code||'').replace(/\s+/g,' ').trim();
 return {
  app:'cs', wi:sh.wi, machine:mc||defCode, year:String(yr),
  meta:{code:defCode, rev:sh.rev||'', date:sh.date||'', factory:'FERRULE', year:String(yr)},
  checks:{},
  sigBy:{},
  sigChk:{},
  abnormals:[{date:'',detail:'',action:'',by:''},{date:'',detail:'',action:'',by:''},{date:'',detail:'',action:'',by:''},{date:'',detail:'',action:'',by:''}],
  updatedAt:'', updatedBy:''
 };
}

function ensureAbnormals(rec){
 if(!Array.isArray(rec.abnormals))rec.abnormals=[];
 while(rec.abnormals.length<4)rec.abnormals.push({date:'',detail:'',action:'',by:''});
}

function ensureSelection(){
 const sh=sheetOf(csWi);if(!sh)return null;
 csWi=sh.wi;
 const ms=machinesForWi(csWi);
 if(ms.length&&!ms.some(a=>a.id===csMachine))csMachine=ms[0].id;
 else if(!ms.length&&!csMachine)csMachine=(sh.code||sh.wi).replace(/\s+/g,' ').trim();
 return sh;
}

function stopCSListeners(){
 if(csUnsub){try{csUnsub();}catch(e){}csUnsub=null;}
 if(csIndexUnsub){try{csIndexUnsub();}catch(e){}csIndexUnsub=null;}
}

function startCSIndex(){
 if(csIndexUnsub||!ME||!FB||!FB.db)return;
 csIndexUnsub=FB.db.collection('store').where('app','==','cs').onSnapshot(snap=>{
  const next={};
  snap.forEach(d=>{
   const x=d.data()||{};
   const mDone=Object.keys(x.sigBy||{}).filter(k=>x.sigBy[k]&&x.sigBy[k].name).map(Number);
   const mChk=Object.keys(x.sigChk||{}).filter(k=>x.sigChk[k]&&x.sigChk[k].name).map(Number);
   const fails=Object.values(x.checks||{}).filter(v=>v==='F').length;
   const ticks=Object.values(x.checks||{}).filter(Boolean).length;
   next[d.id]={wi:x.wi,machine:x.machine,year:x.year,mDone,mChk,fails,ticks,updatedAt:x.updatedAt||''};
  });
  csIndex=next;
  if(curView==='checksheet')paintCSStatusStrip();
 },err=>console.warn('CS index listen:',err));
}

function listenCurrentSheet(){
 if(csUnsub){try{csUnsub();}catch(e){}csUnsub=null;}
 const sh=ensureSelection();if(!sh||!ME||!FB||!FB.db)return;
 const id=docIdOf(sh.wi,csMachine,csYear);
 csRec=blankRec(sh,csMachine,csYear);
 paintCSSheet();
 csUnsub=FB.db.collection('store').doc(id).onSnapshot(snap=>{
  if(csDirty)return; // avoid overwriting while user is actively typing
  if(snap.exists){
   const d=snap.data()||{};
   const base=blankRec(sh,csMachine,csYear);
   csRec={
    ...base, ...d,
    meta:{...base.meta,...(d.meta||{})},
    checks:{...(d.checks||{})},
    sigBy:{...(d.sigBy||{})},
    sigChk:{...(d.sigChk||{})},
    abnormals:Array.isArray(d.abnormals)&&d.abnormals.length?d.abnormals.map(r=>({date:r.date||'',detail:r.detail||'',action:r.action||'',by:r.by||''})):base.abnormals
   };
   ensureAbnormals(csRec);
  }else{
   csRec=blankRec(sh,csMachine,csYear);
  }
  paintCSSheet();
 },err=>{console.error('CS doc listen:',err);setSaveBadge('โหลดข้อมูลไม่สำเร็จ','bad');});
}

function setSaveBadge(txt,cls=''){
 const el=document.getElementById('csSaveSt');
 if(!el)return;
 el.textContent=txt;
 el.className='cs-savest'+(cls?' '+cls:'');
}

async function saveCSNow(){
 clearTimeout(csSaveTimer);csSaveTimer=0;
 if(!canEditCS()||!csRec||!ME||!FB||!FB.db)return;
 const sh=sheetOf(csWi);if(!sh)return;
 const id=docIdOf(sh.wi,csMachine,csYear);
 const u=meUser();
 csRec.app='cs';
 csRec.wi=sh.wi;
 csRec.machine=csMachine;
 csRec.year=String(csYear);
 csRec.updatedAt=new Date().toISOString();
 csRec.updatedBy=u?tName(u):'';
 csSaving=true;setSaveBadge('กำลังบันทึก…','busy');
 try{
  await FB.db.collection('store').doc(id).set(csRec);
  csDirty=false;csSaving=false;
  setSaveBadge(`บันทึกแล้ว · ${new Date().toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}`,'ok');
 }catch(err){
  csSaving=false;
  console.error('Save CS failed:',err);
  setSaveBadge('บันทึกไม่สำเร็จ','bad');
  toast(FB.msg(err));
 }
}

function scheduleCSSave(){
 csDirty=true;
 setSaveBadge('รอการบันทึก…','busy');
 clearTimeout(csSaveTimer);
 csSaveTimer=setTimeout(saveCSNow,500);
}

function renderSheetHtml(sh,rec){
 const ro=!canEditCS();
 const curM=String(new Date().getFullYear())===String(csYear)?new Date().getMonth():-1;
 const m=rec.meta||{};
 ensureAbnormals(rec);
 let itemIdx=0;
 const bodyRows=sh.rows.map(row=>{
  if(row.t==='sec'){
   return `<tr class="cs-secrow"><td colspan="40">${esc(row.text)}</td></tr>`;
  }
  const idx=itemIdx++;
  const cells=CS_MONTHS.map((_,mi)=>{
   const val=(rec.checks||{})[`${idx}_${mi}`]||'';
   const mk=(code,cls)=>{
    const on=val===code;
    return `<td class="cs-chk ${cls}${on?' on':''}${ro?' ro':''}" data-r="${idx}" data-m="${mi}" data-v="${code}" role="button" tabindex="${ro?-1:0}" aria-label="${esc(row.item)} ${CS_MONTHS[mi]} ${code==='P'?'PASS':code==='F'?'FAIL':'Not Operate'}" aria-pressed="${on}">${on?'✓':''}</td>`;
   };
   return mk('P','p')+mk('F','f')+mk('N','n');
  }).join('');
  return `<tr class="cs-irow">
   <td class="cs-no">${esc(row.no||'')}</td>
   <td class="cs-item">${esc(row.item||'')}</td>
   <td class="cs-std">${esc(row.std||'')}</td>
   <td class="cs-per">${esc(row.period||'')}</td>
   ${cells}
  </tr>`;
 }).join('');

 const sigRow=(kind,titleRow,footRow)=>{
  const map=kind==='by'?(rec.sigBy||{}):(rec.sigChk||{});
  const cells=CS_MONTHS.map((_,mi)=>{
   const s=map[String(mi)];
   const signed=!!(s&&s.name);
   const allow=kind==='by'?canEditCS():canCheckSign();
   const tip=signed?`เซ็นโดย ${s.name} วันที่ ${s.date}${allow?' (คลิกเพื่อยกเลิก)':''}`:(allow?(kind==='by'?'คลิกเพื่อเซ็นชื่อช่าง (ชื่อ + วันที่)':'คลิกเพื่อเซ็นตรวจ CHECK (G6 AND UP)'):'เฉพาะระดับ G6 ขึ้นไปหรือหัวหน้างาน');
   return `<td colspan="3" class="cs-sigcell${signed?' signed':''}${allow?' can':''}" data-sig="${kind}" data-m="${mi}" title="${esc(tip)}" role="button" tabindex="${allow?0:-1}">
    <div class="cs-sig-inner">${signed?`<span class="cs-sig-name">${esc(s.name)}</span><span class="cs-sig-date">${esc(s.date)}</span>`:`<span class="cs-sig-ph">${allow?'คลิกเซ็น':''}</span>`}</div>
   </td>`;
  }).join('');
  return cells;
 };

 const byTop=CS_MONTHS.map((_,mi)=>`<td colspan="3" class="cs-sig-hdr${mi===curM?' curm':''}">By</td>`).join('');
 const chkTop=CS_MONTHS.map((_,mi)=>`<td colspan="3" class="cs-sig-hdr${mi===curM?' curm':''}">CHECK</td>`).join('');
 const chkFoot=CS_MONTHS.map(()=>`<td colspan="3" class="cs-sig-foot">G6 AND UP</td>`).join('');

 const abRows=rec.abnormals.map((ab,i)=>`<tr>
  <td><input type="text" class="cs-in cs-in-c" data-ab="${i}" data-k="date" value="${esc(ab.date||'')}" placeholder="DD-MMM-YY" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in" data-ab="${i}" data-k="detail" value="${esc(ab.detail||'')}" placeholder="รายละเอียดอาการผิดปกติ (FAIL)" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in" data-ab="${i}" data-k="action" value="${esc(ab.action||'')}" placeholder="การดำเนินการแก้ไข" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in cs-in-c" data-ab="${i}" data-k="by" value="${esc(ab.by||'')}" placeholder="ผู้บันทึก" ${ro?'readonly':''}></td>
 </tr>`).join('');

 return `<div class="cs-paper" id="csPaper">
  <div class="cs-docno">${esc(sh.doc||'QR-PT-046-D')}</div>
  <div class="cs-title">TPM OPERATION STANDARD CHECK SHEET (TECHNICIAN)</div>
  <div class="cs-hdr-grid">
   <table class="cs-meta-l cs-tbl">
    <tr><th>USING AREA</th><td>${esc(sh.area||'FERRULE')}</td></tr>
    <tr><th>MACHINE NAME</th><td>${esc(sh.name||'')}</td></tr>
    <tr><th>WORK INSTRUCTION NO.</th><td>${esc(sh.wi||'')}</td></tr>
   </table>
   <table class="cs-meta-r cs-tbl">
    <thead><tr><th>MACHINE CODE</th><th>ISSUE REVISION</th><th>ISSUE DATE</th><th>FACTORY</th><th>YEAR</th></tr></thead>
    <tbody><tr>
     <td><input type="text" class="cs-meta-in" data-meta="code" value="${esc(m.code||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="rev" value="${esc(m.rev||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="date" value="${esc(m.date||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="factory" value="${esc(m.factory||'')}" placeholder="เช่น Fac A" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="year" value="${esc(m.year||csYear)}" ${ro?'readonly':''}></td>
    </tr></tbody>
   </table>
  </div>

  <table class="cs-grid cs-tbl">
   <colgroup>
    <col class="col-no"><col class="col-item"><col class="col-std"><col class="col-per">
    ${Array(36).fill('<col class="col-m">').join('')}
   </colgroup>
   <thead>
    <tr class="cs-mhead">
     <th rowspan="2">No.</th>
     <th rowspan="2">Item / Checklist<br><small>(รายการตรวจเช็ค)</small></th>
     <th rowspan="2">Check Title / Standard<br><small>(เกณฑ์มาตรฐาน)</small></th>
     <th rowspan="2">Period<br><small>(รอบ)</small></th>
     ${CS_MONTHS.map((mn,mi)=>`<th colspan="3" class="cs-mon${mi===curM?' curm':''}">${mn}</th>`).join('')}
    </tr>
    <tr class="cs-shead">
     ${CS_MONTHS.map((_,mi)=>`<th class="cs-sub${mi===curM?' curm':''}">PASS</th><th class="cs-sub${mi===curM?' curm':''}">FAIL</th><th class="cs-sub cs-sub-n${mi===curM?' curm':''}">Not<br>Operate</th>`).join('')}
    </tr>
   </thead>
   <tbody>
    ${bodyRows}
    <tr class="cs-sig-sep">
     <td rowspan="5" colspan="4" class="cs-pm-lbl">By Preventive Maintenance (PM) :</td>
     ${byTop}
    </tr>
    <tr class="cs-sig-tr">${sigRow('by')}</tr>
    <tr class="cs-sig-hdr-tr">${chkTop}</tr>
    <tr class="cs-sig-tr">${sigRow('chk')}</tr>
    <tr class="cs-sig-foot-tr">${chkFoot}</tr>
   </tbody>
  </table>

  <div class="cs-foot-grid">
   <div class="cs-ab-wrap">
    <table class="cs-ab-tbl cs-tbl">
     <colgroup><col style="width:15%"><col style="width:37%"><col style="width:32%"><col style="width:16%"></colgroup>
     <thead><tr><th>Date</th><th>Abnormal detail (FAIL)</th><th>Action</th><th>By</th></tr></thead>
     <tbody>${abRows}</tbody>
    </table>
    ${ro?'':`<div class="cs-ab-tools noprint"><button type="button" class="btn sm" id="csAddAb">+ เพิ่มแถวบันทึกอาการผิดปกติ</button></div>`}
   </div>
   <div class="cs-remark">
    <b>Remark :</b>
    <div>ถ้า <b>PASS.</b> ให้เช็ค <span class="cs-rk-ok">✓</span> ในช่อง PASS</div>
    <div>ถ้า <b>FAIL.</b> ให้เช็ค <span class="cs-rk-bad">✓</span> ในช่อง FAIL (พร้อมใส่รายละเอียดในช่อง Abnormal detail และ Action)</div>
    <div>ถ้า <b>Not Operate</b> ให้เช็ค <span class="cs-rk-no">✓</span> ในช่อง Not Operate (ไม่อยู่ในรอบการตรวจเช็คประจำเดือนนั้นๆ)</div>
   </div>
  </div>
  <div class="cs-pagefoot">PAGE 2 / 2 · Digital TPM Record (${esc(sh.wi)} · ${esc(m.code||csMachine)} · ${esc(m.year||csYear)})</div>
 </div>`;
}

function paintCSStatusStrip(){
 const el=document.getElementById('csMChips');
 if(!el)return;
 const sh=sheetOf(csWi);if(!sh)return;
 const ms=machinesForWi(sh.wi);
 const curM=new Date().getMonth();
 if(!ms.length){el.innerHTML='';el.hidden=true;return;}
 el.hidden=false;
 el.innerHTML=ms.map(a=>{
  const info=csIndex[docIdOf(sh.wi,a.id,csYear)];
  const doneM=info&&info.mDone.includes(curM);
  const chkM=info&&info.mChk.includes(curM);
  const hasFail=info&&info.fails>0;
  const dot=chkM?'ok':doneM?'mid':hasFail?'bad':'';
  const tip=chkM?'ตรวจและ CHECK เดือนนี้แล้ว':doneM?'ช่างเซ็นตรวจเดือนนี้แล้ว (รอ CHECK)':info&&info.ticks?`มีบันทึกแล้ว ${info.ticks} จุด`:'ยังไม่มีบันทึกปีนี้';
  return `<button type="button" class="cs-mchip${a.id===csMachine?' on':''}${dot?' st-'+dot:''}" data-csm="${esc(a.id)}" title="${esc(tip)}"><i></i><span>${esc(a.id)}</span></button>`;
 }).join('');
 el.querySelectorAll('[data-csm]').forEach(b=>b.onclick=()=>{
  if(csDirty)saveCSNow();
  csMachine=b.dataset.csm;
  const sel=document.getElementById('csMcSel');if(sel)sel.value=csMachine;
  paintCSStatusStrip();
  listenCurrentSheet();
 });
}

function paintCSSheet(){
 const host=document.getElementById('csSheetHost');
 if(!host)return;
 const sh=sheetOf(csWi);if(!sh||!csRec)return;
 host.innerHTML=renderSheetHtml(sh,csRec);
 bindCSSheetEvents();
}

function bindCSSheetEvents(){
 const paper=document.getElementById('csPaper');if(!paper)return;
 // 1. Editable header metadata (Image 4)
 paper.querySelectorAll('[data-meta]').forEach(inp=>{
  inp.addEventListener('input',()=>{
   if(!canEditCS()||!csRec)return;
   csRec.meta[inp.dataset.meta]=inp.value;
   scheduleCSSave();
  });
 });
 // 2. Tickable PASS / FAIL / Not Operate cells (Image 3)
 const toggleTick=cell=>{
  if(!canEditCS()||!csRec)return;
  const key=`${cell.dataset.r}_${cell.dataset.m}`,v=cell.dataset.v;
  if(csRec.checks[key]===v)delete csRec.checks[key];
  else csRec.checks[key]=v;
  const tr=cell.closest('tr');
  if(tr){
   tr.querySelectorAll(`td.cs-chk[data-r="${cell.dataset.r}"][data-m="${cell.dataset.m}"]`).forEach(td=>{
    const on=csRec.checks[key]===td.dataset.v;
    td.classList.toggle('on',on);
    td.setAttribute('aria-pressed',String(on));
    td.textContent=on?'✓':'';
   });
  }
  if(csRec.checks[key]==='F'){
   // Helpful convenience: focus first empty Abnormal row and pre-fill Date & By
   const emptyIdx=csRec.abnormals.findIndex(x=>!x.detail&&!x.action);
   if(emptyIdx>=0&&!csRec.abnormals[emptyIdx].date){
    const u=meUser();
    csRec.abnormals[emptyIdx].date=sigDateNow();
    csRec.abnormals[emptyIdx].by=u?tName(u):'';
    const dIn=paper.querySelector(`[data-ab="${emptyIdx}"][data-k="date"]`);
    const bIn=paper.querySelector(`[data-ab="${emptyIdx}"][data-k="by"]`);
    if(dIn)dIn.value=csRec.abnormals[emptyIdx].date;
    if(bIn)bIn.value=csRec.abnormals[emptyIdx].by;
   }
  }
  saveCSNow();
 };
 paper.querySelectorAll('td.cs-chk').forEach(td=>{
  td.onclick=()=>toggleTick(td);
  td.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleTick(td);}};
 });
 // 3. Digital Signatures (Image 5: Line 1 Name, Line 2 DD-MMM-YY)
 const toggleSig=async cell=>{
  if(!csRec)return;
  const kind=cell.dataset.sig,mi=cell.dataset.m,u=meUser();
  if(!u)return;
  if(kind==='by'&&!canEditCS()){toast('บัญชีดูอย่างเดียวไม่สามารถเซ็นได้');return;}
  if(kind==='chk'&&!canCheckSign()){toast('ช่อง CHECK สำหรับระดับ G6 ขึ้นไป (G1–G6) หรือหัวหน้างานเท่านั้น');return;}
  const map=kind==='by'?csRec.sigBy:csRec.sigChk;
  const cur=map[mi];
  if(cur&&cur.name){
   if(cur.code&&cur.code!==u.code&&!isSup()){toast(`ลายเซ็นนี้เซ็นโดย ${cur.name} — เฉพาะเจ้าตัวหรือหัวหน้างานที่ยกเลิกได้`);return;}
   const ok=await askDialog(`<h2 style="margin:0 0 6px">ยกเลิกลายเซ็นดิจิทัล?</h2><p class="m">เดือน ${CS_MONTHS[+mi]} (${kind==='by'?'By ช่าง':'CHECK G6 AND UP'})<br><b>${esc(cur.name)}</b> · ${esc(cur.date)}</p>`,'ยกเลิกลายเซ็น');
   if(!ok)return;
   delete map[mi];
  }else{
   map[mi]={name:tName(u),date:sigDateNow(),code:u.code};
  }
  paintCSSheet();
  saveCSNow();
 };
 paper.querySelectorAll('td.cs-sigcell').forEach(td=>{
  td.onclick=()=>toggleSig(td);
  td.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleSig(td);}};
 });
 // 4. Editable Abnormal / Action rows (Image 6)
 paper.querySelectorAll('[data-ab]').forEach(inp=>{
  inp.addEventListener('input',()=>{
   if(!canEditCS()||!csRec)return;
   const idx=+inp.dataset.ab,k=inp.dataset.k;
   ensureAbnormals(csRec);
   csRec.abnormals[idx][k]=inp.value;
   if((k==='detail'||k==='action')&&inp.value.trim()){
    const u=meUser();
    if(!csRec.abnormals[idx].date){
     csRec.abnormals[idx].date=sigDateNow();
     const dIn=paper.querySelector(`[data-ab="${idx}"][data-k="date"]`);if(dIn)dIn.value=csRec.abnormals[idx].date;
    }
    if(!csRec.abnormals[idx].by&&u){
     csRec.abnormals[idx].by=tName(u);
     const bIn=paper.querySelector(`[data-ab="${idx}"][data-k="by"]`);if(bIn)bIn.value=csRec.abnormals[idx].by;
    }
   }
   scheduleCSSave();
  });
 });
 const addBtn=document.getElementById('csAddAb');
 if(addBtn)addBtn.onclick=()=>{
  if(!canEditCS()||!csRec)return;
  csRec.abnormals.push({date:'',detail:'',action:'',by:''});
  paintCSSheet();
  scheduleCSSave();
 };
}

window.vCheckSheet=function(){
 const sh=ensureSelection();
 if(!sh)return '<div class="card"><p class="empty">ยังไม่มีข้อมูล Check Sheet</p></div>';
 const q=csQ.trim().toLowerCase();
 const sheets=(CHECKSHEETS||[]).filter(x=>!q||`${x.wi} ${x.name} ${x.code}`.toLowerCase().includes(q));
 const ms=machinesForWi(sh.wi);
 const yNow=new Date().getFullYear();
 const years=[yNow-1,yNow,yNow+1,yNow+2].map(String);
 if(!years.includes(String(csYear)))years.push(String(csYear));
 const u=meUser();
 return `<div class="cs-page">
  <div class="cs-topbar noprint">
   <div class="cs-head-l">
    <h1>TPM Check Sheet (Technician)</h1>
    <p class="sub">แบบฟอร์มมาตรฐาน <b>QR-PT-046-D</b> · Ferrule (${CHECKSHEETS.length} แบบฟอร์ม) · ติ๊กผลตรวจและลงลายเซ็นดิจิทัลออนไลน์${canEditCS()?'':' (โหมดดูอย่างเดียว)'}</p>
   </div>
   <div class="cs-head-r">
    <span class="cs-savest" id="csSaveSt">พร้อมใช้งาน</span>
    ${canEditCS()?`<button type="button" class="btn sm pri" id="csSaveBtn">${ico('save')}บันทึก</button>`:''}
    <button type="button" class="btn sm" id="csPrintBtn">${ico('doc')}พิมพ์ / PDF</button>
   </div>
  </div>

  <div class="card cs-ctrl noprint">
   <div class="cs-ctrl-row">
    <label class="cs-f-search"><span>ค้นหาแบบฟอร์ม WI / เครื่องจักร</span><input type="search" id="csSearch" placeholder="พิมพ์ WI-TPM-FR-001, AVP, POLISHING…" value="${esc(csQ)}"></label>
    <label class="cs-f-wi"><span>ใบตรวจ (Work Instruction)</span><select id="csWiSel">${(sheets.length?sheets:CHECKSHEETS).map(x=>`<option value="${esc(x.wi)}" ${x.wi===sh.wi?'selected':''}>${esc(x.wi)} — ${esc(x.name)}</option>`).join('')}</select></label>
    <label class="cs-f-mc"><span>รหัสเครื่อง (${ms.length||'1'})</span>${ms.length?`<select id="csMcSel">${ms.map(a=>`<option value="${esc(a.id)}" ${a.id===csMachine?'selected':''}>${esc(a.id)}</option>`).join('')}</select>`:`<input type="text" id="csMcSel" value="${esc(csMachine)}">`}</label>
    <label class="cs-f-yr"><span>ปี (Year)</span><select id="csYrSel">${years.map(y=>`<option value="${y}" ${y===String(csYear)?'selected':''}>${y}</option>`).join('')}</select></label>
   </div>
   <div class="cs-mchips" id="csMChips" hidden></div>
   <div class="cs-legend-bar">
    <span><i class="cs-dot ok"></i>ตรวจและ CHECK เดือนนี้แล้ว</span>
    <span><i class="cs-dot mid"></i>ช่างเซ็นแล้ว (รอ CHECK)</span>
    <span><i class="cs-dot bad"></i>มีรายการ FAIL</span>
    <span class="cs-leg-r">ผู้ใช้งาน: <b>${esc(u?tName(u):'–')}</b>${u&&u.grade?` (${esc(u.grade)})`:''} · คลิกช่อง <b>PASS / FAIL / Not Operate</b> เพื่อติ๊ก ✓ · คลิกช่อง <b>By / CHECK</b> เพื่อเซ็นดิจิทัล</span>
   </div>
  </div>

  <div class="cs-stage" id="csSheetHost"><p class="loading">กำลังโหลดแบบฟอร์ม…</p></div>
 </div>`;
};

window.bindCheckSheet=function(){
 startCSIndex();
 const wiSel=document.getElementById('csWiSel');
 const mcSel=document.getElementById('csMcSel');
 const yrSel=document.getElementById('csYrSel');
 const srch=document.getElementById('csSearch');
 const saveBtn=document.getElementById('csSaveBtn');
 const prtBtn=document.getElementById('csPrintBtn');

 if(srch)srch.oninput=()=>{
  csQ=srch.value;
  const q=csQ.trim().toLowerCase();
  const list=(CHECKSHEETS||[]).filter(x=>!q||`${x.wi} ${x.name} ${x.code}`.toLowerCase().includes(q)||machinesForWi(x.wi).some(a=>a.id.toLowerCase().includes(q)));
  if(wiSel&&list.length){
   wiSel.innerHTML=list.map(x=>`<option value="${esc(x.wi)}" ${x.wi===csWi?'selected':''}>${esc(x.wi)} — ${esc(x.name)}</option>`).join('');
   if(!list.some(x=>x.wi===csWi)){
    if(csDirty)saveCSNow();
    csWi=list[0].wi;csMachine='';
    const hitM=q?machinesForWi(csWi).find(a=>a.id.toLowerCase().includes(q)):null;
    if(hitM)csMachine=hitM.id;
    route();return;
   }
  }
 };
 if(wiSel)wiSel.onchange=()=>{if(csDirty)saveCSNow();csWi=wiSel.value;csMachine='';route();};
 if(mcSel)mcSel.onchange=()=>{if(csDirty)saveCSNow();csMachine=mcSel.value.trim();paintCSStatusStrip();listenCurrentSheet();};
 if(yrSel)yrSel.onchange=()=>{if(csDirty)saveCSNow();csYear=yrSel.value;paintCSStatusStrip();listenCurrentSheet();};
 if(saveBtn)saveBtn.onclick=()=>saveCSNow();
 if(prtBtn)prtBtn.onclick=()=>{if(csDirty)saveCSNow();window.print();};

 paintCSStatusStrip();
 listenCurrentSheet();
};

window.stopCheckSheetListeners=stopCSListeners;
})();
