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
let csBase=null;    // the server copy csRec was built from: saves send only what differs from it
let csSkipped=null; // newest server copy that arrived while the user had unsaved edits
let csSnapSeq=0;     // counts applied server copies, so a save does not roll csBase back past a newer one
let csView=null;     // an archived copy being viewed (read-only) instead of the live sheet
let csDirty=false;
let mySigSvg=''; // optional custom hand-drawn SVG path for the current user
let mySigStyle=''; // chosen script font preset ('fine'|'brush'|'flow'|'casual'|'italic')
let mySigLabel=''; // optional custom display signature text (e.g. 'Jittrakan K.', 'sutthinan k.', 'Naruebodee')
let mySigLoadedFor='';

const SIG_STYLES=[
 {id:'brush', label:'Bold Brush',       desc:'พู่กันหนาชัด (แบบ Voravit C., Nawapon M.)', w:0.46},
 {id:'flow',  label:'Flowing Script',   desc:'ตัวเขียนพลิ้วต่อเนื่อง', w:0.44},
 {id:'casual',label:'Classic Script',   desc:'ลายมือสุภาพอ่านง่าย', w:0.45},
 {id:'italic',label:'Executive Italic', desc:'ตัวเอียงคมชัดเป็นทางการ', w:0.50},
 {id:'fine',  label:'Fine Cursive',     desc:'เส้นบางเรียบหรู', w:0.42}
];
const SIG_STYLE_MAP=Object.fromEntries(SIG_STYLES.map(s=>[s.id,s]));
const SIG_PRESET_BY_NAME={
 sutthinan:{style:'brush',label:'sutthinan k.'}
};
const validSvgPath=d=>typeof d==='string'&&d.length>4&&d.length<14000&&/^[MLQCHVZz0-9.,\s-]+$/.test(d);
function defaultSigStyle(){return 'brush';}
function defaultSigLabel(name){
 const raw=String(name||'').trim();
 const first=raw.toLowerCase().split(/\s+/)[0];
 const pre=SIG_PRESET_BY_NAME[first];
 if(pre&&pre.label&&raw.toLowerCase().startsWith(first))return pre.label;
 return raw;
}
function renderSigMark(s,mi,kind){
 const name=String(s.name||'').trim();
 const dt=String(s.date||'').trim();
 const stId=(s.styleV>=2&&SIG_STYLE_MAP[s.style])?s.style:defaultSigStyle(name);
 const dtScale=stId==='brush'?0.92:1;
 const dtTf=dtScale!==1?` transform="translate(50,0) scale(${dtScale},1) translate(-50,0)"`:'';
 if(validSvgPath(s.svg)){
  return `<svg class="cs-sig-svg" viewBox="0 0 100 58" preserveAspectRatio="xMidYMid meet" aria-label="${esc(name)} ${esc(dt)}">
   <g transform="translate(3,0) scale(0.26,0.22)"><path class="cs-sig-drawn-p" d="${s.svg}"/></g>
   <text class="cs-sig-dt st-${stId}" x="50" y="51" text-anchor="middle" font-size="22" data-sx="${dtScale}"${dtTf}>${esc(dt)}</text>
  </svg>`;
 }
 const isTh=/[ก-๙]/.test(name);
 const st=SIG_STYLE_MAP[stId]||SIG_STYLES[0];
 const len=Math.max(4,name.length);
 const wFactor=isTh?0.48:st.w;
 const xScale=stId==='brush'&&!isTh?0.88:1;
 const fs=Math.max(15,Math.min(27,Math.round(95/(len*wFactor*xScale))));
 const tf=xScale!==1?` transform="translate(50,0) scale(${xScale},1) translate(-50,0)"`:'';
  return `<svg class="cs-sig-svg" viewBox="0 0 100 58" preserveAspectRatio="xMidYMid meet" aria-label="${esc(name)} ${esc(dt)}">
  <text class="cs-sig-nm st-${stId}${isTh?' th':''}" x="50" y="24" text-anchor="middle" font-size="${fs}" data-fit="86" data-sx="${xScale}"${tf}>${esc(name)}</text>
  <text class="cs-sig-dt st-${stId}" x="50" y="51" text-anchor="middle" font-size="21" data-sx="${dtScale}"${dtTf}>${esc(dt)}</text>
 </svg>`;
}
function fitSigTexts(root){
 if(!root)return;
 root.querySelectorAll('svg.cs-sig-svg').forEach(svg=>{
  let targetW=86;
  const nmEl=svg.querySelector('text.cs-sig-nm[data-fit]');
  if(nmEl){
   const maxW=parseFloat(nmEl.getAttribute('data-fit'))||86;
   const sx=parseFloat(nmEl.dataset.sx)||1;
   const probeFs=20;
   nmEl.setAttribute('font-size',String(probeFs));
   try{
    const w0=nmEl.getComputedTextLength()*sx;
    if(w0>0){
     const idealFs=Math.max(13,Math.min(25,+(probeFs*(maxW/w0)).toFixed(1)));
     nmEl.setAttribute('font-size',String(idealFs));
     let w=nmEl.getComputedTextLength()*sx;
     if(w>maxW){
      const next=Math.max(12,+(idealFs*(maxW/w)).toFixed(1));
      nmEl.setAttribute('font-size',String(next));
      w=nmEl.getComputedTextLength()*sx;
     }
     if(w>0)targetW=Math.min(maxW,Math.max(66,w));
    }
   }catch(e){}
  }else{
   const p=svg.querySelector('path.cs-sig-drawn-p');
   if(p){
    try{
     const bw=p.getBBox().width*0.26;
     if(bw>0)targetW=Math.min(88,Math.max(70,bw));
    }catch(e){}
   }
  }
  const dtEl=svg.querySelector('text.cs-sig-dt');
  if(dtEl){
   const dsx=parseFloat(dtEl.dataset.sx)||1;
   dtEl.removeAttribute('textLength');
   dtEl.removeAttribute('lengthAdjust');
   dtEl.setAttribute('font-size','20');
   try{
    const curW=dtEl.getComputedTextLength()*dsx;
    if(curW>0){
     const idealFs=Math.max(14,Math.min(23,+(20*(targetW/curW)).toFixed(1)));
     dtEl.setAttribute('font-size',String(idealFs));
     const afterW=dtEl.getComputedTextLength()*dsx;
     if(afterW>88){
      dtEl.setAttribute('font-size',String(Math.max(13,+(idealFs*(88/afterW)).toFixed(1))));
     }
    }
   }catch(e){}
  }
 });
}
function loadMySignature(){
 const u=meUser();if(!u||!u.code||!FB||!FB.db||mySigLoadedFor===u.code)return;
 mySigLoadedFor=u.code;
 mySigSvg='';mySigStyle='';mySigLabel='';
 FB.db.collection('store').doc(`md__cs_sig__${safeKey(u.code)}`).get().then(snap=>{
  if(snap.exists){
   const d=snap.data()||{};
   mySigSvg=validSvgPath(d.svg)?d.svg:'';
   mySigStyle=(d.styleV>=2&&SIG_STYLE_MAP[d.style])?d.style:'';
   mySigLabel=typeof d.label==='string'?d.label.trim():'';
  }else{
   mySigSvg='';mySigStyle='';mySigLabel='';
  }
 }).catch(()=>{});
}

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
  abNA:false,
  updatedAt:'', updatedBy:''
 };
}

function ensureAbnormals(rec){
 if(!Array.isArray(rec.abnormals))rec.abnormals=[];
 while(rec.abnormals.length<4)rec.abnormals.push({date:'',detail:'',action:'',by:''});
}
function abNAGeom(rec){
 const list=Array.isArray(rec&&rec.abnormals)?rec.abnormals:[];
 const total=list.length;if(!total)return null;
 let lastFilled=-1;
 list.forEach((r,i)=>{if(r&&[r.date,r.detail,r.action,r.by].some(v=>String(v||'').trim()))lastFilled=i;});
 const start=lastFilled+1;
 if(start>=total)return null;
 const rows=total-start;
 const totalWithHead=total+1;
 return {start,rows,topPct:((1+start)/totalWithHead*100).toFixed(4),hPct:(rows/totalWithHead*100).toFixed(4)};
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
  else if((curView==='tpm'||curView==='report')&&typeof refreshView==='function')refreshView();
 },err=>console.warn('CS index listen:',err));
}

function applyCSSnap(sh,snap){
 csSnapSeq++;
 const shown=csRec&&!csView?FB.canon(csRec):null;
 csBase=snap.exists?JSON.parse(FB.canon(snap.data()||{})):null;
  if(snap.exists){
   const d=snap.data()||{};
   const base=blankRec(sh,csMachine,csYear);
   csRec={
    ...base, ...d,
    meta:{...base.meta,...(d.meta||{})},
    checks:{...(d.checks||{})},
    sigBy:{...(d.sigBy||{})},
    sigChk:{...(d.sigChk||{})},
    abnormals:Array.isArray(d.abnormals)&&d.abnormals.length?d.abnormals.map(r=>({date:r.date||'',detail:r.detail||'',action:r.action||'',by:r.by||''})):base.abnormals,
    abNA:!!d.abNA
   };
   ensureAbnormals(csRec);
  }else{
   csRec=blankRec(sh,csMachine,csYear);
  }
  if(FB.canon(csRec)===shown)return; // our own save coming back: nothing changed on screen, so do not repaint (it made the page jump)
  paintCSSheet();
}

function listenCurrentSheet(){
 if(csUnsub){try{csUnsub();}catch(e){}csUnsub=null;}
 const sh=ensureSelection();if(!sh||!ME||!FB||!FB.db)return;
 const id=docIdOf(sh.wi,csMachine,csYear);
 csRec=blankRec(sh,csMachine,csYear);
 paintCSSheet();
 csBase=null;csSkipped=null;csView=null;
 csUnsub=FB.db.collection('store').doc(id).onSnapshot(snap=>{
  if(csDirty){csSkipped=snap;return;} // keep the user's typing; applied after their save
  applyCSSnap(sh,snap);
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
  const ref=FB.db.collection('store').doc(id),next=JSON.parse(FB.canon(csRec)),seq=csSnapSeq;
  /* send only the cells that changed, so a signature or tick saved by someone else (or a phone that was offline) is not wiped */
  const ch=FB.diff(csBase||{},next,[]);
  const b=FB.db.batch();
  if(!csBase)b.set(ref,csRec,{merge:true});
  else if(ch.length){const data={},fields=[];ch.forEach(([pth,v])=>{FB.setIn(data,pth,v);fields.push(new FB.FP(...pth));});b.set(ref,data,{mergeFields:fields});}
  await b.commit();
  if(seq===csSnapSeq)csBase=next; // a server copy that arrived meanwhile already includes this write
  csDirty=false;csSaving=false;
  if(csSkipped){const sn=csSkipped;csSkipped=null;applyCSSnap(sh,sn);}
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

function renderSheetHtml(sh,rec,ro=!canEditCS()){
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
    <div class="cs-sig-inner">${signed?renderSigMark(s,mi,kind):`<span class="cs-sig-ph">${allow?'คลิกเซ็น':''}</span>`}</div>
   </td>`;
  }).join('');
  return cells;
 };

 const byTop=CS_MONTHS.map((_,mi)=>`<td colspan="3" class="cs-sig-hdr${mi===curM?' curm':''}">By</td>`).join('');
 const chkTop=CS_MONTHS.map((_,mi)=>`<td colspan="3" class="cs-sig-hdr${mi===curM?' curm':''}">CHECK</td>`).join('');
 const chkFoot=CS_MONTHS.map(()=>`<td colspan="3" class="cs-sig-foot">G6 AND UP</td>`).join('');

 const abRows=rec.abnormals.map((ab,i)=>`<tr>
  <td><input type="text" class="cs-in cs-in-c" data-ab="${i}" data-k="date" value="${esc(ab.date||'')}" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in" data-ab="${i}" data-k="detail" value="${esc(ab.detail||'')}" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in" data-ab="${i}" data-k="action" value="${esc(ab.action||'')}" ${ro?'readonly':''}></td>
  <td><input type="text" class="cs-in cs-in-c" data-ab="${i}" data-k="by" value="${esc(ab.by||'')}" ${ro?'readonly':''}></td>
 </tr>`).join('');

 return `<div class="cs-paper-shell" id="csPaperShell"><div class="cs-paper" id="csPaper">
  <div class="cs-docno">${esc(sh.doc||'QR-PT-046-D')}</div>
  <div class="cs-title">TPM OPERATION STANDARD CHECK SHEET (TECHNICIAN)</div>
  <div class="cs-hdr-grid">
   <table class="cs-meta-l cs-tbl">
    <colgroup><col style="width:38%"><col style="width:62%"></colgroup>
    <tr><th>USING AREA</th><td>${esc(sh.area||'FERRULE')}</td></tr>
    <tr><th>MACHINE NAME</th><td>${esc(sh.name||'')}</td></tr>
    <tr><th>WORK INSTRUCTION NO.</th><td>${esc(sh.wi||'')}</td></tr>
   </table>
   <div class="cs-hdr-gap" aria-hidden="true"></div>
   <table class="cs-meta-r cs-tbl">
    <colgroup><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:20%"></colgroup>
    <thead><tr><th>MACHINE CODE</th><th>ISSUE REVISION</th><th>ISSUE DATE</th><th>FACTORY</th><th>YEAR</th></tr></thead>
    <tbody><tr>
     <td><input type="text" class="cs-meta-in" data-meta="code" value="${esc(m.code||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="rev" value="${esc(m.rev||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="date" value="${esc(m.date||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="factory" value="${esc(m.factory||'')}" ${ro?'readonly':''}></td>
     <td><input type="text" class="cs-meta-in" data-meta="year" value="${esc(m.year||csYear)}" ${ro?'readonly':''}></td>
    </tr></tbody>
   </table>
   <div class="cs-hdr-trail" aria-hidden="true"></div>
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
     ${CS_MONTHS.map((mn,mi)=>{const b=(v,t)=>ro?'':` data-bulk="${mi}|${v}" role="button" tabindex="0" title="ติ๊ก ${t} ทุกข้อของเดือน ${mn} (เฉพาะช่องที่ยังว่าง) · กดซ้ำเพื่อล้าง"`;
      return `<th class="cs-sub${mi===curM?' curm':''}"${b('P','PASS')}>PASS</th><th class="cs-sub${mi===curM?' curm':''}"${b('F','FAIL')}>FAIL</th><th class="cs-sub cs-sub-n${mi===curM?' curm':''}"${b('N','Not Operate')}>Not<br>Operate</th>`;}).join('')}
    </tr>
   </thead>
   <tbody>
    ${bodyRows}
    <tr class="cs-gaprow" aria-hidden="true"><td colspan="40"></td></tr>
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
    <div class="cs-ab-box">
     <table class="cs-ab-tbl cs-tbl">
      <colgroup><col style="width:14%"><col style="width:38%"><col style="width:32%"><col style="width:16%"></colgroup>
      <thead><tr><th>Date</th><th>Abnormal detail (FAIL)</th><th>Action</th><th>By</th></tr></thead>
      <tbody>${abRows}</tbody>
     </table>
     ${(()=>{const g=rec.abNA?abNAGeom(rec):null;return `<div class="cs-ab-na${g&&g.rows===1?' r1':''}" id="csAbNA"${g?` style="top:${g.topPct}%;height:${g.hPct}%"`:' hidden'} aria-label="N/A"><svg class="cs-ab-na-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><line x1="4" y1="96" x2="996" y2="4" stroke="#111111" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg><span class="cs-ab-na-txt">N/A</span></div>`;})()}
    </div>
    ${ro?'':`<div class="cs-ab-tools noprint"><button type="button" class="btn sm" id="csAddAb">+ เพิ่มแถวบันทึกอาการผิดปกติ</button><button type="button" class="btn sm${rec.abNA?' pri':''}" id="csToggleNA" aria-pressed="${!!rec.abNA}">${rec.abNA?'✓ ใส่ N/A แล้ว (คลิกเพื่อยกเลิก)':'ขีดฆ่า N/A ช่องว่าง'}</button></div>`}
   </div>
   <div class="cs-remark">
    <div class="cs-rk-lbl">Remark :</div>
    <div class="cs-rk-lines">
     <div>ถ้า PASS. ให้เช็ค &nbsp;<span class="cs-rk-ok">✓</span>&nbsp; ในช่อง PASS</div>
     <div>ถ้า FAIL. ให้เช็ค &nbsp;<span class="cs-rk-bad">✓</span>&nbsp; ในช่อง FAIL &nbsp;(พร้อมใส่รายละเอียดในช่อง Abnormal detail และ Action )</div>
     <div>ถ้า Not Operate ให้เช็ค &nbsp;<span class="cs-rk-no">✓</span>&nbsp; ในช่อง Not Operate (ไม่อยู่ในรอบการตรวจเช็คประจำเดือนนั้นๆ)</div>
    </div>
   </div>
  </div>
  <div class="cs-pagefoot">PAGE 2 / 2</div>
 </div></div>`;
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

let csFitRO=null;
function fitCheckSheet(){
 const stage=document.getElementById('csSheetHost');
 const shell=document.getElementById('csPaperShell');
 const paper=document.getElementById('csPaper');
 if(!stage||!shell||!paper)return;
 const BASE_W=1420;
 const avW=stage.clientWidth;
 if(window.innerWidth>760&&avW>0&&avW<BASE_W){
  const s=Math.max(0.50,avW/BASE_W);
  paper.style.width=BASE_W+'px';
  paper.style.transform=`scale(${s.toFixed(5)})`;
  shell.style.width=avW+'px';
  shell.style.height=Math.ceil(paper.offsetHeight*s)+'px';
  stage.classList.add('is-scaled');
 }else{
  paper.style.transform='';
  paper.style.width='';
  shell.style.width='';
  shell.style.height='';
  stage.classList.remove('is-scaled');
 }
}
function ensureCSFitObserver(){
 if(csFitRO){try{csFitRO.disconnect();}catch(e){}csFitRO=null;}
 const stage=document.getElementById('csSheetHost');
 const paper=document.getElementById('csPaper');
 if(stage&&window.ResizeObserver){
  csFitRO=new ResizeObserver(()=>fitCheckSheet());
  csFitRO.observe(stage);
  if(paper)csFitRO.observe(paper);
 }
}
function paintCSSheet(){
 const host=document.getElementById('csSheetHost');
 if(!host)return;
 const sc=document.scrollingElement,mn=document.getElementById('main'),y=[sc?sc.scrollTop:0,mn?mn.scrollTop:0];
 if(csView){
  host.innerHTML=`<div class="cs-arch-bar noprint"><span>${ico('doc')}กำลังดูเอกสารที่เก็บไว้ <b>ฉบับวันที่ ${esc(photoDT(csView.at))}</b> โดย ${esc(csView.by||'–')} · อ่านอย่างเดียว</span>
   <span class="sp"></span><button type="button" class="btn sm pri" id="csArchPrint">${ico('doc')}พิมพ์ / PDF</button><button type="button" class="btn sm" id="csArchBack">กลับไปแผ่นปัจจุบัน</button></div>`
   +renderSheetHtml(csView.sheet,csView.rec,true);
  host.querySelector('#csArchPrint').onclick=()=>window.print();
  host.querySelector('#csArchBack').onclick=()=>{csView=null;paintCSSheet();};
 }else{
  const sh=sheetOf(csWi);if(!sh||!csRec)return;
  host.innerHTML=renderSheetHtml(sh,csRec);
  bindCSSheetEvents();
 }
 fitSigTexts(host);
 fitCheckSheet();
 ensureCSFitObserver();
 if(sc)sc.scrollTop=y[0];if(mn)mn.scrollTop=y[1];
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{fitSigTexts(host);fitCheckSheet();});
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
  saveCSNow();
 };
 /* one click fills a whole month: empty cells get the value; if every item already has it, the click clears them */
 const bulkFill=th=>{
  if(!canEditCS()||!csRec)return;
  const [m,v]=th.dataset.bulk.split('|'),rows=[...new Set([...paper.querySelectorAll(`td.cs-chk[data-m="${m}"]`)].map(td=>td.dataset.r))];
  const keys=rows.map(r=>`${r}_${m}`),empty=keys.filter(k=>!csRec.checks[k]);
  if(empty.length)empty.forEach(k=>{csRec.checks[k]=v;});
  else if(keys.every(k=>csRec.checks[k]===v))keys.forEach(k=>{delete csRec.checks[k];});
  else{toast('ทุกข้อของเดือนนี้ติ๊กแล้ว · กดที่ช่องเพื่อแก้ทีละข้อ');return;}
  paper.querySelectorAll(`td.cs-chk[data-m="${m}"]`).forEach(td=>{const on=csRec.checks[`${td.dataset.r}_${m}`]===td.dataset.v;
   td.classList.toggle('on',on);td.setAttribute('aria-pressed',String(on));td.textContent=on?'✓':'';});
  saveCSNow();
 };
 paper.querySelectorAll('th[data-bulk]').forEach(th=>{
  th.onclick=()=>bulkFill(th);
  th.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();bulkFill(th);}};
 });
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
   const baseName=tName(u);
   const sigName=mySigLabel||defaultSigLabel(baseName);
   const sigStyle=mySigStyle||defaultSigStyle(sigName);
   map[mi]={name:sigName,date:sigDateNow(),code:u.code,style:sigStyle,styleV:2,...(validSvgPath(mySigSvg)?{svg:mySigSvg}:{})};
  }
  paintCSSheet();
  saveCSNow();
 };
 paper.querySelectorAll('td.cs-sigcell').forEach(td=>{
  td.onclick=()=>toggleSig(td);
  td.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleSig(td);}};
 });
 // 4. Editable Abnormal / Action rows (Image 6) + Diagonal N/A overlay for empty rows
 const syncAbNAOverlay=()=>{
  const el=document.getElementById('csAbNA');
  const btn=document.getElementById('csToggleNA');
  const g=csRec&&csRec.abNA?abNAGeom(csRec):null;
  if(el){
   if(g){
    el.hidden=false;
    el.style.top=g.topPct+'%';
    el.style.height=g.hPct+'%';
    el.classList.toggle('r1',g.rows===1);
   }else{
    el.hidden=true;
   }
  }
  if(btn){
   const on=!!(csRec&&csRec.abNA&&g);
   btn.classList.toggle('pri',on);
   btn.setAttribute('aria-pressed',String(on));
   btn.textContent=on?'✓ ใส่ N/A แล้ว (คลิกเพื่อยกเลิก)':'ขีดฆ่า N/A ช่องว่าง';
  }
 };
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
   syncAbNAOverlay();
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
 const naBtn=document.getElementById('csToggleNA');
 if(naBtn)naBtn.onclick=()=>{
  if(!canEditCS()||!csRec)return;
  if(!csRec.abNA){
   const g=abNAGeom(csRec);
   if(!g){toast('ทุกแถวมีข้อมูลแล้ว — ไม่มีช่องว่างให้ขีดฆ่า N/A');return;}
   csRec.abNA=true;
  }else{
   csRec.abNA=false;
  }
  syncAbNAOverlay();
  saveCSNow();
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
    ${(canEditCS()||canCheckSign())?`<button type="button" class="btn sm" id="csSigPadBtn" title="วาดหรือตั้งค่าลายเซ็นส่วนตัว">ลายเซ็นของฉัน</button>`:''}
    <button type="button" class="btn sm" id="csArchBtn" title="ฉบับที่เก็บไว้ทุกครั้งที่กดบันทึก ดูย้อนหลังและพิมพ์เป็น PDF ได้">${ico('doc')}เอกสารที่เก็บไว้</button>
    ${canEditCS()?`<button type="button" class="btn sm bad" id="csResetBtn" title="รีเซ็ตข้อมูล Check Sheet กลับเป็นค่าว่าง">${ico('trash')}รีเซ็ตข้อมูล</button>`:''}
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
    <span class="cs-leg-r">ผู้ใช้งาน: <b>${esc(u?tName(u):'–')}</b>${u&&u.grade?` (${esc(u.grade)})`:''} · คลิกช่อง <b>PASS / FAIL / Not Operate</b> เพื่อติ๊ก ✓ (กดที่หัวคอลัมน์เพื่อติ๊กทั้งเดือน) · คลิกช่อง <b>By / CHECK</b> เพื่อเซ็นดิจิทัล</span>
   </div>
  </div>

  <div class="cs-stage" id="csSheetHost"><p class="loading">กำลังโหลดแบบฟอร์ม…</p></div>
 </div>`;
};

window.bindCheckSheet=function(){
 loadMySignature();
 startCSIndex();
 const wiSel=document.getElementById('csWiSel');
 const mcSel=document.getElementById('csMcSel');
 const yrSel=document.getElementById('csYrSel');
 const srch=document.getElementById('csSearch');
 const saveBtn=document.getElementById('csSaveBtn');
 const prtBtn=document.getElementById('csPrintBtn');
 const padBtn=document.getElementById('csSigPadBtn');
 const rstBtn=document.getElementById('csResetBtn');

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
 if(saveBtn)saveBtn.onclick=()=>saveAndArchiveCS();
 if(prtBtn)prtBtn.onclick=()=>{if(csDirty)saveCSNow();window.print();};
 if(padBtn)padBtn.onclick=()=>openSigPad();
 if(rstBtn)rstBtn.onclick=()=>openResetCSDialog();
 const archBtn=document.getElementById('csArchBtn');
 if(archBtn)archBtn.onclick=()=>openCSArchive();

 paintCSStatusStrip();
 listenCurrentSheet();
};

/* ---------- filed copies: every press of "บันทึก" keeps a frozen copy of the whole sheet (layout + ticks + signatures),
   a few KB each, shown read-only exactly as printed and printable to PDF ---------- */
const archQuery=id=>FB.db.collection('store').where('app','==','csa').where('sheet','==',id);
const archSum=r=>{const v=Object.values(r.checks||{}),n=k=>Object.values(r[k]||{}).filter(x=>x&&x.name).length;
 return `ติ๊ก ${v.length} ช่อง${v.filter(x=>x==='F').length?` · FAIL ${v.filter(x=>x==='F').length}`:''} · เซ็น By ${n('sigBy')} / CHECK ${n('sigChk')} เดือน`;};
async function saveAndArchiveCS(){
 await saveCSNow();
 const sh=sheetOf(csWi),u=meUser();if(!sh||!csRec||!u||!FB||!FB.db)return;
 const id=docIdOf(sh.wi,csMachine,csYear),rec=JSON.parse(FB.canon(csRec));
 delete rec.updatedAt;delete rec.updatedBy;
 try{
  const snap=await archQuery(id).get();
  const last=snap.docs.map(d=>d.data()).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
  if(last&&FB.canon(last.rec)===FB.canon(rec)){toast('บันทึกแล้ว · เนื้อหาเหมือนฉบับที่เก็บไว้ล่าสุด จึงไม่เก็บซ้ำ');return;}
  const at=new Date().toISOString();
  await FB.db.collection('store').doc(`${id.replace('md__cs__','md__csa__')}__${Date.now()}`)
   .set({app:'csa',sheet:id,at,by:tName(u),code:u.code,rec,sheet_def:JSON.parse(JSON.stringify(sh))});
  toast(`บันทึกและเก็บเอกสารแล้ว (ฉบับที่ ${snap.size+1})`);
 }catch(err){toast('บันทึกข้อมูลแล้ว แต่เก็บเอกสารไม่สำเร็จ: '+FB.msg(err));}
}
async function openCSArchive(){
 const sh=sheetOf(csWi);if(!sh||!FB||!FB.db)return;
 const id=docIdOf(sh.wi,csMachine,csYear),sup=isSup();
 const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box cs-arch"><h2>เอกสารที่เก็บไว้</h2><p class="m">${esc(sh.wi)} · ${esc(csMachine||'')} · ปี ${esc(String(csYear))} · เก็บใหม่ทุกครั้งที่กด "บันทึก"</p>
  <div class="cs-arch-list" id="csArchList"><p class="m">กำลังโหลด…</p></div>
  <div class="actions"><span class="sp"></span>${sup?`<button type="button" class="btn sm bad" id="csArchDelAll" disabled>${ico('trash')}ลบทั้งหมด</button>`:''}<button type="button" class="btn sm" id="csArchX">ปิด</button></div></div>`;
 document.body.appendChild(d);
 const close=()=>d.remove();
 d.onclick=e=>{if(e.target===d)close();};d.querySelector('#csArchX').onclick=close;
 let docs=[];
 const paint=()=>{
  const list=d.querySelector('#csArchList');
  if(!docs.length){list.innerHTML='<p class="m">ยังไม่มีเอกสารที่เก็บไว้ของแผ่นนี้ กด "บันทึก" เพื่อเก็บฉบับแรก</p>';}
  else list.innerHTML=`<ol>${docs.map((x,i)=>`<li><div><b>ฉบับที่ ${docs.length-i}</b> · ${esc(photoDT(x.at))}<br><span>โดย ${esc(x.by||'–')} · ${esc(archSum(x.rec||{}))}</span></div>
   <div class="cs-arch-acts"><button type="button" class="btn sm" data-av="${i}">ดู / PDF</button>${sup?`<button type="button" class="btn sm bad" data-ad="${i}" aria-label="ลบฉบับที่ ${docs.length-i}">${ico('trash')}</button>`:''}</div></li>`).join('')}</ol>`;
  const all=d.querySelector('#csArchDelAll');if(all)all.disabled=!docs.length;
  list.querySelectorAll('[data-av]').forEach(b=>b.onclick=()=>{const x=docs[+b.dataset.av];
   csView={at:x.at,by:x.by,rec:x.rec,sheet:x.sheet_def||sh};close();paintCSSheet();window.scrollTo(0,0);});
  list.querySelectorAll('[data-ad]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.ad,x=docs[i];
   if(!await askDialog(`<h2 style="margin:0 0 6px">ลบเอกสารฉบับที่ ${docs.length-i}?</h2><p class="m">ฉบับวันที่ ${esc(photoDT(x.at))} ลบแล้วกู้คืนไม่ได้ ข้อมูลในแผ่นปัจจุบันไม่ถูกลบ</p>`,'ลบ'))return;
   try{await x._ref.delete();docs.splice(i,1);paint();toast('ลบเอกสารแล้ว');}catch(err){toast(FB.msg(err));}});
 };
 try{const snap=await archQuery(id).get();docs=snap.docs.map(x=>({...x.data(),_ref:x.ref})).sort((a,b)=>String(b.at).localeCompare(String(a.at)));}
 catch(err){d.querySelector('#csArchList').innerHTML=`<p class="m">โหลดไม่สำเร็จ: ${esc(FB.msg(err))}</p>`;return;}
 paint();
 const all=d.querySelector('#csArchDelAll');
 if(all)all.onclick=async()=>{
  if(!await askDialog(`<h2 style="margin:0 0 6px">ลบเอกสารที่เก็บไว้ทั้งหมด?</h2><p class="m">ลบทั้ง ${docs.length} ฉบับของ ${esc(sh.wi)} (${esc(csMachine||'')}) ปี ${esc(String(csYear))} ลบแล้วกู้คืนไม่ได้ ข้อมูลในแผ่นปัจจุบันไม่ถูกลบ</p>`,'ลบทั้งหมด'))return;
  try{const b=FB.db.batch();docs.forEach(x=>b.delete(x._ref));await b.commit();docs=[];paint();toast('ลบเอกสารทั้งหมดแล้ว');}catch(err){toast(FB.msg(err));}
 };
}

function openResetCSDialog(){
 const sh=sheetOf(csWi);if(!sh||!canEditCS())return;
 const isAdm=typeof has==='function'&&has('admin');
 const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box" style="max-width:440px">
  <h2 style="margin:0 0 6px">รีเซ็ตข้อมูล Check Sheet</h2>
  <p class="m" style="margin:0 0 10px">ล้างติ๊กตรวจ (PASS / FAIL / Not Operate), ลายเซ็น (By / CHECK) และบันทึกอาการผิดปกติทั้งหมดของแผ่นนี้กลับเป็นค่าว่าง:<br><b>${esc(sh.wi)} · ${esc(csMachine)} · ปี ${esc(csYear)}</b></p>
  <div class="actions" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
   ${isAdm?`<button type="button" class="btn sm bad" id="csRstAll" title="ล้างข้อมูล Check Sheet ทุกเครื่องทุกปี (ไม่กระทบงานซ่อมและลายเซ็นส่วนตัว)">ล้างทุกแผ่นทั้งหมด</button>`:'<span></span>'}
   <div style="display:flex;gap:6px">
    <button type="button" class="btn sm" id="csRstX">ยกเลิก</button>
    <button type="button" class="btn sm pri" id="csRstOne">รีเซ็ตแผ่นนี้</button>
   </div>
  </div>
 </div>`;
 document.body.appendChild(d);
 d.onclick=e=>{if(e.target===d)d.remove();};
 d.querySelector('#csRstX').onclick=()=>d.remove();
 d.querySelector('#csRstOne').onclick=async e=>{
  const btn=e.target;btn.disabled=true;
  clearTimeout(csSaveTimer);csSaveTimer=0;csDirty=false;
  const id=docIdOf(sh.wi,csMachine,csYear);
  try{
   if(FB&&FB.db)await FB.db.collection('store').doc(id).delete();
   csRec=blankRec(sh,csMachine,csYear);csBase=null;
   delete csIndex[id];
   paintCSSheet();
   paintCSStatusStrip();
   setSaveBadge('รีเซ็ตแล้ว','ok');
   d.remove();
   toast(`รีเซ็ตข้อมูล ${sh.wi} (${csMachine}) เรียบร้อยแล้ว`);
  }catch(err){btn.disabled=false;toast(FB.msg(err));}
 };
 const allBtn=d.querySelector('#csRstAll');
 if(allBtn)allBtn.onclick=async e=>{
  if(!allBtn.dataset.ok){allBtn.dataset.ok='1';allBtn.textContent='กดอีกครั้งเพื่อยืนยันล้างทุกแผ่น';return;}
  allBtn.disabled=true;
  clearTimeout(csSaveTimer);csSaveTimer=0;csDirty=false;
  try{
   let n=0;
   if(FB&&FB.db){
    const snap=await FB.db.collection('store').where('app','==','cs').get();
    const refs=snap.docs.map(x=>x.ref);n=refs.length;
    for(let i=0;i<refs.length;i+=400){const b=FB.db.batch();refs.slice(i,i+400).forEach(r=>b.delete(r));await b.commit();}
   }
   csIndex={};
   csRec=blankRec(sh,csMachine,csYear);
   paintCSSheet();
   paintCSStatusStrip();
   setSaveBadge('รีเซ็ตทั้งหมดแล้ว','ok');
   d.remove();
   toast(`ล้างข้อมูล Check Sheet ทั้งหมดแล้ว (${n} แผ่น)`);
  }catch(err){allBtn.disabled=false;toast(FB.msg(err));}
 };
}

function openSigPad(){
 const u=meUser();if(!u||!u.code)return;
 const baseName=tName(u);
 let draftLabel=mySigLabel||defaultSigLabel(baseName);
 let draftStyle=mySigStyle||defaultSigStyle(draftLabel);
 let draftSvg=mySigSvg||'';
 let mode=validSvgPath(draftSvg)?'draw':'font';
 const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box cs-pad-box">
  <h2 style="margin:0 0 4px">ลายเซ็นของฉัน</h2>
  <p class="m" style="margin:0 0 10px">เลือกรูปแบบตัวเขียนดิจิทัลสำหรับกดเซ็นในช่อง By / CHECK หรือสลับไปวาดลายเซ็นเองได้</p>
  <label class="cs-pad-field"><span>ชื่อที่แสดงบนลายเซ็น (เช่น Jittrakan K., Voravit C., Naruebodee)</span><input type="text" id="csSigNameIn" maxlength="28" value="${esc(draftLabel)}"></label>
  <div class="cs-pad-tabs" role="tablist">
   <button type="button" class="cs-pad-tab${mode==='font'?' on':''}" data-mode="font" role="tab">เลือกแบบตัวเขียน</button>
   <button type="button" class="cs-pad-tab${mode==='draw'?' on':''}" data-mode="draw" role="tab">วาดลายเซ็นเอง</button>
  </div>
  <div id="csPadFontPane"${mode==='font'?'':' hidden'}>
   <div class="cs-sig-styles" id="csSigStyleList">
    ${SIG_STYLES.map(st=>`<button type="button" class="cs-sig-opt${st.id===draftStyle?' on':''}" data-st="${st.id}">
     <span class="cs-sig-opt-sample st-${st.id}" data-sample="${st.id}">${esc(draftLabel)}</span>
     <span class="cs-sig-opt-meta">${esc(st.label)}</span>
    </button>`).join('')}
   </div>
  </div>
  <div id="csPadDrawPane"${mode==='draw'?'':' hidden'}>
   <div class="cs-pad-canvas-wrap">
    <canvas id="csPadCv" class="cs-pad-canvas" width="720" height="280"></canvas>
    <div class="cs-pad-guide"><span>✕ เซ็นชื่อตรงนี้</span><span>หมึกสีดำ</span></div>
   </div>
   <div style="display:flex;justify-content:flex-end"><button type="button" class="btn sm" id="csPadClr">ล้างเส้นที่วาด</button></div>
  </div>
  <div class="cs-pad-prev">
   <div class="cs-pad-prev-lbl"><b>ตัวอย่างในช่อง Check Sheet</b><div style="font-size:11.5px;margin-top:2px" id="csPadPrevSub">${esc(draftLabel)} · ${sigDateNow()}</div></div>
   <div class="cs-pad-prev-cell"><div class="cs-sig-inner" id="csPadPrev"></div></div>
  </div>
  <div class="actions" style="margin-top:14px;justify-content:flex-end;gap:6px">
   <button type="button" class="btn sm" id="csPadX">ยกเลิก</button>
   <button type="button" class="btn sm pri" id="csPadSave">บันทึกลายเซ็น</button>
  </div>
 </div>`;
 document.body.appendChild(d);
 const nameIn=d.querySelector('#csSigNameIn');
 const fontPane=d.querySelector('#csPadFontPane');
 const drawPane=d.querySelector('#csPadDrawPane');
 const cv=d.querySelector('#csPadCv'),ctx=cv.getContext('2d'),prev=d.querySelector('#csPadPrev'),prevSub=d.querySelector('#csPadPrevSub');
 let strokes=[],cur=null,drawing=false;
 const buildPath=()=>{
  if(!strokes.length)return '';
  return strokes.map(pts=>{
   if(!pts.length)return '';
   if(pts.length===1)return `M${pts[0][0]},${pts[0][1]} L${pts[0][0]+1},${pts[0][1]}`;
   let p=`M${pts[0][0]},${pts[0][1]}`;
   for(let i=1;i<pts.length-1;i++){
    const mx=((pts[i][0]+pts[i+1][0])/2).toFixed(1),my=((pts[i][1]+pts[i+1][1])/2).toFixed(1);
    p+=` Q${pts[i][0]},${pts[i][1]} ${mx},${my}`;
   }
   const last=pts[pts.length-1];
   return p+` L${last[0]},${last[1]}`;
  }).join(' ');
 };
 const redraw=()=>{
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.strokeStyle='#111111';ctx.lineWidth=6;ctx.lineCap='round';ctx.lineJoin='round';
  strokes.forEach(pts=>{
   if(!pts.length)return;
   ctx.beginPath();ctx.moveTo(pts[0][0]*2,pts[0][1]*2);
   for(let i=1;i<pts.length-1;i++){
    const mx=(pts[i][0]+pts[i+1][0]),my=(pts[i][1]+pts[i+1][1]);
    ctx.quadraticCurveTo(pts[i][0]*2,pts[i][1]*2,mx,my);
   }
   const last=pts[pts.length-1];
   ctx.lineTo(last[0]*2,last[1]*2);ctx.stroke();
  });
 };
 const paintPrev=()=>{
  const nm=(draftLabel||baseName).trim()||baseName;
  const useSvg=mode==='draw'&&validSvgPath(draftSvg)?draftSvg:'';
  prev.innerHTML=renderSigMark({name:nm,date:sigDateNow(),style:draftStyle,styleV:2,svg:useSvg},0,'by');
  fitSigTexts(prev);
  if(prevSub)prevSub.textContent=`${nm} · ${sigDateNow()}`;
  d.querySelectorAll('[data-sample]').forEach(el=>{el.textContent=nm;});
 };
 d.querySelectorAll('.cs-pad-tab').forEach(tab=>tab.onclick=()=>{
  mode=tab.dataset.mode;
  d.querySelectorAll('.cs-pad-tab').forEach(t=>t.classList.toggle('on',t.dataset.mode===mode));
  fontPane.hidden=mode!=='font';
  drawPane.hidden=mode!=='draw';
  paintPrev();
 });
 d.querySelectorAll('[data-st]').forEach(btn=>btn.onclick=()=>{
  draftStyle=btn.dataset.st;
  mode='font';
  d.querySelectorAll('[data-st]').forEach(b=>b.classList.toggle('on',b.dataset.st===draftStyle));
  paintPrev();
 });
 nameIn.oninput=()=>{draftLabel=nameIn.value;paintPrev();};
 const ptOf=e=>{
  const r=cv.getBoundingClientRect();
  return [Math.round(((e.clientX-r.left)/r.width)*360),Math.round(((e.clientY-r.top)/r.height)*140)];
 };
 cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);drawing=true;cur=[ptOf(e)];strokes.push(cur);redraw();};
 cv.onpointermove=e=>{
  if(!drawing||!cur)return;
  const pt=ptOf(e),last=cur[cur.length-1];
  if(Math.hypot(pt[0]-last[0],pt[1]-last[1])<2)return;
  cur.push(pt);redraw();draftSvg=buildPath();paintPrev();
 };
 const endDraw=()=>{if(!drawing)return;drawing=false;cur=null;draftSvg=buildPath();paintPrev();};
 cv.onpointerup=endDraw;cv.onpointercancel=endDraw;
 d.querySelector('#csPadClr').onclick=()=>{strokes=[];draftSvg='';redraw();paintPrev();};
 d.querySelector('#csPadX').onclick=()=>d.remove();
 d.onclick=e=>{if(e.target===d)d.remove();};
 d.querySelector('#csPadSave').onclick=async e=>{
  const btn=e.target;btn.disabled=true;
  const cleanLabel=(draftLabel||'').trim()||baseName;
  const svgToSave=mode==='draw'&&validSvgPath(draftSvg)?draftSvg:'';
  try{
   if(FB&&FB.db){
    await FB.db.collection('store').doc(`md__cs_sig__${safeKey(u.code)}`).set({
     app:'cs_sig',code:u.code,name:baseName,label:cleanLabel,style:draftStyle,styleV:2,svg:svgToSave,updatedAt:new Date().toISOString()
    });
   }
   mySigLabel=cleanLabel;
   mySigStyle=draftStyle;
   mySigSvg=svgToSave;
   d.remove();
   toast(svgToSave?'บันทึกลายเซ็นที่วาดแล้ว — กดเซ็นช่องใดก็ได้จะใช้ลายเซ็นนี้ทันที':`บันทึกลายเซ็นแบบ ${(SIG_STYLE_MAP[draftStyle]||{}).label||draftStyle} แล้ว`);
  }catch(err){btn.disabled=false;toast(FB.msg(err));}
 };
 paintPrev();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>fitSigTexts(prev));
}

window.fitCheckSheet=fitCheckSheet;
window.stopCheckSheetListeners=stopCSListeners;
/* read-only view of Check Sheet progress for the TPM review page, plus a way to open one sheet */
window.CSAPI={index:()=>Object.values(csIndex),start:startCSIndex,machinesForWi,normWi,months:CS_MONTHS,
 open(wi,m){const sh=(CHECKSHEETS||[]).find(c=>normWi(c.wi)===normWi(wi));if(!sh)return false;csWi=sh.wi;csMachine=m;csYear=String(new Date().getFullYear());return true;}};
})();
