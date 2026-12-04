/* Monthly report workbook (job list page → "ส่งออก Excel").
   Built with ExcelJS (loaded on first use) so the file carries real styling: header bands, borders,
   frozen header row, filters, date and number formats, and a print setup that fits one page wide. */
let excelLib=null;
const loadExcelJS=()=>excelLib=excelLib||new Promise((ok,no)=>{if(window.ExcelJS)return ok();
 const src=['https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js','https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'];
 const tryAt=i=>{if(i>=src.length){excelLib=null;return no(new Error('load'));}const sc=document.createElement('script');sc.src=src[i];sc.onload=ok;sc.onerror=()=>{sc.remove();tryAt(i+1);};document.head.appendChild(sc);};tryAt(0);});

const XL={navy:'FF15366F',navySoft:'FFE8EDF6',ink:'FF1C2333',muted:'FF61666F',line:'FFD9DEE7',zebra:'FFF6F8FB',
 ok:'FF1E7D45',okSoft:'FFE6F4EC',warn:'FF9A6200',warnSoft:'FFFFF4DB',bad:'FFC0352B',badSoft:'FFFCE8E6',font:'Tahoma'};
// app times are local wall-clock strings; ExcelJS stores Dates as UTC serials, so build them in UTC to keep the same wall time
const xDate=s=>{if(!s)return null;const [d,t='00:00']=s.split('T'),[y,m,dd]=d.split('-').map(Number),[h,mi]=t.split(':').map(Number);return new Date(Date.UTC(y,m-1,dd,h,mi));};
const xH=(a,b)=>{const h=safeHrs(a,b);return h!=null?Math.round(h*100)/100:null;};
const xM=(a,b)=>{const h=safeHrs(a,b);return h!=null?Math.round(h*60):null;};
const xStatus=j=>{const k=curStep(j);return j.cancelled?'ปิดงาน (ไม่ดำเนินการ)':k?`${k} ${MSTEPS[k][1]}`:'ปิดงาน';};
const xDept=j=>deptName(j.dept||ZDEPT[j.z])||ZONES[j.z]||'';

/* dialog: which jobs go into the report */
async function exportDialog(){
 const months=[...new Set(DB.jobs.map(j=>j.repAt.slice(0,7)))].sort().reverse(),cur=now().slice(0,7);if(!months.includes(cur))months.unshift(cur);
 const shown=filtered().length;
 const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div class="box" role="dialog" aria-modal="true" aria-labelledby="xT"><h3 id="xT" style="margin:0 0 6px">ส่งออกรายงาน Excel</h3>
  <p class="m" style="margin:0 0 12px">สรุปผล รายการงาน เวลาแต่ละขั้นตอน และภาระงานช่าง ในไฟล์เดียว</p>
  <label>ข้อมูลที่จะส่งออก<select id="xM">${months.map(k=>`<option value="m:${k}">งานที่แจ้งใน ${mName(k)}</option>`).join('')}<option value="list">ตามรายการที่แสดงอยู่ตอนนี้ (${shown} งาน)</option></select></label>
  <div class="actions" style="margin-top:16px"><button class="btn" data-a="0" type="button">ยกเลิก</button><button class="btn pri" data-a="1" type="button">${ico('sheet')}ดาวน์โหลด Excel</button></div></div>`;
 document.body.appendChild(d);const sel=d.querySelector('#xM');sel.focus();
 const v=await new Promise(res=>{d.onclick=e=>{const b=e.target.closest('[data-a]');if(b)res(b.dataset.a==='1'?sel.value:null);else if(e.target===d)res(null);};d.onkeydown=e=>{if(e.key==='Escape')res(null);};});
 d.remove();if(!v)return;
 try{await loadExcelJS();}catch(e){return toast('โหลดตัวสร้าง Excel ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่');}
 const list=v==='list',k=list?null:v.slice(2),jobs=(list?filtered():DB.jobs.filter(j=>j.repAt.startsWith(k))).slice().sort((a,b)=>a.repAt.localeCompare(b.repAt));
 if(!jobs.length)return toast('ไม่มีงานในช่วงที่เลือก');
 const label=list?`ตามรายการที่แสดง (${[LF.st&&'สถานะ',LF.z&&ZONES[LF.z],LF.c,LF.q&&'ค้นหา “'+LF.q+'”'].filter(Boolean).join(', ')||'ไม่มีตัวกรอง'})`:mName(k);
 const buf=await buildReport(jobs,label);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 a.download=`Machine-Repair-Report_${list?'list_'+now().slice(0,10):k}.xlsx`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
 toast(`ส่งออก ${jobs.length} งานแล้ว`);}

async function buildReport(jobs,label){
 const wb=new ExcelJS.Workbook(),me=meUser();wb.creator=me?me.name:'Machine Repair';wb.created=new Date();
 const F=(o={})=>({name:XL.font,size:10,color:{argb:XL.ink},...o}),fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}),
  thin={style:'thin',color:{argb:XL.line}},box={top:thin,left:thin,bottom:thin,right:thin};
 const head=(ws,row,cols)=>{const r=ws.getRow(row);cols.forEach((c,i)=>{const x=r.getCell(i+1);x.value=c;x.font=F({bold:true,color:{argb:'FFFFFFFF'}});x.fill=fill(XL.navy);x.border=box;x.alignment={vertical:'middle',horizontal:'center',wrapText:true};});r.height=30;};
 const body=(ws,from,to,ncol)=>{for(let i=from;i<=to;i++){const r=ws.getRow(i);for(let c=1;c<=ncol;c++){const x=r.getCell(c);x.font=x.font&&x.font.color&&x.font.color.argb!==XL.ink?x.font:F();x.border=box;x.alignment={vertical:'top',wrapText:true,...(x.alignment||{})};if((i-from)%2)x.fill=fill(XL.zebra);}}};
 const pageSetup=(ws,rows,paper=9,tall=0)=>{ws.pageSetup={orientation:tall?'portrait':'landscape',paperSize:paper,fitToPage:true,fitToWidth:1,fitToHeight:tall,margins:{left:.4,right:.4,top:.5,bottom:.5,header:.3,footer:.3}};
  if(rows)ws.pageSetup.printTitlesRow=rows;ws.headerFooter.oddFooter='&L&8Machine Repair – '+label+'&R&8หน้า &P / &N';};
 const title=(ws,t,ncol)=>{ws.mergeCells(1,1,1,ncol);const a=ws.getCell(1,1);a.value=t;a.font=F({size:16,bold:true,color:{argb:XL.navy}});ws.getRow(1).height=26;
  ws.mergeCells(2,1,2,ncol);const b=ws.getCell(2,1);b.value=`Production Technology · Orbray (Thailand) Co., Ltd.   |   ช่วงข้อมูล: ${label}   |   ออกรายงาน ${enDT(now())}${me?' โดย '+me.name:''}`;b.font=F({color:{argb:XL.muted}});};

 /* ---------- numbers shared by the summary ---------- */
 const closed=jobs.filter(j=>!isOpen(j)),open=jobs.filter(isOpen),done=closed.filter(j=>!j.cancelled),arr=jobs.filter(arrived),fixd=done.filter(j=>arrived(j)&&j.done.M5);
 const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 const waitM=avg(arr.map(j=>safeHrs(j.repAt,j.arrive.t)).filter(v=>v!=null).map(h=>h*60)),fixH=avg(fixd.map(j=>safeHrs(j.arrive.t,j.done.M5.t)).filter(v=>v!=null)),totH=avg(done.map(j=>safeHrs(j.repAt,closedAt(j))).filter(v=>v!=null));

 /* ---------- sheet 1: summary ---------- */
 const S=wb.addWorksheet('สรุป',{views:[{showGridLines:false}]});S.columns=[{width:30},{width:14},{width:14},{width:14},{width:20},{width:14},{width:14},{width:16}];
 title(S,'Machine Repair – รายงานสรุป',8);
 let r=4;const sec=t=>{S.mergeCells(r,1,r,8);const c=S.getCell(r,1);c.value=t;c.font=F({size:12,bold:true,color:{argb:XL.navy}});c.border={bottom:{style:'medium',color:{argb:XL.navy}}};r+=1;};
 sec('ภาพรวม');
 const kpi=[['งานแจ้งซ่อมทั้งหมด',jobs.length,'0','งาน'],['ปิดงานแล้ว',closed.length,'0','งาน'],['ยังเปิดอยู่',open.length,'0','งาน'],['อัตราปิดงาน',jobs.length?closed.length/jobs.length:0,'0%',''],
  ['Breakdown (เครื่องหยุด)',jobs.filter(isDown).length,'0','งาน'],['เวลารอช่างเฉลี่ย',waitM,'0','นาที'],['เวลาซ่อมเฉลี่ย',fixH,'0.0','ชม.'],['เวลารวมเฉลี่ย (แจ้ง → ปิด)',totH,'0.0','ชม.']];
 for(let i=0;i<kpi.length;i+=4){const lr=S.getRow(r),vr=S.getRow(r+1);kpi.slice(i,i+4).forEach(([l,v,f,u],c)=>{const col=c*2+1;S.mergeCells(r,col,r,col+1);S.mergeCells(r+1,col,r+1,col+1);
   const L=S.getCell(r,col),V=S.getCell(r+1,col);L.value=l;L.font=F({color:{argb:XL.muted}});L.fill=fill(XL.navySoft);V.value=v==null?'–':v;V.numFmt=f+(u?` "${u}"`:'');V.font=F({size:14,bold:true,color:{argb:XL.navy}});V.fill=fill(XL.navySoft);
   [L,V].forEach(x=>x.alignment={horizontal:'left',vertical:'middle',indent:1});});lr.height=18;vr.height=24;r+=3;}
 // by department × job type
 sec('แยกตามแผนกและประเภทงาน');const cats=[...CATK,''];head(S,r,['แผนก',...cats.map(c=>CSHORT[c]),'รวม','ปิดแล้ว']);r++;
 const depts=[...new Set(jobs.map(xDept))].sort();const d0=r;
 depts.forEach(d=>{const js=jobs.filter(j=>xDept(j)===d);S.getRow(r).values=[d,...cats.map(c=>js.filter(j=>catOf(j)===c).length),js.length,js.filter(j=>!isOpen(j)).length];r++;});
 const dn=cats.length+3;S.getRow(r).values=['รวม',...cats.map(c=>jobs.filter(j=>catOf(j)===c).length),jobs.length,closed.length];body(S,d0,r,dn);S.getRow(r).eachCell(c=>{c.font=F({bold:true});c.fill=fill(XL.navySoft);});
 for(let i=d0;i<=r;i++)for(let c=2;c<=dn;c++)S.getCell(i,c).alignment={horizontal:'center',vertical:'middle'};r+=2;
 // by urgency
 sec('แยกตามความเร่งด่วน (Job Level)');head(S,r,['ระดับ','จำนวน','ปิดแล้ว','ยังเปิด']);r++;const u0=r;
 [...Object.entries(IURG).map(([k,[,l]])=>[k,l]),['','ยังไม่ประเมิน']].forEach(([k,l])=>{const js=jobs.filter(j=>(j.iurg||'')===k);if(!js.length&&!k)return;S.getRow(r).values=[l,js.length,js.filter(j=>!isOpen(j)).length,js.filter(isOpen).length];
  if(k==='S')S.getCell(r,1).font=F({bold:true,color:{argb:XL.bad}});r++;});body(S,u0,r-1,4);for(let i=u0;i<r;i++)for(let c=2;c<=4;c++)S.getCell(i,c).alignment={horizontal:'center'};r++;
 // most repaired machines
 sec('เครื่องที่แจ้งซ่อมบ่อย (10 อันดับ)');head(S,r,['เครื่อง','ชื่อเครื่อง','','','แผนก','จำนวนครั้ง','Breakdown','เวลาซ่อมรวม (ชม.)']);S.mergeCells(r,2,r,4);r++;const m0=r;
 Object.entries(jobs.reduce((o,j)=>(o[j.m]=(o[j.m]||[]).concat(j),o),{})).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).slice(0,10).forEach(([m,js])=>{
  S.getRow(r).values=[m,(AMAP[m]||{}).name||'','','',xDept(js[0]),js.length,js.filter(isDown).length,Math.round(js.filter(j=>arrived(j)&&j.done.M5&&!j.cancelled).reduce((s,j)=>s+(safeHrs(j.arrive.t,j.done.M5.t)||0),0)*10)/10];S.mergeCells(r,2,r,4);r++;});
 body(S,m0,r-1,8);for(let i=m0;i<r;i++){[6,7,8].forEach(c=>S.getCell(i,c).alignment={horizontal:'center'});S.getCell(i,8).numFmt='0.0';}r++;
 // technician workload
 sec('ภาระงานช่าง');head(S,r,['ช่าง','รับงาน','ปิดแล้ว','ยังเปิด','เวลาซ่อมรวม (ชม.)']);r++;const t0=r;
 [...new Set(jobs.flatMap(j=>j.techs))].map(t=>{const js=jobs.filter(j=>j.techs.includes(t));return [t,js.length,js.filter(j=>!isOpen(j)).length,js.filter(isOpen).length,Math.round(js.filter(j=>arrived(j)&&j.done.M5&&!j.cancelled).reduce((s,j)=>s+(safeHrs(j.arrive.t,j.done.M5.t)||0),0)*10)/10];})
  .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).forEach(v=>{S.getRow(r).values=v;r++;});
 if(r===t0){S.getRow(r).values=['ยังไม่มีช่างรับงานในช่วงนี้'];r++;}
 body(S,t0,r-1,5);for(let i=t0;i<r;i++){[2,3,4,5].forEach(c=>S.getCell(i,c).alignment={horizontal:'center'});S.getCell(i,5).numFmt='0.0';}
 pageSetup(S,null,9,1); // summary prints on one portrait page

 /* ---------- sheet 2: job list ---------- */
 const C=[['เลขที่',12],['วันเวลาที่แจ้ง',17],['รหัสเครื่อง',13],['ชื่อเครื่อง',30],['แผนก',18],['ผู้แจ้ง',16],['ประเภทงาน',12],['Breakdown',11],['ความเร่งด่วน',12],
  ['อาการ (ผู้แจ้ง)',32],['ทีมช่าง',22],['สถานะ',20],['ช่างถึงหน้าเครื่อง',17],['เวลารอช่าง (นาที)',11],['วันเวลาปิดงาน',17],['เวลาซ่อม (ชม.)',10],['เวลารวม (ชม.)',10],['สาเหตุที่พบ',30],['วิธีแก้ไข',30],['TPM',34]];
 const W=wb.addWorksheet('รายการงาน',{views:[{state:'frozen',xSplit:1,ySplit:4,showGridLines:false}]});W.columns=C.map(([,w])=>({width:w}));
 title(W,'Machine Repair – รายการงาน',C.length);head(W,4,C.map(c=>c[0]));
 jobs.forEach((j,i)=>{const a=AMAP[j.m]||{},ca=closedAt(j),fx=arrived(j)&&j.done.M5&&!j.cancelled;
  W.getRow(5+i).values=[j.id,xDate(j.repAt),j.m,a.name||'',xDept(j),j.reqName||'',CSHORT[catOf(j)],isDown(j)?'ใช่':'',(IURG[j.iurg]||[])[1]||'ยังไม่ประเมิน',
   j.reqNeed||'',j.techs.join(', '),xStatus(j),arrived(j)?xDate(j.arrive.t):null,arrived(j)?xM(j.repAt,j.arrive.t):null,ca?xDate(ca):null,
   fx?xH(j.arrive.t,j.done.M5.t):null,ca?xH(j.repAt,ca):null,j.rcause||'',j.cancelled?(j.fix||'').replace(/^ไม่ดำเนินการ: /,''):j.fix||'',j.tpmChk?tpmText(j.tpmChk):''];});
 const last=4+jobs.length;body(W,5,last,C.length);
 for(let i=5;i<=last;i++){const j=jobs[i-5];[2,13,15].forEach(c=>W.getCell(i,c).numFmt='d mmm yyyy hh:mm');[16,17].forEach(c=>W.getCell(i,c).numFmt='0.00');
  [1,7,8,9,14,16,17].forEach(c=>W.getCell(i,c).alignment={vertical:'top',horizontal:'center'});W.getCell(i,1).font=F({bold:true});
  const st=W.getCell(i,12);st.font=F({bold:true,color:{argb:j.cancelled?XL.muted:isOpen(j)?XL.warn:XL.ok}});
  if(isDown(j))W.getCell(i,8).font=F({bold:true,color:{argb:XL.bad}});if(j.iurg==='S')W.getCell(i,9).font=F({bold:true,color:{argb:XL.bad}});}
 W.autoFilter={from:{row:4,column:1},to:{row:Math.max(5,last),column:C.length}};pageSetup(W,'4:4',8); // 20 columns: A3 keeps the print readable

 /* ---------- sheet 3: step times ---------- */
 const SC=[['เลขที่',12],['รหัสเครื่อง',13],['แจ้งซ่อม',17],...Object.keys(MSTEPS).map(s=>[`${s} ${MSTEPS[s][0]}`,17]),['ช่างถึงหน้าเครื่อง',17],['ผู้บันทึก M5',16],['รอช่างกดรับงาน (นาที)',14],['รอเริ่มซ่อม (นาที)',14],['เวลาซ่อม (ชม.)',12]];
 const T=wb.addWorksheet('เวลาแต่ละขั้นตอน',{views:[{state:'frozen',xSplit:1,ySplit:4,showGridLines:false}]});T.columns=SC.map(([,w])=>({width:w}));
 title(T,'Machine Repair – เวลาแต่ละขั้นตอน',SC.length);head(T,4,SC.map(c=>c[0]));
 jobs.forEach((j,i)=>{const m1=j.done&&j.done.M1&&j.done.M1.t,ar=arrived(j)?j.arrive.t:null,fx=ar&&j.done&&j.done.M5&&!j.cancelled;
  T.getRow(5+i).values=[j.id,j.m,xDate(j.repAt),...Object.keys(MSTEPS).map(s=>j.done[s]?xDate(j.done[s].t):(jRoute(j).includes(s)?null:'ไม่ต้องทำ')),ar?xDate(ar):null,j.done.M5?j.done.M5.by||'':'',m1?xM(j.repAt,m1):null,m1&&ar?xM(m1,ar):null,fx?xH(ar,j.done.M5.t):null];});
 const lt=4+jobs.length;body(T,5,lt,SC.length);for(let i=5;i<=lt;i++){for(let c=3;c<=9;c++){const x=T.getCell(i,c);x.numFmt='d mmm yyyy hh:mm';x.alignment={horizontal:'center',vertical:'top'};if(x.value==='ไม่ต้องทำ')x.font=F({color:{argb:XL.muted}});}
  [11,12,13].forEach(c=>{T.getCell(i,c).alignment={horizontal:'center',vertical:'top'};});T.getCell(i,13).numFmt='0.00';T.getCell(i,1).font=F({bold:true});}
 T.autoFilter={from:{row:4,column:1},to:{row:Math.max(5,lt),column:SC.length}};pageSetup(T,'4:4');
 return wb.xlsx.writeBuffer();}
