/* Formal Executive Report Exporter: Excel (.xlsx), PowerPoint (.pptx), and Word (.docx)
   On-demand CDN loaders (ExcelJS 4.4.0, PptxGenJS 3.12.0, docx 8.5.0) + shared analytics & high-DPI charts. */
let excelLib=null,pptxLib=null,docxLib=null;
function loadScriptSeq(urls,check){
 if(check())return Promise.resolve();
 return new Promise((ok,no)=>{
  const tryAt=i=>{
   if(i>=urls.length)return no(new Error('โหลดไลบรารีไม่สำเร็จ'));
   const sc=document.createElement('script');
   sc.src=urls[i];
   sc.onload=()=>check()?ok():tryAt(i+1);
   sc.onerror=()=>{sc.remove();tryAt(i+1);};
   document.head.appendChild(sc);
  };
  tryAt(0);
 });
}
const loadExcelJS=()=>excelLib=excelLib||loadScriptSeq(
 ['https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js','https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'],
 ()=>!!window.ExcelJS).catch(e=>{excelLib=null;throw e;});
const loadPptxGenJS=()=>pptxLib=pptxLib||loadScriptSeq(
 ['https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js','https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'],
 ()=>!!window.PptxGenJS).catch(e=>{pptxLib=null;throw e;});
const loadDocx=()=>docxLib=docxLib||loadScriptSeq(
 ['https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js','https://unpkg.com/docx@8.5.0/dist/index.umd.js'],
 ()=>!!window.docx).catch(e=>{docxLib=null;throw e;});

const XL={navy:'FF15366F',blue:'FF2456A4',navySoft:'FFE8EDF6',ink:'FF1C2333',muted:'FF61666F',line:'FFD9DEE7',zebra:'FFF6F8FB',
 ok:'FF1E7D45',okSoft:'FFE6F4EC',warn:'FF9A6200',warnSoft:'FFFFF4DB',bad:'FFC0352B',badSoft:'FFFCE8E6',font:'Tahoma'};
const RPT_CAT_HEX={'M/C Repair':'#2456A4','Setting':'#E89B1C','Other':'#0D9488','':'#94A3B8'};
const xDate=s=>{if(!s)return null;const [d,t='00:00']=s.split('T'),[y,m,dd]=d.split('-').map(Number),[h,mi]=t.split(':').map(Number);return new Date(Date.UTC(y,m-1,dd,h,mi));};
const xH=(a,b)=>{const h=safeHrs(a,b);return h!=null?Math.round(h*100)/100:null;};
const xM=(a,b)=>{const h=safeHrs(a,b);return h!=null?Math.round(h*60):null;};
const xStatus=j=>{const k=curStep(j);return j.cancelled?'ปิดงาน (ไม่ดำเนินการ)':k?`${k} ${MSTEPS[k][1]}`:'ปิดงาน';};
const xDept=j=>deptName(j.dept||ZDEPT[j.z])||ZONES[j.z]||'ไม่ระบุ';
const fmtNum=(v,dec=0)=>v==null||isNaN(v)?'–':Number(v).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
const dataUrlToU8=du=>{const b64=du.split(',')[1]||'',bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);return u8;};

/* ================= Shared Analytics Engine ================= */
function computeAnalytics(jobs,label,periodYM){
 const me=meUser(),all=DB.jobs||[];
 const closed=jobs.filter(j=>!isOpen(j)),open=jobs.filter(isOpen),done=closed.filter(j=>!j.cancelled);
 const bd=jobs.filter(isDown),arr=jobs.filter(arrived),fixd=done.filter(j=>arrived(j)&&j.done&&j.done.M5);
 const m1s=jobs.filter(j=>j.done&&j.done.M1&&validT(j.done.M1.t));
 const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 const avgClaimM=avg(m1s.map(j=>safeHrs(j.repAt,j.done.M1.t)).filter(v=>v!=null).map(h=>h*60));
 const avgWaitM=avg(arr.map(j=>safeHrs(j.repAt,j.arrive.t)).filter(v=>v!=null).map(h=>h*60));
 const avgFixH=avg(fixd.map(j=>safeHrs(j.arrive.t,j.done.M5.t)).filter(v=>v!=null));
 const avgTotH=avg(done.map(j=>safeHrs(j.repAt,closedAt(j))).filter(v=>v!=null));
 const closeRate=jobs.length?Math.round(closed.length/jobs.length*100):0;

 const cats=[...CATK,''];
 const catRows=cats.map(c=>{const n=jobs.filter(j=>catOf(j)===c).length;return {k:c,name:CSHORT[c],color:RPT_CAT_HEX[c]||'#64748B',n,pct:jobs.length?Math.round(n/jobs.length*100):0};});

 const knownDepts=Object.values(ZDEPT);
 const extraDepts=[...new Set(jobs.map(xDept))].filter(d=>!knownDepts.includes(d)).sort();
 const deptNames=[...knownDepts,...extraDepts];
 const deptRows=deptNames.map(d=>{
  const js=jobs.filter(j=>xDept(j)===d),cl=js.filter(j=>!isOpen(j)).length;
  return {
   dept:d,short:d.replace(/\s*Production$/i,''),
   byCat:cats.map(c=>js.filter(j=>catOf(j)===c).length),
   total:js.length,closed:cl,open:js.length-cl,bd:js.filter(isDown).length,
   rate:js.length?Math.round(cl/js.length*100):0
  };
 }).filter(r=>r.total>0||knownDepts.includes(r.dept));

 const urgRows=[...Object.entries(IURG).map(([k,[,l]])=>[k,l]),['','ยังไม่ประเมิน']].map(([k,l])=>{
  const js=jobs.filter(j=>(j.iurg||'')===k);
  return {k,label:l,total:js.length,closed:js.filter(j=>!isOpen(j)).length,open:js.filter(isOpen).length};
 }).filter(r=>r.total>0||r.k);

 // 6-month trend anchored at selected periodYM or current month
 const anchor=periodYM&&/^\d{4}-\d{2}$/.test(periodYM)?new Date(+periodYM.slice(0,4),+periodYM.slice(5)-1,1):new Date();
 const trendRows=[];
 for(let i=5;i>=0;i--){
  const d=new Date(anchor.getFullYear(),anchor.getMonth()-i,1);
  const ym=d.getFullYear()+'-'+pad(d.getMonth()+1);
  const ins=all.filter(j=>(j.repAt||'').startsWith(ym)).length;
  const outs=all.filter(j=>!isOpen(j)&&closedAt(j).startsWith(ym)).length;
  trendRows.push({ym,lbl:`${TH_M[d.getMonth()]} ${String(d.getFullYear()+543).slice(-2)}`,ins,outs});
 }

 const topMachines=Object.entries(jobs.reduce((o,j)=>(o[j.m]=(o[j.m]||[]).concat(j),o),{}))
  .map(([m,js])=>({
   m,name:(AMAP[m]||{}).name||'',dept:xDept(js[0]).replace(/\s*Production$/i,''),
   count:js.length,bd:js.filter(isDown).length,
   fixH:Math.round(js.filter(j=>arrived(j)&&j.done&&j.done.M5&&!j.cancelled).reduce((s,j)=>s+(safeHrs(j.arrive.t,j.done.M5.t)||0),0)*10)/10
  }))
  .sort((a,b)=>b.count-a.count||b.bd-a.bd||a.m.localeCompare(b.m)).slice(0,10);

 const techRows=[...new Set(jobs.flatMap(j=>j.techs||[]))].map(t=>{
  const js=jobs.filter(j=>(j.techs||[]).includes(t));
  const fx=js.filter(j=>arrived(j)&&j.done&&j.done.M5&&!j.cancelled);
  const fh=fx.reduce((s,j)=>s+(safeHrs(j.arrive.t,j.done.M5.t)||0),0);
  return {name:t,total:js.length,closed:js.filter(j=>!isOpen(j)).length,open:js.filter(isOpen).length,fixH:Math.round(fh*10)/10,avgH:fx.length?Math.round(fh/fx.length*10)/10:null};
 }).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));

 const openJobs=open.slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
 const tpmRows=jobs.filter(j=>j.tpmChk&&j.tpmChk.rel&&j.tpmChk.rel!=='no').map(j=>{
  const tp=j.tpmChk,a=AMAP[j.m]||{};
  const action=tp.rel==='unsure'?'ไม่แน่ใจ – รอหัวหน้าทบทวน':tp.rel==='item'?(tp.review?'ควรทบทวนรอบตรวจ TPM':'มีจุดตรวจ TPM อยู่แล้ว'):'เสนอเพิ่มจุดตรวจ TPM ใหม่';
  const detail=tp.rel==='item'?`${tp.part||''} – ${tp.chk||''} (ทุก ${tp.cur||'–'} วัน)`:tp.rel==='new'?`${tp.part||''} (เสนอทุก ${tp.freq||'–'} วัน)`:'รอตรวจสอบความเชื่อมโยงกับใบตรวจ';
  return {id:j.id,m:j.m,mName:a.name||'',dept:xDept(j).replace(/\s*Production$/i,''),sheet:tp.sheet||a.tpm||'–',action,detail,rcause:j.rcause||'–'};
 });

 // Formal Thai executive insights
 const insights=[];
 insights.push(`ภาพรวมช่วง${label}: มีใบแจ้งซ่อมทั้งหมด ${jobs.length} งาน ปิดงานสำเร็จแล้ว ${closed.length} งาน (${closeRate}%) และคงค้างอยู่ระหว่างดำเนินการ ${open.length} งาน`);
 const topDept=deptRows.slice().sort((a,b)=>b.total-a.total)[0];
 if(topDept&&topDept.total>0)insights.push(`แผนกที่มีการแจ้งซ่อมสูงสุดคือ ${topDept.dept} จำนวน ${topDept.total} งาน (คิดเป็น ${Math.round(topDept.total/Math.max(1,jobs.length)*100)}% ของทั้งหมด)`);
 if(bd.length>0)insights.push(`พบกรณีเครื่องจักรหยุด (Breakdown) จำนวน ${bd.length} งาน (${Math.round(bd.length/Math.max(1,jobs.length)*100)}%) ควรติดตามมาตรการป้องกันซ้ำอย่างใกล้ชิด`);
 else insights.push(`ไม่พบเหตุการณ์เครื่องจักรหยุดฉุกเฉิน (Breakdown = 0 งาน) ในช่วงข้อมูลนี้`);
 if(avgWaitM!=null||avgFixH!=null)insights.push(`ประสิทธิภาพการตอบสนอง: เวลารอช่างเข้าหน้าเครื่องเฉลี่ย ${avgWaitM!=null?Math.round(avgWaitM)+' นาที':'–'} · เวลาซ่อมเฉลี่ย ${avgFixH!=null?avgFixH.toFixed(1)+' ชั่วโมง':'–'} · เวลารวมแจ้งจนปิดงานเฉลี่ย ${avgTotH!=null?avgTotH.toFixed(1)+' ชั่วโมง':'–'}`);
 if(topMachines.length&&topMachines[0].count>=2)insights.push(`เครื่องจักรที่แจ้งซ่อมซ้ำบ่อยที่สุด: ${topMachines[0].m} (${topMachines[0].name||'–'}) แผนก ${topMachines[0].dept} จำนวน ${topMachines[0].count} ครั้ง`);
 if(tpmRows.length)insights.push(`มีรายการที่เกี่ยวข้องกับ TPM และข้อเสนอทบทวนจุดตรวจจำนวน ${tpmRows.length} รายการ`);

 return {
  label,issuedAt:enDT(now()),issuedBy:me?me.name:'Production Technology',jobs,closed,open,done,bd,
  closeRate,avgClaimM,avgWaitM,avgFixH,avgTotH,
  cats,catRows,deptRows,urgRows,trendRows,topMachines,techRows,openJobs,tpmRows,insights
 };
}

/* ================= High-DPI Executive Chart Renderer (2x Canvas PNG) ================= */
function makeCanvas(w,h){
 const dpr=2,c=document.createElement('canvas');
 c.width=w*dpr;c.height=h*dpr;
 const ctx=c.getContext('2d');ctx.scale(dpr,dpr);
 ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,w,h);
 return {c,ctx,w,h};
}
function drawCardFrame(ctx,w,h,title,sub){
 const font='"IBM Plex Sans Thai","Tahoma","Segoe UI",sans-serif';
 ctx.strokeStyle='#E2E8F0';ctx.lineWidth=1;
 ctx.strokeRect(0.5,0.5,w-1,h-1);
 ctx.fillStyle='#15366F';ctx.fillRect(0,0,w,4);
 ctx.textAlign='left';ctx.textBaseline='top';
 ctx.fillStyle='#0F172A';ctx.font=`700 15px ${font}`;ctx.fillText(title,18,16);
 if(sub){ctx.fillStyle='#64748B';ctx.font=`400 11.5px ${font}`;ctx.fillText(sub,18,37);}
}
function renderReportCharts(A){
 const font='"IBM Plex Sans Thai","Tahoma","Segoe UI",sans-serif';

 // 1. Factory Bar Chart (Total vs Closed vs Breakdown)
 const deptChart=(()=>{
  const {c,ctx,w,h}=makeCanvas(560,310);
  drawCardFrame(ctx,w,h,'ปริมาณใบแจ้งซ่อมแยกตามโรงงาน / แผนก',`ช่วงข้อมูล: ${A.label}`);
  // Legend
  const legs=[['#2456A4','งานเข้าทั้งหมด'],['#15803D','ปิดงานแล้ว'],['#DC2626','Breakdown']];
  let lx=18;ctx.font=`500 11px ${font}`;
  legs.forEach(([col,lbl])=>{ctx.fillStyle=col;ctx.fillRect(lx,58,10,10);ctx.fillStyle='#334155';ctx.fillText(lbl,lx+15,57);lx+=ctx.measureText(lbl).width+30;});
  const rows=A.deptRows.slice(0,5);
  const maxV=Math.max(2,...rows.map(r=>r.total));
  const step=maxV<=5?1:maxV<=12?2:maxV<=25?5:Math.ceil(maxV/5);
  const topV=Math.ceil(maxV/step)*step;
  const x0=44,y0=84,x1=w-20,y1=h-38,cw=(x1-x0)/Math.max(1,rows.length);
  for(let v=0;v<=topV;v+=step){
   const yy=y1-(y1-y0)*(v/topV);
   ctx.strokeStyle='#E2E8F0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x0,yy);ctx.lineTo(x1,yy);ctx.stroke();
   ctx.fillStyle='#64748B';ctx.font=`400 10.5px ${font}`;ctx.textAlign='right';ctx.textBaseline='middle';ctx.fillText(String(v),x0-8,yy);
  }
  const bw=Math.min(24,Math.max(12,(cw-26)/3));
  rows.forEach((r,i)=>{
   const cx=x0+cw*i+cw/2;
   const vals=[[r.total,'#2456A4'],[r.closed,'#15803D'],[r.bd,'#DC2626']];
   const startX=cx-(bw*3+6)/2;
   vals.forEach(([v,col],k)=>{
    const bh=(y1-y0)*(v/topV),bx=startX+k*(bw+3),by=y1-bh;
    ctx.fillStyle=col;ctx.fillRect(bx,by,bw,Math.max(v?2:0,bh));
    if(v>0){ctx.fillStyle='#0F172A';ctx.font=`600 10.5px ${font}`;ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(String(v),bx+bw/2,by-3);}
   });
   ctx.fillStyle='#1E293B';ctx.font=`600 11.5px ${font}`;ctx.textAlign='center';ctx.textBaseline='top';
   ctx.fillText(r.short.slice(0,14),cx,y1+10);
  });
  return c.toDataURL('image/png');
 })();

 // 2. Category Donut Chart (CMMS sleek ring style + legend)
 const catChart=(()=>{
  const {c,ctx,w,h}=makeCanvas(560,310);
  drawCardFrame(ctx,w,h,'สัดส่วนใบแจ้งซ่อมตามประเภทงาน',`รวมทั้งหมด ${A.jobs.length} งาน`);
  const cx=155,cy=182,R=74,sw=22;
  const active=A.catRows.filter(x=>x.n>0);
  if(!A.jobs.length){
   ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.strokeStyle='#E2E8F0';ctx.lineWidth=sw;ctx.stroke();
  }else{
   let ang=-Math.PI/2;
   const gap=active.length>1?0.045:0;
   active.forEach(s=>{
    const sweep=(s.n/A.jobs.length)*Math.PI*2;
    ctx.beginPath();ctx.arc(cx,cy,R,ang+gap/2,ang+Math.max(0.03,sweep-gap/2));
    ctx.strokeStyle=s.color;ctx.lineWidth=sw;ctx.lineCap='butt';ctx.stroke();
    ang+=sweep;
   });
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#0F172A';ctx.font=`700 32px ${font}`;ctx.fillText(String(A.jobs.length),cx,cy-8);
  ctx.fillStyle='#64748B';ctx.font=`400 13px ${font}`;ctx.fillText('งานทั้งหมด',cx,cy+18);
  // Right Legend Table
  let ly=112;
  A.catRows.forEach(s=>{
   ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(290,ly+7,6,0,Math.PI*2);ctx.fill();
   ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle='#1E293B';ctx.font=`600 13px ${font}`;ctx.fillText(s.name,306,ly);
   ctx.textAlign='right';ctx.fillStyle='#0F172A';ctx.font=`700 13px ${font}`;ctx.fillText(`${s.n} งาน`,480,ly);
   ctx.fillStyle='#64748B';ctx.font=`500 12px ${font}`;ctx.fillText(`(${s.pct}%)`,535,ly+1);
   ctx.strokeStyle='#F1F5F9';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(284,ly+26);ctx.lineTo(536,ly+26);ctx.stroke();
   ly+=36;
  });
  return c.toDataURL('image/png');
 })();

 // 3. Monthly Trend Dual-Bar Chart (6 Months)
 const trendChart=(()=>{
  const {c,ctx,w,h}=makeCanvas(560,310);
  drawCardFrame(ctx,w,h,'แนวโน้มงานเข้าและปิดงานรายเดือน (6 เดือนล่าสุด)','เปรียบเทียบปริมาณใบแจ้งซ่อมเข้า vs ปิดงานสำเร็จ');
  let lx=18;ctx.font=`500 11px ${font}`;
  [['#94A3B8','งานแจ้งซ่อมเข้า'],['#15366F','ปิดงานสำเร็จ']].forEach(([col,lbl])=>{ctx.fillStyle=col;ctx.fillRect(lx,58,10,10);ctx.fillStyle='#334155';ctx.fillText(lbl,lx+15,57);lx+=ctx.measureText(lbl).width+30;});
  const rows=A.trendRows;
  const maxV=Math.max(2,...rows.flatMap(r=>[r.ins,r.outs]));
  const step=maxV<=5?1:maxV<=12?2:maxV<=25?5:Math.ceil(maxV/5);
  const topV=Math.ceil(maxV/step)*step;
  const x0=44,y0=84,x1=w-20,y1=h-38,cw=(x1-x0)/rows.length;
  for(let v=0;v<=topV;v+=step){
   const yy=y1-(y1-y0)*(v/topV);
   ctx.strokeStyle='#E2E8F0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x0,yy);ctx.lineTo(x1,yy);ctx.stroke();
   ctx.fillStyle='#64748B';ctx.font=`400 10.5px ${font}`;ctx.textAlign='right';ctx.textBaseline='middle';ctx.fillText(String(v),x0-8,yy);
  }
  const bw=Math.min(22,(cw-20)/2);
  rows.forEach((r,i)=>{
   const cx=x0+cw*i+cw/2;
   [[r.ins,'#94A3B8',cx-bw-2],[r.outs,'#15366F',cx+2]].forEach(([v,col,bx])=>{
    const bh=(y1-y0)*(v/topV),by=y1-bh;
    ctx.fillStyle=col;ctx.fillRect(bx,by,bw,Math.max(v?2:0,bh));
    if(v>0){ctx.fillStyle='#0F172A';ctx.font=`600 10.5px ${font}`;ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(String(v),bx+bw/2,by-3);}
   });
   ctx.fillStyle='#334155';ctx.font=`500 11px ${font}`;ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText(r.lbl,cx,y1+10);
  });
  return c.toDataURL('image/png');
 })();

 // 4. Technician Workload Horizontal Stacked Bar Chart
 const techChart=(()=>{
  const {c,ctx,w,h}=makeCanvas(560,310);
  drawCardFrame(ctx,w,h,'ภาระงานทีมช่างซ่อมบำรุง (รับงาน / ปิดงาน / คงค้าง)',`ช่วงข้อมูล: ${A.label}`);
  let lx=18;ctx.font=`500 11px ${font}`;
  [['#15366F','ปิดงานแล้ว'],['#F0A020','ยังเปิดอยู่']].forEach(([col,lbl])=>{ctx.fillStyle=col;ctx.fillRect(lx,58,10,10);ctx.fillStyle='#334155';ctx.fillText(lbl,lx+15,57);lx+=ctx.measureText(lbl).width+30;});
  const rows=A.techRows.slice(0,7);
  if(!rows.length){
   ctx.fillStyle='#64748B';ctx.font=`400 13px ${font}`;ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText('ยังไม่มีข้อมูลการรับงานของช่างในช่วงนี้',w/2,h/2+16);
   return c.toDataURL('image/png');
  }
  const maxV=Math.max(1,...rows.map(r=>r.total));
  const x0=132,x1=w-64,y0=86,rh=Math.min(28,(h-y0-20)/rows.length);
  rows.forEach((r,i)=>{
   const y=y0+i*rh+4,bh=Math.max(14,rh-10);
   ctx.fillStyle='#1E293B';ctx.font=`500 11.5px ${font}`;ctx.textAlign='right';ctx.textBaseline='middle';
   ctx.fillText(r.name.slice(0,18),x0-10,y+bh/2);
   ctx.fillStyle='#F1F5F9';ctx.fillRect(x0,y,x1-x0,bh);
   const wClosed=(x1-x0)*(r.closed/maxV),wOpen=(x1-x0)*(r.open/maxV);
   if(wClosed>0){ctx.fillStyle='#15366F';ctx.fillRect(x0,y,wClosed,bh);}
   if(wOpen>0){ctx.fillStyle='#F0A020';ctx.fillRect(x0+wClosed,y,wOpen,bh);}
   ctx.fillStyle='#0F172A';ctx.font=`600 11px ${font}`;ctx.textAlign='left';ctx.textBaseline='middle';
   ctx.fillText(`${r.total} งาน`,x0+wClosed+wOpen+8,y+bh/2);
  });
  return c.toDataURL('image/png');
 })();

 return {deptChart,catChart,trendChart,techChart};
}

/* ================= 1. Formal Excel Workbook (.xlsx) ================= */
async function buildReport(jobs,label,periodYM){
 const A=computeAnalytics(jobs,label,periodYM);
 const charts=renderReportCharts(A);
 const wb=new ExcelJS.Workbook(),me=meUser();wb.creator=me?me.name:'Machine Repair';wb.created=new Date();
 const F=(o={})=>({name:XL.font,size:10,color:{argb:XL.ink},...o}),fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}),
  thin={style:'thin',color:{argb:XL.line}},box={top:thin,left:thin,bottom:thin,right:thin};
 const head=(ws,row,cols)=>{const r=ws.getRow(row);cols.forEach((c,i)=>{const x=r.getCell(i+1);x.value=c;x.font=F({bold:true,color:{argb:'FFFFFFFF'}});x.fill=fill(XL.navy);x.border=box;x.alignment={vertical:'middle',horizontal:'center',wrapText:true};});r.height=28;};
 const body=(ws,from,to,ncol)=>{for(let i=from;i<=to;i++){const r=ws.getRow(i);for(let c=1;c<=ncol;c++){const x=r.getCell(c);x.font=x.font&&x.font.color&&x.font.color.argb!==XL.ink?x.font:F();x.border=box;x.alignment={vertical:'middle',wrapText:true,...(x.alignment||{})};if((i-from)%2)x.fill=fill(XL.zebra);}}};
 const pageSetup=(ws,rows,paper=9,tall=0)=>{ws.pageSetup={orientation:tall?'portrait':'landscape',paperSize:paper,fitToPage:true,fitToWidth:1,fitToHeight:tall,margins:{left:.4,right:.4,top:.5,bottom:.5,header:.3,footer:.3}};
  if(rows)ws.pageSetup.printTitlesRow=rows;ws.headerFooter.oddFooter='&L&8Orbray (Thailand) Co., Ltd. · Machine Repair Report ('+label+')&R&8หน้า &P / &N';};
 const title=(ws,t,ncol)=>{ws.mergeCells(1,1,1,ncol);const a=ws.getCell(1,1);a.value=t;a.font=F({size:15,bold:true,color:{argb:'FFFFFFFF'}});a.fill=fill(XL.navy);a.alignment={vertical:'middle',horizontal:'left',indent:1};ws.getRow(1).height=30;
  ws.mergeCells(2,1,2,ncol);const b=ws.getCell(2,1);b.value=`Orbray (Thailand) Co., Ltd.  |  Production Technology (Machine)  |  ช่วงข้อมูล: ${label}  |  ออกรายงาน: ${A.issuedAt} โดย ${A.issuedBy}`;b.font=F({size:9.5,color:{argb:XL.muted}});b.fill=fill(XL.navySoft);b.alignment={vertical:'middle',horizontal:'left',indent:1};ws.getRow(2).height=20;};

 /* Sheet 1: Executive Summary */
 const S=wb.addWorksheet('สรุปผู้บริหาร',{views:[{showGridLines:false}]});S.columns=[{width:28},{width:13},{width:13},{width:13},{width:14},{width:13},{width:13},{width:14}];
 title(S,'รายงานสรุปผลการซ่อมบำรุงเครื่องจักร (Executive Summary)',8);
 let r=4;const sec=t=>{S.mergeCells(r,1,r,8);const c=S.getCell(r,1);c.value=t;c.font=F({size:11.5,bold:true,color:{argb:XL.navy}});c.border={bottom:{style:'medium',color:{argb:XL.navy}}};S.getRow(r).height=22;r+=1;};
 sec('1. ตัวชี้วัดหลัก (Key Performance Indicators)');
 const kpi=[['งานแจ้งซ่อมทั้งหมด',A.jobs.length,'0','งาน'],['ปิดงานแล้ว',A.closed.length,'0','งาน'],['ยังเปิดอยู่',A.open.length,'0','งาน'],['อัตราปิดงาน',A.jobs.length?A.closed.length/A.jobs.length:0,'0%',''],
  ['Breakdown (เครื่องหยุด)',A.bd.length,'0','งาน'],['เวลารอช่างเฉลี่ย',A.avgWaitM,'0','นาที'],['เวลาซ่อมเฉลี่ย',A.avgFixH,'0.0','ชม.'],['เวลารวมเฉลี่ย (แจ้ง → ปิด)',A.avgTotH,'0.0','ชม.']];
 for(let i=0;i<kpi.length;i+=4){const lr=S.getRow(r),vr=S.getRow(r+1);kpi.slice(i,i+4).forEach(([l,v,f,u],c)=>{const col=c*2+1;S.mergeCells(r,col,r,col+1);S.mergeCells(r+1,col,r+1,col+1);
  const L=S.getCell(r,col),V=S.getCell(r+1,col);L.value=l;L.font=F({size:9,color:{argb:XL.muted}});L.fill=fill(XL.navySoft);L.border={top:thin,left:thin,right:thin};
  V.value=v==null?'–':v;V.numFmt=f+(u?` "${u}"`:'');V.font=F({size:14,bold:true,color:{argb:XL.navy}});V.fill=fill(XL.navySoft);V.border={bottom:thin,left:thin,right:thin};
  [L,V].forEach(x=>x.alignment={horizontal:'left',vertical:'middle',indent:1});});lr.height=18;vr.height=24;r+=3;}
 sec('2. สรุปประเด็นสำคัญ (Executive Highlights)');
 A.insights.forEach(txt=>{S.mergeCells(r,1,r,8);const c=S.getCell(r,1);c.value='•  '+txt;c.font=F({size:10});c.alignment={vertical:'middle',wrapText:true,indent:1};S.getRow(r).height=20;r++;});r++;
 sec('3. แยกตามโรงงาน / แผนก และประเภทงาน');
 head(S,r,['แผนก / โรงงาน',...A.cats.map(c=>CSHORT[c]),'รวม','ปิดแล้ว','% เสร็จ']);r++;const d0=r;
 A.deptRows.forEach(d=>{S.getRow(r).values=[d.dept,...d.byCat,d.total,d.closed,d.total?d.closed/d.total:0];r++;});
 S.getRow(r).values=['รวมทั้งหมด',...A.cats.map(c=>A.jobs.filter(j=>catOf(j)===c).length),A.jobs.length,A.closed.length,A.jobs.length?A.closed.length/A.jobs.length:0];
 body(S,d0,r,8);S.getRow(r).eachCell(c=>{c.font=F({bold:true});c.fill=fill(XL.navySoft);});
 for(let i=d0;i<=r;i++){for(let c=2;c<=8;c++)S.getCell(i,c).alignment={horizontal:'center',vertical:'middle'};S.getCell(i,8).numFmt='0%';}r+=2;
 sec('4. แยกตามระดับความเร่งด่วน (Job Urgency)');
 head(S,r,['ระดับความเร่งด่วน','ทั้งหมด','ปิดแล้ว','ยังเปิด']);r++;const u0=r;
 A.urgRows.forEach(u=>{S.getRow(r).values=[u.label,u.total,u.closed,u.open];if(u.k==='S')S.getCell(r,1).font=F({bold:true,color:{argb:XL.bad}});r++;});
 body(S,u0,r-1,4);for(let i=u0;i<r;i++)for(let c=2;c<=4;c++)S.getCell(i,c).alignment={horizontal:'center',vertical:'middle'};r++;
 sec('5. เครื่องจักรที่แจ้งซ่อมบ่อย (Top 10)');
 head(S,r,['รหัสเครื่อง','ชื่อเครื่อง','','','แผนก','จำนวนครั้ง','Breakdown','ชม.ซ่อมรวม']);S.mergeCells(r,2,r,4);r++;const m0=r;
 if(A.topMachines.length){A.topMachines.forEach(m=>{S.getRow(r).values=[m.m,m.name,'','',m.dept,m.count,m.bd,m.fixH];S.mergeCells(r,2,r,4);r++;});}
 else{S.mergeCells(r,1,r,8);S.getCell(r,1).value='ไม่มีข้อมูลเครื่องจักรในช่วงนี้';r++;}
 body(S,m0,r-1,8);for(let i=m0;i<r;i++){[6,7,8].forEach(c=>S.getCell(i,c).alignment={horizontal:'center',vertical:'middle'});S.getCell(i,8).numFmt='0.0';}r++;
 sec('6. ภาระงานทีมช่างซ่อมบำรุง');
 head(S,r,['ชื่อช่าง','รับงาน','ปิดแล้ว','ยังเปิด','เวลาซ่อมรวม (ชม.)','เฉลี่ยต่อใบ (ชม.)']);r++;const t0=r;
 if(A.techRows.length){A.techRows.forEach(t=>{S.getRow(r).values=[t.name,t.total,t.closed,t.open,t.fixH,t.avgH==null?'–':t.avgH];r++;});}
 else{S.mergeCells(r,1,r,6);S.getCell(r,1).value='ยังไม่มีช่างรับงานในช่วงนี้';r++;}
 body(S,t0,r-1,6);for(let i=t0;i<r;i++){for(let c=2;c<=6;c++)S.getCell(i,c).alignment={horizontal:'center',vertical:'middle'};S.getCell(i,5).numFmt='0.0';if(typeof S.getCell(i,6).value==='number')S.getCell(i,6).numFmt='0.0';}
 pageSetup(S,null,9,1);

 /* Sheet 2: Embedded Executive Charts Dashboard */
 const G=wb.addWorksheet('กราฟวิเคราะห์',{views:[{showGridLines:false}]});
 for(let c=1;c<=16;c++)G.getColumn(c).width=11;
 title(G,'กราฟวิเคราะห์ผลการซ่อมบำรุงเครื่องจักร (Visual Analytics)',16);
 const addImg=(b64,tlCol,tlRow)=>{
  const id=wb.addImage({base64:b64,extension:'png'});
  G.addImage(id,{tl:{col:tlCol,row:tlRow},ext:{width:540,height:300}});
 };
 addImg(charts.deptChart,0.2,3.3);
 addImg(charts.catChart,8.2,3.3);
 addImg(charts.trendChart,0.2,19.5);
 addImg(charts.techChart,8.2,19.5);
 pageSetup(G,null,9,0);

 /* Sheet 3: Complete Job List */
 const C=[['เลขที่',12],['วันเวลาที่แจ้ง',17],['รหัสเครื่อง',13],['ชื่อเครื่อง',28],['แผนก',18],['ผู้แจ้ง',16],['ประเภทงาน',12],['Breakdown',11],['ความเร่งด่วน',12],
  ['อาการ (ผู้แจ้ง)',30],['ทีมช่าง',22],['สถานะ',20],['ช่างถึงหน้าเครื่อง',17],['เวลารอช่าง (นาที)',11],['วันเวลาปิดงาน',17],['เวลาซ่อม (ชม.)',10],['เวลารวม (ชม.)',10],['สาเหตุที่พบ',28],['วิธีแก้ไข',28],['TPM',32]];
 const W=wb.addWorksheet('รายการงาน',{views:[{state:'frozen',xSplit:1,ySplit:4,showGridLines:false}]});W.columns=C.map(([,w])=>({width:w}));
 title(W,'รายการใบแจ้งซ่อมเครื่องจักรทั้งหมด (Job Log)',C.length);head(W,4,C.map(c=>c[0]));
 jobs.forEach((j,i)=>{const a=AMAP[j.m]||{},ca=closedAt(j),fx=arrived(j)&&j.done&&j.done.M5&&!j.cancelled;
  W.getRow(5+i).values=[j.id,xDate(j.repAt),j.m,a.name||'',xDept(j),j.reqName||'',CSHORT[catOf(j)],isDown(j)?'ใช่':'',(IURG[j.iurg]||[])[1]||'ยังไม่ประเมิน',
   j.reqNeed||'',(j.techs||[]).join(', '),xStatus(j),arrived(j)?xDate(j.arrive.t):null,arrived(j)?xM(j.repAt,j.arrive.t):null,ca?xDate(ca):null,
   fx?xH(j.arrive.t,j.done.M5.t):null,ca?xH(j.repAt,ca):null,j.rcause||'',j.cancelled?(j.fix||'').replace(/^ไม่ดำเนินการ: /,''):j.fix||'',j.tpmChk?tpmText(j.tpmChk):''];});
 const last=4+jobs.length;if(jobs.length)body(W,5,last,C.length);
 for(let i=5;i<=last;i++){const j=jobs[i-5];[2,13,15].forEach(c=>W.getCell(i,c).numFmt='d mmm yyyy hh:mm');[16,17].forEach(c=>W.getCell(i,c).numFmt='0.00');
  [1,7,8,9,14,16,17].forEach(c=>W.getCell(i,c).alignment={vertical:'top',horizontal:'center'});W.getCell(i,1).font=F({bold:true});
  const st=W.getCell(i,12);st.font=F({bold:true,color:{argb:j.cancelled?XL.muted:isOpen(j)?XL.warn:XL.ok}});
  if(isDown(j))W.getCell(i,8).font=F({bold:true,color:{argb:XL.bad}});if(j.iurg==='S')W.getCell(i,9).font=F({bold:true,color:{argb:XL.bad}});}
 W.autoFilter={from:{row:4,column:1},to:{row:Math.max(5,last),column:C.length}};pageSetup(W,'4:4',8);

 /* Sheet 4: Step Timestamps */
 const SC=[['เลขที่',12],['รหัสเครื่อง',13],['แจ้งซ่อม',17],...Object.keys(MSTEPS).map(s=>[`${s} ${MSTEPS[s][0]}`,17]),['ช่างถึงหน้าเครื่อง',17],['ผู้บันทึก M5',16],['รอช่างรับงาน (นาที)',14],['รอเริ่มซ่อม (นาที)',14],['เวลาซ่อม (ชม.)',12]];
 const T=wb.addWorksheet('เวลาแต่ละขั้นตอน',{views:[{state:'frozen',xSplit:1,ySplit:4,showGridLines:false}]});T.columns=SC.map(([,w])=>({width:w}));
 title(T,'บันทึกเวลาแต่ละขั้นตอนการซ่อม (M1–M5 Timeline)',SC.length);head(T,4,SC.map(c=>c[0]));
 jobs.forEach((j,i)=>{const m1=j.done&&j.done.M1&&j.done.M1.t,ar=arrived(j)?j.arrive.t:null,fx=ar&&j.done&&j.done.M5&&!j.cancelled;
  T.getRow(5+i).values=[j.id,j.m,xDate(j.repAt),...Object.keys(MSTEPS).map(s=>j.done&&j.done[s]?xDate(j.done[s].t):(jRoute(j).includes(s)?null:'ไม่ต้องทำ')),ar?xDate(ar):null,j.done&&j.done.M5?j.done.M5.by||'':'',m1?xM(j.repAt,m1):null,m1&&ar?xM(m1,ar):null,fx?xH(ar,j.done.M5.t):null];});
 const lt=4+jobs.length;if(jobs.length)body(T,5,lt,SC.length);
 for(let i=5;i<=lt;i++){for(let c=3;c<=9;c++){const x=T.getCell(i,c);x.numFmt='d mmm yyyy hh:mm';x.alignment={horizontal:'center',vertical:'middle'};if(x.value==='ไม่ต้องทำ')x.font=F({color:{argb:XL.muted}});}
  [11,12,13].forEach(c=>{T.getCell(i,c).alignment={horizontal:'center',vertical:'middle'};});T.getCell(i,13).numFmt='0.00';T.getCell(i,1).font=F({bold:true});}
 T.autoFilter={from:{row:4,column:1},to:{row:Math.max(5,lt),column:SC.length}};pageSetup(T,'4:4');

 /* Sheet 5: TPM Review Recommendations */
 const TP=wb.addWorksheet('ข้อเสนอ TPM',{views:[{showGridLines:false}]});
 TP.columns=[{width:13},{width:13},{width:26},{width:14},{width:16},{width:24},{width:34},{width:28}];
 title(TP,'รายการข้อเสนอทบทวนและปรับปรุง TPM (TPM Review)',8);
 head(TP,4,['เลขที่','รหัสเครื่อง','ชื่อเครื่อง','แผนก','ใบตรวจ WI-TPM','ข้อเสนอ','จุดตรวจ / รอบตรวจ','สาเหตุที่พบ']);
 if(A.tpmRows.length){
  A.tpmRows.forEach((x,i)=>{TP.getRow(5+i).values=[x.id,x.m,x.mName,x.dept,x.sheet,x.action,x.detail,x.rcause];});
  body(TP,5,4+A.tpmRows.length,8);
 }else{TP.mergeCells(5,1,5,8);TP.getCell(5,1).value='ไม่มีรายการข้อเสนอ TPM ในช่วงข้อมูลที่เลือก';TP.getCell(5,1).font=F({color:{argb:XL.muted}});TP.getRow(5).height=24;}
 pageSetup(TP,'4:4');

 return wb.xlsx.writeBuffer();
}

/* ================= 2. Formal PowerPoint Presentation (.pptx) ================= */
async function buildPptx(jobs,label,periodYM){
 const A=computeAnalytics(jobs,label,periodYM);
 const charts=renderReportCharts(A);
 const pptx=new window.PptxGenJS();
 pptx.layout='LAYOUT_WIDE'; // 13.333 x 7.5 in
 pptx.author=A.issuedBy;
 pptx.company='Orbray (Thailand) Co., Ltd.';
 pptx.subject=`Machine Maintenance Report - ${label}`;
 pptx.title=`รายงานสรุปผลการซ่อมบำรุงเครื่องจักร (${label})`;

 const NAVY='15366F',BLUE='2456A4',SOFT='F4F6FB',ICE='E8EDF6',INK='17191C',MUTED='64748B',LINE='DCE2EC',WHITE='FFFFFF',OK='15803D',WARN='B45309',BAD='C62828',FONT='Tahoma';
 const addChrome=(sl,titleTxt,subTxt,pageNo)=>{
  sl.background={color:WHITE};
  sl.addShape(pptx.ShapeType.rect,{x:0,y:0,w:13.333,h:0.09,fill:{color:NAVY}});
  sl.addText(titleTxt,{x:0.55,y:0.24,w:9.2,h:0.42,fontFace:FONT,fontSize:20,bold:true,color:NAVY});
  sl.addText(subTxt,{x:0.55,y:0.65,w:9.2,h:0.26,fontFace:FONT,fontSize:10.5,color:MUTED});
  sl.addText('ORBRAY (THAILAND) · PRODUCTION TECHNOLOGY',{x:9.4,y:0.28,w:3.4,h:0.24,fontFace:FONT,fontSize:8.5,bold:true,color:BLUE,align:'right'});
  sl.addText(A.label,{x:9.4,y:0.50,w:3.4,h:0.24,fontFace:FONT,fontSize:9.5,color:MUTED,align:'right'});
  sl.addShape(pptx.ShapeType.line,{x:0.55,y:0.98,w:12.233,h:0,line:{color:LINE,width:1}});
  sl.addShape(pptx.ShapeType.line,{x:0.55,y:7.06,w:12.233,h:0,line:{color:LINE,width:0.75}});
  sl.addText(`Production Technology (Machine) · ออกรายงาน ${A.issuedAt} โดย ${A.issuedBy}`,{x:0.55,y:7.12,w:9.5,h:0.26,fontFace:FONT,fontSize:8.5,color:MUTED});
  sl.addText(`${pageNo} / 6`,{x:11.6,y:7.12,w:1.18,h:0.26,fontFace:FONT,fontSize:8.5,bold:true,color:NAVY,align:'right'});
 };
 const tblHdr=cols=>cols.map(t=>({text:t,options:{bold:true,color:WHITE,fill:{color:NAVY},align:'center',valign:'middle',fontFace:FONT,fontSize:9.5}}));

 // Slide 1: Cover Slide
 {
  const s=pptx.addSlide();
  s.background={color:WHITE};
  s.addShape(pptx.ShapeType.rect,{x:0,y:0,w:4.35,h:7.5,fill:{color:NAVY}});
  s.addShape(pptx.ShapeType.rect,{x:4.35,y:0,w:0.12,h:7.5,fill:{color:BLUE}});
  s.addShape(pptx.ShapeType.rect,{x:0.55,y:1.05,w:0.85,h:0.08,fill:{color:'9DB8EA'}});
  s.addText('ORBRAY (THAILAND)\nCO., LTD.',{x:0.55,y:1.3,w:3.3,h:1.0,fontFace:FONT,fontSize:16,bold:true,color:WHITE,lineSpacingMultiple:1.2});
  s.addText('Production Technology Department\nMachine & Maintenance Team',{x:0.55,y:2.45,w:3.3,h:0.8,fontFace:FONT,fontSize:11,color:'C8D7F2',lineSpacingMultiple:1.35});
  // Cover summary pill on left dark panel
  s.addShape(pptx.ShapeType.roundRect,{x:0.55,y:5.25,w:3.25,h:1.45,rectRadius:0.08,fill:{color:'1E4484'},line:{color:'3862A8',width:0.75}});
  s.addText('สรุปตัวเลขหลัก',{x:0.75,y:5.38,w:2.8,h:0.26,fontFace:FONT,fontSize:9.5,bold:true,color:'9DB8EA'});
  s.addText(`ใบแจ้งซ่อมทั้งหมด:  ${A.jobs.length} งาน\nปิดงานสำเร็จ:  ${A.closed.length} งาน (${A.closeRate}%)\nเครื่องหยุด (Breakdown):  ${A.bd.length} งาน`,{x:0.75,y:5.70,w:2.9,h:0.9,fontFace:FONT,fontSize:10.5,color:WHITE,lineSpacingMultiple:1.35});

  // Right cover content
  s.addText('OFFICIAL MAINTENANCE REPORT',{x:5.15,y:1.55,w:7.5,h:0.35,fontFace:FONT,fontSize:11,bold:true,color:BLUE,charSpacing:2});
  s.addText('รายงานสรุปผลการซ่อมบำรุงเครื่องจักร',{x:5.15,y:2.0,w:7.6,h:0.85,fontFace:FONT,fontSize:28,bold:true,color:NAVY});
  s.addText('Machine Maintenance & Repair Performance Report',{x:5.15,y:2.9,w:7.5,h:0.45,fontFace:FONT,fontSize:15,color:MUTED});
  s.addShape(pptx.ShapeType.roundRect,{x:5.15,y:3.75,w:7.35,h:1.85,rectRadius:0.08,fill:{color:SOFT},line:{color:LINE,width:1}});
  s.addTable([
   [{text:'ช่วงข้อมูลรายงาน',options:{bold:true,color:MUTED,fontFace:FONT,fontSize:11}},{text:A.label,options:{bold:true,color:NAVY,fontFace:FONT,fontSize:12}}],
   [{text:'วันที่ออกรายงาน',options:{bold:true,color:MUTED,fontFace:FONT,fontSize:11}},{text:A.issuedAt,options:{color:INK,fontFace:FONT,fontSize:11.5}}],
   [{text:'ผู้จัดทำรายงาน',options:{bold:true,color:MUTED,fontFace:FONT,fontSize:11}},{text:A.issuedBy,options:{color:INK,fontFace:FONT,fontSize:11.5}}],
   [{text:'หน่วยงานรับผิดชอบ',options:{bold:true,color:MUTED,fontFace:FONT,fontSize:11}},{text:'Production Technology (Machine) · Orbray (Thailand)',options:{color:INK,fontFace:FONT,fontSize:11.5}}]
  ],{x:5.35,y:3.90,w:6.95,colW:[2.1,4.85],rowH:0.38,border:{type:'none'}});
  s.addText('เอกสารสำหรับใช้ในการประชุมติดตามผลการซ่อมบำรุงภายในองค์กร',{x:5.15,y:6.75,w:7.5,h:0.3,fontFace:FONT,fontSize:9.5,color:MUTED});
 }

 // Slide 2: Executive Summary & KPI Scorecard
 {
  const s=pptx.addSlide();
  addChrome(s,'บทสรุปผู้บริหารและตัวชี้วัดหลัก (Executive KPI Summary)','ภาพรวมผลการดำเนินงานแจ้งซ่อมและประสิทธิภาพการซ่อมบำรุง',2);
  const cards=[
   ['งานแจ้งซ่อมทั้งหมด',`${A.jobs.length}`,'งาน',NAVY],
   ['ปิดงานสำเร็จแล้ว',`${A.closed.length}`,`งาน (${A.closeRate}%)`,OK],
   ['งานคงค้างปัจจุบัน',`${A.open.length}`,'งาน',A.open.length?WARN:OK],
   ['เครื่องจักรหยุด (Breakdown)',`${A.bd.length}`,'งาน',A.bd.length?BAD:OK],
   ['เวลารอรับงานเฉลี่ย',A.avgClaimM!=null?Math.round(A.avgClaimM)+'':'–','นาที',BLUE],
   ['เวลารอเข้าหน้าเครื่องเฉลี่ย',A.avgWaitM!=null?Math.round(A.avgWaitM)+'':'–','นาที',BLUE],
   ['เวลาซ่อมเฉลี่ย (MTTR)',A.avgFixH!=null?A.avgFixH.toFixed(1):'–','ชั่วโมง',NAVY],
   ['เวลารวมเฉลี่ย (แจ้ง→ปิด)',A.avgTotH!=null?A.avgTotH.toFixed(1):'–','ชั่วโมง',NAVY]
  ];
  cards.forEach(([lbl,val,unit,col],i)=>{
   const cx=0.55+(i%4)*3.12,cy=1.22+Math.floor(i/4)*1.48;
   s.addShape(pptx.ShapeType.roundRect,{x:cx,y:cy,w:2.94,h:1.30,rectRadius:0.06,fill:{color:SOFT},line:{color:LINE,width:0.8}});
   s.addShape(pptx.ShapeType.rect,{x:cx,y:cy,w:2.94,h:0.07,fill:{color:col}});
   s.addText(lbl,{x:cx+0.16,y:cy+0.16,w:2.62,h:0.26,fontFace:FONT,fontSize:10,bold:true,color:MUTED});
   s.addText(val,{x:cx+0.16,y:cy+0.44,w:2.62,h:0.50,fontFace:FONT,fontSize:26,bold:true,color:col});
   s.addText(unit,{x:cx+0.16,y:cy+0.96,w:2.62,h:0.24,fontFace:FONT,fontSize:9.5,color:MUTED});
  });
  // Executive Highlights Box
  s.addShape(pptx.ShapeType.roundRect,{x:0.55,y:4.32,w:12.23,h:2.52,rectRadius:0.08,fill:{color:WHITE},line:{color:BLUE,width:1}});
  s.addShape(pptx.ShapeType.rect,{x:0.55,y:4.32,w:12.23,h:0.38,fill:{color:ICE}});
  s.addText('ประเด็นสำคัญสำหรับผู้บริหาร (Key Executive Insights)',{x:0.75,y:4.37,w:11.8,h:0.28,fontFace:FONT,fontSize:11.5,bold:true,color:NAVY});
  s.addText(A.insights.map(t=>({text:t,options:{bullet:true,breakLine:true}})),{x:0.75,y:4.80,w:11.8,h:1.95,fontFace:FONT,fontSize:11,color:INK,lineSpacingMultiple:1.35});
 }

 // Slide 3: Factory & Category Breakdown
 {
  const s=pptx.addSlide();
  addChrome(s,'วิเคราะห์งานแจ้งซ่อมแยกตามโรงงานและประเภทงาน','สัดส่วนประเภทงานซ่อมและตารางสรุปรายโรงงาน',3);
  s.addImage({data:charts.catChart,x:0.55,y:1.18,w:5.9,h:3.25});
  s.addImage({data:charts.deptChart,x:6.75,y:1.18,w:6.0,h:3.25});
  const rows=[
   tblHdr(['โรงงาน / แผนก',...A.cats.map(c=>CSHORT[c]),'รวม','ปิดแล้ว','ค้าง','% เสร็จ']),
   ...A.deptRows.map((d,i)=>[
    {text:d.dept,options:{align:'left',bold:true}},
    ...d.byCat.map(v=>({text:String(v),options:{align:'center'}})),
    {text:String(d.total),options:{align:'center',bold:true}},
    {text:String(d.closed),options:{align:'center',color:OK}},
    {text:String(d.open),options:{align:'center',color:d.open?WARN:MUTED}},
    {text:`${d.rate}%`,options:{align:'center',bold:true,color:NAVY}}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:9.5,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}}))),
   [
    {text:'รวมทั้งหมด',options:{align:'left',bold:true,fill:{color:ICE},color:NAVY,fontFace:FONT,fontSize:9.5}},
    ...A.cats.map(c=>({text:String(A.jobs.filter(j=>catOf(j)===c).length),options:{align:'center',bold:true,fill:{color:ICE},color:NAVY,fontFace:FONT,fontSize:9.5}})),
    {text:String(A.jobs.length),options:{align:'center',bold:true,fill:{color:ICE},color:NAVY,fontFace:FONT,fontSize:9.5}},
    {text:String(A.closed.length),options:{align:'center',bold:true,fill:{color:ICE},color:OK,fontFace:FONT,fontSize:9.5}},
    {text:String(A.open.length),options:{align:'center',bold:true,fill:{color:ICE},color:WARN,fontFace:FONT,fontSize:9.5}},
    {text:`${A.closeRate}%`,options:{align:'center',bold:true,fill:{color:ICE},color:NAVY,fontFace:FONT,fontSize:9.5}}
   ]
  ];
  s.addTable(rows,{x:0.55,y:4.62,w:12.23,colW:[2.83,1.25,1.15,1.15,1.25,1.15,1.15,1.15,1.15],rowH:0.34,border:{type:'solid',pt:0.5,color:LINE}});
 }

 // Slide 4: Monthly Trend & Urgency Level
 {
  const s=pptx.addSlide();
  addChrome(s,'แนวโน้มรายเดือนและระดับความเร่งด่วน (Trend & Urgency)','เปรียบเทียบปริมาณงานเข้า–ปิดงาน 6 เดือนล่าสุด และสัดส่วนความเร่งด่วน',4);
  s.addImage({data:charts.trendChart,x:0.55,y:1.22,w:7.2,h:4.0});
  s.addText('แยกตามระดับความเร่งด่วน (Job Level)',{x:8.0,y:1.22,w:4.78,h:0.34,fontFace:FONT,fontSize:12,bold:true,color:NAVY});
  const uRows=[
   tblHdr(['ระดับ','ทั้งหมด','ปิดแล้ว','ค้าง']),
   ...A.urgRows.map((u,i)=>[
    {text:u.label,options:{align:'left',bold:u.k==='S',color:u.k==='S'?BAD:INK}},
    {text:String(u.total),options:{align:'center',bold:true}},
    {text:String(u.closed),options:{align:'center',color:OK}},
    {text:String(u.open),options:{align:'center',color:u.open?WARN:MUTED}}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:10,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}})))
  ];
  s.addTable(uRows,{x:8.0,y:1.62,w:4.78,colW:[2.08,0.9,0.9,0.9],rowH:0.38,border:{type:'solid',pt:0.5,color:LINE}});
  // SLA / Response box
  s.addShape(pptx.ShapeType.roundRect,{x:8.0,y:4.25,w:4.78,h:2.55,rectRadius:0.08,fill:{color:SOFT},line:{color:LINE,width:0.8}});
  s.addText('สรุปเวลาการตอบสนองและการซ่อม',{x:8.22,y:4.42,w:4.35,h:0.3,fontFace:FONT,fontSize:11,bold:true,color:NAVY});
  s.addText(
   `• รอช่างกดรับงานเฉลี่ย:  ${A.avgClaimM!=null?Math.round(A.avgClaimM)+' นาที':'–'}\n`+
   `• รอช่างเข้าหน้าเครื่องเฉลี่ย:  ${A.avgWaitM!=null?Math.round(A.avgWaitM)+' นาที':'–'}\n`+
   `• เวลาซ่อมจริงเฉลี่ย (MTTR):  ${A.avgFixH!=null?A.avgFixH.toFixed(1)+' ชม.':'–'}\n`+
   `• เวลารวมแจ้งถึงปิดงานเฉลี่ย:  ${A.avgTotH!=null?A.avgTotH.toFixed(1)+' ชม.':'–'}\n`+
   `• สัดส่วน Breakdown:  ${A.jobs.length?Math.round(A.bd.length/A.jobs.length*100):0}% (${A.bd.length} งาน)`,
   {x:8.22,y:4.82,w:4.35,h:1.85,fontFace:FONT,fontSize:10.5,color:INK,lineSpacingMultiple:1.45});
 }

 // Slide 5: Top Machines & Technician Workload
 {
  const s=pptx.addSlide();
  addChrome(s,'เครื่องจักรที่แจ้งซ่อมบ่อยและภาระงานช่าง','วิเคราะห์จุดเสี่ยงซ่อมซ้ำ (Top Machines) และปริมาณงานรายบุคคล',5);
  s.addText('เครื่องจักรที่แจ้งซ่อมบ่อย (Top 8)',{x:0.55,y:1.18,w:6.2,h:0.32,fontFace:FONT,fontSize:12,bold:true,color:NAVY});
  const mRows=[
   tblHdr(['รหัสเครื่อง','ชื่อเครื่อง','แผนก','ครั้ง','BD','ชม.ซ่อม']),
   ...(A.topMachines.length?A.topMachines.slice(0,8).map((m,i)=>[
    {text:m.m,options:{bold:true}},{text:m.name.slice(0,22)},{text:m.dept,options:{align:'center'}},
    {text:String(m.count),options:{align:'center',bold:true,color:NAVY}},
    {text:String(m.bd),options:{align:'center',color:m.bd?BAD:MUTED}},
    {text:m.fixH.toFixed(1),options:{align:'center'}}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:9,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}})))
   :[[{text:'ไม่มีข้อมูลเครื่องจักรในช่วงนี้',options:{colspan:6,align:'center',fontFace:FONT,fontSize:10,color:MUTED}}]])
  ];
  s.addTable(mRows,{x:0.55,y:1.56,w:6.35,colW:[1.15,2.25,1.0,0.6,0.55,0.8],rowH:0.36,border:{type:'solid',pt:0.5,color:LINE}});
  s.addImage({data:charts.techChart,x:7.15,y:1.18,w:5.63,h:3.12});
  // Tech summary mini-table
  const tRows=[
   tblHdr(['ช่าง','รับงาน','ปิด','ค้าง','ชม.ซ่อม']),
   ...(A.techRows.length?A.techRows.slice(0,5).map((t,i)=>[
    {text:t.name,options:{bold:true}},{text:String(t.total),options:{align:'center'}},
    {text:String(t.closed),options:{align:'center',color:OK}},{text:String(t.open),options:{align:'center',color:t.open?WARN:MUTED}},
    {text:t.fixH.toFixed(1),options:{align:'center'}}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:9,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}})))
   :[[{text:'ยังไม่มีช่างรับงาน',options:{colspan:5,align:'center',fontFace:FONT,fontSize:9.5,color:MUTED}}]])
  ];
  s.addTable(tRows,{x:7.15,y:4.48,w:5.63,colW:[2.13,0.85,0.8,0.8,1.05],rowH:0.34,border:{type:'solid',pt:0.5,color:LINE}});
 }

 // Slide 6: Open Backlog, TPM Review & Formal Sign-off
 {
  const s=pptx.addSlide();
  addChrome(s,'งานคงค้าง ข้อเสนอทบทวน TPM และการอนุมัติรายงาน','รายการติดตามต่อและส่วนลงนามรับรองเอกสาร',6);
  s.addText(`งานคงค้างที่อยู่ระหว่างดำเนินการ (${A.openJobs.length} งาน)`,{x:0.55,y:1.16,w:6.0,h:0.3,fontFace:FONT,fontSize:11.5,bold:true,color:NAVY});
  const oRows=[
   tblHdr(['เลขที่','เครื่อง','แผนก','สถานะ','ทีมช่าง']),
   ...(A.openJobs.length?A.openJobs.slice(0,6).map((j,i)=>[
    {text:j.id,options:{bold:true}},{text:j.m},{text:xDept(j).replace(/\s*Production$/i,''),options:{align:'center'}},
    {text:xStatus(j)},{text:(j.techs||[]).join(', ')||'รอช่างรับ'}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:8.5,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}})))
   :[[{text:'ไม่มีงานคงค้างในช่วงข้อมูลนี้',options:{colspan:5,align:'center',fontFace:FONT,fontSize:9.5,color:OK}}]])
  ];
  s.addTable(oRows,{x:0.55,y:1.50,w:6.05,colW:[1.05,1.05,0.95,1.45,1.55],rowH:0.35,border:{type:'solid',pt:0.5,color:LINE}});

  s.addText(`ข้อเสนอทบทวน TPM (${A.tpmRows.length} รายการ)`,{x:6.85,y:1.16,w:5.9,h:0.3,fontFace:FONT,fontSize:11.5,bold:true,color:NAVY});
  const tpRows=[
   tblHdr(['เลขที่','เครื่อง','ข้อเสนอ TPM','รายละเอียด']),
   ...(A.tpmRows.length?A.tpmRows.slice(0,6).map((x,i)=>[
    {text:x.id,options:{bold:true}},{text:x.m},{text:x.action},{text:x.detail.slice(0,32)}
   ].map(cell=>({...cell,options:{fontFace:FONT,fontSize:8.5,color:INK,fill:{color:i%2?SOFT:WHITE},...cell.options}})))
   :[[{text:'ไม่มีรายการข้อเสนอ TPM ในช่วงข้อมูลนี้',options:{colspan:4,align:'center',fontFace:FONT,fontSize:9.5,color:MUTED}}]])
  ];
  s.addTable(tpRows,{x:6.85,y:1.50,w:5.93,colW:[1.0,0.95,1.75,2.23],rowH:0.35,border:{type:'solid',pt:0.5,color:LINE}});

  // Formal 3-column Sign-Off Block
  s.addTable([
   [
    {text:'ผู้จัดทำ (Prepared by)',options:{bold:true,color:NAVY,fill:{color:ICE},align:'center',fontFace:FONT,fontSize:10}},
    {text:'ผู้ตรวจสอบ (Checked by)',options:{bold:true,color:NAVY,fill:{color:ICE},align:'center',fontFace:FONT,fontSize:10}},
    {text:'ผู้อนุมัติ (Approved by)',options:{bold:true,color:NAVY,fill:{color:ICE},align:'center',fontFace:FONT,fontSize:10}}
   ],
   [
    {text:`\n_____________________________\n( ${A.issuedBy} )\nวันที่ ........ / ........ / ........`,options:{align:'center',fontFace:FONT,fontSize:9.5,color:INK}},
    {text:`\n_____________________________\n(                                        )\nวันที่ ........ / ........ / ........`,options:{align:'center',fontFace:FONT,fontSize:9.5,color:INK}},
    {text:`\n_____________________________\n(                                        )\nวันที่ ........ / ........ / ........`,options:{align:'center',fontFace:FONT,fontSize:9.5,color:INK}}
   ]
  ],{x:0.55,y:5.25,w:12.23,colW:[4.07,4.08,4.08],rowH:[0.34,1.25],border:{type:'solid',pt:0.75,color:LINE}});
 }

 return pptx.write({outputType:'blob'});
}

/* ================= 3. Formal Word Report (.docx) ================= */
async function buildDocx(jobs,label,periodYM){
 const A=computeAnalytics(jobs,label,periodYM);
 const charts=renderReportCharts(A);
 const D=window.docx;
 const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,ImageRun,Header,Footer,PageNumber,AlignmentType,WidthType,BorderStyle,ShadingType,VerticalAlign}=D;

 const FONT='Tahoma',NAVY='15366F',BLUE='2456A4',ICE='E8EDF6',ZEBRA='F6F8FB',LINE='D0D7E2',INK='17191C',MUTED='5F6B82';
 const bThin={style:BorderStyle.SINGLE,size:4,color:LINE};
 const bAll={top:bThin,bottom:bThin,left:bThin,right:bThin};
 const bNone={style:BorderStyle.NONE,size:0,color:'FFFFFF'};
 const pTxt=(text,o={})=>new Paragraph({
  alignment:o.align||AlignmentType.LEFT,
  spacing:{before:o.before??40,after:o.after??80,line:o.line||276},
  children:[new TextRun({text:String(text??''),font:FONT,size:o.size||20,bold:!!o.bold,color:o.color||INK})]
 });
 const secHead=numTitle=>new Paragraph({
  spacing:{before:240,after:120},
  border:{bottom:{style:BorderStyle.SINGLE,size:12,color:NAVY}},
  children:[new TextRun({text:numTitle,font:FONT,size:24,bold:true,color:NAVY})]
 });
 const makeCell=(text,o={})=>new TableCell({
  shading:o.bg?{type:ShadingType.CLEAR,fill:o.bg}:undefined,
  verticalAlign:VerticalAlign.CENTER,
  borders:o.borders||bAll,
  columnSpan:o.span,
  margins:{top:80,bottom:80,left:110,right:110},
  children:[pTxt(text,{size:o.size||18,bold:o.bold,color:o.color||INK,align:o.align||AlignmentType.LEFT,before:0,after:0})]
 });
 const makeTable=(headers,rows,colPcts)=>{
  const hdrRow=new TableRow({
   tableHeader:true,
   children:headers.map((h,i)=>makeCell(h,{bg:NAVY,color:'FFFFFF',bold:true,align:AlignmentType.CENTER,size:18}))
  });
  const bodyRows=rows.map((r,ri)=>new TableRow({
   children:r.map((cell,ci)=>{
    const cfg=typeof cell==='object'&&cell!==null?cell:{t:cell};
    return makeCell(cfg.t,{bg:cfg.bg||(ri%2?ZEBRA:'FFFFFF'),bold:cfg.bold,color:cfg.color||INK,align:cfg.align||AlignmentType.LEFT,size:cfg.size||18,span:cfg.span});
   })
  }));
  return new Table({
   width:{size:100,type:WidthType.PERCENTAGE},
   columnWidths:colPcts?colPcts.map(p=>Math.round(p*96)):undefined,
   rows:[hdrRow,...bodyRows]
  });
 };
 const imgPara=(du,wPx,hPx)=>new Paragraph({
  alignment:AlignmentType.CENTER,spacing:{before:100,after:140},
  children:[new ImageRun({data:dataUrlToU8(du),transformation:{width:wPx,height:hPx}})]
 });

 // Formal Banner + Metadata
 const banner=new Table({
  width:{size:100,type:WidthType.PERCENTAGE},
  rows:[
   new TableRow({children:[new TableCell({
    shading:{type:ShadingType.CLEAR,fill:NAVY},borders:{top:bNone,bottom:bNone,left:bNone,right:bNone},
    margins:{top:200,bottom:200,left:220,right:220},
    children:[
     pTxt('ORBRAY (THAILAND) CO., LTD.  ·  PRODUCTION TECHNOLOGY DEPARTMENT',{size:18,bold:true,color:'9DB8EA',before:0,after:40}),
     pTxt('รายงานสรุปผลการซ่อมบำรุงเครื่องจักร',{size:34,bold:true,color:'FFFFFF',before:0,after:30}),
     pTxt('Machine Maintenance & Repair Formal Report',{size:20,color:'DCE6F7',before:0,after:0})
    ]
   })]})
  ]
 });
 const metaTbl=new Table({
  width:{size:100,type:WidthType.PERCENTAGE},
  rows:[
   new TableRow({children:[
    makeCell('ช่วงข้อมูลรายงาน',{bg:ICE,bold:true,color:NAVY,size:18}),makeCell(A.label,{bold:true,size:18}),
    makeCell('วันที่ออกรายงาน',{bg:ICE,bold:true,color:NAVY,size:18}),makeCell(A.issuedAt,{size:18})
   ]}),
   new TableRow({children:[
    makeCell('หน่วยงาน',{bg:ICE,bold:true,color:NAVY,size:18}),makeCell('Production Technology (Machine)',{size:18}),
    makeCell('ผู้จัดทำรายงาน',{bg:ICE,bold:true,color:NAVY,size:18}),makeCell(A.issuedBy,{size:18})
   ]})
  ]
 });

 // 4x2 KPI Table
 const kpiCells=(lbl,val,color=NAVY)=>new TableCell({
  shading:{type:ShadingType.CLEAR,fill:ZEBRA},borders:bAll,margins:{top:100,bottom:100,left:120,right:120},
  children:[
   pTxt(lbl,{size:16,color:MUTED,before:0,after:30}),
   pTxt(val,{size:26,bold:true,color,before:0,after:0})
  ]
 });
 const kpiTbl=new Table({
  width:{size:100,type:WidthType.PERCENTAGE},
  rows:[
   new TableRow({children:[
    kpiCells('งานแจ้งซ่อมทั้งหมด',`${A.jobs.length} งาน`,NAVY),
    kpiCells('ปิดงานสำเร็จ',`${A.closed.length} งาน (${A.closeRate}%)`,'15803D'),
    kpiCells('งานคงค้าง',`${A.open.length} งาน`,A.open.length?'B45309':'15803D'),
    kpiCells('Breakdown (เครื่องหยุด)',`${A.bd.length} งาน`,A.bd.length?'C62828':'15803D')
   ]}),
   new TableRow({children:[
    kpiCells('รอช่างรับงานเฉลี่ย',A.avgClaimM!=null?`${Math.round(A.avgClaimM)} นาที`:'–',BLUE),
    kpiCells('รอเข้าหน้าเครื่องเฉลี่ย',A.avgWaitM!=null?`${Math.round(A.avgWaitM)} นาที`:'–',BLUE),
    kpiCells('เวลาซ่อมเฉลี่ย (MTTR)',A.avgFixH!=null?`${A.avgFixH.toFixed(1)} ชม.`:'–',NAVY),
    kpiCells('เวลารวมเฉลี่ย (แจ้ง→ปิด)',A.avgTotH!=null?`${A.avgTotH.toFixed(1)} ชม.`:'–',NAVY)
   ]})
  ]
 });

 // Department × Category Table
 const deptTbl=makeTable(
  ['โรงงาน / แผนก',...A.cats.map(c=>CSHORT[c]),'รวม','ปิดแล้ว','ค้าง','% เสร็จ'],
  [
   ...A.deptRows.map(d=>[
    {t:d.dept,bold:true},
    ...d.byCat.map(v=>({t:String(v),align:AlignmentType.CENTER})),
    {t:String(d.total),bold:true,align:AlignmentType.CENTER},
    {t:String(d.closed),color:'15803D',align:AlignmentType.CENTER},
    {t:String(d.open),color:d.open?'B45309':MUTED,align:AlignmentType.CENTER},
    {t:`${d.rate}%`,bold:true,color:NAVY,align:AlignmentType.CENTER}
   ]),
   [
    {t:'รวมทั้งหมด',bold:true,bg:ICE,color:NAVY},
    ...A.cats.map(c=>({t:String(A.jobs.filter(j=>catOf(j)===c).length),bold:true,bg:ICE,color:NAVY,align:AlignmentType.CENTER})),
    {t:String(A.jobs.length),bold:true,bg:ICE,color:NAVY,align:AlignmentType.CENTER},
    {t:String(A.closed.length),bold:true,bg:ICE,color:'15803D',align:AlignmentType.CENTER},
    {t:String(A.open.length),bold:true,bg:ICE,color:'B45309',align:AlignmentType.CENTER},
    {t:`${A.closeRate}%`,bold:true,bg:ICE,color:NAVY,align:AlignmentType.CENTER}
   ]
  ]
 );

 // Urgency Table
 const urgTbl=makeTable(
  ['ระดับความเร่งด่วน (Job Level)','จำนวนทั้งหมด','ปิดงานแล้ว','ยังเปิดอยู่'],
  A.urgRows.map(u=>[
   {t:u.label,bold:u.k==='S',color:u.k==='S'?'C62828':INK},
   {t:String(u.total),bold:true,align:AlignmentType.CENTER},
   {t:String(u.closed),color:'15803D',align:AlignmentType.CENTER},
   {t:String(u.open),color:u.open?'B45309':MUTED,align:AlignmentType.CENTER}
  ])
 );

 // Top Machines Table
 const machTbl=makeTable(
  ['รหัสเครื่อง','ชื่อเครื่อง','แผนก','จำนวนครั้ง','Breakdown','เวลาซ่อมรวม (ชม.)'],
  A.topMachines.length?A.topMachines.map(m=>[
   {t:m.m,bold:true},{t:m.name||'–'},{t:m.dept,align:AlignmentType.CENTER},
   {t:String(m.count),bold:true,color:NAVY,align:AlignmentType.CENTER},
   {t:String(m.bd),color:m.bd?'C62828':MUTED,align:AlignmentType.CENTER},
   {t:m.fixH.toFixed(1),align:AlignmentType.CENTER}
  ]):[[{t:'ไม่มีข้อมูลเครื่องจักรในช่วงนี้',span:6,align:AlignmentType.CENTER,color:MUTED}]]
 );

 // Technician Workload Table
 const techTbl=makeTable(
  ['ชื่อช่าง','รับงานทั้งหมด','ปิดงานแล้ว','ยังเปิดอยู่','เวลาซ่อมรวม (ชม.)','เฉลี่ยต่อใบ (ชม.)'],
  A.techRows.length?A.techRows.map(t=>[
   {t:t.name,bold:true},{t:String(t.total),align:AlignmentType.CENTER},{t:String(t.closed),color:'15803D',align:AlignmentType.CENTER},
   {t:String(t.open),color:t.open?'B45309':MUTED,align:AlignmentType.CENTER},{t:t.fixH.toFixed(1),align:AlignmentType.CENTER},
   {t:t.avgH!=null?t.avgH.toFixed(1):'–',align:AlignmentType.CENTER}
  ]):[[{t:'ยังไม่มีข้อมูลการรับงานของช่างในช่วงนี้',span:6,align:AlignmentType.CENTER,color:MUTED}]]
 );

 // TPM Table
 const tpmTbl=makeTable(
  ['เลขที่','เครื่องจักร','ใบตรวจ WI-TPM','ข้อเสนอ','จุดตรวจ / รายละเอียด'],
  A.tpmRows.length?A.tpmRows.map(x=>[
   {t:x.id,bold:true},{t:`${x.m} (${x.dept})`},{t:x.sheet,align:AlignmentType.CENTER},{t:x.action},{t:x.detail}
  ]):[[{t:'ไม่มีรายการข้อเสนอทบทวน TPM ในช่วงข้อมูลนี้',span:5,align:AlignmentType.CENTER,color:MUTED}]]
 );

 // Summary Job Log Table (up to 60 recent items)
 const logSlice=A.jobs.slice(0,60);
 const logTbl=makeTable(
  ['เลขที่','วันที่แจ้ง','เครื่อง / แผนก','อาการ / สาเหตุ','สถานะ','ทีมช่าง'],
  logSlice.length?logSlice.map(j=>[
   {t:j.id,bold:true,size:16},{t:enD(j.repAt),size:16,align:AlignmentType.CENTER},
   {t:`${j.m} (${xDept(j).replace(/\s*Production$/i,'')})`,size:16},
   {t:((j.reqNeed||'')+(j.rcause?` | สาเหตุ: ${j.rcause}`:'')).slice(0,90),size:16},
   {t:xStatus(j),size:16,color:j.cancelled?MUTED:isOpen(j)?'B45309':'15803D',bold:true},
   {t:(j.techs||[]).join(', ')||'–',size:16}
  ]):[[{t:'ไม่มีรายการใบแจ้งซ่อมในช่วงข้อมูลนี้',span:6,align:AlignmentType.CENTER,color:MUTED}]]
 );

 // Formal Sign-Off Table
 const signTbl=new Table({
  width:{size:100,type:WidthType.PERCENTAGE},
  rows:[
   new TableRow({children:[
    makeCell('ผู้จัดทำ (Prepared by)',{bg:ICE,bold:true,color:NAVY,align:AlignmentType.CENTER}),
    makeCell('ผู้ตรวจสอบ (Checked by)',{bg:ICE,bold:true,color:NAVY,align:AlignmentType.CENTER}),
    makeCell('ผู้อนุมัติ (Approved by)',{bg:ICE,bold:true,color:NAVY,align:AlignmentType.CENTER})
   ]}),
   new TableRow({children:[
    new TableCell({borders:bAll,margins:{top:260,bottom:140,left:100,right:100},children:[
     pTxt('____________________________',{align:AlignmentType.CENTER,size:18,after:40}),
     pTxt(`( ${A.issuedBy} )`,{align:AlignmentType.CENTER,size:18,bold:true,after:40}),
     pTxt('วันที่ ........ / ........ / ........',{align:AlignmentType.CENTER,size:16,color:MUTED,after:0})
    ]}),
    new TableCell({borders:bAll,margins:{top:260,bottom:140,left:100,right:100},children:[
     pTxt('____________________________',{align:AlignmentType.CENTER,size:18,after:40}),
     pTxt('(                                        )',{align:AlignmentType.CENTER,size:18,after:40}),
     pTxt('วันที่ ........ / ........ / ........',{align:AlignmentType.CENTER,size:16,color:MUTED,after:0})
    ]}),
    new TableCell({borders:bAll,margins:{top:260,bottom:140,left:100,right:100},children:[
     pTxt('____________________________',{align:AlignmentType.CENTER,size:18,after:40}),
     pTxt('(                                        )',{align:AlignmentType.CENTER,size:18,after:40}),
     pTxt('วันที่ ........ / ........ / ........',{align:AlignmentType.CENTER,size:16,color:MUTED,after:0})
    ]})
   ]})
  ]
 });

 const doc=new Document({
  creator:A.issuedBy,
  title:`รายงานสรุปผลการซ่อมบำรุงเครื่องจักร (${A.label})`,
  sections:[{
   properties:{page:{margin:{top:900,right:900,bottom:900,left:900}}},
   headers:{default:new Header({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({text:`Orbray (Thailand) Co., Ltd. · Machine Maintenance Report (${A.label})`,font:FONT,size:16,color:MUTED})]})]})},
   footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({text:'Production Technology (Machine) · หน้า ',font:FONT,size:16,color:MUTED}),new TextRun({children:[PageNumber.CURRENT],font:FONT,size:16,color:NAVY,bold:true}),new TextRun({text:' / ',font:FONT,size:16,color:MUTED}),new TextRun({children:[PageNumber.TOTAL_PAGES],font:FONT,size:16,color:NAVY,bold:true})]})]})},
   children:[
    banner,
    pTxt('',{before:0,after:80}),
    metaTbl,
    secHead('1. บทสรุปผู้บริหารและตัวชี้วัดหลัก (Executive Summary & KPIs)'),
    kpiTbl,
    pTxt('ประเด็นสำคัญจากการวิเคราะห์:',{bold:true,color:NAVY,before:140,after:40}),
    ...A.insights.map(t=>pTxt('•  '+t,{before:20,after:40,size:19})),
    secHead('2. การวิเคราะห์แยกตามโรงงานและประเภทงาน'),
    imgPara(charts.deptChart,480,266),
    imgPara(charts.catChart,480,266),
    deptTbl,
    secHead('3. แนวโน้มรายเดือนและระดับความเร่งด่วน'),
    imgPara(charts.trendChart,480,266),
    urgTbl,
    secHead('4. เครื่องจักรที่แจ้งซ่อมบ่อยและภาระงานทีมช่าง'),
    pTxt('4.1 เครื่องจักรที่แจ้งซ่อมบ่อย (Top 10)',{bold:true,color:NAVY,before:60,after:60}),
    machTbl,
    pTxt('4.2 ภาระงานทีมช่างซ่อมบำรุง',{bold:true,color:NAVY,before:140,after:60}),
    imgPara(charts.techChart,480,266),
    techTbl,
    secHead('5. ข้อเสนอทบทวน TPM (TPM Review Recommendations)'),
    tpmTbl,
    secHead(`6. สรุปรายการใบแจ้งซ่อม (${A.jobs.length} งาน)`),
    logTbl,
    ...(A.jobs.length>60?[pTxt(`หมายเหตุ: แสดงรายการ 60 งานแรกในรายงาน Word (ดูรายละเอียดครบทั้ง ${A.jobs.length} งานได้ในไฟล์ Excel)`,{size:16,color:MUTED,before:60})]:[]),
    secHead('7. การรับรองและอนุมัติรายงาน (Approval Sign-off)'),
    signTbl
   ]
  }]
 });

 return Packer.toBlob(doc);
}

/* ================= Unified Export Runner & Dialog ================= */
function triggerBlobDownload(blob,filename){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=filename;
 document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);
}

async function runFormalExport(fmt,jobs,label,fileTag,periodYM){
 if(!jobs||!jobs.length)return toast('ไม่มีข้อมูลใบแจ้งซ่อมในช่วงที่เลือก');
 const names={xlsx:'Excel (.xlsx)',pptx:'PowerPoint (.pptx)',docx:'Word (.docx)'};
 toast(`กำลังสร้างรายงานทางการ ${names[fmt]||fmt} (${jobs.length} งาน)...`);
 try{
  const tag=fileTag||now().slice(0,10);
  if(fmt==='xlsx'){
   await loadExcelJS();
   const buf=await buildReport(jobs,label,periodYM);
   triggerBlobDownload(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`Machine-Repair-Report_${tag}.xlsx`);
  }else if(fmt==='pptx'){
   await loadPptxGenJS();
   const blob=await buildPptx(jobs,label,periodYM);
   triggerBlobDownload(blob,`Machine-Repair-Presentation_${tag}.pptx`);
  }else if(fmt==='docx'){
   await loadDocx();
   const blob=await buildDocx(jobs,label,periodYM);
   triggerBlobDownload(blob,`Machine-Repair-Report_${tag}.docx`);
  }
  toast(`ดาวน์โหลดรายงาน ${names[fmt]} สำเร็จ (${jobs.length} งาน)`);
 }catch(err){
  console.error('Export failed:',err);
  toast(`สร้างไฟล์ ${names[fmt]||fmt} ไม่สำเร็จ: ${err&&err.message?err.message:'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'}`);
 }
}

async function exportDialog(defaultPeriod){
 const months=[...new Set(DB.jobs.map(j=>(j.repAt||'').slice(0,7)).filter(Boolean))].sort().reverse(),cur=now().slice(0,7);
 if(!months.includes(cur))months.unshift(cur);
 const shown=typeof filtered==='function'?filtered().length:DB.jobs.length;
 const defVal=defaultPeriod||('m:'+cur);
 const d=document.createElement('div');d.className='dlg';
 d.innerHTML=`<div class="box" role="dialog" aria-modal="true" aria-labelledby="xT">
  <h3 id="xT" style="margin:0 0 4px">ส่งออกรายงานทางการ</h3>
  <p class="m" style="margin:0 0 12px">เลือกระยะเวลาข้อมูล แล้วกดเลือกรูปแบบเอกสารที่ต้องการ (มีกราฟ ตารางสรุป KPI และข้อมูลครบถ้วน)</p>
  <label>ช่วงข้อมูลที่จะส่งออก
   <select id="xM">
    ${months.map(k=>`<option value="m:${k}" ${defVal==='m:'+k?'selected':''}>ประจำเดือน ${mName(k)}</option>`).join('')}
    <option value="all" ${defVal==='all'?'selected':''}>ข้อมูลทั้งหมดในระบบ (${DB.jobs.length} งาน)</option>
    ${curView==='list'?`<option value="list" ${defVal==='list'?'selected':''}>ตามตัวกรองที่แสดงในหน้านี้ (${shown} งาน)</option>`:''}
   </select>
  </label>
  <div class="exp-dlg-grid">
   <button type="button" class="exp-fmt xl" data-fmt="xlsx">${ico('sheet')}<b>Excel (.xlsx)</b><small>5 ชีต: สรุป KPI, กราฟ 4 รูป, รายการงาน, เวลา M1–M5, TPM</small></button>
   <button type="button" class="exp-fmt ppt" data-fmt="pptx">${ico('slides')}<b>PowerPoint (.pptx)</b><small>สไลด์ผู้บริหาร 6 หน้า พร้อมกราฟ ตาราง และช่องลงนาม</small></button>
   <button type="button" class="exp-fmt doc" data-fmt="docx">${ico('doc')}<b>Word (.docx)</b><small>รายงานทางการขนาด A4 พร้อมกราฟ บทสรุป และช่องอนุมัติ</small></button>
  </div>
  <div class="actions" style="margin-top:14px"><button class="btn" data-a="0" type="button">ปิด</button></div>
 </div>`;
 document.body.appendChild(d);
 const sel=d.querySelector('#xM');sel.focus();
 const picked=await new Promise(res=>{
  d.onclick=e=>{
   const fb=e.target.closest('[data-fmt]');
   if(fb)return res({fmt:fb.dataset.fmt,v:sel.value});
   if(e.target.closest('[data-a]')||e.target===d)return res(null);
  };
  d.onkeydown=e=>{if(e.key==='Escape')res(null);};
 });
 d.remove();
 if(!picked)return;
 const v=picked.v;
 let jobs,label,tag,pYM=null;
 if(v==='list'){
  jobs=filtered().slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
  label=`ตามรายการที่แสดง (${[LF.st&&'สถานะ',LF.z&&ZONES[LF.z],LF.c,LF.q&&'ค้นหา “'+LF.q+'”'].filter(Boolean).join(', ')||'ทั้งหมด'})`;
  tag='filtered_'+now().slice(0,10);
 }else if(v==='all'){
  jobs=DB.jobs.slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
  label=`ข้อมูลทั้งหมด (${DB.jobs.length} งาน)`;
  tag='all_'+now().slice(0,10);
 }else{
  pYM=v.slice(2);
  jobs=DB.jobs.filter(j=>(j.repAt||'').startsWith(pYM)).slice().sort((a,b)=>(a.repAt||'').localeCompare(b.repAt||''));
  label=mName(pYM);
  tag=pYM;
 }
 await runFormalExport(picked.fmt,jobs,label,tag,pYM);
}
