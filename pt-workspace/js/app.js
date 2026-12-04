/* ---------- date helpers ---------- */
const TODAY=new Date(); TODAY.setHours(0,0,0,0);
const pad=n=>String(n).padStart(2,'0');
const iso=x=>x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
const d=n=>{const x=new Date(TODAY);x.setDate(x.getDate()+n);return iso(x);};
const addDays=(s,n)=>{const x=parse(s);x.setDate(x.getDate()+n);return iso(x);};
const diff=(a,b)=>Math.round((parse(a)-parse(b))/86400000);
const TODAY_S=iso(TODAY);
const TH_M=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TH_MF=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const thDate=s=>{if(!s)return '–';const x=parse(s);return x.getDate()+' '+TH_M[x.getMonth()]+' '+String(x.getFullYear()+543).slice(2);};
const BE=String(TODAY.getFullYear()+543).slice(2);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- flow definition (from the PT flow chart) ---------- */
const TEAMS={1:'Design Team',2:'Tooling Team',4:'Supplier'}, TEAM_IDS=[1,2,4];
const STEPS={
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
const PHASES=['ออกแบบ','ผลิตภายใน','ผลิตภายนอก','ตรวจสอบ / ส่งมอบ','วิเคราะห์ความต้องการ'];
const ROUTES={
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
 if(buy&&(k==='DI'))k='DX'; if(buy&&k==='II')k='IX'; if(code==='08'&&k==='DE')k='DX'; if(code==='08'&&k==='EE')k='IX';
 if(code&&!ROUTES[k].s.includes(code))k=Object.keys(ROUTES).find(x=>ROUTES[x].s.includes(code))||k;
 return k;}
const JT_BY_CAT={
 '01 Job Request':[['1.1','Design & Fabrication'],['1.2','Modification'],['1.3','Repair'],['1.4','Quantity Increase'],['1.5','Assembly & Installation'],['1.6','Simulation']],
 '02 Improvement':[['2.1','Design & Fabrication'],['2.2','Modification'],['2.3','Program Revision']],
 '03 Layout':[['3.1','Concept Design'],['3.2','Layout Drawing Revision']]};
const JT=Object.fromEntries(Object.values(JT_BY_CAT).flat()), JT_CAT=Object.fromEntries(Object.entries(JT_BY_CAT).flatMap(([c,a])=>a.map(([k])=>[k,c])));
const DESIGN_JT=['1.1','2.1','3.1'], INTERNAL_CATS=['04 Project','05 Document','06 Activity'], REQ_CATS=['01 Job Request','02 Improvement','03 Layout'];
const CAT_HINT={'01 Job Request':'ทำชิ้นงาน อุปกรณ์ หรือซ่อมของเดิม ให้การผลิตทำงานได้ตามปกติ','02 Improvement':'ทำให้ดีกว่าเดิมและวัดผลได้ เช่น ลดเวลา ลดของเสีย เพิ่มความปลอดภัย','03 Layout':'ออกแบบแนวคิดผังพื้นที่ หรือปรับ Drawing ผัง (การย้ายหรือติดตั้งเครื่องจริง ให้แจ้งซ่อมบำรุง 03 Machine Modification)',
 '04 Project':'งานขนาดใหญ่ หลายขั้นตอน ใช้เวลานาน มีงานย่อยภายใต้โครงการได้','05 Document':'ผลลัพธ์เป็นเอกสาร เช่น Drawing มาตรฐาน WI รายงาน','06 Activity':'อบรม กิจกรรม 5ส การตรวจประเมิน และกิจกรรมของแผนก'};
const jtName=c=>JT[c]?c+' '+JT[c]:c;
const hasDesign=jt=>(jt||[]).some(c=>DESIGN_JT.includes(c));
const OLD_MAP={'01 Job Request':{D:'1.1',M:'1.2',R:'1.3',I:'1.4',A:'1.5',S:'1.6'},'02 Improvement':{D:'2.1',M:'2.2',A:'2.1',I:'2.1',R:'2.2'},'03 Layout':{D:'3.1',L:'3.1',A:'3.2',I:'3.2',R:'3.2'}};
function mapOldJT(cat,codes){const M=OLD_MAP[cat];if(!M)return {jt:[],review:false};const out=[];let review=false;
 codes.forEach(c=>{const v=M[c];if(v){if(!out.includes(v))out.push(v);}else review=true;});
 if(cat==='02 Improvement'&&!codes.includes('D')&&codes.some(c=>['A','I','R'].includes(c)))review=true;
 if(cat==='03 Layout'&&codes.some(c=>['A','I','R'].includes(c)))review=true;
 return {jt:out,review};}
const routeKeys=j=>['05 Document','06 Activity'].includes(j.cat)?['AC','DI','II']:hasDesign(j.jt)||j.cat==='04 Project'?['DI','DE','DX','II','EE','IX']:['II','EE','IX','DI','DE','DX'];
const IURG={S:['ด้านความปลอดภัย, กระบวนการผลิต',4],Q:['ด้านคุณภาพ, กำหนดส่งลูกค้า',3],E:['ปรับปรุงประสิทธิภาพ',2],O:['อื่นๆ ไม่เร่งด่วน',1]};
const URG={4:['Super High','bad','หยุดการผลิต / ความปลอดภัย ต้องทำทันที'],3:['High','warn','กระทบการผลิต'],2:['Medium','info','ต้องการภายในกำหนด'],1:['Low','idle','ทำตามคิวปกติ']};
const MST={run:['เดินเครื่อง','ok','var(--ok)'],down:['หยุด / เสีย','bad','var(--bad)'],pm:['อยู่ระหว่าง PM','warn','var(--warn)'],idle:['ว่าง / สแตนด์บาย','idle','var(--idle)'],unused:['ไม่ใช้งาน (Unused)','idle','#8c7aa8'],cancel:['ยกเลิกใช้งาน (Cancellation)','','#3d4549']};
const ZONES={A:'Ferrule Production Area',B:'Optical (Fiber) Production Area',E:'Motor Production Area'};
const DEPT_AREA={'01 Ferrule Production':'A','02 Optical Production':'B','04 Motor Production':'E'};
const DEPTS=['01 Ferrule Production','02 Optical Production','03 Medical Production','04 Motor Production','05 Indirect','06 Pro. Technology','07 Special'];
const CATS=['01 Job Request','02 Improvement','03 Layout','04 Project','05 Document','06 Activity'];
const SUBS=['00 Not Started','01 Requirement Analysis','02 Concept Design','03 Design Approval','04 Detailed Drawing','05 Quotation Request','06 Quotation Approval','07 Supplier Processing','08 In-house Fabrication','09 Verification','10 Finished','Pending','Cancelled'];
const SUB_MAP=Object.fromEntries(Object.keys(STEPS).map(k=>[k,SUBS.find(x=>x.startsWith(k))]));
SUB_MAP['10']='09 Verification'; // ระหว่างส่งมอบยังนับเป็น Verification จนกว่าจะปิดงาน
const DESIGNERS=['Jittrakan','Naruebodee','Sutthipong','Wilawan'], TOOLERS=['Kittisak','Tanin'], FORMER=['Wilawan'], ACT_DES=DESIGNERS.filter(x=>!FORMER.includes(x)), RECENT_N=4, SECTIONS=['S0','S1','S2'];
const DEPT_PRE={'01 Ferrule Production':'FR','02 Optical Production':'OPT','03 Medical Production':'MD','04 Motor Production':'GM','05 Indirect':'OTH','06 Pro. Technology':'PT','07 Special':'SP'};
const DMAP={'Production 1':'01 Ferrule Production','Production 2':'04 Motor Production','QC':'05 Indirect','Maintenance':'05 Indirect'};
const CMST=['รอรับงาน','กำลังตรวจสอบ','รออนุมัติ','รออะไหล่','กำลังซ่อม','ปิดงาน'];
const CMC={'รออนุมัติ':'var(--bad)','รอรับงาน':'var(--idle)','กำลังตรวจสอบ':'var(--info)','รออะไหล่':'var(--warn)','กำลังซ่อม':'var(--t2)','ปิดงาน':'var(--ok)'};
const PEOPLE=[...DESIGNERS.filter(x=>!FORMER.includes(x)),...TOOLERS];
const mOpts=(sel,z)=>Object.entries(ZONES).filter(([k])=>!z||k===z).map(([k,zn])=>`<optgroup label="${zn}">${S.assets.filter(a=>a.z===k).map(a=>`<option value="${esc(a.id)}" ${a.id===sel?'selected':''}>${esc(a.id)} ${esc(a.name)}</option>`).join('')}</optgroup>`).join('');
const AREA_PRE={A:'FR',B:'OPT',E:'GM'};
function cmPre(m,dept,assets){const a=(assets||S.assets).find(x=>x.id===m);return a?AREA_PRE[a.z]:(DEPT_PRE[dept]||'MT');}
function newCmId(m,dept){const pre=cmPre(m,dept),yy=String(TODAY.getFullYear()).slice(2),rx=new RegExp('^'+pre+'-M'+yy+'-(\\d+)$');let mx=0;S.cms.forEach(c=>{const r=c.id.match(rx);if(r)mx=Math.max(mx,+r[1]);});return `${pre}-M${yy}-${pad3(mx+1)}`;}
const IMPACT=['หยุดผลิตทั้งไลน์','หยุดผลิตบางส่วน / ผลิตได้ช้าลง','ไม่กระทบการผลิต'];
function assessPanel(c,ro=''){const t=c.tAssess||{},iu=IURG[c.iurg];
 return `<div class="sec xbox"><div class="row between"><b>การประเมินของช่าง</b>${c.tAssess?chip('ประเมินแล้ว','ok'):chip('รอช่างประเมิน','warn')}</div>
  <div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);margin-top:6px">ช่างผู้รับผิดชอบ (อย่างน้อย ${MIN_TECH} คน)${techPick('cm-t',c.techs||[])}</div>
  <p class="m" style="margin:8px 0 8px">ผู้แจ้งประเมินเบื้องต้น: <b>${iu?iu[0]:'–'}</b>${iu?` (Job Level เริ่มต้น ${URG[iu[1]][0]})`:''} | ช่างต้องประเมินซ้ำก่อนผ่านขั้นตอนนี้</p>
  <div class="fgrid"><label class="f req">Job Level (ช่างประเมิน)<select id="cm-lv"><option value="">– เลือก –</option>${opt([4,3,2,1].map(u=>[u,URG[u][0]+' – '+URG[u][2]]),t.lvl||'')}</select></label>
  <label class="f req">ผลกระทบต่อการผลิต<select id="cm-imp"><option value="">– เลือก –</option>${opt(IMPACT.map(x=>[x,x]),t.impact||'')}</select></label>
  <label class="f">เวลาซ่อมโดยประมาณ (ชม.)<input id="cm-est" type="number" min="0" step="0.5" value="${t.est??''}"></label></div>
  ${c.tAssess?`<p class="m" style="margin:6px 0 0">ประเมินโดย ${esc(t.by||'-')} เมื่อ ${thDT(t.at)}${t.lvl!==(iu&&iu[1])&&iu?` | ปรับจากที่ผู้แจ้งประเมิน (${URG[iu[1]][0]} → ${URG[t.lvl][0]})`:''}</p>`:''}</div>`;}
/* ---------- CM: เส้นทางงานซ่อมแบบขั้นตอน + % ความคืบหน้า ---------- */
const MSTEPS={M1:{n:'Receive & Assess – รับงานและประเมิน',st:'รอรับงาน',inc:'มอบหมายช่างอย่างน้อย 2 คน ประเมิน Job Level และผลกระทบต่อการผลิต'},
 M2:{n:'Inspection – ตรวจสอบหาสาเหตุ',st:'กำลังตรวจสอบ',inc:'ตรวจหน้างาน ยืนยัน Job Type (ระบบที่เสียจริง) และเลือกว่าต้องซื้ออะไหล่หรือแก้ไขได้ทันที'},
 M3:{n:'Quotation & Approval – ใบเสนอราคาและอนุมัติ',st:'รออนุมัติ',inc:'แนบใบเสนอราคา ส่งให้ผู้แจ้ง (ฝ่ายผลิต) พิจารณา'},
 M4:{n:'Parts Procurement – สั่งซื้อและรอรับอะไหล่',st:'รออะไหล่',inc:'สั่งซื้อและรับอะไหล่'},
 M5:{n:'Repair & Closing – ซ่อมและปิดงาน',st:'กำลังซ่อม',inc:'ลงมือซ่อม บันทึกสาเหตุที่พบ วิธีแก้ไข และเวลาเริ่ม–เสร็จ'}};
const MROUTES={fix:{n:'แก้ไขได้ทันที (ไม่ต้องซื้ออะไหล่)',s:['M1','M2','M5']},buy:{n:'ต้องซื้ออะไหล่ / มีค่าใช้จ่าย',s:['M1','M2','M3','M4','M5']}};
const cmRoute=c=>MROUTES[c.mroute||'fix'].s, cmCur=c=>cmRoute(c).find(k=>!(c.mdone||{})[k]);
const cmPct=c=>{if(c.status==='ปิดงาน')return 100;const r=cmRoute(c);return Math.round(r.filter(k=>(c.mdone||{})[k]).length/r.length*100);};
function cmLogInit(c){if(c.log&&c.log.length)return;c.log=[{d:c.repAt||c.created+'T08:30',t:c.internal?'สร้างงานซ่อมบำรุงภายใน':'แจ้งซ่อมโดย '+(c.user&&c.user.name||'-')}];
 cmRoute(c).forEach(k=>{const x=(c.mdone||{})[k];if(x)c.log.push({d:x.t,t:`เสร็จ (${k}) ${MSTEPS[k].n.split(' – ')[1]}${x.by?' โดย '+x.by:''}`});});
 if(c.costReq&&c.costReq.reqAt)c.log.push({d:c.costReq.reqAt,t:'ส่งใบเสนอราคาให้ User พิจารณา'});if(c.costReq&&c.costReq.decAt)c.log.push({d:c.costReq.decAt,t:`User ${({approved:'อนุมัติดำเนินการต่อ',rejected:'ไม่ดำเนินการ'})[c.costReq.status]||''} โดย ${c.costReq.decBy||'-'}`});
 if(c.cancelled)c.log.push({d:(c.closed||'')+'T17:00',t:'ปิดงาน: ไม่ดำเนินการ'});c.log.sort((a,b)=>(a.d||'').localeCompare(b.d||''));}
function cmLog(c,t,d){(c.log=c.log||[]).push({d:d||nowL(0),t});}
function cmSync(c){const cur=cmCur(c);c.status=c.cancelled||!cur?'ปิดงาน':MSTEPS[cur].st;}
function cmInit(c){if(!c.mjts)c.mjts=c.mjt?[c.mjt]:[];if(!c.sugJts)c.sugJts=c.sugJt?[c.sugJt]:[];if(c.mdone){if(!c.log)cmLogInit(c);return;}c.mroute=(c.costReq||['รออนุมัติ','รออะไหล่'].includes(c.status))?'buy':'fix';c.mdone={};const r=cmRoute(c);
 const n={'รอรับงาน':0,'กำลังตรวจสอบ':1,'รออนุมัติ':2,'รออะไหล่':3,'กำลังซ่อม':r.length-1,'ปิดงาน':r.length}[c.status]??0, by=(c.techs||[])[0]||'';
 let nn=c.cancelled?2:n;if(!c.cancelled&&c.costReq&&c.status!=='ปิดงาน')nn=Math.max(nn,c.costReq.status==='approved'?3:2);for(let i=0;i<nn;i++)c.mdone[r[i]]={t:(i===r.length-1&&c.end)?c.end:(i>=2&&c.start?c.start:(c.repAt||c.created+'T08:30')),by};
 cmSync(c);cmLogInit(c);}
const MIN_TECH=2;
const techPick=(name,sel)=>`<div class="tpick" id="tp-${name}">${[0,1,2].map(i=>`<label class="f${i<MIN_TECH?' req':''}">ช่างคนที่ ${i+1}${i>=MIN_TECH?' (ถ้ามี)':''}<select name="${name}"><option value="">– เลือกช่าง –</option>${TECHS.map(t=>`<option value="${t}" ${(sel||[])[i]===t?'selected':''}>${t}</option>`).join('')}</select></label>`).join('')}</div>`;
const techErr=t=>t.includes('__dup')?'เลือกช่างคนเดียวกันซ้ำ':t.length<MIN_TECH?`ต้องเลือกช่างอย่างน้อย ${MIN_TECH} คน`:'';
const techsOf=(root,name)=>{const v=[...root.querySelectorAll(`select[name="${name}"]`)].map(x=>x.value).filter(Boolean);return [...new Set(v)].length===v.length?v:v.concat(['__dup']);};
const TECHS=['Nanthapong','Sutthinan','Sarawut','Voravit','Nawapon'];
const MCATS={
 '01 Breakdown':[['1.1','Mechanical Failure'],['1.2','Electrical & Electronic Failure'],['1.3','Pneumatic & Hydraulic Failure'],['1.4','Control & Program Error'],['1.5','Utility Failure']],
 '02 Abnormality':[['2.1','Leakage'],['2.2','Abnormal Noise & Vibration'],['2.3','Wear & Damage'],['2.4','Safety Device Issue'],['2.5','Accuracy Deviation']],
 '03 Machine Modification':[['3.1','Machine Modification'],['3.2','Installation & Relocation'],['3.3','Program & Parameter Change']],
 '04 Preventive Maintenance':[['4.1','Periodic Inspection & Lubrication'],['4.2','Scheduled Part Replacement'],['4.3','Calibration'],['4.4','Overhaul'],['4.5','Condition Monitoring']],
 '05 Maintenance Improvement':[['5.1','Recurrence Prevention'],['5.2','Reliability Improvement'],['5.3','Maintainability Improvement']],
 '06 Activity':[]};
const MINT_CATS=['04 Preventive Maintenance','05 Maintenance Improvement','06 Activity'];
const MCAT_HINT={'01 Breakdown':'เครื่องหยุดหรือผลิตต่อไม่ได้ (นับ Downtime)','02 Abnormality':'ผิดปกติแต่ยังเดินได้ รวมถึงป้ายแดงจาก TPM (F-Tag)','03 Machine Modification':'ดัดแปลง ติดตั้ง ย้ายเครื่อง หรือเปลี่ยนโปรแกรมตามคำขอ (ไม่ใช่การซ่อม)',
 '04 Preventive Maintenance':'งานบำรุงรักษาเชิงป้องกันนอกเหนือแผน PM ประจำ เช่น Overhaul, สอบเทียบ','05 Maintenance Improvement':'แก้ปัญหาที่เสียซ้ำ เพิ่มความน่าเชื่อถือ ทำให้ซ่อมง่ายขึ้น','06 Activity':'อบรม กิจกรรม TPM 5ส การตรวจประเมิน'};
const MJT=Object.fromEntries(Object.values(MCATS).flat());
const SYMS=[
 ['stop','เครื่องหยุดเอง ค้าง หรือไม่ตอบสนอง',{'01 Breakdown':'1.4','02 Abnormality':'2.5'}],
 ['alarm','ขึ้น Alarm / ข้อความ Error',{'01 Breakdown':'1.4','02 Abnormality':'2.5'}],
 ['power','เครื่องไม่ติด มอเตอร์ไม่หมุน หรือไฟไม่เข้า',{'01 Breakdown':'1.2','02 Abnormality':'2.3'}],
 ['noise','มีเสียงดัง สั่น หรือร้อนผิดปกติ',{'01 Breakdown':'1.1','02 Abnormality':'2.2'}],
 ['leak','มีน้ำมัน ลม หรือน้ำรั่ว',{'01 Breakdown':'1.3','02 Abnormality':'2.1'}],
 ['broken','ชิ้นส่วนหัก หลวม หรือสึก',{'01 Breakdown':'1.1','02 Abnormality':'2.3'}],
 ['quality','ชิ้นงานผิดขนาด หรือคุณภาพไม่ได้',{'01 Breakdown':'1.1','02 Abnormality':'2.5'}],
 ['safety','ระบบความปลอดภัยไม่ทำงาน (ปุ่มฉุกเฉิน ประตู เซนเซอร์)',{'01 Breakdown':'1.2','02 Abnormality':'2.4'}],
 ['utility','ไฟ ลม หรือน้ำ ไม่เข้าเครื่อง',{'01 Breakdown':'1.5','02 Abnormality':'2.3'}],
 ['other','อื่น ๆ (อธิบายในช่องอาการ)',{}]];
const SYM=Object.fromEntries(SYMS.map(([k,t,m])=>[k,{t,m}]));
const SYM_PRIO=['leak','safety','utility','power','noise','broken','quality','alarm','stop','other']; // อาการที่เจาะจงกว่ามาก่อน
const suggestJt=(cat,syms)=>{for(const k of SYM_PRIO.filter(x=>(syms||[]).includes(x))){const v=SYM[k]&&SYM[k].m[cat];if(v)return v;}return '';};
const MLIFE={unused:['Unused Machine','หยุดใช้งาน / เก็บเครื่องไว้ก่อน','unused'],reused:['Reused Machine','นำเครื่องที่หยุดใช้กลับมาใช้งาน','run'],cancel:['Cancellation Machine','ยกเลิกใช้งาน / ปลดระวางเครื่อง','cancel']};
const MSTATE=[['01 Breakdown','ไม่ได้ / หยุดผลิต','เครื่องหยุด หรือผลิตต่อไม่ได้'],['02 Abnormality','ยังทำงานได้ แต่ผิดปกติ','ยังผลิตได้ แต่พบสิ่งผิดปกติ'],['03 Machine Modification','ไม่ได้เสีย แต่ต้องการดัดแปลง ย้าย หรือติดตั้ง','งานดัดแปลง ติดตั้ง ย้ายเครื่อง หรือเปลี่ยนโปรแกรม']];
const mjtsOf=c=>c.mjts&&c.mjts.length?c.mjts:(c.mjt?[c.mjt]:[]);
const mjtTxt=c=>mjtsOf(c).map(k=>k+' '+(MJT[k]||'')).join(', ');
const suggestJts=(cat,syms)=>[...new Set(SYM_PRIO.filter(x=>(syms||[]).includes(x)).map(k=>SYM[k]&&SYM[k].m[cat]).filter(Boolean))];
const jtChecks=(cat,sel,name,id,ro='')=>`<div class="jtg" id="${id}">${(MCATS[cat]||[]).length?MCATS[cat].map(([k,v])=>`<label class="sw"><input type="checkbox" name="${name}" value="${k}" ${(sel||[]).includes(k)?'checked':''}${ro}> ${k} ${v}</label>`).join(''):'<span class="m">ไม่มี Job Type สำหรับ Category นี้</span>'}</div>`;
function syncJtChk(catEl,id,name,hintId){const el=document.getElementById(id);if(el)el.outerHTML=jtChecks(catEl.value,[],name,id);const h=hintId&&document.getElementById(hintId);if(h)h.textContent=catEl.value?MCAT_HINT[catEl.value]:'';}
const mtLabel=c=>(c.mcat||'-')+(mjtsOf(c).length?' | '+mjtTxt(c):((c.sugJts||[]).length||c.sugJt?' | รอช่างยืนยัน (แนะนำ '+((c.sugJts&&c.sugJts.length)?c.sugJts.join(', '):c.sugJt)+')':' | รอช่างยืนยัน'));
const dtl=(dayOff,hh,mm)=>d(dayOff)+'T'+pad(hh)+':'+pad(mm);
const nowL=(minOff=0)=>{const x=new Date(Date.now()+minOff*60000);return iso(x)+'T'+pad(x.getHours())+':'+pad(x.getMinutes());};
const hrs=(a,b)=>(a&&b)?(new Date(b)-new Date(a))/3600000:null;
const durTxt=h=>{if(h===null||isNaN(h))return '–';if(h<0)return 'เวลาเสร็จต้องอยู่หลังเวลาเริ่ม';const t=Math.round(h*60),dd=Math.floor(t/1440),hh=Math.floor(t%1440/60),mm=t%60;if(dd)return (dd+' วัน '+(hh?hh+' ชม.':'')).trim();return (hh?hh+' ชม. ':'')+mm+' นาที';};
const thDT=s=>s?thDate(s.slice(0,10))+' '+s.slice(11,16)+' น.':'–';

/* ---------- sample data ---------- */
/* ===== ข้อมูลจำลองประวัติงานซ่อมบำรุง ม.ค. – ปัจจุบัน (ใช้สาธิตกราฟวิเคราะห์) ===== */
function simMaint(assets,plans){
 let sd=20260101;const rnd=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const pick=a=>a[Math.floor(rnd()*a.length)], wpick=(a,w)=>{let s=w.reduce((x,y)=>x+y,0),r=rnd()*s;for(let i=0;i<a.length;i++){r-=w[i];if(r<=0)return a[i];}return a[a.length-1];};
 const ln=()=>Math.exp((rnd()+rnd()+rnd()-1.5)*0.9); // ตัวคูณแบบ log-normal คร่าว ๆ
 const addH=(t,h)=>{const x=new Date(t);x.setMinutes(x.getMinutes()+Math.round(h*60));return iso(x)+'T'+pad(x.getHours())+':'+pad(x.getMinutes());};
 const MW={'HAM-001':3,'ACF-001':3,'ATL-001':2,'MCC-001':2,'ODA-001':2,'TGM-001':2,'CGO-011':1.5,'RGM-001':1,'WCM-001':1.5,'APR-001':1.5,'ACS-001':.5,'PSI-001':.7};
 const ids=assets.map(a=>a.id), w=ids.map(i=>MW[i]||.25);
 const JTW={'01 Breakdown':[['1.1',3],['1.2',3],['1.3',1.5],['1.4',2],['1.5',.6]],'02 Abnormality':[['2.1',3],['2.2',2],['2.3',3],['2.4',.8],['2.5',1.5]],'03 Machine Modification':[['3.1',2],['3.2',1.5],['3.3',1]]};
 const BASEH={'1.1':4,'1.2':3,'1.3':2.5,'1.4':1,'1.5':1.5};
 const TXT={'1.1':['ลูกปืนแตก เครื่องหยุด','สายพานขาด','เฟืองชำรุด แกนหมุนไม่ได้','Chuck จับชิ้นงานไม่แน่น'],'1.2':['มอเตอร์ไม่หมุน','เซนเซอร์ตำแหน่งเสีย','Servo Alarm แกน X','สายสัญญาณขาด'],'1.3':['กระบอกลมไม่ทำงาน','ปั๊มไฮดรอลิกแรงดันตก','วาล์วลมค้าง'],'1.4':['เครื่องค้างกลางโปรแกรม','ขึ้น Alarm โปรแกรม','พารามิเตอร์หาย'],'1.5':['ลมเข้าเครื่องไม่พอ','ไฟตก เครื่องดับ'],
  '2.1':['น้ำมันรั่วซึม','ลมรั่วที่ข้อต่อ','น้ำหล่อเย็นรั่ว'],'2.2':['เสียงดังผิดปกติ','สั่นขณะทำงาน','มอเตอร์ร้อนผิดปกติ'],'2.3':['ฝาครอบแตก','สกรูหลวม','รางเลื่อนสึก'],'2.4':['ประตูนิรภัยไม่ตัดการทำงาน','ปุ่มฉุกเฉินชำรุด'],'2.5':['ขนาดชิ้นงานคลาดเคลื่อน','ค่าวัดไม่นิ่ง'],
  '3.1':['ดัดแปลงชุดจับยึดของเครื่อง','เพิ่มฝาครอบกันเศษ'],'3.2':['ย้ายเครื่องตามผังใหม่','ติดตั้งเครื่องใหม่ ต่อไฟและลม'],'3.3':['เปลี่ยนโปรแกรมรุ่นใหม่','ปรับพารามิเตอร์ความเร็ว']};
 const SYMOF={'1.1':['noise','broken','stop'],'1.2':['power','stop'],'1.3':['leak','stop'],'1.4':['alarm','stop'],'1.5':['utility'],'2.1':['leak'],'2.2':['noise'],'2.3':['broken'],'2.4':['safety'],'2.5':['quality']};
 const OPS=['สมชาย ใจดี','วรรณา ศรีสุข','ธีรพงษ์ แก้วกล้า','อำนาจ บุญมา','ปิยะนุช ทองดี','มานพ ประเสริฐ'], DEP={A:'01 Ferrule Production',B:'02 Optical Production',E:'04 Motor Production',D:'05 Indirect'};
 const out=[];let seq=100;const now=nowL(0);
 for(let m=0;m<=TODAY.getMonth();m++){const Y=TODAY.getFullYear(),days=new Date(Y,m+1,0).getDate(),lastDay=m===TODAY.getMonth()?TODAY.getDate()-1:days;if(lastDay<1)continue;
  const n=Math.round((20+rnd()*10)*lastDay/days);
  for(let k=0;k<n;k++){const day=1+Math.floor(rnd()*lastDay),rep=`${Y}-${pad(m+1)}-${pad(day)}T${pad(7+Math.floor(rnd()*12))}:${pad(Math.floor(rnd()*60))}`;
   const p01=.66-.045*m,cat=rnd()<p01?'01 Breakdown':rnd()<.86?'02 Abnormality':'03 Machine Modification';
   const mid=wpick(ids,w),a=assets.find(x=>x.id===mid),jt=wpick(JTW[cat].map(x=>x[0]),JTW[cat].map(x=>x[1]));
   let resp=cat==='01 Breakdown'?.2+rnd()*1.8:cat==='02 Abnormality'?2+rnd()*46:24+rnd()*200;
   const quick=false;if(quick)resp=0;
   const hasCost=!quick&&rnd()<(cat==='03 Machine Modification'?.6:.22), rej=hasCost&&rnd()<.08;
   const wait=hasCost?(cat==='01 Breakdown'?rnd()*3:1+rnd()*6)*24:0, parts=hasCost&&!rej?(cat==='01 Breakdown'?24+rnd()*72:48+rnd()*120):0;
   const dur=cat==='01 Breakdown'?(BASEH[jt]||2)*ln()*(1-.03*m):cat==='02 Abnormality'?(.8+rnd()*2.5):4+rnd()*12;
   const downAt=cat==='01 Breakdown'?addH(rep,-rnd()*.5):'', start=addH(rep,resp+wait+parts), end=addH(start,Math.max(.3,dur));
   const closed=end<=now&&!(m===TODAY.getMonth()&&rnd()<.35);
   const st=rej?'ปิดงาน':closed?'ปิดงาน':pick(['รอรับงาน','กำลังตรวจสอบ','รออะไหล่','กำลังซ่อม']);
   const cost=hasCost?Math.round((cat==='03 Machine Modification'?3000+rnd()*30000:800+rnd()*20000)/100)*100:0;
   const reqAt=hasCost?addH(rep,resp+1):'', decAt=hasCost&&(closed||rej)?addH(reqAt,wait):'';
   out.push({id:'CM-'+BE+'-'+pad3(++seq),sim:true,m:mid,mname:'',model:a.model,mcat:cat,mjt:st==='ปิดงาน'||rnd()<.6?jt:'',sugJt:jt,syms:SYMOF[jt]||[],need:pick(TXT[jt]),qty:1,cause:'',
    urg:cat==='01 Breakdown'?(rnd()<.5?4:3):cat==='02 Abnormality'?(rnd()<.5?2:1):2,tpm:cat==='02 Abnormality'&&rnd()<.5,status:st,...(()=>{const a=pick(TECHS);let b=pick(TECHS);while(b===a)b=pick(TECHS);return {techs:[a,b],tech:a+', '+b};})(),quick,
    repAt:rep,downAt,start:rej?'':(st==='ปิดงาน'||st==='กำลังซ่อม'?start:''),end:rej?'':(st==='ปิดงาน'?end:''),rcause:st==='ปิดงาน'?'ข้อมูลจำลอง':'',fix:rej?'ไม่ดำเนินการ: User ไม่อนุมัติค่าใช้จ่าย':st==='ปิดงาน'?'ข้อมูลจำลอง':'',
    cost:rej?0:cost,cancelled:rej,costReq:hasCost?{reqBy:'ช่าง',reqAt,status:rej?'rejected':decAt?'approved':'pending',decBy:decAt?'หัวหน้าฝ่ายผลิต':'',decAt}:null,qfiles:hasCost?[{name:'QT-SIM.pdf',size:100000,at:reqAt}]:[],qnote:'',
    user:{name:pick(OPS),date:rep.slice(0,10),area:ZONES[a.z],dept:DEP[a.z]},created:rep.slice(0,10),closed:st==='ปิดงาน'?(rej?decAt:end).slice(0,10):''});}}
 // ประวัติการทำ PM จำลอง
 const pmLog=[];plans.forEach(p=>{let due=TODAY.getFullYear()+'-01-0'+(1+Math.floor(rnd()*7));
  while(due<TODAY_S){const mi=+due.slice(5,7)-1,late=rnd()<(.25-.02*mi)?3+Math.floor(rnd()*12):Math.floor(rnd()*3)-1,miss=rnd()<.04;
   pmLog.push({plan:p.id,m:p.m,due,done:miss?'':addDays(due,late)});due=addDays(due,p.freq);}});
 return {cms:out,pmLog};}

/* หัวข้อ PM จาก Check sheet WI-TPM (นำเข้าจากโฟลเดอร์ MACHINE: Ferrule / Optical / Motor) [ช่าง=1/Operator=0, หมวด, ชื่ออุปกรณ์, อาการ (แปลงจากเกณฑ์ TPM), รอบ(วัน), เกณฑ์เดิม] */
function seed(){
 const ST={'HAM-001':'down','ACF-001':'down','ODA-001':'pm','RGM-001':'idle','IDA-003':'down','XGM-002':'pm'};
 const assets=ASSET_LIST.map(([id,code,name,model,maker,wi,line,z])=>({id,code,name,model,maker,wi,line,z,st:ST[id]||'run'}));
 const U=(name,off,z,dept)=>({name,date:d(off),area:ZONES[z],dept:DMAP[dept]||dept});
 let n=0; const J=o=>Object.assign({id:'PT-'+BE+'-'+pad3(++n),qty:1,log:[],qfiles:[],qnote:''},o);
 // ===== งาน PT นำเข้าจาก WORK_FOLLOW_UP_LIST_2026D.xlsx (ชีต Raw data, Table2026) =====
 const LVN={'Super High':4,'High':3,'Medium':2,'Low':1};
 const jobs=IMPORT.map(([id,created,sec,dept,cat,detail,jt,sj,lv,des,tool,sup,status,sub,act,plan,fm])=>{
  const codes=jt==='-'?[]:jt.split('-').map(x=>x.trim()).filter(Boolean), hasD=codes.includes('D'), urg=LVN[lv]||2, mj=mapOldJT(cat,codes);
  const code=(sub.match(/^\d\d/)||[''])[0];
  const route=pickRoute(hasD,sj,code);
  const j={id,imp:true,created,createdAt:created+'T08:30',sec,cat,need:detail,jt:mj.jt,jtOld:jt,jtReview:mj.review,sj,urg,iurg:({4:'S',3:'Q',2:'E',1:'O'})[urg],
   designer:des==='-'?'':des,toolman:tool==='-'?'':tool,support:sup==='-'?'':sup,hold:'',route,step:0,times:[],by:[],
   due:plan||'',cost:0,costNote:'',qfiles:[],qnote:'',m:'',mname:'',model:'',cause:'',qty:1,tpm:false,
   user:{name:'-',date:created,area:'-',dept},log:[{d:created+'T08:30',t:'นำเข้าจาก WORK_FOLLOW_UP_LIST_2026D.xlsx'}]};
  const r=ROUTES[route].s; let nDone=0;
  if(sub==='10 Finished')nDone=r.length;
  else if(sub==='Cancel'){j.hold='cancel';j.cancelAt=(act||created)+'T17:00';}
  else if(sub==='Pending'){j.hold='pending';nDone=1;}
  else if(code)nDone=Math.max(0,r.indexOf(code));
  let end=(act&&act>=created)?act:created; if(fm&&(sub==='10 Finished'||sub==='Cancel')&&end.slice(0,7)!==fm)end=fm+'-15'<created?created:fm+'-15'; if(sub==='Cancel')j.cancelAt=end+'T17:00';
  const span=Math.max(0,diff(end,created));
  for(let i=0;i<nDone;i++){const day=nDone===1?span:Math.round(span*(i+1)/nDone);
   j.times[i]=(i===nDone-1?end:addDays(created,day))+'T'+(i===nDone-1?'16:30':pad(9+i%7)+':00');
   const st=STEPS[r[i]];j.by[i]=code==='08'||st.flex?(j.toolman||j.designer):st.m.includes(1)?j.designer:j.toolman;}
  j.step=nDone;if(nDone)j.log.push({d:j.times[nDone-1],t:`สถานะตามไฟล์: ${status} / ${sub} (เวลาแต่ละขั้นตอนเป็นค่าประมาณจาก Register Month และ Action Date)`});
  return j;});
 let c=0; const C=o=>Object.assign({id:'CM-'+BE+'-'+pad3(++c),qty:1,rcause:'',fix:'',start:'',end:'',quick:false,closed:''},o);
 const cms=[
  C({m:'HAM-001',mcat:'01 Breakdown',mjt:'1.1',syms:['noise'],qfiles:[{name:'QT-BRG-2610-01_NSK-Thailand.pdf',size:154200,at:dtl(-2,10,50)}],qnote:'ลูกปืน Spindle 7014 P4 จำนวน 2 ตัว (สต็อกมี 1 ตัว ต้องสั่งเพิ่ม) ส่งของ 2 วัน',costReq:{reqBy:'Nanthapong',reqAt:dtl(-2,11,0),status:'approved',decBy:'วรรณา ศรีสุข',decAt:dtl(-2,14,30),decNote:'อนุมัติ เครื่องหยุดกระทบการผลิต'},cost:17000,need:'Spindle มีเสียงดังผิดปกติและสั่น',cause:'สงสัยลูกปืน Spindle เสื่อม',urg:3,tpm:true,status:'รออะไหล่',tech:'Nanthapong',start:dtl(-2,9,30),user:U('วรรณา ศรีสุข',-2,'A','Production 1')}),
  C({m:'ACF-001',mcat:'01 Breakdown',mjt:'1.2',qfiles:[{name:'QT-ENC-0412_AutomationSupply.pdf',size:98300,at:dtl(-1,15,40)}],qnote:'Rotary Encoder 600 P/R จำนวน 1 ตัว (สต็อกหมด) ส่งของ 3 วัน | ระหว่างรอ: ย้ายงานประกอบไปทำด้วยมือที่โต๊ะสำรองชั่วคราว',cost:3200,costReq:{reqBy:'Sutthinan',reqAt:dtl(-1,16,0),status:'pending'},need:'สายพานลำเลียงหยุดเดินกลางคัน',cause:'Encoder ส่งสัญญาณผิดพลาด',urg:3,tpm:false,status:'รออนุมัติ',tech:'Sutthinan',start:dtl(-1,14,0),user:U('ธีรพงษ์ แก้วกล้า',-1,'E','Production 2')}),
  C({m:'ODA-001',mcat:'01 Breakdown',mjt:'',syms:['alarm','stop'],alarm:'SV0436',sugJt:'1.4',need:'ขึ้น Alarm SV0436 (Soft thermal / OVC) แกน Z',cause:'แกน Z รับโหลดสูง อาจมีเศษติดราง',urg:2,tpm:false,status:'กำลังตรวจสอบ',tech:'Sarawut',start:dtl(-1,10,15),user:U('สมชาย ใจดี',-1,'A','Production 1')}),
  C({m:'CGO-011',mcat:'03 Machine Modification',mjt:'3.1',qfiles:[{name:'QT-PIPE-0388.jpg',size:612400,at:dtl(-6,9,30)}],qnote:'ท่อสแตนเลสพร้อมข้อต่อ และค่าแรงเชื่อม | ใช้งานแบบเดิมได้ ไม่กระทบการผลิต',cost:8500,costReq:{reqBy:'Voravit',reqAt:dtl(-6,10,0),status:'pending'},need:'ย้ายแนวท่อน้ำหล่อเย็นด้านหลังเครื่องให้ไม่ขวางการทำงาน',cause:'ท่อเดิมขวางทางเปลี่ยนหินเจียร และมีรอยรั่วที่ข้อต่อ',urg:1,tpm:true,status:'รออนุมัติ',tech:'',user:U('อำนาจ บุญมา',0,'B','Production 2')}),
  C({m:'PSI-001',mcat:'02 Abnormality',mjt:'',syms:['quality'],sugJt:'2.5',need:'หัววัดอ่านค่าไม่คงที่',cause:'หัววัดสกปรก หรือสายสัญญาณหลวม',urg:1,tpm:false,status:'รอรับงาน',tech:'',user:U('ปิยะนุช ทองดี',0,'D','QC')}),
  C({m:'APR-001',mcat:'03 Machine Modification',mjt:'3.2',need:'ติดตั้งและประกอบ Servo Press สถานีที่ 2',cause:'เพิ่มกำลังการผลิตไลน์ประกอบ',urg:2,tpm:false,status:'รอรับงาน',tech:'',user:U('ธีรพงษ์ แก้วกล้า',-1,'E','Production 2')}),
  C({m:'WCM-001',mcat:'01 Breakdown',mjt:'1.3',need:'ลวดขาดบ่อยระหว่างตัด',cause:'ไส้กรองน้ำตัน ค่าความนำไฟฟ้าสูง',rcause:'ไส้กรองตันและเรซินเสื่อม ค่าความนำไฟฟ้าเกินกำหนด',fix:'เปลี่ยนไส้กรองและเรซิน ทดสอบตัดผ่าน',urg:2,tpm:false,status:'ปิดงาน',tech:'Voravit',start:dtl(-3,8,30),end:dtl(-3,11,30),user:U('อำนาจ บุญมา',-4,'B','Production 2')}),
  C({m:'MCC-001',mcat:'01 Breakdown',mjt:'1.4',need:'เครื่องหยุดกลางรอบตอนเปลี่ยนเครื่องมือ',cause:'ขึ้น Alarm ใน Macro เปลี่ยนเครื่องมือหลังเพิ่ม Tool ใหม่',rcause:'ค่าตัวแปร Tool offset ใน Macro ไม่ครอบคลุม Tool เบอร์ใหม่',fix:'แก้ไขโปรแกรม Macro และเพิ่มค่า Offset ทดสอบรัน 3 รอบผ่าน',urg:3,tpm:false,status:'ปิดงาน',tech:'Sarawut',start:dtl(-2,13,10),end:dtl(-2,13,55),user:U('Sarawut',-2,'A','Maintenance')}),
  C({m:'ATL-001',mcat:'02 Abnormality',mjt:'2.1',need:'น้ำมันหล่อลื่นรั่วซึมใต้เครื่อง ระดับลดเร็วผิดปกติ',cause:'ข้อต่อท่อน้ำมันหล่อลื่นหลวม',rcause:'ข้อต่อท่อหลวมจากการสั่นสะเทือน',fix:'ขันข้อต่อและเปลี่ยนแหวนรอง เติมน้ำมัน เพิ่มรายการตรวจในใบ TPM ประจำวัน',urg:1,tpm:true,status:'ปิดงาน',tech:'Nanthapong',start:dtl(-6,15,0),end:dtl(-6,15,30),user:U('สมชาย ใจดี',-6,'A','Production 1')})
 ];
 cms.push(C({internal:true,m:'ACS-001',mcat:'04 Preventive Maintenance',mjt:'4.3',need:'สอบเทียบเครื่อง CMM ประจำปี (ผู้ให้บริการภายนอก)',cause:'ครบรอบสอบเทียบประจำปี',urg:1,tpm:false,status:'รอรับงาน',tech:'Sutthinan',user:U('Sutthinan',-3,'D','Maintenance')}),
  C({internal:true,m:'HAM-001',mcat:'05 Maintenance Improvement',mjt:'5.1',need:'แก้ปัญหาลูกปืน Spindle เสียซ้ำ (Why-Why Analysis)',cause:'ลูกปืน Spindle เสีย 2 ครั้งในปีนี้',urg:2,tpm:false,status:'กำลังตรวจสอบ',tech:'Nanthapong',start:dtl(-1,13,0),user:U('Nanthapong',-1,'A','Maintenance')}));
 cms.forEach((x,i)=>{if(!x.tAssess&&x.status!=='รอรับงาน')x.tAssess={lvl:x.urg,impact:x.mcat==='01 Breakdown'?IMPACT[0]:IMPACT[2],est:null,by:(x.tech||'').split(',')[0],at:x.start||x.created+'T09:00'};const am=assets.find(q=>q.id===x.m);if(am)x.user.area=ZONES[am.z];if(!x.techs){x.techs=x.tech?(()=>{const k=TECHS.indexOf(x.tech);let j=(k+1+i)%TECHS.length;if(j===k)j=(j+1)%TECHS.length;return [x.tech,TECHS[j]];})():[];x.tech=x.techs.join(', ');}x.created=x.user.date;if(x.end)x.closed=x.end.slice(0,10);});
 const P=(id,m,task,freq,last,who)=>({id,m,task,freq,last:d(last),who});
 const plans=[
  P('PM-01','ATL-001','ตรวจเช็คและเติมน้ำมันหล่อลื่นสไลด์',7,-6,'Nanthapong'),
  P('PM-02','ATL-001','ทำความสะอาดถังน้ำหล่อเย็นและกรองเศษ',30,-28,'Nanthapong'),
  P('PM-03','MCC-001','ตรวจเช็คแรงดันลมและ Air filter',14,-16,'Sarawut'),
  P('PM-04','ODA-001','ตรวจสอบ Backlash แกน X/Y/Z',90,-85,'Sarawut'),
  P('PM-05','TGM-001','เปลี่ยนน้ำมันไฮดรอลิกและไส้กรอง',180,-60,'Nanthapong'),
  P('PM-06','TGM-001','ทำความสะอาด Chuck / Guide bush ตรวจแรงจับ',7,-3,'Voravit'),
  P('PM-07','HAM-001','ตรวจอุณหภูมิและการสั่นของ Spindle',30,-40,'Nanthapong'),
  P('PM-08','CGO-011','Dressing และ Balance หินเจียร',14,-10,'Voravit'),
  P('PM-09','RGM-001','ตรวจระบบหล่อลื่นแกน',30,-12,'Voravit'),
  P('PM-10','WCM-001','เปลี่ยนไส้กรองน้ำและเรซิน',60,-3,'Voravit'),
  P('PM-11','APR-001','สอบเทียบ Load cell แรงกด',180,-170,'Sutthinan'),
  P('PM-12','ACF-001','ตรวจความตึงสายพานและลูกกลิ้ง',7,-7,'Sutthinan'),
  P('PM-13','ACS-001','สอบเทียบเครื่อง CMM (Calibration)',365,-350,'Sutthinan'),
  P('PM-14','PSI-001','ตรวจหัววัดด้วยชิ้นงานมาตรฐาน',30,-20,'Sutthinan')
 ];
 const parts=[
  {code:'SP-001',name:'ลูกปืน Spindle 7014 (P4)',for:['TGM-001','HAM-001'],stock:1,min:2,unit:'ชิ้น',loc:'ตู้ A-01',price:8500},
  {code:'SP-002',name:'ไส้กรองน้ำมันไฮดรอลิก',for:['TGM-001','HAM-001'],stock:6,min:4,unit:'ชิ้น',loc:'ตู้ A-02',price:950},
  {code:'SP-003',name:'Rotary Encoder 600 P/R',for:['ACF-001'],stock:0,min:1,unit:'ชิ้น',loc:'ตู้ C-01',price:3200},
  {code:'SP-004',name:'สายพาน Timing 5M-450',for:['ACF-001'],stock:3,min:2,unit:'เส้น',loc:'ตู้ C-01',price:780},
  {code:'SP-005',name:'น้ำมันหล่อลื่นสไลด์ ISO VG68',for:['ATL-001','MCC-001','ODA-001'],stock:4,min:4,unit:'แกลลอน',loc:'ห้องเก็บน้ำมัน',price:1450},
  {code:'SP-006',name:'Air filter element',for:['ATL-001','MCC-001','ODA-001'],stock:5,min:3,unit:'ชิ้น',loc:'ตู้ A-03',price:420},
  {code:'SP-007',name:'ลวดทองเหลือง 0.25 mm',for:['WCM-001'],stock:2,min:3,unit:'ม้วน',loc:'ตู้ B-02',price:2600},
  {code:'SP-008',name:'ชุดไส้กรองน้ำ + เรซิน EDM',for:['WCM-001'],stock:2,min:1,unit:'ชุด',loc:'ตู้ B-02',price:5400},
  {code:'SP-009',name:'หินเจียร WA60K',for:['CGO-011'],stock:3,min:2,unit:'ก้อน',loc:'ตู้ B-01',price:1900},
  {code:'SP-010',name:'Proximity sensor M12',for:['APR-001','ACF-001'],stock:8,min:4,unit:'ชิ้น',loc:'ตู้ C-02',price:650},
  {code:'SP-011',name:'Stylus หัววัด CMM Ø2 mm',for:['ACS-001'],stock:2,min:2,unit:'ชิ้น',loc:'ห้อง QC',price:3800}
 ];
 const SIM=simMaint(assets,plans);cms.push(...SIM.cms);
 cms.forEach(x=>{if(!x.iurg)x.iurg=({4:'S',3:'Q',2:'E',1:'O'})[x.urg]||'O';});
 SIM.cms.forEach(x=>{if(x.status!=='รอรับงาน')x.tAssess={lvl:x.urg,impact:x.mcat==='01 Breakdown'?IMPACT[0]:x.mcat==='02 Abnormality'?IMPACT[1]:IMPACT[2],est:null,by:(x.tech||'').split(',')[0],at:x.start||x.repAt};});
 cms.forEach(cmInit);
 { let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
  const OT={'01 Breakdown':[['ระบบลม (Pneumatic)','ข้อต่อท่อลมแตกร้าว'],['ไฟฟ้า / ตู้คอนโทรล','ขั้วสายไฟหลวมในตู้คอนโทรล'],['เซนเซอร์ / สวิตช์','Proximity sensor หลวม'],['ไฟฟ้า / ตู้คอนโทรล','รีเลย์หน้าสัมผัสไหม้'],['กลไก / ชิ้นส่วนเคลื่อนที่','ลูกปืนแกนหมุนสึก'],['มอเตอร์ / ระบบขับเคลื่อน','Coupling มอเตอร์หลวม'],['โปรแกรม / พารามิเตอร์','ค่าพารามิเตอร์เพี้ยนหลังไฟดับ']],'02 Abnormality':[['โครงสร้าง / ฝาครอบ','ฝาครอบยึดหลวม'],['มอเตอร์ / ระบบขับเคลื่อน','สกรูยึดมอเตอร์หลวม'],['ระบบลม (Pneumatic)','ซีลกระบอกลมเสื่อม'],['ระบบน้ำ / หล่อเย็น','ข้อต่อท่อน้ำหล่อเย็นซึม']]};
  const AM=Object.fromEntries(assets.map(a=>[a.id,a]));
  cms.forEach(c=>{if(c.pmLink!==undefined||!pmRelCat(c)||c.cancelled||!(c.mdone||{}).M2)return;const its=pmItemsOfA(AM[c.m]),tech=its.filter(i=>i.tech);
   if(its.length&&rnd()<.72){const pool=c.mcat==='01 Breakdown'&&tech.length&&rnd()<.7?tech:its,it=pool[Math.floor(Math.pow(rnd(),2)*pool.length)];c.pmLink={items:[{id:it.id,res:rnd()<.55?'A':'B'}],other:'',sys:'',gap:''};}
   else{const o=OT[c.mcat][Math.floor(rnd()*OT[c.mcat].length)];c.pmLink={items:[],other:o[1],sys:o[0],gap:rnd()<.6?'C':'D'};}});}
 { const cnt={};cms.slice().sort((a,b)=>(a.repAt||a.created+'T08:00').localeCompare(b.repAt||b.created+'T08:00')).forEach(c=>{const pre=cmPre(c.m,c.user.dept,assets),k=pre+'-M'+c.created.slice(2,4);cnt[k]=(cnt[k]||0)+1;c.id=k+'-'+pad3(cnt[k]);}); }
 return {pmLog:SIM.pmLog,audit5s:['2026-05','2026-06','2026-09'],assets,jobs,cms,plans,parts,seq:{PT:0,CM:c,PM:14},role:'pt'};
}
function pad3(n){return String(n).padStart(3,'0');}

/* ---------- state: Firebase (Firestore), shared by everyone ---------- */
let S=seed();
try{S.role=localStorage.getItem('pt-role')||'pt';}catch(e){}
function normalize(){
if(!['maint','prod'].includes(S.role))S.role='pt';
(S.cms||[]).forEach(cmInit);
if(!S.audit5s)S.audit5s=['2026-05','2026-06','2026-09'];
S.jobs.forEach(j=>{if(!j.iurg)j.iurg=({4:'S',3:'Q',2:'E',1:'O'})[j.urg]||'O';if(!j.cat)j.cat='01 Job Request';if(j.hold===undefined)j.hold='';if(j.designer===undefined){j.designer='';j.toolman='';}if(j.cost===undefined){j.cost=0;j.costNote='';}if(!j.qfiles)j.qfiles=[];if(j.qnote===undefined)j.qnote='';if(!j.by)j.by=[];});
S.jobs.forEach(j=>{if(!j.times){const r=ROUTES[j.route].s;j.times=[];for(let i=0;i<j.step;i++){const e=j.log.find(l=>l.t.startsWith(`เสร็จ (${r[i]})`));let t=e?e.d:j.created;if(t.length===10)t+='T09:00';j.times[i]=t;}}});
}
normalize();
const hashN=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const WS=FB.Store('ws',{maps:{jobs:{id:o=>o.id,chunk:id=>'c'+hashN(id)%8},cms:{id:o=>o.id,chunk:id=>'c'+hashN(id)%8},
  assets:{id:o=>o.id,chunk:id=>'c'+hashN(id)%4},plans:{id:o=>o.id,chunk:()=>'c0'},parts:{id:o=>o.code,chunk:()=>'c0'}},blobs:['pmLog','audit5s','seq']});
let ME=null,MEU=null,wsReady=false,wsUnsub=null,gateBusy=false;
function save(){try{localStorage.setItem('pt-role',S.role);}catch(e){}if(wsReady)WS.save(S).catch(e=>toast(FB.msg(e)));}
const UI={persp:'user',my:{dept:'04 Motor Production',name:'',tab:'pt',st:'act'},edit:null,skip:null,view:'home',mine:false,modal:null,prefill:null,
  F:{q:'',sel:{}},slHide:false,A:{q:'',z:'',st:''},cal:{y:TODAY.getFullYear(),m:TODAY.getMonth()}};

/* ---------- derived ---------- */
const asset=id=>S.assets.find(a=>a.id===id);
const route=j=>ROUTES[j.route].s;
const isDone=j=>j.step>=route(j).length;
function syncStep(j){const r=route(j);let i=0;while(i<r.length&&j.times[i])i++;j.step=i;}
const prevDone=(j,i)=>{let t='';for(let k=0;k<i;k++)if(j.times[k]&&j.times[k]>t)t=j.times[k];return t||jobStart(j);};
const skipped=j=>route(j).filter((_,i)=>i>j.step&&j.times[i]).length;
const cur=j=>isDone(j)?null:route(j)[j.step];
const nDone=j=>route(j).filter((_,i)=>j.times[i]).length;
const pct=j=>{if(isDone(j)||j.hold==='cancel')return 100;const c=cur(j);return c?(+c)*10:0;}; // ตาม Achievement ในไฟล์ Excel (รหัส Sub Status × 10%)
const daysLeft=j=>j.due?diff(j.due,TODAY_S):null;
function flag(j){
 if(j.hold==='cancel')return{t:'Cancelled',c:''};
 if(j.hold==='pending'&&!isDone(j))return{t:'Pending',c:'warn'};
 if(isDone(j))return{t:'เสร็จสิ้น',c:'ok'};
 const dl=daysLeft(j);
 if(dl===null)return{t:'ไม่มีกำหนดเสร็จ',c:''};
 if(dl<0)return{t:`เกินกำหนด ${-dl} วัน`,c:'bad'};
 if(dl<=3&&pct(j)<70)return{t:'เสี่ยงล่าช้า',c:'warn'};
 return{t:'ตามแผน',c:'info'};
}
const prio=(a,b)=>((isDone(a)||a.hold==='cancel')-(isDone(b)||b.hold==='cancel'))||((a.hold==='pending')-(b.hold==='pending'))||(b.urg-a.urg)||((a.due||'9999')<(b.due||'9999')?-1:(a.due||'9999')>(b.due||'9999')?1:0);
const mName=x=>x.m&&asset(x.m)?`${x.m} ${asset(x.m).name}`:(x.mname||'–');
const mModel=x=>x.m&&asset(x.m)?(asset(x.m).code||asset(x.m).id):(x.model||'–');
const nextDue=p=>addDays(p.last,p.freq);
function pmState(p){const dl=diff(nextDue(p),TODAY_S);
 if(dl<0)return{t:`เกินกำหนด ${-dl} วัน`,c:'bad',dl};
 if(dl===0)return{t:'ครบกำหนดวันนี้',c:'warn',dl};
 if(dl<=7)return{t:`อีก ${dl} วัน`,c:'info',dl};
 return{t:'ปกติ',c:'ok',dl};}
/* ---------- ความสัมพันธ์ระหว่างงานซ่อมกับหัวข้อ PM ---------- */
const PMREL={A:['ทำ PM ตามรอบแล้ว แต่ยังเสีย','#d0312d','แผน PM ไม่พอ: รอบห่างไป หรือเกณฑ์ตรวจไม่ละเอียด'],B:['อยู่ในหัวข้อ PM แต่ไม่ได้ทำ / เลยรอบ / ทำไม่ครบ','#e46c1f','ปัญหาการปฏิบัติ: ทำให้ตรงรอบ ไม่ต้องปรับแผน'],C:['ไม่อยู่ใน PM แต่ป้องกันได้ (ควรเพิ่มหัวข้อ)','#7a4fa3','ช่องว่างของแผน: ควรเพิ่มหัวข้อ PM ใหม่'],D:['ป้องกันด้วย PM ไม่ได้','#8a9499','เช่น ใช้งานผิดวิธี ไฟตก เสียแบบสุ่ม']};
function pmRelCat(c){return ['01 Breakdown','02 Abnormality'].includes(c.mcat);}
const PMSYS=['ไฟฟ้า / ตู้คอนโทรล','เซนเซอร์ / สวิตช์','มอเตอร์ / ระบบขับเคลื่อน','ระบบลม (Pneumatic)','ระบบไฮดรอลิก','ระบบหล่อลื่น','ระบบน้ำ / หล่อเย็น','กลไก / ชิ้นส่วนเคลื่อนที่','โครงสร้าง / ฝาครอบ','โปรแกรม / พารามิเตอร์','อื่น ๆ'];
function wiKey(w){return (w||'').replace(/^WI-TPM-FR(\d)/,'WI-TPM-FR-$1');}
function pmItemsOfA(a){const P=a&&PMI[wiKey(a.wi)];if(!P)return [];return P[1].map((x,i)=>({id:wiKey(a.wi)+'#'+i,tech:!!x[0],sec:x[1],comp:x[2],t:x[3],f:x[4],o:x[5]}));}
function pmItemsOf(m){return pmItemsOfA(asset(m));}
function pmItem(id){const [w,i]=(id||'').split('#'),P=PMI[w],x=P&&P[1][+i];return x?{id,wi:w,mt:P[0],tech:!!x[0],sec:x[1],comp:x[2],t:x[3],f:x[4],o:x[5]}:null;}
function frqTxt(f){return ({1:'ทุกวัน',2:'ทุก 2 วัน',3:'ทุก 3 วัน',7:'ทุกสัปดาห์',14:'ทุก 2 สัปดาห์',30:'ทุกเดือน',60:'ทุก 2 เดือน',90:'ทุก 3 เดือน',180:'ทุก 6 เดือน',360:'ทุกปี',365:'ทุกปี',720:'ทุก 2 ปี'})[f]||`ทุก ${f} วัน`;}
function pmClasses(c){const L=c.pmLink;if(!L)return [];return [...(L.items||[]).map(x=>x.res),...(L.other?[L.gap||'C']:[])];}
function pmLinkTxt(c){const L=c.pmLink;if(!L)return '';return [...(L.items||[]).map(x=>{const it=pmItem(x.id);return `${it?it.comp+' – '+it.t:x.id} (${x.res==='A'?'ทำตามรอบแล้ว':'เลยรอบ/ไม่ได้ทำ'})`;}),...(L.other?[`นอก PM [${L.sys||'–'}]: ${L.other} (${L.gap==='D'?'ป้องกันไม่ได้':'ควรเพิ่มหัวข้อ'})`]:[])].join(', ');}
function pmBox(c,ro,step){const a=asset(c.m),its=pmItemsOf(c.m),L=c.pmLink||{items:[],other:'',sys:'',gap:''},sel=id=>(L.items||[]).find(x=>x.id===id);
 const row=it=>{const x=sel(it.id);return `<div class="pmrow" data-q="${esc((it.comp+' '+it.t+' '+it.o+' '+it.sec).toLowerCase())}"><label class="pmchk" title="เกณฑ์ TPM: ${esc(it.o)}"><input type="checkbox" name="cm-pm" value="${it.id}" ${x?'checked':''} onchange="this.closest('.pmrow').querySelector('.pmres').hidden=!this.checked"${ro}><span><b>${esc(it.comp)}</b> – ${esc(it.t)} <small class="m">· ${frqTxt(it.f)}</small></span></label>
  <label class="pmres" ${x?'':'hidden'}><select data-pm="${it.id}"${ro}><option value="">– ผลการทำ PM หัวข้อนี้ก่อนเสีย –</option>${opt([['A','ทำตามรอบแล้ว แต่ยังเสีย'],['B','ไม่ได้ทำ / เลยรอบ / ทำไม่ครบ']],x?x.res:'')}</select></label></div>`;};
 const grp=(t,l,open)=>l.length?`<details class="pmgrp" ${open?'open':''}><summary>${t} <span class="m">(${l.length} หัวข้อ)</span></summary>${l.map(row).join('')}</details>`:'';
 const tech=its.filter(i=>i.tech),op=its.filter(i=>!i.tech),anySel=L.items&&L.items.length;
 return `<div class="f wide req" id="cm-pmbox" style="font-size:13.5px;font-weight:600;color:var(--muted)" ${pmRelCat(c)?'':'hidden'}>${step==='M5'?'ยืนยันอาการที่พบ เทียบกับหัวข้อ PM (เลือกไว้ตอน M2 แก้ไขได้ถ้าสาเหตุจริงต่างไป)':'อาการที่พบ เทียบกับหัวข้อ PM ของเครื่องนี้ (เลือกได้หลายข้อ)'}
  <div class="pmlist">${its.length?`<div class="m" style="font-weight:400">Check sheet ${esc(wiKey(a.wi))} · ${esc(PMI[wiKey(a.wi)][0])} <input class="pmq" placeholder="ค้นหาหัวข้อ เช่น belt, ลม, น้ำมัน" oninput="pmFilter(this)"${ro}></div>${grp('หัวข้อ PM ของช่าง (Technician)',tech,true)}${grp('หัวข้อ TPM ของ Operator (ตรวจประจำวัน/สัปดาห์)',op,!!(anySel&&op.some(i=>sel(i.id))))}`
   :`<p class="m" style="margin:0;font-weight:400">เครื่องนี้ยังไม่มี Check sheet PM ในระบบ${a&&a.wi?` (${esc(a.wi)})`:''} ให้ระบุในช่อง "ไม่อยู่ในหัวข้อ PM"</p>`}
  <div class="pmrow pmx"><label class="pmchk"><input type="checkbox" id="cm-pmx" ${L.other?'checked':''} onchange="document.getElementById('cm-pmo-w').hidden=!this.checked"${ro}><span><b>ไม่อยู่ในหัวข้อ PM</b> <small class="m">ระบุระบบที่เสียและจุดที่พบ</small></span></label>
   <div id="cm-pmo-w" class="pmres" ${L.other?'':'hidden'}><div class="row" style="gap:8px;flex-wrap:wrap"><select id="cm-pms"${ro}><option value="">– ระบบ / ชิ้นส่วน –</option>${opt(PMSYS.map(x=>[x,x]),L.sys||'')}</select><input id="cm-pmo" value="${esc(L.other||'')}" placeholder="จุดที่พบ เช่น ข้อต่อท่อลมแตกร้าว" style="flex:1;min-width:200px"${ro}></div>
   <div class="row" style="gap:14px;font-weight:400"><label><input type="radio" name="cm-pmg" value="C" ${L.gap!=='D'?'checked':''}${ro}> ป้องกันได้ ควรเพิ่มเป็นหัวข้อ PM</label><label><input type="radio" name="cm-pmg" value="D" ${L.gap==='D'?'checked':''}${ro}> ป้องกันด้วย PM ไม่ได้</label></div></div></div></div></div>`;}
function pmFilter(el){const q=el.value.trim().toLowerCase(),box=document.getElementById('cm-pmbox');box.querySelectorAll('.pmgrp .pmrow').forEach(r=>{r.hidden=!!q&&!r.dataset.q.includes(q)&&!r.querySelector('input:checked');});if(q)box.querySelectorAll('.pmgrp').forEach(g=>g.open=true);}
/* ---------- small renderers ---------- */
const chip=(t,c)=>`<span class="chip ${c||''}">${t}</span>`;
const uChip=u=>chip(URG[u][0],URG[u][1]);
const tb=(n,sup)=>`<span class="tb t${n}${sup?' sup':''}" title="${TEAMS[n]}${sup?' (สนับสนุน)':''}">${n}</span>`;
function stepOf(j,code){return STEPS[code];}
const money=v=>(+v||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const teamB=s=>s.flex?`<span class="tb flex" title="ทุกคนในแผนก PT ทำได้ ไม่จำกัดทีม">PT</span>`:s.m.map(n=>tb(n)).join('')+s.s.map(n=>tb(n,1)).join('');
const kpiIco=c=>/ok/.test(c)?'done':/bad/.test(c)?'alert':/warn|t2/.test(c)?'clock':'pie';
const kpi=(l,v,c)=>`<div class="kpi" style="--c:${c}"><span class="kic">${ico(kpiIco(c))}</span><div class="v">${v}</div><div class="l">${l}</div></div>`;
const opt=(pairs,sel)=>pairs.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(t)}</option>`).join('');
const mstChip=st=>chip(MST[st][0],MST[st][1]);
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2600);}

/* ---------- navigation ---------- */
const NAV={
 pt:[['pt-dash','overview','ภาพรวมงาน'],['pt-list','list','รายการงานทั้งหมด'],['pt-mgmt','mgmt','การบริหารงาน'],['pt-new','plus','สร้างงานภายในแผนก']],
 mt:[['mt-dash','overview','ภาพรวมซ่อมบำรุง'],['mt-list','list','รายการงานทั้งหมด'],['mt-ana','pie','วิเคราะห์งานซ่อมบำรุง'],['asset','asset','Asset Management'],['map','map','Machine Mapping'],['schedule','cal','Maintenance Schedule'],['plan','plan','Maintenance Plan'],['cm','wrench','Corrective Maintenance'],['mt-new','plus','สร้างงานซ่อมบำรุงภายใน']],
 prod:[['svc','one','เลือกบริการ / แจ้งงาน'],['my','track','ติดตามงานของฉัน'],['approve','baht','User พิจารณาราคา (งานซ่อม)']],
 all:[['request','pencil','แจ้งงานออกแบบและผลิต / แจ้งซ่อม']]
};
function renderNav(){
 const groups=S.role==='maint'?[['ผู้รับงาน · ทีม Machine',NAV.mt]]:S.role==='prod'?[['ผู้ใช้งาน · ฝ่ายผลิต',NAV.prod]]:[['ผู้รับงาน · ทีม Design',NAV.pt]];
 if(S.role!=='prod')groups.push(['ส่งคำขอ (แทนผู้แจ้ง)',NAV.all]);
 // phones: the menu is one dropdown instead of a strip that scrolls sideways
 const sel=`<label class="navsel"><span class="sr-only">เมนู</span><select aria-label="เมนู" onchange="go(this.value)">${groups.map(([g,items])=>`<optgroup label="${g}">${items.map(([v,,t])=>`<option value="${v}" ${UI.view===v?'selected':''}>${t}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
 document.getElementById('nav').innerHTML=sel+groups.map(([g,items])=>`<div class="grp">${g}</div>`+items.map(([v,ic,t])=>`<a class="${UI.view===v?'on':''}" onclick="go('${v}')" tabindex="0" onkeydown="if(event.key==='Enter')go('${v}')"><span class="ic">${ico(ic)}</span>${t}</a>`).join('')).join('')+`<div class="navhelp"><div class="grp" style="padding-top:6px">วิธีใช้งานระบบ</div><a onclick="openFlow('pt')" tabindex="0" onkeydown="if(event.key==='Enter')openFlow('pt')"><span class="ic">${ico('help')}</span>Flow แจ้งงานออกแบบและผลิต</a><a onclick="openFlow('cm')" tabindex="0" onkeydown="if(event.key==='Enter')openFlow('cm')"><span class="ic">${ico('help')}</span>Flow แจ้งซ่อมเครื่องจักร</a></div>`;
}
function uSteps(n){const T=['เลือกบริการ','กรอกแบบฟอร์มแจ้งงาน','ติดตามงานของฉัน'];
 return `<ol class="usteps">${T.map((t,k)=>`<li class="${k+1<n?'d':k+1===n?'c':''}"><span>${k+1<n?'✓':k+1}</span><em>${t}</em></li>`).join('')}</ol>`;}
function pickSvc(t){S.role='prod';save();UI.persp='user';UI.prefill={target:t};go('request');}
function goHome(){UI.persp=S.role==='prod'?'user':'recv';go('home');}
function vHome(){
 const oc=S.cms.filter(c=>c.status!=='ปิดงาน').length, dn=S.assets.filter(a=>a.st==='down').length, oj=S.jobs.filter(isActive).length, ps=UI.persp||'user';
 const tile=(cls,on,ic,t1,t2,desc,stats)=>`<button class="ctile ${cls}" onclick="${on}"><span class="cic">${ico(ic)}</span><span class="ct1">${t1}</span><span class="ct2">${t2}</span><span class="cdesc">${desc}</span><span class="cstat">${stats}</span></button>`;
 const seg=`<div class="pseg" role="tablist"><button role="tab" class="${ps==='user'?'on':''}" onclick="UI.persp='user';render()"><b>มุมที่ 1 · ผู้ใช้งาน</b><small>ฝ่ายผลิต แจ้งงานและติดตามงาน</small></button><button role="tab" class="${ps==='recv'?'on':''}" onclick="UI.persp='recv';render()"><b>มุมที่ 2 · ผู้รับงาน</b><small>ทีม Machine และทีม Design</small></button></div>`;
 const body=ps==='user'?`${uSteps(1)}<p class="sub" style="margin:0;text-align:center">ต้องการใช้บริการด้านไหน เลือกแล้วระบบจะพาไปหน้าแจ้งงานของทีมนั้น</p>
 <div class="cgrid">${tile('cm',"pickSvc('cm')",'cog','Machine','แจ้งซ่อมเครื่องจักร','เครื่องเสีย หยุดทำงาน ทำงานผิดปกติ หรือต้องการดัดแปลงเครื่องจักร','ส่งถึงทีมซ่อมบำรุง (Maintenance) →')}
 ${tile('dd',"pickSvc('pt')",'pencil','Design','แจ้งงานออกแบบและผลิต','ออกแบบ จัดทำ ดัดแปลง ซ่อมแซมชิ้นส่วน Jig/Tooling ปรับปรุง และจัดผังพื้นที่','ส่งถึงทีมออกแบบและผลิต →')}</div>
 <div class="clinks"><span>แจ้งงานไปแล้ว:</span><button class="btn pri" onclick="S.role='prod';save();go('my')">${ico('track')}ติดตามงานของฉัน</button><button class="btn" onclick="S.role='prod';save();go('approve')">${ico('baht')}User พิจารณาราคา</button><button class="btn" onclick="openFlow('cm')">${ico('help')}Flow แจ้งซ่อม</button><button class="btn" onclick="openFlow('pt')">${ico('help')}Flow แจ้งงานออกแบบ</button></div>`
 :`<p class="sub" style="margin:0;text-align:center">เลือกทีมของคุณ เพื่อเข้าสู่หน้าจัดการงานที่ได้รับ</p>
 <div class="cgrid">${tile('cm',"setRole('maint')",'cog','Machine','ทีมซ่อมบำรุง','Asset, Machine Mapping, แผน PM, งานแจ้งซ่อม และวิเคราะห์งานซ่อมบำรุง',`แจ้งซ่อมค้าง <b>${oc}</b> งาน · เครื่องหยุด <b>${dn}</b> เครื่อง`)}
 ${tile('dd',"setRole('pt')",'pencil','Design Development','ทีมออกแบบและผลิต','ติดตามงานออกแบบและผลิต ภาพรวม การบริหารงาน และสร้างงานภายในแผนก',`งานที่กำลังดำเนินการ <b>${oj}</b> งาน`)}</div>`;
 return `<div class="cover"><div class="chead"><img class="gmark" src="../shared/favicon.svg" alt=""><div><h1>Production Technology Job Request</h1><p class="sub" style="margin:0">ระบบแจ้งงานและติดตามงาน</p></div></div>${seg}${body}</div>`;}
function setRole(r){S.role=r;save();if(r==='prod')UI.persp='user';UI.view=r==='maint'?'mt-dash':r==='prod'?'home':'pt-dash';render();}
function go(v){if(v==='svc'){UI.persp='user';v='home';}UI.view=v;if(v!=='request'&&v!=='quick')UI.prefill=null;render();try{window.scrollTo(0,0);}catch(e){}}
function render(){
 document.getElementById('role').value=(UI.view==='home'&&UI.persp==='user')?'prod':S.role;
 document.body.classList.toggle('home',UI.view==='home');
 renderNav();
 const V={my:vMy,home:vHome,'mt-list':vMtList,'mt-ana':vMtAna,approve:vApprove,'mt-new':vMtNew,'pt-new':vInternal,'pt-mgmt':vMgmt,'pt-dash':vPtDash,'pt-list':vPtList,'mt-dash':vMtDash,asset:vAsset,map:vMap,schedule:vSchedule,plan:vPlan,cm:vCM,request:vRequest,quick:vQuick};
 document.getElementById('main').innerHTML=(V[UI.view]||vPtDash)();
 if(UI.view==='pt-list')fillJobs();
 if(UI.view==='asset')fillAssets();
 if(UI.view==='mt-list')fillMt();
 if(UI.view==='request')initForm();
 if(UI.view==='quick')updDur();
 if(UI.modal)renderModal();
}
function resetData(){if(!(MEU&&MEU.roles.includes('admin')))return toast('รีเซ็ตข้อมูลได้เฉพาะผู้ดูแลระบบ');if(!confirm('ล้างข้อมูลที่ทุกคนแก้ไขทั้งหมด และกลับไปใช้ข้อมูลตัวอย่าง?'))return;const r=S.role;S=seed();S.role=r;normalize();save();closeModal();render();toast('รีเซ็ตข้อมูลตัวอย่างแล้ว');}

/* ================= PT : SLICERS (ตามรูปแบบ Excel ที่ใช้อยู่) ================= */
const MON_EN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const doneAt=j=>isDone(j)?j.times.filter(Boolean).sort().at(-1)||'':'';
const mLabel=k=>{const [y,m]=k.split('-').map(Number);return TH_M[m-1]+' '+(y+543);};
const subJob=j=>j.sj||(['DI','II'].includes(j.route)?'01 In-house':['DE','EE'].includes(j.route)?'02 Outsource':'All');
const closeAt=j=>isDone(j)?doneAt(j):j.hold==='cancel'?(j.cancelAt||''):'';
const isActive=j=>!isDone(j)&&j.hold!=='cancel';
function subStatus(j){if(j.hold==='cancel')return ['Cancelled'];if(j.hold==='pending')return ['Pending'];if(isDone(j))return ['10 Finished'];if(j.step===0&&!j.designer&&!j.toolman)return ['00 Not Started'];
 return [SUB_MAP[cur(j)]];}
function slVal(j,k){switch(k){
 case 'cat':return j.cat; case 'dept':return j.user.dept; case 'sub':return subStatus(j); case 'lvl':return String(j.urg);
 case 'subjob':return subJob(j); case 'des':return j.designer||'-'; case 'tool':return j.toolman||'-';
 case 'finM':return closeAt(j)?'M'+closeAt(j).slice(5,7):'blank'; case 'sec':return j.sec||'-'; case 'jt':return (j.jt&&j.jt.length)?j.jt:['-']; case 'sup':return j.support||'-'; case 'cost':return j.cost>0?'y':'n'; case 'iurg':return j.iurg; case 'src':return j.src5s===true?'y':j.src5s===false?'n':'u';}}
function slMatch(j,k,sel){if(!sel||!sel.length)return true;
 if(k==='reg'){const ys=sel.filter(v=>v[0]==='Y'),ms=sel.filter(v=>v[0]==='M');
  return (!ys.length||ys.includes('Y'+j.created.slice(0,4)))&&(!ms.length||ms.includes('M'+j.created.slice(5,7)));}
 return [].concat(slVal(j,k)).some(v=>sel.includes(v));}
const SLICERS=[
 {k:'reg',t:'Register',c:'#4472c4',w:2,items:()=>[...[...new Set(S.jobs.map(j=>j.created.slice(0,4)))].sort().map(y=>['Y'+y,y]),...MON_EN.map((m,i)=>['M'+pad(i+1),m])]},
 {k:'sec',t:'Section',c:'#4472c4',w:1,items:()=>SECTIONS.map(x=>[x,x])},
 {k:'cat',t:'Category',c:'#5b9bd5',w:1,items:()=>CATS.map(x=>[x,x])},
 {k:'dept',t:'Department',c:'#5f9e3c',w:1,items:()=>DEPTS.map(x=>[x,x])},
 {k:'sub',t:'Sub Status',c:'#e46c1f',w:3,items:()=>SUBS.map(x=>[x,x])},
 {k:'jt',t:'Job Type',c:'#2e8b8b',w:2,items:()=>[...Object.keys(JT).map(k=>[k,jtName(k)]),['-','- (04–06 / ไม่ระบุ)']]},
 {k:'src',t:'ที่มาของงาน',c:'#7a4fa3',w:1,items:()=>[['y','จากรอบตรวจ 5ส'],['n','งานปกติ'],['u','ไม่ระบุ (ข้อมูลเดิม)']]},
 {k:'iurg',t:'Initial Urgency',c:'#c0504d',w:1,items:()=>Object.entries(IURG).map(([k,v])=>[k,v[0]])},
 {k:'lvl',t:'Job Level',c:'#f2b705',tc:'#22303a',w:1,items:()=>[4,3,2,1].map(u=>[String(u),URG[u][0]])},
 {k:'subjob',t:'Sub Job',c:'#f2b705',tc:'#22303a',w:1,items:()=>[['-','-'],['01 In-house','01 In-house'],['02 Outsource','02 Outsource'],['All','All']]},
 {k:'des',t:'Design Team',c:'#7f8c8d',w:2,items:()=>[['-','-'],['All','All'],...DESIGNERS.map(x=>[x,x])]},
 {k:'tool',t:'Tooling Team',c:'#7f8c8d',w:2,items:()=>[['-','-'],['All','All'],...TOOLERS.map(x=>[x,x])]},
 {k:'sup',t:'Support By',c:'#7f8c8d',w:2,items:()=>[['-','-'],...DESIGNERS.map(x=>[x,x]),...TOOLERS.map(x=>[x,x])]},
 {k:'finM',t:'Finished Month',c:'#5a7394',w:3,items:()=>[...MON_EN.map((m,i)=>['M'+pad(i+1),m]),['blank','(ยังไม่เสร็จ)']]},
 {k:'cost',t:'ค่าใช้จ่าย',c:'#7a4fa3',w:1,items:()=>[['y','มีค่าใช้จ่าย'],['n','ไม่มีค่าใช้จ่าย']]}
];
function fJobs(except,withSearch){const sel=UI.F.sel,q=withSearch?UI.F.q.trim().toLowerCase():'';
 return S.jobs.filter(j=>SLICERS.every(s=>s.k===except||slMatch(j,s.k,sel[s.k]))&&(!q||[j.id,j.need,j.user.name,mName(j),j.cause,j.designer,j.toolman,j.support].join(' ').toLowerCase().includes(q)));}
function slCount(k,v,base){return base.filter(j=>k==='reg'?(v[0]==='Y'?j.created.slice(0,4)===v.slice(1):j.created.slice(5,7)===v.slice(1)):[].concat(slVal(j,k)).includes(v)).length;}
function tog(k,v){const a=UI.F.sel[k]=UI.F.sel[k]||[];const i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);render();}
function clrS(k){if(k)UI.F.sel[k]=[];else UI.F.sel={};render();}
function slicerPanel(){
 const nAct=SLICERS.filter(s=>(UI.F.sel[s.k]||[]).length).length;
 return `<div class="slbar"><div class="row between"><b>ตัวกรอง</b><div class="row">${nAct?`<span class="m">ใช้งานอยู่ ${nAct} ตัวกรอง</span><button class="btn sm" onclick="clrS()">ล้างทั้งหมด</button>`:'<span class="m">คลิกเพื่อเลือก คลิกซ้ำเพื่อยกเลิก เลือกได้หลายรายการ</span>'}<button class="btn sm" onclick="UI.slHide=!UI.slHide;render()">${UI.slHide?'แสดงตัวกรอง ▾':'ซ่อนตัวกรอง ▴'}</button></div></div>
 ${UI.slHide?'':`<div class="slicers">${SLICERS.map(s=>{const sel=UI.F.sel[s.k]||[],base=fJobs(s.k);
  return `<div class="slc w${s.w}" style="--sc:${s.c};--stc:${s.tc||'#fff'}"><div class="slh"><b>${s.t}</b><button class="slx" ${sel.length?'':'disabled'} onclick="clrS('${s.k}')" title="ล้างตัวกรอง ${s.t}" aria-label="ล้างตัวกรอง ${s.t}">✕</button></div>
  <div class="slg" style="grid-template-columns:repeat(${s.w},minmax(0,1fr))">${s.items().map(([v,l])=>{const n=slCount(s.k,v,base),on=sel.includes(v);
   return `<button class="sli ${sel.length?(on?'on':'off'):'all'}${!n&&!on?' empty':''}" onclick="tog('${s.k}','${v}')" title="${esc(l)}: ${n} งาน" aria-pressed="${on}">${esc(l)}</button>`;}).join('')}</div></div>`;}).join('')}</div>`}</div>`;
}

/* ================= PT : DASHBOARD ================= */
/* ---------- กราฟรายเดือน + สัดส่วนประเภทงาน ---------- */
const PAL=['#4472c4','#e46c1f','#5f9e3c','#c0504d','#8064a2','#2e8b8b','#f2b705','#7f8c8d','#d16ba5','#3b5b7a','#9c7a3c'];
const DIMS={cat:{t:'Category',items:()=>CATS,val:j=>[j.cat],sk:'cat'},jt:{t:'Job Type',items:()=>Object.keys(JT),val:j=>(j.jt&&j.jt.length)?j.jt:['-'],sk:'jt',lbl:k=>k==='-'?'- (04–06 / ไม่ระบุ)':jtName(k)},
 dept:{t:'Department',items:()=>DEPTS,val:j=>[j.user.dept],sk:'dept'},iurg:{t:'Initial Urgency',items:()=>Object.keys(IURG),val:j=>[j.iurg],sk:'iurg',lbl:k=>IURG[k][0]}};
function monthData(base,k){
 const end=k+'-31', reg=base.filter(j=>j.created.slice(0,7)===k);
 const closed=base.filter(j=>closeAt(j).slice(0,7)===k), canc=closed.filter(j=>j.hold==='cancel'), fin=closed.filter(isDone);
 const same=fin.filter(j=>j.created.slice(0,7)===k), old=fin.filter(j=>j.created.slice(0,7)!==k);
 const backlog=base.filter(j=>j.created<=end&&(!closeAt(j)||closeAt(j).slice(0,10)>end)).length;
 return {k,reg,closed,canc,fin,same,old,backlog};}
function monthChart(md,selK){
 const W=760,H=270,L=34,R=10,T=22,B=34,n=md.length,gw=(W-L-R)/n,bw=Math.min(26,gw*0.3);
 const mx=Math.max(5,...md.map(m=>Math.max(m.reg.length,m.closed.length,m.backlog)));const top=Math.ceil(mx/10)*10;
 const y=v=>T+(H-T-B)*(1-v/top);
 let g='';for(let v=0;v<=top;v+=top/5){g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${Math.round(v)}</text>`;}
 const pts=md.map((m,i)=>[L+gw*i+gw/2,y(m.backlog)]);
 const bars=md.map((m,i)=>{const cx=L+gw*i+gw/2,x1=cx-bw-2,x2=cx+2,on=m.k===selK;
  const seg=(x,v0,v,cls,tip)=>v?`<rect x="${x}" y="${y(v0+v)}" width="${bw}" height="${y(v0)-y(v0+v)}" class="${cls}"><title>${tip}</title></rect>`:'';
  const a=m.same.length,b=m.old.length,c=m.canc.length;
  return `<g class="mg${on?' on':''}" onclick="UI.mSel=UI.mSel==='${m.k}'?null:'${m.k}';render()" role="button" tabindex="0" onkeydown="if(event.key==='Enter'){UI.mSel=UI.mSel==='${m.k}'?null:'${m.k}';render()}">
   <rect x="${L+gw*i+2}" y="${T-14}" width="${gw-4}" height="${H-T-B+14+28}" class="hit"/>
   ${seg(x1,0,m.reg.length,'b-reg',`งานเข้า ${m.reg.length}`)}<text x="${x1+bw/2}" y="${y(m.reg.length)-4}" class="vl" text-anchor="middle">${m.reg.length||''}</text>
   ${seg(x2,0,a,'b-same',`เสร็จจากงานที่เข้าเดือนนี้ ${a}`)}${seg(x2,a,b,'b-old',`เคลียร์งานค้างจากเดือนก่อน ${b}`)}${seg(x2,a+b,c,'b-can',`Cancelled ${c}`)}
   <text x="${x2+bw/2}" y="${y(a+b+c)-4}" class="vl" text-anchor="middle">${a+b+c||''}</text>
   <text x="${cx}" y="${H-B+18}" class="ax${on?' axon':''}" text-anchor="middle">${MON_EN[+m.k.slice(5)-1]}</text></g>`;}).join('');
 const line=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" class="bl"/>`+pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="bld"><title>งานค้าง ณ สิ้นเดือน ${md[i].backlog}</title></circle>`).join('');
 return `<div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟงานเข้า งานเสร็จ และงานค้างรายเดือน">${g}${bars}${line}</svg></div>
 <div class="legend"><span><b style="background:var(--info)"></b>งานเข้า</span><span><b style="background:var(--ok)"></b>เสร็จ: งานของเดือนนั้น</span><span><b style="background:#9fd3ae"></b>เสร็จ: เคลียร์งานค้าง</span><span><b style="background:var(--idle)"></b>Cancelled</span><span><b style="background:#e46c1f;height:3px;vertical-align:3px"></b>งานค้าง ณ สิ้นเดือน</span></div>`;}
function shareBlock(title,list,dim,mk,mode){
 const D=DIMS[dim],c={};list.forEach(j=>D.val(j).forEach(v=>c[v]=(c[v]||0)+1));
 const keys=[...D.items(),...Object.keys(c).filter(k=>!D.items().includes(k))].filter(k=>c[k]);const n=list.length;
 if(!n)return `<div><h4>${title} (0)</h4><p class="empty">ไม่มีงาน</p></div>`;
 const lb=k=>D.lbl?D.lbl(k):k, col=k=>PAL[(D.items().indexOf(k)+PAL.length)%PAL.length];
 return `<div><h4>${title} (${n} งาน)</h4><div class="sbarx">${keys.map(k=>`<i style="flex:${c[k]};background:${col(k)}" title="${esc(lb(k))}: ${c[k]}"></i>`).join('')}</div>
  <ul class="shl">${keys.sort((a,b)=>c[b]-c[a]).map(k=>`<li onclick="drill('${D.sk}','${k}','${mk}','${mode}')" title="คลิกเพื่อดูรายการงาน"><b style="background:${col(k)}"></b><span>${esc(lb(k))}</span><em>${c[k]}</em><small>${Math.round(c[k]/n*100)}%</small></li>`).join('')}</ul></div>`;}
function drill(sk,v,mk,mode){UI.F.sel={};UI.F.sel[sk]=[v];if(mk.length===4){if(mode==='reg')UI.F.sel.reg=['Y'+mk];}else if(mode==='reg')UI.F.sel.reg=['Y'+mk.slice(0,4),'M'+mk.slice(5)];else UI.F.sel.finM=['M'+mk.slice(5)];go('pt-list');}
function monthPanel(m,dim){
 const lbl=m.k.length===4?'ทั้งปี '+(+m.k+543):TH_MF[+m.k.slice(5)-1]+' '+(+m.k.slice(0,4)+543);
 return `<div class="mpanel"><div class="row between"><h3 style="margin:0">สัดส่วนงาน${m.k.length===4?'':'เดือน'} ${lbl}</h3>
  <div class="seg">${Object.entries(DIMS).map(([k,d])=>`<button class="${dim===k?'on':''}" onclick="UI.mDim='${k}';render()">${d.t}</button>`).join('')}</div></div>
  <p class="note" style="margin:6px 0 10px">งานเข้า ${m.reg.length} งาน | ปิดงาน ${m.closed.length} งาน (${m.k.length===4?'ปิดในเดือนที่รับ':'งานของเดือนนี้'} ${m.same.length}, ${m.k.length===4?'ปิดหลังเดือนที่รับ':'เคลียร์งานค้าง'} ${m.old.length}, Cancelled ${m.canc.length}) | งานค้าง ณ ${m.k.length===4?'ปัจจุบัน':'สิ้นเดือน'} ${m.backlog} งาน${dim==='jt'?' | Job Type 1 งานอาจมีหลายประเภท ผลรวมจึงเกิน 100%':''}</p>
  <div class="cols2">${shareBlock('งานเข้า',m.reg,dim,m.k,'reg')}${shareBlock('งานที่ปิด (เสร็จ + Cancelled)',m.closed,dim,m.k,'fin')}</div>
  <p class="note" style="margin:8px 0 0">คลิกรายการในสัดส่วนเพื่อเปิดรายการงานที่ตรงกัน</p></div>`;}

function cohortData(base,Y){
 const ks=[];if(base.some(j=>+j.created.slice(0,4)<Y))ks.push('prev');
 const lastM=Y===TODAY.getFullYear()?TODAY.getMonth()+1:12;for(let m=1;m<=lastM;m++)ks.push(Y+'-'+pad(m));
 return ks.map(k=>{const list=base.filter(j=>k==='prev'?+j.created.slice(0,4)<Y:j.created.slice(0,7)===k);
  const fin=list.filter(isDone),can=list.filter(j=>j.hold==='cancel'),open=list.filter(j=>!isDone(j)&&j.hold!=='cancel');
  const lt=fin.map(j=>diff(doneAt(j).slice(0,10),j.created)).sort((a,b)=>a-b);
  return {k,lbl:k==='prev'?'ยกมา':MON_EN[+k.slice(5)-1],list,fin,can,open,pct:list.length?Math.round((fin.length+can.length)/list.length*100):null,med:lt.length?(lt.length%2?lt[(lt.length-1)/2]:Math.round((lt[lt.length/2-1]+lt[lt.length/2])/2)):null};});}
function tog5s(k){const a=S.audit5s=S.audit5s||[];const i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);a.sort();save();render();}
function cohortChart(cd,Y){
 const W=760,H=280,L=34,R=10,T=34,B=34,n=cd.length,gw=(W-L-R)/n,bw=Math.min(34,gw*0.55);
 const A=S.audit5s||[], curK=TODAY.getFullYear()+'-'+pad(TODAY.getMonth()+1), full=cd.filter(c=>c.k!=='prev'&&c.k!==curK);
 const nm=full.filter(c=>!A.includes(c.k)), am=full.filter(c=>A.includes(c.k)), mean=a=>a.length?a.reduce((x,c)=>x+c.list.length,0)/a.length:null;
 const avgN=mean(nm), avgA=mean(am), avgAll=mean(full);
 const top=Math.ceil(Math.max(5,...cd.map(c=>c.list.length),avgA||0)/10)*10, y=v=>T+(H-T-B)*(1-v/top);
 let g='';for(let v=0;v<=top;v+=top/5)g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${Math.round(v)}</text>`;
 const bars=cd.map((c,i)=>{const cx=L+gw*i+gw/2,x=cx-bw/2,a=c.fin.length,b=c.can.length,o=c.open.length,aud=A.includes(c.k);
  const seg=(v0,v,cls,tip)=>v?`<rect x="${x}" y="${y(v0+v)}" width="${bw}" height="${y(v0)-y(v0+v)}" class="${cls}"><title>${tip}</title></rect>`:'';
  const pc=c.pct===null?'':c.pct+'%', cls=c.pct===null?'':c.pct>=90?'pk-ok':c.pct>=70?'pk-mid':'pk-low';
  return `<g class="mg" onclick="drillReg('${c.k}',${Y})" role="button" tabindex="0" onkeydown="if(event.key==='Enter')drillReg('${c.k}',${Y})">
   <rect x="${L+gw*i+2}" y="${T-28}" width="${gw-4}" height="${H-T-B+28+30}" class="hit${aud?' aud':''}"/>
   ${seg(0,a,'b-same',`สำเร็จ ${a}`)}${seg(a,b,'b-can',`Cancelled ${b}`)}${seg(a+b,o,'b-open',`ยังไม่เสร็จ ${o}`)}
   <text x="${cx}" y="${y(c.list.length)-6}" class="pk ${cls}" text-anchor="middle">${pc}</text>
   ${aud?`<text x="${cx}" y="${y(c.list.length)-21}" class="a5" text-anchor="middle">5ส</text>`:''}
   <text x="${cx}" y="${H-B+16}" class="ax" text-anchor="middle">${c.lbl}</text><text x="${cx}" y="${H-B+29}" class="ax" text-anchor="middle">(${c.list.length})</text></g>`;}).join('');
 const hl=(v,cls,t)=>v===null?'':`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="${cls}"/><text x="${W-R-4}" y="${y(v)-6}" class="${cls}t" text-anchor="end">${t}</text>`;
 const lines=A.length&&avgA!==null?hl(avgN,'avgl',`เดือนปกติ ${avgN.toFixed(1)} งาน`)+hl(avgA,'avga',`เดือนตรวจ 5ส ${avgA.toFixed(1)} งาน`):hl(avgAll,'avgl',`เฉลี่ย ${avgAll===null?'':avgAll.toFixed(1)} งาน/เดือน`);
 // forecast
 let fc='';const isCurY=Y===TODAY.getFullYear();
 if(full.length&&isCurY){const nVal=avgN!==null?avgN:avgAll, aVal=avgA!==null?avgA:nVal, got=full.reduce((x,c)=>x+c.list.length,0);
  const rest=[];for(let m=TODAY.getMonth()+1;m<=12;m++)rest.push(Y+'-'+pad(m));
  const per=rest.map(k=>{const e=A.includes(k)?aVal:nVal,inC=k===curK?(cd.find(c=>c.k===k)||{list:[]}).list.length:0;return [k,Math.max(e,inC)];});
  const tot=Math.round(got+per.reduce((x,p)=>x+p[1],0)), lift=avgA!==null&&avgN!==null?avgA-avgN:null;
  fc=`<div class="fcast"><b>คาดการณ์ปริมาณงาน</b> จาก ${full.length} เดือนที่จบเดือนแล้ว
   ${lift!==null?`| เดือนปกติ <b>${avgN.toFixed(1)}</b> งาน/เดือน (${nm.length} เดือน) | เดือนที่มีรอบตรวจ 5ส <b>${avgA.toFixed(1)}</b> งาน/เดือน (${am.length} เดือน) | รอบตรวจ 5ส เพิ่มงานประมาณ <b>+${lift.toFixed(1)} งาน/รอบ</b>`:`| เฉลี่ย <b>${avgAll.toFixed(1)}</b> งาน/เดือน`}
   <div style="margin-top:4px">คาดการณ์เดือนที่เหลือ: ${per.map(([k,v])=>`${MON_EN[+k.slice(5)-1]}${A.includes(k)?' (5ส)':''} ≈ <b>${Math.round(v)}</b>`).join(', ')} | รวมทั้งปี ${Y+543} ≈ <b>${tot} งาน</b></div></div>`;}
 const chips=`<div class="a5bar"><span>รอบตรวจ 5ส ปี ${Y+543} (คลิกเพื่อกำหนดเดือนที่มีการตรวจ รวมถึงเดือนที่วางแผนไว้ในอนาคต):</span>${MON_EN.map((m,i)=>{const k=Y+'-'+pad(i+1);return `<button class="${A.includes(k)?'on':''}" onclick="tog5s('${k}')" aria-pressed="${A.includes(k)}">${m}</button>`;}).join('')}</div>`;
 return `<div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟงานที่เข้ามาแต่ละเดือนและเปอร์เซ็นต์ที่สำเร็จ">${g}${bars}${lines}</svg></div>
 ${chips}${fc}
 <div class="legend"><span><b style="background:var(--ok)"></b>สำเร็จ (10 Finished)</span><span><b style="background:var(--idle)"></b>Cancelled</span><span><b style="background:#f0a35e"></b>ยังไม่เสร็จ</span><span><b style="background:#d0312d;height:2px;vertical-align:4px"></b>ค่าเฉลี่ยงานเข้า${A.length?' เดือนปกติ':''}</span>${A.length?`<span><b style="background:#7a4fa3;height:2px;vertical-align:4px"></b>ค่าเฉลี่ยเดือนที่มีรอบตรวจ 5ส</span><span><b style="background:#efe6f7;border:1px solid #7a4fa3"></b>เดือนที่มีรอบตรวจ 5ส</span>`:''}<span>ตัวเลขบนแท่ง = % สำเร็จ = (Finished + Cancelled) ÷ งานเข้า</span></div>`;}
function cohortTable(cd){
 const open=UI.cohTbl!==false;
 return `<div class="row between mpanel" style="padding-bottom:0"><b>รายละเอียดรายเดือน</b><button class="btn sm" onclick="UI.cohTbl=${!open};render()" aria-expanded="${open}">${open?'ซ่อนรายละเอียด ▴':'แสดงรายละเอียด ▾'}</button></div>`+(!open?'':`<div class="tw" style="margin-top:8px"><table class="qt"><thead><tr><th>เดือนที่รับงาน</th><th class="num">งานเข้า</th><th class="num">สำเร็จ</th><th class="num">Cancelled</th><th class="num">ยังไม่เสร็จ</th><th class="num">% สำเร็จ</th><th class="num">ระยะเวลาจนเสร็จ (มัธยฐาน)</th></tr></thead><tbody>
 ${cd.map(c=>`<tr class="click" onclick="drillReg('${c.k}',${+(c.k==='prev'?TODAY.getFullYear():c.k.slice(0,4))})"><td>${c.k==='prev'?'งานยกมาจากปีก่อน':c.lbl}</td><td class="num">${c.list.length}</td><td class="num">${c.fin.length}</td><td class="num">${c.can.length}</td><td class="num">${c.open.length?`<b style="color:#c46a17">${c.open.length}</b>`:0}</td><td class="num"><b>${c.pct===null?'–':c.pct+'%'}</b></td><td class="num">${c.med===null?'–':c.med+' วัน'}</td></tr>`).join('')}
 </tbody></table><p class="note">% สำเร็จ = (งาน 10 Finished + งาน Cancelled) ÷ งานที่เข้ามาในเดือนนั้น ตรงกับ Achievement ในไฟล์ Excel ส่วนระยะเวลาจนเสร็จนับเฉพาะงาน 10 Finished คลิกแท่งหรือแถวเพื่อเปิดรายการงานของเดือนนั้น</p></div>`);}
function drillReg(k,Y){const keep={...UI.F.sel};delete keep.reg;delete keep.finM;
 keep.reg=k==='prev'?[...new Set(S.jobs.map(j=>j.created.slice(0,4)).filter(y=>+y<Y))].map(y=>'Y'+y):['Y'+k.slice(0,4),'M'+k.slice(5)];UI.F.sel=keep;go('pt-list');}
function clearChart(){UI.F.sel={};UI.mSel=null;render();}
const DIMS3={...DIMS,sj:{t:'Sub Job',items:()=>['01 In-house','02 Outsource','All','-'],val:j=>[subJob(j)],sk:'subjob'}};
function typePage(base,Y){
 const dim=UI.mDim3||'cat',D=DIMS3[dim], yrJobs=base.filter(j=>+j.created.slice(0,4)===Y);
 const lastM=Y===TODAY.getFullYear()?TODAY.getMonth()+1:12, months=[];for(let m=1;m<=lastM;m++)months.push(Y+'-'+pad(m));
 const cnt=list=>{const c={};list.forEach(j=>D.val(j).forEach(v=>c[v]=(c[v]||0)+1));return c;};
 const tot=cnt(yrJobs), keys=[...D.items(),...Object.keys(tot).filter(k=>!D.items().includes(k))].filter(k=>tot[k]);
 const lb=k=>D.lbl?D.lbl(k):k, col=k=>{const i=D.items().indexOf(k);return i<0?'#b0b7bb':PAL[i%PAL.length];};
 const sum=keys.reduce((a,k)=>a+tot[k],0)||1;
 // donut
 const R0=92,R1=56,C=110;let a0=-Math.PI/2,arcs='';
 keys.forEach(k=>{const a1=a0+2*Math.PI*tot[k]/sum,big=a1-a0>Math.PI?1:0,p=(r,a)=>[C+r*Math.cos(a),C+r*Math.sin(a)];
  const [x0,y0]=p(R0,a0),[x1,y1]=p(R0,a1),[x2,y2]=p(R1,a1),[x3,y3]=p(R1,a0);
  const d=keys.length===1?`M${C-R0},${C}a${R0},${R0} 0 1,0 ${2*R0},0a${R0},${R0} 0 1,0 ${-2*R0},0M${C-R1},${C}a${R1},${R1} 0 1,1 ${2*R1},0a${R1},${R1} 0 1,1 ${-2*R1},0`
   :`M${x0},${y0}A${R0},${R0} 0 ${big},1 ${x1},${y1}L${x2},${y2}A${R1},${R1} 0 ${big},0 ${x3},${y3}Z`;
  arcs+=`<path d="${d}" fill="${col(k)}" class="arc" onclick="drillType('${D.sk}','${k}',${Y})"><title>${esc(lb(k))}: ${tot[k]} (${Math.round(tot[k]/sum*100)}%)</title></path>`;a0=a1;});
 const donut=`<svg viewBox="0 0 220 220" class="donut" role="img" aria-label="สัดส่วน ${D.t}">${arcs}<text x="110" y="106" text-anchor="middle" class="dn1">${yrJobs.length}</text><text x="110" y="126" text-anchor="middle" class="dn2">งานเข้าปี ${Y+543}</text></svg>`;
 const legend=`<ul class="shl">${keys.slice().sort((a,b)=>tot[b]-tot[a]).map(k=>`<li onclick="drillType('${D.sk}','${k}',${Y})" title="คลิกเพื่อดูรายการงาน"><b style="background:${col(k)}"></b><span>${esc(lb(k))}</span><em>${tot[k]}</em><small>${Math.round(tot[k]/(dim==='jt'?yrJobs.length||1:sum)*100)}%</small></li>`).join('')}</ul>`;
 // 100% stacked by month
 const W=560,H=260,L=36,Rr=8,T=12,B=34,gw=(W-L-Rr)/months.length,bw=Math.min(30,gw*0.6),y=v=>T+(H-T-B)*(1-v);
 let g='';for(let v=0;v<=1.0001;v+=0.25)g+=`<line x1="${L}" x2="${W-Rr}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${Math.round(v*100)}%</text>`;
 const bars=months.map((m,i)=>{const L2=yrJobs.filter(j=>j.created.slice(0,7)===m),c=cnt(L2),s=keys.reduce((a,k)=>a+(c[k]||0),0),cx=L+gw*i+gw/2,x=cx-bw/2;let acc=0;
  const segs=s?keys.map(k=>{if(!c[k])return '';const f=c[k]/s,y1=y(acc+f),y0=y(acc);acc+=f;
   return `<rect x="${x}" y="${y1}" width="${bw}" height="${y0-y1}" fill="${col(k)}"><title>${MON_EN[i]}: ${esc(lb(k))} ${c[k]} งาน (${Math.round(f*100)}%)</title></rect>${f>=0.14&&bw>=22?`<text x="${cx}" y="${(y0+y1)/2+4}" class="sp" text-anchor="middle">${Math.round(f*100)}</text>`:''}`;}).join(''):'';
  return `<g class="mg" onclick="drillReg('${m}',${Y})">${segs}<text x="${cx}" y="${H-B+16}" class="ax" text-anchor="middle">${MON_EN[i]}</text><text x="${cx}" y="${H-B+29}" class="ax" text-anchor="middle">(${L2.length})</text></g>`;}).join('');
 return `<div class="row between" style="margin-top:8px"><span class="m">สัดส่วนของงานที่รับเข้าในปี ${Y+543} (ไม่รวมงานยกมา) คลิกที่สัดส่วนเพื่อดูรายการงาน</span>
  <div class="seg">${Object.entries(DIMS3).map(([k,d])=>`<button class="${dim===k?'on':''}" onclick="UI.mDim3='${k}';render()">${d.t}</button>`).join('')}</div></div>
  <div class="cols2 t3"><div><h4>ภาพรวมทั้งปี</h4><div class="dwrap">${donut}${legend}</div></div>
  <div><h4>สัดส่วนรายเดือน (100%)</h4><div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}" style="min-width:420px" role="img" aria-label="สัดส่วนรายเดือน">${g}${bars}</svg></div></div></div>
  ${dim==='jt'?'<p class="note">Job Type 1 งานอาจมีหลายประเภท (เช่น Design, Increase, Assy/Install) จึงนับซ้ำได้ % ในรายการคิดจากจำนวนงาน ผลรวมจึงเกิน 100%</p>':''}`;}
function drillType(sk,v,Y){UI.F.sel={[sk]:[v],reg:['Y'+Y]};go('pt-list');}
function vPtDash(){
 const all=fJobs(), act=all.filter(isActive), done=all.filter(isDone).length, canc=all.filter(j=>j.hold==='cancel').length, pend=all.filter(j=>j.hold==='pending').length;
 const over=act.filter(j=>j.due&&daysLeft(j)<0).length, noDue=act.filter(j=>!j.due).length;
 const cost=all.reduce((a,j)=>a+(j.cost||0),0), nCost=all.filter(j=>j.cost>0).length;
 // register vs finished by month (ignores the Register / Finished Month slicers)
 const ys=(UI.F.sel.reg||[]).filter(v=>v[0]==='Y').map(v=>+v.slice(1)), Y=ys.length===1?ys[0]:TODAY.getFullYear();
 const base=S.jobs.filter(j=>SLICERS.every(s=>['reg','finM'].includes(s.k)||slMatch(j,s.k,UI.F.sel[s.k])));
 const lastM=Y===TODAY.getFullYear()?TODAY.getMonth()+1:12, months=[];for(let m=1;m<=lastM;m++)months.push(Y+'-'+pad(m));
 const md=months.map(k=>monthData(base,k)); const selK=UI.mSel&&months.includes(UI.mSel)?UI.mSel:null, dim=UI.mDim||'cat';
 const selM=selK?md.find(m=>m.k===selK):(()=>{const cat=f=>md.flatMap(f);const o={k:String(Y),reg:cat(m=>m.reg),closed:cat(m=>m.closed),canc:cat(m=>m.canc),fin:cat(m=>m.fin),same:cat(m=>m.same),old:cat(m=>m.old),backlog:base.filter(j=>!closeAt(j)).length};return o;})();
 const page=UI.chPage||1, nF=Object.values(UI.F.sel).filter(v=>v&&v.length).length, dirty=nF||selK;
 const subC=SUBS.map(x=>[x,all.filter(j=>subStatus(j).includes(x)).length]), smx=Math.max(1,...subC.map(x=>x[1]));
 const ppl=[...ACT_DES.map(p=>[p,'des']),...TOOLERS.map(p=>[p,'tool'])].map(([p,k])=>[p,k,act.filter(j=>(k==='des'?j.designer:j.toolman)===p).length]), pmx=Math.max(1,...ppl.map(x=>x[2]));
 const sSel=UI.F.sel.sub||[], showClosed=sSel.some(x=>['10 Finished','Cancelled'].includes(x));
 const list=(showClosed?all:all.filter(isActive)).slice().sort(prio);
 return `<h1>ภาพรวมงานออกแบบและผลิต</h1><p class="sub">ข้อมูล ณ วันที่ ${thDate(TODAY_S)}</p>
 ${slicerPanel()}
 <div class="kpis mt">${kpi('งานตามตัวกรอง',all.length,'var(--ink)')}${kpi('กำลังดำเนินการ',act.length-pend,'var(--info)')}${kpi('Pending',pend,'var(--warn)')}${kpi('Finished',done,'var(--ok)')}${kpi('Cancelled',canc,'var(--idle)')}${kpi('เกินกำหนด',over,'var(--bad)')}${kpi('ไม่มีกำหนดเสร็จ',noDue,'var(--idle)')}${kpi(`ค่าใช้จ่ายรวม (${nCost} งาน)`,cost.toLocaleString('th-TH')+' ฿','var(--t4)')}</div>
 <div class="card mt"><div class="row between"><h3 style="margin:0">${page===1?'งานที่เข้ามาแต่ละเดือน สำเร็จไปแล้วกี่ %':page===2?'งานเข้า งานเสร็จ และงานค้าง รายเดือน':'สัดส่วนงานแต่ละประเภท'} ปี ${Y+543} (${Y})</h3>
  <div class="row"><button class="btn sm" onclick="clearChart()" ${dirty?'':'disabled'} title="ล้างตัวกรองทั้งหมดและยกเลิกเดือนที่เลือก">✕ ล้างตัวกรอง${nF?` (${nF})`:''}</button>
   <div class="seg"><button ${page===1?'class="on"':''} onclick="UI.chPage=1;render()">‹ หน้า 1</button><button ${page===2?'class="on"':''} onclick="UI.chPage=2;render()">หน้า 2</button><button ${page===3?'class="on"':''} onclick="UI.chPage=3;render()">หน้า 3 ›</button></div></div></div>
  ${nF?`<p class="note" style="margin:6px 0 0">กราฟนี้คำนวณตามตัวกรองที่ใช้อยู่ ${nF} ตัว (ยกเว้น Register และ Finished Month)</p>`:''}
  ${page===1?(()=>{const cd=cohortData(base,Y);return cohortChart(cd,Y)+cohortTable(cd);})()
   :page===3?typePage(base,Y):`<p class="m" style="margin:4px 0 0">คลิกที่เดือนเพื่อดูสัดส่วนประเภทงาน คลิกซ้ำเพื่อกลับไปดูทั้งปี</p>${monthChart(md,selK)}${monthPanel(selM,dim)}`}</div>
 <div class="cols mt">
  <div class="card"><h3>Sub Status</h3>
   ${subC.map(([x,n])=>`<div class="hbar sbar" onclick="tog('sub','${x}')" title="คลิกเพื่อกรอง"><span>${x}</span><div class="prog"><i style="width:${n/smx*100}%;background:#e46c1f"></i></div><b>${n}</b></div>`).join('')}</div>
  <div class="card"><h3>งานในมือรายบุคคล (งานที่ยังไม่ปิด)</h3>
   ${ppl.map(([p,k,n])=>`<div class="hbar sbar" onclick="tog('${k}','${p}')" title="คลิกเพื่อกรอง"><span>${tb(k==='des'?1:2)}${p}</span><div class="prog"><i style="width:${n/pmx*100}%;background:var(--t${k==='des'?1:2})"></i></div><b>${n}</b></div>`).join('')}
   <p class="note">วงกลม 1 = Design Team, 2 = Tooling Team</p></div>
 </div>
 <div class="card mt"><h3>${showClosed?'รายการงานตามตัวกรอง':'งานที่ต้องติดตาม'} (${list.length})</h3>
  <p class="note" style="margin:0 0 8px">เรียงตาม Job Level แล้วตามกำหนดเสร็จ ${showClosed?'':'(ไม่รวมงาน Finished และ Cancelled เว้นแต่เลือกใน Sub Status) '}คลิกรายการเพื่อดูขั้นตอนทั้งหมด</p>
  ${jobTable(list)}</div>`;
}
const subChip=j=>subStatus(j).map(s=>chip(s,s==='10 Finished'?'ok':s==='Cancelled'?'':s==='Pending'?'warn':'sub')).join(' ');
function jobTable(list){
 if(!list.length)return `<p class="empty">ไม่มีรายการที่ตรงกับเงื่อนไข</p>`;
 return `<div class="tw"><table><thead><tr><th>เลขที่</th><th>ความต้องการ</th><th>Sub Status / ขั้นตอน</th><th>ผู้รับผิดชอบ</th><th>ความคืบหน้า</th><th>Register / กำหนดเสร็จ</th><th>ค่าใช้จ่าย</th><th>สถานะ</th></tr></thead><tbody>${list.map(jobRow).join('')}</tbody></table></div>`;
}
function jobRow(j){
 const c=cur(j), st=c?stepOf(j,c):null, f=flag(j), p=pct(j);
 return `<tr class="click" onclick="openJob('${j.id}')"><td class="id">${j.id}<div class="m">${subJob(j)}</div></td>
 <td><div class="t clamp" title="${esc(j.need)}">${esc(j.need)}</div><div class="m">${esc(j.cat)} | ${esc(j.user.dept)} | ${esc((j.jt||[]).map(jtName).join(', ')||'-')} | ${esc(j.sec||'-')}</div><div class="m">${uChip(j.urg)} ${j.tpm?chip('TPM','tpm'):''}</div></td>
 <td>${subChip(j)}${skipped(j)?' '+chip('ข้ามขั้นตอน '+skipped(j),'info'):''}<div class="m">${c?`(${c}) ${st.n}`:thDT(doneAt(j))}</div></td>
 <td style="white-space:nowrap">${c&&j.hold!=='cancel'?teamB(st):''}<div class="m">${tb(1)}${esc(j.designer||'-')}</div><div class="m">${tb(2)}${esc(j.toolman||'-')}</div></td>
 <td><div class="pw"><div class="prog"><i style="width:${p}%"></i></div><span>${p}%</span></div></td>
 <td style="white-space:nowrap">${thDate(j.created)}<div class="m">ถึง ${thDate(j.due)}</div></td>
 <td style="white-space:nowrap">${j.cost>0?j.cost.toLocaleString('th-TH')+' ฿':'<span class="m">–</span>'}</td><td>${chip(f.t,f.c)}</td></tr>`;
}

/* ================= PT : LIST ================= */
function vPtList(){
 return `<h1>รายการงานทั้งหมด</h1><p class="sub">กรองด้วยตัวกรองด้านบน หรือค้นหาจากเลขที่ ความต้องการ ผู้แจ้ง เครื่องจักร หรือชื่อผู้รับผิดชอบ</p>
 ${slicerPanel()}
 <div class="card mt"><div class="filters" style="grid-template-columns:1fr">
  <input type="search" placeholder="ค้นหา..." value="${esc(UI.F.q)}" oninput="UI.F.q=this.value;fillJobs()" aria-label="ค้นหา">
 </div><div id="jl"></div></div>`;
}
function fillJobs(){const el=document.getElementById('jl');if(!el)return;const l=fJobs(null,true).sort(prio);
 const sum=l.reduce((a,j)=>a+(j.cost||0),0);
 el.innerHTML=`<p class="note" style="margin:0 0 8px">พบ ${l.length} งาน${sum?` ค่าใช้จ่ายรวม ${sum.toLocaleString('th-TH')} บาท`:''}</p>`+jobTable(l);}

/* ================= PT : MANAGEMENT ================= */
const lastAct=j=>((j.times||[]).filter(Boolean).sort().at(-1)||j.createdAt).slice(0,10);
const idleD=j=>diff(TODAY_S,lastAct(j));
const median=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y),n=s.length;return n%2?s[(n-1)/2]:Math.round((s[n/2-1]+s[n/2])/2);};
function mgmtData(){
 const Y=TODAY.getFullYear(),curK=Y+'-'+pad(TODAY.getMonth()+1),J=S.jobs,A=S.audit5s||[];
 const full=[];for(let m=1;m<TODAY.getMonth()+1;m++)full.push(Y+'-'+pad(m));
 const inM=k=>J.filter(j=>j.created.slice(0,7)===k).length, outM=k=>J.filter(j=>closeAt(j).slice(0,7)===k).length;
 const intake=full.map(inM), closed=full.map(outM), avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
 const nIdx=full.map((k,i)=>A.includes(k)?-1:i).filter(i=>i>=0), aIdx=full.map((k,i)=>A.includes(k)?i:-1).filter(i=>i>=0);
 const inN=avg(nIdx.map(i=>intake[i]))||avg(intake), inA=aIdx.length?avg(aIdx.map(i=>intake[i])):inN, recent=full.slice(-RECENT_N), thr=avg(closed.slice(-RECENT_N)), thrY=avg(closed);
 const open=J.filter(j=>isActive(j));
 // projection
 const dim=new Date(Y,TODAY.getMonth()+1,0).getDate(), frac=(dim-TODAY.getDate()+1)/dim; let b=open.length; const proj=[];
 for(let m=TODAY.getMonth()+1;m<=12;m++){const k=Y+'-'+pad(m),f=A.includes(k)?inA:inN,isCur=k===curK,got=isCur?inM(k):0;
  const add=isCur?Math.max(0,f-got):f, cap=isCur?thr*frac:thr; b=Math.max(0,b+add-cap); proj.push({k,fin:f,cap:thr,net:f-thr,b,aud:A.includes(k),isCur,got});}
 // people
 const ppl=[...ACT_DES.map(p=>[p,1]),...TOOLERS.map(p=>[p,2])].map(([p,t])=>{const mine=j=>(t===1?j.designer:j.toolman)===p;
  const load=open.filter(mine).length, done=J.filter(j=>isDone(j)&&mine(j)&&recent.includes(doneAt(j).slice(0,7))).length, rate=done/(recent.length||1);
  return {p,t,load,rate,months:rate?load/rate:null};});
 const allLoad=open.filter(j=>j.designer==='All'||j.toolman==='All').length, unassigned=open.filter(j=>!j.designer&&!j.toolman).length;
 // bottleneck
 const bySub=SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x)).map(x=>{const L=open.filter(j=>subStatus(j).includes(x)),d=L.map(idleD);return {x,n:L.length,med:median(d),max:d.length?Math.max(...d):null};}).filter(r=>r.n);
 const fin=J.filter(isDone), lt=g=>median(g.map(j=>diff(doneAt(j).slice(0,10),j.created)));
 const bySJ=['01 In-house','02 Outsource','All'].map(x=>{const g=fin.filter(j=>subJob(j)===x);return {x,n:g.length,med:lt(g)};}).filter(r=>r.n);
 const byD=[['มีงานออกแบบ',fin.filter(j=>hasDesign(j.jt))],['ไม่มีงานออกแบบ',fin.filter(j=>!hasDesign(j.jt))]].map(([x,g])=>({x,n:g.length,med:lt(g)}));
 // alerts
 const N=UI.stall||14, al=[];
 open.forEach(j=>{const r=[],dl=daysLeft(j),id=idleD(j);
  if(j.due&&dl<0)r.push(['เกินกำหนด '+(-dl)+' วัน','bad',3]);
  else if(j.due&&dl<=7&&pct(j)<70)r.push([`ใกล้กำหนด (${dl} วัน) แต่ความคืบหน้า ${pct(j)}%`,'warn',2]);
  if(id>=N&&j.hold!=='pending')r.push([`ไม่มีความเคลื่อนไหว ${id} วัน`,id>=N*3?'bad':'warn',id>=N*3?3:2]);
  if(!j.due)r.push(['ยังไม่มีกำหนดเสร็จ','',1]);
  if(!j.designer&&!j.toolman)r.push(['ยังไม่มีผู้รับผิดชอบ','',1]);
  if(j.hold==='pending'&&id>=N)r.push([`Pending มา ${id} วัน`,'warn',2]);
  if(r.length)al.push({j,r,sev:Math.max(...r.map(x=>x[2])),id});});
 al.sort((a,b)=>b.sev-a.sev||b.id-a.id);
 return {Y,full,recent,thrY,intake,closed,inN,inA,thr,open,proj,ppl,allLoad,unassigned,bySub,bySJ,byD,al,N,A};
}
function vMgmt(){
 const D=mgmtData(), over=D.proj.filter(p=>p.net>0), endB=D.proj.at(-1).b, mxB=Math.max(1,D.open.length,...D.proj.map(p=>p.b));
 const sect=(t,sub,body,id='')=>`<div class="card mt"${id?` id="${id}"`:''}><h3 style="margin-bottom:2px">${t}</h3><p class="note" style="margin:0 0 10px">${sub}</p>${body}</div>`;
 const rk=(UI.repM&&D.full.includes(UI.repM))?UI.repM:D.full.at(-1);
 return `<h1>การบริหารงานออกแบบและผลิต</h1><p class="sub">วิเคราะห์จากข้อมูลงานทั้งหมด ${S.jobs.length} งาน ณ วันที่ ${thDate(TODAY_S)} (ไม่ขึ้นกับตัวกรองในหน้าภาพรวม)</p>
 <div class="kpis">${kpi('งานในมือตอนนี้',D.open.length,'var(--info)')}${kpi('งานเข้าเฉลี่ย/เดือน',D.inN.toFixed(1)+(D.A.length?` <small style="font-size:13px">(5ส ${D.inA.toFixed(1)})</small>`:''),'#d0312d')}${kpi('ปิดงานได้เฉลี่ย/เดือน',D.thr.toFixed(1),'var(--ok)')}${kpi('งานค้างคาดการณ์สิ้นปี',Math.round(endB),endB>D.open.length?'var(--bad)':'var(--ok)')}${kpi('งานที่ต้องจัดการ',D.al.filter(a=>a.sev>=2).length,'var(--warn)')}</div>

 ${sect('1. ปริมาณงานเทียบกำลังการผลิตของทีม (Demand vs Capacity)',`กำลังการผลิต = จำนวนงานที่ทีมปิดได้จริงเฉลี่ยต่อเดือน ใช้ ${D.recent.length} เดือนล่าสุด (${D.recent.map(k=>MON_EN[+k.slice(5)-1]).join('–').replace(/–.*–/,'–')}) ให้สะท้อนทีมชุดปัจจุบัน (เฉลี่ยทั้งปี ${D.thrY.toFixed(1)}) ความต้องการ = งานเข้าที่คาดการณ์ แยกเดือนปกติ / เดือนที่มีรอบตรวจ 5ส`,
 `<div class="tw"><table class="qt"><thead><tr><th>เดือน</th><th class="num">งานเข้าคาดการณ์</th><th class="num">กำลังปิดงาน</th><th class="num">ส่วนต่าง</th><th style="width:35%">งานค้างคาดการณ์ ณ สิ้นเดือน</th><th></th></tr></thead><tbody>
  <tr><td>ตอนนี้</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td><div class="pw"><div class="prog"><i style="width:${D.open.length/mxB*100}%;background:var(--info)"></i></div><span>${D.open.length}</span></div></td><td></td></tr>
  ${D.proj.map(p=>`<tr><td>${TH_MF[+p.k.slice(5)-1]}${p.aud?' '+chip('5ส','tpm'):''}${p.isCur?` <span class="m">(เข้าแล้ว ${p.got})</span>`:''}</td><td class="num">${p.fin.toFixed(1)}</td><td class="num">${p.cap.toFixed(1)}</td><td class="num"><b style="color:${p.net>0?'var(--bad)':'var(--ok)'}">${p.net>0?'+':''}${p.net.toFixed(1)}</b></td>
   <td><div class="pw"><div class="prog"><i style="width:${p.b/mxB*100}%;background:${p.b>D.open.length?'var(--bad)':'var(--ok)'}"></i></div><span>${Math.round(p.b)}</span></div></td><td>${p.net>0?chip('เกินกำลัง','bad'):chip('รับไหว','ok')}</td></tr>`).join('')}
 </tbody></table></div>
 <div class="fcast">${over.length?`<b>${over.length} เดือน</b>ที่งานเข้ามากกว่ากำลังปิดงาน (${over.map(p=>MON_EN[+p.k.slice(5)-1]).join(', ')}) งานค้างจะเพิ่มจาก ${D.open.length} เป็นประมาณ <b>${Math.round(endB)}</b> งาน ณ สิ้นปี`:`กำลังปิดงานเพียงพอ งานค้างจะลดลงจาก ${D.open.length} เหลือประมาณ <b>${Math.round(endB)}</b> งาน ณ สิ้นปี`}
  ${D.A.length?` | เดือนที่มีรอบตรวจ 5ส งานเข้าสูงกว่ากำลังปิดงาน <b>${(D.inA-D.thr).toFixed(1)}</b> งาน`:''}</div>
 <h4 style="margin:16px 0 6px">ภาระงานรายบุคคล</h4>
 <div class="tw"><table class="qt"><thead><tr><th>ชื่อ</th><th class="num">งานในมือ</th><th class="num">ปิดงานได้เฉลี่ย/เดือน (${D.recent.length} เดือนล่าสุด)</th><th class="num">เวลาที่ต้องใช้เคลียร์งานในมือ</th><th></th></tr></thead><tbody>
 ${D.ppl.map(r=>`<tr class="click" onclick="UI.F.sel={${r.t===1?'des':'tool'}:['${r.p}'],sub:SUBS.filter(x=>!['10 Finished','Cancelled'].includes(x))};go('pt-list')"><td>${tb(r.t)}${r.p}</td><td class="num">${r.load}</td><td class="num">${r.rate.toFixed(1)}</td><td class="num">${r.months===null?'–':r.months.toFixed(1)+' เดือน'}</td><td>${r.months===null?'':r.months>=2?chip('ภาระสูง','bad'):r.months>=1?chip('ค่อนข้างแน่น','warn'):chip('ปกติ','ok')}</td></tr>`).join('')}
 </tbody></table></div><p class="note">ทีมปัจจุบัน ${ACT_DES.length+TOOLERS.length} คน (ไม่แสดงผู้ที่ลาออกแล้ว: ${FORMER.join(', ')}) ไม่รวมงานที่กำหนดเป็น "All" (${D.allLoad} งาน) และงานที่ยังไม่มีผู้รับผิดชอบ (${D.unassigned} งาน) คลิกชื่อเพื่อดูรายการงานในมือ</p>`)}

 ${sect('2. จุดที่งานติดค้าง (Bottleneck)','งานที่ยังเปิดอยู่ แยกตาม Sub Status ปัจจุบัน และจำนวนวันนับจากการเคลื่อนไหวล่าสุด (Action Date)',
 `<div class="tw"><table class="qt"><thead><tr><th>Sub Status</th><th class="num">จำนวนงาน</th><th style="width:40%">ค้างมาแล้ว (มัธยฐาน)</th><th class="num">นานสุด</th></tr></thead><tbody>
 ${(()=>{const mx=Math.max(1,...D.bySub.map(r=>r.med||0));return D.bySub.sort((a,b)=>(b.med||0)-(a.med||0)).map(r=>`<tr class="click" onclick="UI.F.sel={sub:['${r.x}']};go('pt-list')"><td>${r.x}</td><td class="num">${r.n}</td><td><div class="pw"><div class="prog"><i style="width:${(r.med||0)/mx*100}%;background:${r.med>=60?'var(--bad)':r.med>=21?'var(--warn)':'var(--ok)'}"></i></div><span>${r.med} วัน</span></div></td><td class="num">${r.max} วัน</td></tr>`).join('');})()}
 </tbody></table></div>
 <div class="cols2" style="margin-top:12px"><div><h4>ระยะเวลาจนเสร็จ แยกตาม Sub Job</h4>${D.bySJ.map(r=>`<div class="hbar"><span>${r.x}</span><div class="prog"><i style="width:${r.med/Math.max(...D.bySJ.map(x=>x.med))*100}%;background:var(--info)"></i></div><b>${r.med}</b></div><div class="m" style="margin:-6px 0 6px">วัน (มัธยฐาน จาก ${r.n} งาน)</div>`).join('')}</div>
  <div><h4>ระยะเวลาจนเสร็จ แยกตามการมีงานออกแบบ</h4>${D.byD.map(r=>`<div class="hbar"><span>${r.x}</span><div class="prog"><i style="width:${r.med/Math.max(...D.byD.map(x=>x.med))*100}%;background:var(--t4)"></i></div><b>${r.med}</b></div><div class="m" style="margin:-6px 0 6px">วัน (มัธยฐาน จาก ${r.n} งาน)</div>`).join('')}</div></div>
 <p class="note">ข้อมูลปัจจุบันมีแค่วันที่ของการเคลื่อนไหวล่าสุด จึงบอกได้ว่างานค้างอยู่ขั้นไหนนานเท่าไร แต่ยังไม่บอกเวลาที่ใช้ในแต่ละขั้นของงานที่เสร็จแล้ว เมื่อทีมบันทึกเวลาแต่ละขั้นในระบบนี้ ส่วนนี้จะแสดงเวลาเฉลี่ยรายขั้นตอนได้</p>`)}

 ${sect('3. งานที่ต้องจัดการ (แจ้งเตือน)',`เกณฑ์: เกินกำหนด, ใกล้กำหนดแต่ความคืบหน้าต่ำกว่า 70%, ไม่มีความเคลื่อนไหวเกิน <select onchange="UI.stall=+this.value;render()" style="width:auto;padding:2px 6px">${opt([7,14,30,60].map(v=>[v,v+' วัน']),D.N)}</select>, ไม่มีกำหนดเสร็จ หรือไม่มีผู้รับผิดชอบ`,
 D.al.length?`<div class="tw"><table class="qt"><thead><tr><th>เลขที่</th><th>งาน</th><th>Sub Status</th><th>ผู้รับผิดชอบ</th><th>ประเด็น</th></tr></thead><tbody>${D.al.map(a=>`<tr class="click" onclick="openJob('${a.j.id}')"><td class="id">${a.j.id}</td><td><div class="clamp" title="${esc(a.j.need)}">${esc(a.j.need)}</div></td><td>${subChip(a.j)}</td><td style="white-space:nowrap">${esc(a.j.designer||'-')} / ${esc(a.j.toolman||'-')}</td><td>${a.r.map(x=>chip(x[0],x[1])).join(' ')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">ไม่มีงานที่ต้องจัดการ</p>')}

 ${sect('4. รายงานประจำเดือน',`เลือกเดือนแล้วกดพิมพ์ หรือบันทึกเป็น PDF จากหน้าต่างพิมพ์ <select onchange="UI.repM=this.value;render()" style="width:auto;padding:2px 6px">${opt(D.full.slice().reverse().map(k=>[k,TH_MF[+k.slice(5)-1]+' '+(+k.slice(0,4)+543)]),rk)}</select> <button class="btn sm pri" onclick="window.print()">พิมพ์รายงาน</button>`,monthReport(rk,D),'')}`;
}
function monthReport(k,D){
 const J=S.jobs,reg=J.filter(j=>j.created.slice(0,7)===k),cl=J.filter(j=>closeAt(j).slice(0,7)===k),fin=cl.filter(isDone),can=cl.filter(j=>j.hold==='cancel');
 const end=k+'-31',bl=J.filter(j=>j.created<=end&&(!closeAt(j)||closeAt(j).slice(0,10)>end)).length;
 const coh=reg.length?Math.round(reg.filter(j=>isDone(j)||j.hold==='cancel').length/reg.length*100):0, aud=(S.audit5s||[]).includes(k);
 const avgIn=D.intake.reduce((a,b)=>a+b,0)/D.intake.length, dIn=reg.length-avgIn;
 const by=(list,f)=>{const c={};list.forEach(j=>{const v=f(j);c[v]=(c[v]||0)+1;});return Object.entries(c).sort((a,b)=>b[1]-a[1]);};
 const lbl=TH_MF[+k.slice(5)-1]+' '+(+k.slice(0,4)+543);
 const pts=[`รับงานเข้า ${reg.length} งาน ${dIn>=0?'สูงกว่า':'ต่ำกว่า'}ค่าเฉลี่ยทั้งปี ${Math.abs(dIn).toFixed(1)} งาน${aud?' (เป็นเดือนที่มีรอบตรวจ 5ส)':''}`,
  `ปิดงาน ${cl.length} งาน (Finished ${fin.length}, Cancelled ${can.length}) ${cl.length>=reg.length?'ปิดงานได้มากกว่าหรือเท่ากับงานเข้า งานค้างลดลง':'ปิดงานได้น้อยกว่างานเข้า งานค้างเพิ่มขึ้น'}`,
  `งานที่รับเข้าเดือนนี้สำเร็จแล้ว ${coh}% และงานค้าง ณ สิ้นเดือนอยู่ที่ ${bl} งาน`];
 return `<div id="mrep" class="mrep"><div class="row between"><div><b style="font-size:17px">รายงานผลการดำเนินงานออกแบบและผลิต ประจำเดือน ${lbl}</b><div class="m">Production Technology | จัดทำจาก PT Design ณ วันที่ ${thDate(TODAY_S)}</div></div><span class="plate">PT</span></div>
 <div class="kpis" style="margin-top:10px">${kpi('งานเข้า',reg.length,'var(--info)')}${kpi('ปิดงาน (รวม Cancelled)',cl.length,'var(--ok)')}${kpi('% สำเร็จของงานเดือนนี้',coh+'%','var(--accent-line)')}${kpi('งานค้าง ณ สิ้นเดือน',bl,'var(--warn)')}</div>
 <h4 style="margin:12px 0 4px">สรุปประเด็น</h4><ul style="margin:0;padding-left:20px;font-size:14px">${pts.map(p=>`<li>${p}</li>`).join('')}</ul>
 <div class="cols2" style="margin-top:10px">
  <div><h4 style="margin:6px 0">งานเข้าแยกตามแผนก</h4>${by(reg,j=>j.user.dept).map(([x,n])=>`<div class="hbar"><span>${x}</span><div class="prog"><i style="width:${n/reg.length*100}%;background:var(--info)"></i></div><b>${n}</b></div>`).join('')||'<p class="m">–</p>'}</div>
  <div><h4 style="margin:6px 0">งานเข้าแยกตาม Category</h4>${by(reg,j=>j.cat).map(([x,n])=>`<div class="hbar"><span>${x}</span><div class="prog"><i style="width:${n/reg.length*100}%;background:var(--t4)"></i></div><b>${n}</b></div>`).join('')||'<p class="m">–</p>'}</div></div>
 <h4 style="margin:12px 0 4px">งานที่ต้องติดตาม (ณ วันที่จัดทำรายงาน) ${D.al.filter(a=>a.sev>=2).length} งาน</h4>
 <ul style="margin:0;padding-left:20px;font-size:13.5px">${D.al.filter(a=>a.sev>=2).slice(0,8).map(a=>`<li><b>${a.j.id}</b> ${esc(a.j.need.slice(0,70))}${a.j.need.length>70?'…':''} – ${a.r.filter(x=>x[2]>=2).map(x=>x[0]).join(', ')}</li>`).join('')}</ul></div>`;
}

/* ================= PT : NEW INTERNAL JOB (04–06) ================= */
function vInternal(){
 const projects=S.jobs.filter(j=>j.cat==='04 Project'&&isActive(j));
 return `<h1>สร้างงานภายในแผนก</h1><p class="sub">สำหรับงาน 04 Project, 05 Document และ 06 Activity ที่สร้างโดยคนในแผนกหรือหัวหน้างาน ไม่ผ่านแบบฟอร์มแจ้งงาน</p>
 <form id="nf" onsubmit="submitInternal(event)" novalidate>
 <fieldset><legend>ประเภทงาน</legend><div class="opts" id="g-icat">${INTERNAL_CATS.map(c=>`<label class="opt"><input type="radio" name="icat" value="${c}" ${c==='04 Project'?'checked':''}><span><b>${c}</b><small>${CAT_HINT[c]}</small></span></label>`).join('')}</div></fieldset>
 <fieldset><legend>รายละเอียด</legend><div class="fgrid">
  <label class="f req wide">ชื่องาน / รายละเอียด<textarea name="need" placeholder="เช่น ระบบ CMMS ของแผนก, Revise WI-PT-013, อบรม PLC"></textarea></label>
  <label class="f req">ผู้สร้างงาน<select name="by"><option value="">– เลือก –</option>${opt(PEOPLE.map(x=>[x,x]),'')}</select></label>
  <label class="f">${tb(1)}Design Team<select name="des">${opt([['','-'],['All','All'],...ACT_DES.map(x=>[x,x])],'')}</select></label>
  <label class="f">${tb(2)}Tooling Team<select name="tool">${opt([['','-'],['All','All'],...TOOLERS.map(x=>[x,x])],'')}</select></label>
  <label class="f">Section<select name="sec">${opt([['','-'],...SECTIONS.map(x=>[x,x])],'')}</select></label>
  <label class="f">Job Level<select name="urg">${opt([4,3,2,1].map(u=>[u,URG[u][0]]),2)}</select></label>
  <label class="f req">กำหนดเสร็จ (SS. Finish Plan)<input type="date" name="due" value="${d(30)}"></label>
  <label class="f">อยู่ภายใต้โครงการ (ถ้ามี)<select name="parent">${opt([['','-'],...projects.map(p=>[p.id,p.id+' '+p.need.slice(0,40)])],'')}</select></label>
 </div></fieldset>
 <div class="actions"><button type="submit" class="btn pri">สร้างงาน</button></div></form>`;}
function submitInternal(e){e.preventDefault();const f=e.target,E=f.elements;f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
 const miss=['need','by','due'].filter(k=>!String(E[k].value).trim());miss.forEach(k=>E[k].classList.add('err'));
 if(miss.length){toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง`);return;}
 const cat=f.querySelector('[name=icat]:checked').value, at=nowL(0), id=newJobId('06 Pro. Technology'), urg=+E.urg.value;
 S.jobs.push({id,cat,jt:[],need:E.need.value.trim(),sec:E.sec.value,designer:E.des.value,toolman:E.tool.value,support:'',parent:E.parent.value,internal:true,
  urg,iurg:({4:'S',3:'Q',2:'E',1:'O'})[urg],route:cat==='04 Project'?'DI':'AC',step:0,times:[],by:[],hold:'',due:E.due.value,cost:0,costNote:'',qfiles:[],qnote:'',
  m:'',mname:'',model:'',cause:'',qty:1,tpm:false,src5s:false,created:at.slice(0,10),createdAt:at,user:{name:E.by.value,date:at.slice(0,10),area:'-',dept:'06 Pro. Technology'},
  log:[{d:at,t:`สร้างงานภายในแผนก (${cat}) โดย ${E.by.value}`}]});
 save();go('pt-list');openJob(id);toast(`สร้างงาน ${id} แล้ว`);}
function setJT(id){const j=S.jobs.find(x=>x.id===id),v=[...document.querySelectorAll(`[name=mjt-${id}]:checked`)].map(x=>x.value);
 j.log.push({d:nowL(0),t:`เปลี่ยน Job Type เป็น ${v.map(jtName).join(', ')||'-'}`});j.jt=v;j.jtReview=false;save();render();}
function setCat(id,v){const j=S.jobs.find(x=>x.id===id),old=j.cat;j.cat=v;const keep=(j.jt||[]).filter(c=>JT_CAT[c]===v);
 j.log.push({d:nowL(0),t:`เปลี่ยน Category จาก ${old} เป็น ${v}${keep.length!==(j.jt||[]).length?' (ล้าง Job Type ที่ไม่ตรงกับ Category ใหม่)':''}`});j.jt=keep;save();render();toast(`${j.id} Category: ${v}${JT_BY_CAT[v]&&!keep.length?' กรุณาเลือก Job Type ใหม่':''}`);}
function setParent(id,v){const j=S.jobs.find(x=>x.id===id);j.log.push({d:nowL(0),t:v?`ผูกเข้ากับโครงการ ${v}`:'ยกเลิกการผูกโครงการ'});j.parent=v;save();render();}
/* ================= HELP: FLOW การทำงาน ================= */
const FA={req:['ผู้แจ้ง','#2e6da4'],pt:['ทีมออกแบบและผลิต','#d98a00'],mt:['ทีมซ่อมบำรุง','#d98a00'],user:['User (ผู้แจ้ง) ตัดสินใจ','#7a4fa3'],sys:['ระบบ','#5f6b70']};
const fbox=(who,title,desc,tag)=>`<div class="fb" style="--fc:${FA[who][1]}"><div class="fbw">${FA[who][0]}${tag?` <span class="fbt">${tag}</span>`:''}</div><b>${title}</b>${desc?`<small>${desc}</small>`:''}</div>`;
const farr=t=>`<div class="fa">↓${t?` <span>${t}</span>`:''}</div>`;
function flowPT(){return `<h2>Flow การทำงาน: แจ้งงานออกแบบและผลิต</h2>
 <div class="flegend">${['req','pt','user'].map(k=>`<span><b style="background:${FA[k][1]}"></b>${FA[k][0]}</span>`).join('')}</div>
 <div class="fcol">
 ${fbox('req','กรอกแบบฟอร์มแจ้งงาน','เลือก Category (01 Job Request / 02 Improvement / 03 Layout), Job Type, ประเมินความเร่งด่วนเบื้องต้น และอธิบายสาเหตุ','00 Not Started')}${farr()}
 ${fbox('pt','01 Requirement Analysis – วิเคราะห์ความต้องการ','กำหนดผู้รับผิดชอบ ตั้ง Job Level และกำหนดเสร็จ เลือกวิธีดำเนินการ In-house / Outsource / All','01')}${farr('ถ้าต้องออกแบบ')}
 <div class="fgrp"><div class="fgl">ช่วงออกแบบ</div>
  ${fbox('pt','02 Concept Design','รวบรวมข้อมูล ออกแบบแนวคิด','02')}${farr()}
  ${fbox('user','03 Design Approval','ผู้แจ้งประเมินความเสี่ยงและอนุมัติแบบ','03')}${farr()}
  ${fbox('pt','04 Detailed Drawing','เขียนแบบรายละเอียด Drawing / Parts List','04')}</div>${farr('เลือกวิธีผลิต (กำหนดในขั้น 01) ไม่ต้องออกแบบ → มาที่นี่ได้เลย')}
 <div class="fsplit f3">
  <div class="fgrp"><div class="fgl">In-house<br><span>ผลิตเองทั้งหมด (มีวัสดุแล้ว)</span></div>${fbox('pt','08 In-house Fabrication','ขึ้นรูปชิ้นงาน ใครในแผนกก็รับงานได้','08')}</div>
  <div class="fgrp"><div class="fgl">Outsource<br><span>สั่งผลิต / ซื้อสำเร็จรูป</span></div>${fbox('pt','05 Quotation Request','แนบใบเสนอราคา + คำอธิบาย','05')}${farr()}${fbox('user','06 Quotation Approval','ผู้แจ้งพิจารณาราคา','06')}${farr()}${fbox('pt','07 Supplier Processing','สั่งซื้อและรับของ','07')}</div>
  <div class="fgrp"><div class="fgl">All (ผสม)<br><span>ซื้อวัสดุ / สั่งบางส่วน แล้วผลิตเอง</span></div>${fbox('pt','05 Quotation Request','ใบเสนอราคาวัสดุหรือชิ้นส่วน','05')}${farr()}${fbox('user','06 Quotation Approval','ผู้แจ้งพิจารณาราคา','06')}${farr()}${fbox('pt','07 Supplier Processing','สั่งซื้อและรับวัสดุ','07')}${farr()}${fbox('pt','08 In-house Fabrication','ขึ้นรูปเอง (เริ่มชิ้นที่มีวัสดุแล้วได้ก่อน บันทึกข้ามขั้นตอนได้)','08')}</div>
 </div><p class="fnote">ทุกวิธีต้องเสร็จครบทุกขั้นในคอลัมน์ของตัวเอง จึงไปขั้น 09 ได้ | งานที่ไม่ต้องออกแบบและผลิตเองทั้งหมด (เช่น ซ่อมชิ้นส่วน) ข้าม 09 ไปส่งมอบที่ 10 ได้เลย</p>
 ${farr()}
 ${fbox('pt','09 Verification','สร้างต้นแบบ ทดสอบการใช้งาน','09')}${farr()}
 ${fbox('pt','10 Finished','ส่งมอบผลิตภัณฑ์ให้ผู้ใช้งาน ปิดงาน','10')}
 </div>
 <div class="fnotes"><b>หมายเหตุ</b><ul>
  <li>% ความคืบหน้า = รหัส Sub Status × 10% และทุกขั้นบันทึกวันเวลาและผู้ดำเนินการ</li>
  <li>ทีมพักงาน (Pending) หรือยกเลิก (Cancelled) ได้ทุกขั้นตอน</li>
  <li>งาน 04 Project, 05 Document, 06 Activity สร้างโดยคนในแผนกผ่านเมนู "สร้างงานภายในแผนก" ไม่ต้องแจ้งผ่านแบบฟอร์ม</li>
  <li>ถ้าต้องย้ายหรือติดตั้งเครื่องจริง ให้แจ้งซ่อมบำรุง (03 Machine Modification)</li></ul></div>`;}
function flowCM(){return `<h2>Flow การทำงาน: แจ้งซ่อมเครื่องจักร</h2>
 <div class="flegend">${['req','mt','user'].map(k=>`<span><b style="background:${FA[k][1]}"></b>${FA[k][0]}</span>`).join('')}</div>
 <div class="fcol">
 <div class="fstart">พบปัญหาที่เครื่องจักร</div>${farr()}
 ${fbox('req','กรอกแบบฟอร์มแจ้งซ่อม','ตอบว่าเครื่องยังทำงานได้ไหม (01 Breakdown / 02 Abnormality / 03 Machine Modification) เลือกอาการที่พบ ใส่เลข Alarm เวลาที่เครื่องหยุด และแนบรูปได้ ไม่ต้องรู้สาเหตุ','รอรับงาน')}${farr()}
 ${fbox('mt','รับงานและตรวจสอบ','มอบหมายช่าง ตรวจหาสาเหตุ ระบบแนะนำ Job Type จากอาการให้','กำลังตรวจสอบ')}${farr('มีค่าใช้จ่ายไหม?')}
 <div class="fsplit">
  <div class="fgrp"><div class="fgl">มีค่าใช้จ่าย</div>${fbox('mt','แนบใบเสนอราคา','แนบไฟล์ + คำอธิบาย (อะไหล่ ระยะเวลารอ ทางเลือกระหว่างรอ)','รออนุมัติ')}${farr()}
   ${fbox('user','User พิจารณาราคา','อนุมัติดำเนินการต่อ หรือ ไม่ดำเนินการ (ปิดงาน)','')}${farr('อนุมัติ')}${fbox('mt','รออะไหล่','สั่งซื้อและรอรับอะไหล่','รออะไหล่')}</div>
  <div class="fgrp"><div class="fgl">ไม่มีค่าใช้จ่าย</div>${fbox('mt','ดำเนินการซ่อมได้ทันที','ใช้อะไหล่ในสต็อก','')}</div>
 </div>${farr()}
 ${fbox('mt','ซ่อม','ลงมือซ่อม บันทึกเวลาเริ่มซ่อม','กำลังซ่อม')}${farr()}
 ${fbox('mt','ปิดงาน','ยืนยัน Job Type (ระบบที่เสียจริง) สาเหตุจริง วิธีแก้ไข และเวลาเริ่ม–เสร็จ เครื่องกลับมาเดินเครื่อง','ปิดงาน')}
 </div>
 <div class="fnotes"><b>งานภายในทีมซ่อมบำรุง</b><ul><li>04 Preventive Maintenance, 05 Maintenance Improvement, 06 Activity สร้างผ่านเมนู "สร้างงานซ่อมบำรุงภายใน"</li><li>งาน PM ตามรอบ บันทึกในหน้า Maintenance Plan</li></ul></div>`;}
function openFlow(k){UI.modal={k:'flow',id:k};renderModal();}
/* ================= REQUESTER : ติดตามคำขอของฉัน ================= */
const myReqPT=()=>S.jobs.filter(j=>!j.internal&&(!UI.my.dept||j.user.dept===UI.my.dept)&&(!UI.my.name||j.user.name===UI.my.name));
const myReqCM=()=>S.cms.filter(c=>!c.internal&&c.user.dept!=='Maintenance'&&(!UI.my.dept||c.user.dept===UI.my.dept)&&(!UI.my.name||c.user.name===UI.my.name));
const ptWaitMe=j=>!isDone(j)&&!j.hold&&['03','06'].includes(cur(j));
const cmWaitMe=c=>c.costReq&&c.costReq.status==='pending'&&c.status!=='ปิดงาน';
const stepShort=code=>(STEPS[code].n.split(' – ')[1]||STEPS[code].n).replace(/^ผู้แจ้ง/,'');
function trkPT(j){const r=route(j);return [{t:'รับเรื่อง',d:true},...r.map((c,i)=>({t:stepShort(c),d:!!j.times[i],c:!isDone(j)&&i===j.step&&!j.hold}))];}
function trkCM(c){const r=cmRoute(c),cu=cmCur(c);return [{t:'รับแจ้ง',d:true},...r.map(k=>({t:MSTEPS[k].n.split(' – ')[1],d:!!(c.mdone||{})[k],c:k===cu&&c.status!=='ปิดงาน'}))];}
const trkBar=items=>`<ol class="trk2">${items.map(x=>`<li class="${x.d?'d':x.c?'c':''}"><span>${x.d?'✓':''}</span><em>${esc(x.t)}</em></li>`).join('')}</ol>`;
const lastUpd=l=>(l||[]).map(x=>x.d||'').sort().at(-1)||'';
function myStatPT(j){if(j.hold==='cancel')return['ยกเลิกแล้ว',''];if(isDone(j))return['เสร็จแล้ว','ok'];if(j.hold==='pending')return['พักงานชั่วคราว','warn'];if(ptWaitMe(j))return['รอคุณพิจารณา','bad'];return['กำลังดำเนินการ','info'];}
function myStatCM(c){if(c.status==='ปิดงาน')return c.cancelled?['ไม่ดำเนินการ','']:['ซ่อมเสร็จแล้ว','ok'];if(cmWaitMe(c))return['รอคุณพิจารณาราคา','bad'];if(c.status==='รอรับงาน')return['รอช่างรับงาน','warn'];return[c.status,'info'];}
function vMy(){const M=UI.my;
 const names=[...new Set([...S.jobs,...S.cms].filter(x=>(!M.dept||x.user.dept===M.dept)&&x.user.name&&x.user.name!=='-'&&x.user.dept!=='Maintenance'&&!x.internal).map(x=>x.user.name))].sort();
 const P=myReqPT(),C=myReqCM(),wait=P.filter(ptWaitMe).length+C.filter(cmWaitMe).length;
 const actP=P.filter(isActive).length,actC=C.filter(c=>c.status!=='ปิดงาน').length,done=P.filter(isDone).length+C.filter(c=>c.status==='ปิดงาน'&&!c.cancelled).length;
 const tab=M.tab||'pt',L0=tab==='pt'?P:C,st=M.st||'act';
 const isW=x=>tab==='pt'?ptWaitMe(x):cmWaitMe(x),isOpen=x=>tab==='pt'?(isActive(x)):x.status!=='ปิดงาน';
 let L=L0.filter(x=>st==='all'||(st==='wait'&&isW(x))||(st==='act'&&isOpen(x))||(st==='done'&&!isOpen(x)));
 L.sort((a,b)=>(isW(b)-isW(a))||(isOpen(b)-isOpen(a))||((b.repAt||b.createdAt||b.created)||'').localeCompare((a.repAt||a.createdAt||a.created)||''));
 return `${S.role==='prod'?uSteps(3):''}<h1>ติดตามงานของฉัน</h1><p class="sub">มุมมองของผู้แจ้งงาน (ฝ่ายผลิต) ดูว่าคำขอของคุณอยู่ขั้นไหน ใครรับผิดชอบ และมีอะไรรอให้คุณตัดสินใจ</p>
 <div class="card"><div class="fgrid">
  <label class="f">แผนกของฉัน<select onchange="UI.my.dept=this.value;UI.my.name='';render()">${opt([['','ทุกแผนก'],...DEPTS.map(x=>[x,x])],M.dept)}</select></label>
  <label class="f">ชื่อผู้แจ้ง<select onchange="UI.my.name=this.value;render()">${opt([['','ทุกคนในแผนก'],...names.map(x=>[x,x])],M.name)}</select></label>
  <div class="f" style="justify-content:flex-end"><button class="btn pri" onclick="go('svc')">+ แจ้งงานใหม่</button></div></div>
  ${M.name?'<p class="note" style="margin:6px 0 0">งานที่นำเข้าจากไฟล์ Excel ไม่มีชื่อผู้แจ้ง จะแสดงเมื่อเลือก "ทุกคนในแผนก"</p>':''}</div>
 <div class="kpis mt">${kpi('รอคุณพิจารณา',wait,'var(--bad)')}${kpi('งานออกแบบและผลิตที่กำลังทำ',actP,'var(--t2)')}${kpi('งานซ่อมที่กำลังทำ',actC,'var(--info)')}${kpi('เสร็จแล้ว',done,'var(--ok)')}</div>
 <div class="row between mt"><div class="seg">${[['pt',`งานออกแบบและผลิต (${P.length})`],['cm',`งานแจ้งซ่อม (${C.length})`]].map(([k,t])=>`<button class="${tab===k?'on':''}" onclick="UI.my.tab='${k}';render()">${t}</button>`).join('')}</div>
  <div class="seg">${[['wait','รอคุณพิจารณา'],['act','กำลังดำเนินการ'],['done','เสร็จ / ปิดแล้ว'],['all','ทั้งหมด']].map(([k,t])=>`<button class="${st===k?'on':''}" onclick="UI.my.st='${k}';render()">${t}</button>`).join('')}</div></div>
 ${L.length?L.slice(0,60).map(x=>tab==='pt'?myCardPT(x):myCardCM(x)).join('')+(L.length>60?`<p class="note">แสดง 60 รายการล่าสุด จากทั้งหมด ${L.length} รายการ</p>`:''):'<p class="empty mt">ไม่มีคำขอในหมวดนี้</p>'}`;}
function myCardPT(j){const [t,cl]=myStatPT(j),dl=daysLeft(j),who=[j.designer,j.toolman].filter(Boolean).join(', ');
 return `<div class="card mt mycard ${ptWaitMe(j)?'wait':''}"><div class="row between"><div><span class="id">${esc(j.id)}</span> ${chip(t,cl)}</div><b class="mypct">${pct(j)}%</b></div>
 <h3 class="clamp" style="margin:6px 0 2px" title="${esc(j.need)}">${esc(j.need)}</h3>
 <p class="m" style="margin:0">${esc(j.cat)} | แจ้งเมื่อ ${thDate(j.created)} | ผู้รับผิดชอบ: ${esc(who||'รอมอบหมาย')} | กำหนดเสร็จ: ${j.due?thDate(j.due)+(isActive(j)&&dl!=null?(dl<0?` <b style="color:var(--bad)">(เลยมา ${-dl} วัน)</b>`:` (อีก ${dl} วัน)`):''):'ยังไม่กำหนด'}</p>
 <div class="tw">${trkBar(trkPT(j))}</div>
 ${ptWaitMe(j)?`<div class="decf"><b>${cur(j)==='03'?'ทีมออกแบบส่งแบบให้คุณประเมินความเสี่ยงและอนุมัติ':'ทีมออกแบบส่งใบเสนอราคาให้คุณพิจารณา'}</b>
  ${cur(j)==='06'?`${fileList(j.qfiles||[],null)}${j.qnote?`<p class="m" style="margin:4px 0">${esc(j.qnote)}</p>`:''}`:''}
  <div class="actions" style="margin-top:6px"><button class="btn" onclick="openTrack('pt','${j.id}')">ขอแก้ไข / ส่งความเห็น</button><button class="btn pri" onclick="userApprovePT('${j.id}')">${cur(j)==='03'?'อนุมัติแบบ':'อนุมัติราคา'}</button></div></div>`:''}
 <div class="row between" style="margin-top:6px"><span class="m">อัปเดตล่าสุด ${fmtLogD(lastUpd(j.log))}</span><button class="lnk" onclick="openTrack('pt','${j.id}')">ดูรายละเอียดและประวัติ</button></div></div>`;}
function myCardCM(c){const [t,cl]=myStatCM(c),a=asset(c.m);
 return `<div class="card mt mycard ${cmWaitMe(c)?'wait':''}"><div class="row between"><div><span class="id">${esc(c.id)}</span> ${chip(t,cl)}</div><b class="mypct">${cmPct(c)}%</b></div>
 <h3 class="clamp" style="margin:6px 0 2px" title="${esc(c.need)}">${esc(c.need)}</h3>
 <p class="m" style="margin:0">${esc(mModel(c))} ${a?esc(a.name):''} ${a?mstChip(a.st):''} | แจ้งเมื่อ ${c.repAt?thDT(c.repAt):thDate(c.created)} | ช่าง: ${esc(c.tech||'รอรับงาน')}${c.tAssess&&c.tAssess.est!=null?` | คาดว่าซ่อมประมาณ ${c.tAssess.est} ชม.`:''}</p>
 <div class="tw">${trkBar(trkCM(c))}</div>
 ${cmWaitMe(c)?`<div class="decf" style="border-top:0;padding-top:0"><b>ทีมซ่อมบำรุงส่งใบเสนอราคาให้คุณพิจารณา${c.cost?` (${money(c.cost)} บาท)`:''}</b>${fileList(c.qfiles||[],null)}${c.qnote?`<p class="m" style="margin:4px 0">${esc(c.qnote)}</p>`:''}${decisionForm(c)}</div>`:''}
 <div class="row between" style="margin-top:6px"><span class="m">อัปเดตล่าสุด ${fmtLogD(lastUpd(c.log))}</span><button class="lnk" onclick="openTrack('cm','${c.id}')">ดูรายละเอียดและประวัติ</button></div></div>`;}
function userApprovePT(id){const j=S.jobs.find(x=>x.id===id),c=cur(j);if(!ptWaitMe(j))return;
 if(markDone(j,j.step,nowL(0),UI.my.name||j.user.name||'ผู้แจ้ง',null,null,false))return;save();render();toast(`${j.id}: ${c==='03'?'อนุมัติแบบ':'อนุมัติราคา'}แล้ว ทีมออกแบบจะดำเนินการขั้นต่อไป`);}
function openTrack(k,id){UI.modal={k:'trk',id:k+'|'+id};renderModal();}
function mTrack(key){const [k,id]=key.split('|'),pt=k==='pt',x=pt?S.jobs.find(j=>j.id===id):S.cms.find(c=>c.id===id);if(!x)return '';
 const [t,cl]=pt?myStatPT(x):myStatCM(x),items=pt?trkPT(x):trkCM(x),times=pt?[x.createdAt||x.created,...route(x).map((_,i)=>x.times[i])]:[x.repAt||x.created,...cmRoute(x).map(m=>((x.mdone||{})[m]||{}).t)];
 return `<div class="row"><span class="id">${esc(x.id)}</span>${chip(t,cl)}</div><h2>${esc(x.need)}</h2>
 <div class="info"><div><small>ผู้แจ้ง</small>${esc(x.user.name)}</div><div><small>แผนก</small>${esc(x.user.dept)}</div><div><small>${pt?'Category':'ประเภทงาน'}</small>${esc(pt?x.cat:mtLabel(x))}</div><div><small>ความคืบหน้า</small><b>${pt?pct(x):cmPct(x)}%</b></div>
  <div><small>ผู้รับผิดชอบ</small>${esc(pt?([x.designer,x.toolman].filter(Boolean).join(', ')||'รอมอบหมาย'):(x.tech||'รอรับงาน'))}</div><div><small>${pt?'กำหนดเสร็จ':'เครื่องจักร'}</small>${pt?(x.due?thDate(x.due):'ยังไม่กำหนด'):esc(mModel(x))}</div></div>
 <ol class="flow" style="margin-top:14px">${items.map((s,i)=>`<li class="st ${s.d?'done':s.c?'cur':''}${i===items.length-1?' last':''}"><span class="sd">${s.d?'✓':i}</span><div><b>${esc(s.t)}</b>${s.d&&times[i]?`<small>เสร็จ ${fmtLogD(times[i])}</small>`:s.c?'<small class="tdone cur">กำลังดำเนินการ</small>':''}</div><div></div></li>`).join('')}</ol>
 ${(pt?isActive(x):x.status!=='ปิดงาน')?`<div class="sec xbox"><b>ส่งข้อความถึงผู้รับผิดชอบ</b><textarea id="my-msg" style="margin-top:6px" placeholder="เช่น ขอเลื่อนกำหนด, ขอแก้ขนาดชิ้นงาน, ต้องการด่วนขึ้น"></textarea><div class="actions" style="margin-top:6px"><button class="btn pri" onclick="sendMyMsg('${k}','${x.id}')">ส่งข้อความ</button></div></div>`:''}
 <details class="sec" open><summary>ประวัติการดำเนินงาน (${(x.log||[]).length})</summary><ul class="log">${(x.log||[]).slice().reverse().map(l=>`<li>${fmtLogD(l.d)} – ${esc(l.t)}</li>`).join('')}</ul></details>`;}
function sendMyMsg(k,id){const v=(document.getElementById('my-msg').value||'').trim();if(!v){toast('พิมพ์ข้อความก่อนส่ง');return;}
 const x=k==='pt'?S.jobs.find(j=>j.id===id):S.cms.find(c=>c.id===id),t=`ข้อความจากผู้แจ้ง (${UI.my.name||x.user.name}): ${v}`;
 if(k==='pt')(x.log=x.log||[]).push({d:nowL(0),t});else cmLog(x,t);save();renderModal();toast('ส่งข้อความแล้ว ผู้รับผิดชอบจะเห็นในประวัติของงาน');}
/* ---------- job modal ---------- */
function openJob(id){UI.edit=null;UI.skip=null;UI.modal={k:'job',id};renderModal();}
function fmtLogD(s){return s&&s.length>10?thDT(s):thDate(s);}
function jobStart(j){return j.createdAt||(j.created+'T08:00');}
function mJob(j){
 const r=route(j), p=pct(j), f=flag(j), c=cur(j); let lastPh=-1; const ed=UI.edit&&UI.edit.id===j.id?UI.edit.i:-1;
 const sk=UI.skip&&UI.skip.id===j.id?UI.skip.i:-1;
 const steps=r.map((code,i)=>{const s=stepOf(j,code),state=j.times[i]?'done':(i===j.step?'cur':'');let h='';
  if(s.ph!==lastPh){lastPh=s.ph;h=`<li class="ph">${PHASES[s.ph]}</li>`;}
  let tm='';
  if(state==='done'){const t=j.times[i],prev=prevDone(j,i),dd=hrs(prev,t);
   const by=(j.by||[])[i]||'';
   tm=ed===i?`<div class="tedit"><input type="datetime-local" id="te-${i}" value="${t||''}" aria-label="วันที่และเวลาที่เสร็จ"><input id="tb-${i}" list="people" value="${esc(by)}" placeholder="ผู้ดำเนินการ" aria-label="ผู้ดำเนินการ"><button class="btn sm pri" onclick="saveTime('${j.id}',${i})">บันทึก</button><button class="btn sm" onclick="UI.edit=null;renderModal()">ยกเลิก</button><button class="lnk" onclick="unmark('${j.id}',${i})">ลบการบันทึกขั้นตอนนี้</button></div>`
   :`<div class="tdone">เสร็จ ${t?thDT(t):'(ไม่มีเวลา)'}${by?' โดย '+esc(by):''} <span>${i>j.step?'บันทึกข้ามขั้นตอน':dd<0?'ทำควบคู่กับขั้นตอนก่อนหน้า':'ใช้เวลา '+durTxt(dd)}</span> <button class="lnk" onclick="UI.edit={id:'${j.id}',i:${i}};renderModal()">แก้ไข</button></div>`;}
  if(state==='cur'){tm=`<div class="tdone cur">เริ่มนับตั้งแต่ ${thDT(prevDone(j,i))}</div>`;}
  if(!state&&!j.hold&&code==='08'){tm=sk===i?`<div class="tedit skipf"><input id="sb-${i}" list="people" placeholder="ผู้ขึ้นรูป *" aria-label="ผู้ขึ้นรูป"><input type="datetime-local" id="st-${i}" value="${nowL(0)}" aria-label="วันที่และเวลาที่เสร็จ"><button class="btn sm pri" onclick="saveSkip('${j.id}',${i})">บันทึกว่าเสร็จ</button><button class="btn sm" onclick="UI.skip=null;renderModal()">ยกเลิก</button></div>`
   :`<div><button class="lnk skipb" onclick="UI.skip={id:'${j.id}',i:${i}};UI.edit=null;renderModal()">${ico('skip')}บันทึกข้ามขั้นตอน (ขึ้นรูปเสร็จก่อนได้)</button></div>`;}
  return h+`<li class="st ${state}${i===r.length-1?' last':''}"><span class="sd">${state==='done'?'✓':i+1}</span><div><b><span class="code">(${code})</span>${s.n}</b><small>ครอบคลุม: ${s.inc}</small>${tm}</div><div style="white-space:nowrap">${teamB(s)}</div></li>${code==='05'&&(i<=j.step||j.times[i]||sk===i)?quotePanel(j):''}`;}).join('');
 const last=j.step===r.length-1;
 const total=isDone(j)?durTxt(hrs(jobStart(j),doneAt(j))):'';
 return `<div class="row"><span class="id">${j.id}</span>${uChip(j.urg)}${j.tpm?chip('แก้ไข TPM','tpm'):''}${chip(f.t,f.c)}</div>
 <h2>${esc(j.need)}</h2>${j.imp?'<p class="note" style="margin:-8px 0 10px">นำเข้าจากไฟล์ Excel: เครื่องจักร ผู้แจ้ง และสาเหตุ ไม่มีในไฟล์ต้นฉบับ</p>':''}
 <div class="info">
  <div><small>ผู้แจ้ง</small>${esc(j.user.name)}</div><div><small>วันที่แจ้ง</small>${thDT(jobStart(j))}</div>
  <div><small>พื้นที่</small>${esc(j.user.area)}</div><div><small>แผนก</small>${esc(j.user.dept)}</div>
  <div><small>เครื่องจักร</small>${esc(mName(j))}</div><div><small>Machine Code</small>${esc(mModel(j))}</div>
  <div class="wide"><small>Job Type ${j.jtReview?chip('ตรวจสอบ: แปลงจากรหัสเดิมไม่ครบ','warn'):''}${j.jtOld&&j.jtOld!=='-'?` <span class="m">(รหัสเดิมในไฟล์: ${esc(j.jtOld)})</span>`:''}</small>${JT_BY_CAT[j.cat]?`<div class="jtg">${JT_BY_CAT[j.cat].map(([k,v])=>`<label class="sw"><input type="checkbox" name="mjt-${j.id}" value="${k}" ${(j.jt||[]).includes(k)?'checked':''} onchange="setJT('${j.id}')"> ${k} ${v}</label>`).join('')}</div>`:'<span class="m">ไม่มี Job Type สำหรับ Category นี้</span>'}</div>
  ${j.cat!=='04 Project'?`<div><small>อยู่ภายใต้โครงการ</small><select onchange="setParent('${j.id}',this.value)" style="padding:4px 6px">${opt([['','-'],...S.jobs.filter(p=>p.cat==='04 Project'&&p.id!==j.id&&(isActive(p)||p.id===j.parent)).map(p=>[p.id,p.id+' '+p.need.slice(0,30)])],j.parent||'')}</select></div>`:''}<div><small>จำนวน</small>${j.qty}</div><div><small>Initial Urgency (ผู้แจ้งประเมิน)</small>${esc(IURG[j.iurg]?IURG[j.iurg][0]:'–')}</div><div><small>Sub Status / Sub Job</small>${subChip(j)} ${subJob(j)}</div>
  <div class="wide"><small>สาเหตุเบื้องต้น</small>${esc(j.cause)}</div>
  <div><small>กำหนดเสร็จ (SS. Finish Plan)</small>${j.due?thDate(j.due):'ยังไม่ได้กำหนด'} ${isDone(j)||!j.due?'':`(${daysLeft(j)<0?'เลยมา '+(-daysLeft(j)):'เหลือ '+daysLeft(j)} วัน)`}</div>
  ${isDone(j)?`<div><small>ใช้เวลาทั้งหมด</small>${total}</div>`:''}
 </div>
${j.cat==='04 Project'?(()=>{const ch=S.jobs.filter(x=>x.parent===j.id);return `<div class="sec"><h3>งานย่อยภายใต้โครงการ (${ch.length})${ch.length?' '+chip('ความคืบหน้าเฉลี่ย '+Math.round(ch.reduce((a,x)=>a+pct(x),0)/ch.length)+'%','info'):''}</h3>${ch.length?ch.map(x=>`<div class="li" onclick="openJob('${x.id}')"><div><b>${x.id}</b> ${esc(x.need.slice(0,60))}<div class="m">${subStatus(x).join(', ')}</div></div><div>${pct(x)}%</div></div>`).join(''):'<p class="empty">ยังไม่มีงานย่อย ผูกงานได้จากหน้ารายละเอียดของงานนั้น</p>'}</div>`;})():''}
 <div class="costrow">
  <label class="f">Category<select onchange="setCat('${j.id}',this.value)">${opt(CATS.map(x=>[x,x]),j.cat)}</select></label>
  <label class="f">Job Level<select onchange="setJ('${j.id}','urg',+this.value)">${opt([4,3,2,1].map(u=>[u,URG[u][0]]),j.urg)}</select></label>
  <label class="f">${tb(1)}Design Team<select onchange="setJ('${j.id}','designer',this.value)">${opt([['','-'],['All','All'],...ACT_DES.map(x=>[x,x]),...(FORMER.includes(j.designer)?[[j.designer,j.designer+' (ลาออกแล้ว)']]:[])],j.designer)}</select></label>
  <label class="f">${tb(2)}Tooling Team<select onchange="setJ('${j.id}','toolman',this.value)">${opt([['','-'],['All','All'],...TOOLERS.map(x=>[x,x])],j.toolman)}</select></label>
  <label class="f">Support By<select onchange="setJ('${j.id}','support',this.value)">${opt([['','-'],...ACT_DES.map(x=>[x,x]),...TOOLERS.map(x=>[x,x]),...(FORMER.includes(j.support)?[[j.support,j.support+' (ลาออกแล้ว)']]:[])],j.support||'')}</select></label>
  <label class="f">กำหนดเสร็จ (SS. Finish Plan)<input type="date" value="${j.due||''}" onchange="setJ('${j.id}','due',this.value)"></label>
  <label class="f">ที่มาของงาน<select onchange="setJ('${j.id}','src5s',this.value==='y'?true:this.value==='n'?false:undefined)">${opt([['u','ไม่ระบุ'],['y','จากรอบตรวจ 5ส'],['n','งานปกติ']],j.src5s===true?'y':j.src5s===false?'n':'u')}</select></label>
  <label class="f">Section<select onchange="setJ('${j.id}','sec',this.value)">${opt([['','-'],...SECTIONS.map(x=>[x,x])],j.sec||'')}</select></label>
 </div>
 <div class="costrow">
  <label class="f">ค่าใช้จ่าย (บาท)<input id="j-cost" type="number" min="0" step="1" value="${j.cost||''}" placeholder="0 = ไม่มีค่าใช้จ่าย"></label>
  <label class="f" style="flex:2">รายละเอียดค่าใช้จ่าย<input id="j-cnote" value="${esc(j.costNote||'')}" placeholder="เช่น ใบเสนอราคา Supplier ค่าวัสดุ"></label>
  <button class="btn" onclick="saveCost('${j.id}')">บันทึกค่าใช้จ่าย</button>
 </div>
 <div class="flowwrap">
  <div class="gauge"><div class="v">${p}%</div><div class="l">${isDone(j)?'ปิดงานเรียบร้อย':`ขั้นที่ ${j.step+1} จาก ${r.length}`}</div>
   <div class="prog"><i style="width:${p}%"></i></div>
   <div class="l">เส้นทางงาน</div>
   ${(()=>{const ok=routeKeys(j).filter(k=>routeOk(j,k));return `<select onchange="setRoute('${j.id}',this.value)" ${ok.length<2?'disabled':''} aria-label="เส้นทางงาน">${opt(ok.map(k=>[k,ROUTES[k].n]),j.route)}</select>
   <div class="l" style="font-size:12px">${ok.length<2?'เส้นทางถูกล็อกแล้ว':'เปลี่ยนได้จนกว่าจะเริ่มขั้นตอนที่ต่างกัน'}</div>`;})()}
  </div>
  <ol class="flow"><li class="st done reg"><span class="sd">✓</span><div><b><span class="code">(00)</span>Registration – รับงาน</b><small>บันทึกอัตโนมัติเมื่อแจ้งงาน ${thDT(jobStart(j))}</small></div><div></div></li>${steps}</ol>
 </div>
 <div class="actions">
  ${isDone(j)?'':j.hold?`<button class="btn" onclick="setHold('${j.id}','')">ดำเนินการต่อ (ยกเลิก ${j.hold==='cancel'?'Cancelled':'Pending'})</button>`:`<button class="btn" onclick="setHold('${j.id}','pending')">พักงาน (Pending)</button><button class="btn" onclick="setHold('${j.id}','cancel')">ยกเลิกงาน (Cancel)</button>`}
  <button class="btn" onclick="advance('${j.id}',-1)" ${j.step===0||j.hold==='cancel'?'disabled':''}>ย้อนกลับ 1 ขั้น</button>
  ${isDone(j)?'':`<label class="f at">${c==='08'?'<span class="req">ผู้ดำเนินการ</span>':'ผู้ดำเนินการ'}<input id="j-by" list="people" placeholder="${c==='08'?'ใครก็ได้ในแผนก':'ไม่บังคับ'}"></label><label class="f at">วันที่-เวลาที่เสร็จ<input type="datetime-local" id="j-at" value="${nowL(0)}"></label>`}
 <datalist id="people">${[...new Set([...PEOPLE,...S.jobs.flatMap(x=>x.by||[])].filter(Boolean))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <button class="btn pri" onclick="advance('${j.id}',1)" ${isDone(j)||j.hold?'disabled':''}>${isDone(j)?'ปิดงานแล้ว':last?'ปิดงาน':`บันทึกว่าเสร็จ: (${c}) ${STEPS[c].n}`}</button>
 </div>
 <details class="sec"><summary>ประวัติการดำเนินงาน (${j.log.length})</summary><ul class="log">${j.log.slice().reverse().map(l=>`<li>${fmtLogD(l.d)} – ${esc(l.t)}</li>`).join('')}</ul></details>`;
}
function setJ(id,k,v){const j=S.jobs.find(x=>x.id===id);const L={src5s:'ที่มาของงาน',due:'กำหนดเสร็จ',cat:'Category',urg:'Job Level',designer:'Design Team',toolman:'Tooling Team',support:'Support By',sec:'Section'};
 const show=x=>k==='src5s'?(x===true?'จากรอบตรวจ 5ส':x===false?'งานปกติ':'ไม่ระบุ'):k==='urg'?URG[x][0]:k==='due'?(x?thDate(x):'-'):(x||'-');j.log.push({d:nowL(0),t:`เปลี่ยน ${L[k]} จาก ${show(j[k])} เป็น ${show(v)}`});j[k]=v;save();render();toast(`${j.id} ${L[k]}: ${show(v)}`);}
function setHold(id,v){const j=S.jobs.find(x=>x.id===id);if(v==='cancel'&&!confirm(`ยกเลิกงาน ${j.id}?`))return;
 const T={pending:'พักงาน (Pending)',cancel:'ยกเลิกงาน (Cancel)','':'ดำเนินการต่อ'};j.hold=v;j.cancelAt=v==='cancel'?nowL(0):'';j.log.push({d:nowL(0),t:T[v]});save();render();toast(`${j.id} ${T[v]}`);}
function saveCost(id){const j=S.jobs.find(x=>x.id===id),el=document.getElementById('j-cost'),v=el.value===''?0:+el.value,n=document.getElementById('j-cnote').value.trim();
 if(!(v>=0)){el.classList.add('err');toast('ค่าใช้จ่ายต้องเป็นตัวเลขไม่ติดลบ');return;}
 if(v!==(j.cost||0)||n!==(j.costNote||'')){j.log.push({d:nowL(0),t:`บันทึกค่าใช้จ่าย ${v.toLocaleString('th-TH')} บาท${n?' ('+n+')':''}`});j.cost=v;j.costNote=n;save();render();toast(`บันทึกค่าใช้จ่าย ${j.id} แล้ว`);}}
const fsize=b=>b<1024?b+' B':b<1048576?(b/1024).toFixed(0)+' KB':(b/1048576).toFixed(1)+' MB';
function quotePanel(j){
 const F=j.qfiles||[];
 return `<li class="xp"><div class="xbox"><b>ใบเสนอราคา</b> <span class="m">(แนบไฟล์อย่างน้อย 1 ไฟล์ก่อนบันทึกขั้นตอนนี้ว่าเสร็จ)</span>
  ${F.length?`<ul class="files">${F.map((f,k)=>`<li><span class="fi">${ico('clip')}</span><span class="fn">${esc(f.name)}</span><span class="m">${fsize(f.size)} แนบเมื่อ ${thDT(f.at)}</span><button class="lnk" onclick="delQFile('${j.id}',${k})">ลบ</button></li>`).join('')}</ul>`:'<p class="empty" style="margin-top:8px">ยังไม่มีไฟล์แนบ</p>'}
  <label class="btn sm" style="display:inline-block;margin-top:8px">+ แนบไฟล์ใบเสนอราคา<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.docx" hidden onchange="addQFiles('${j.id}',this.files)"></label>
  <label class="f" style="margin-top:10px">คำอธิบายเพิ่มเติม<textarea id="qn-${j.id}" placeholder="เช่น เปรียบเทียบ 2 Supplier, ระยะเวลาส่งมอบ, เงื่อนไขการชำระเงิน">${esc(j.qnote||'')}</textarea></label>
  <div class="actions" style="margin-top:6px"><button class="btn sm" onclick="saveQNote('${j.id}')">บันทึกคำอธิบาย</button></div>
  <p class="note" style="margin:4px 0 0">ต้นแบบนี้เก็บเฉพาะชื่อและขนาดไฟล์ ระบบจริงต้องเชื่อมกับที่เก็บไฟล์กลาง (เช่น Shared drive)</p></div></li>`;
}
function addQFiles(id,list){const j=S.jobs.find(x=>x.id===id);j.qfiles=j.qfiles||[];const at=nowL(0);
 [...list].forEach(f=>{j.qfiles.push({name:f.name,size:f.size,at});j.log.push({d:at,t:'แนบไฟล์ใบเสนอราคา: '+f.name});});
 save();render();toast(`แนบไฟล์แล้ว ${list.length} ไฟล์`);}
function delQFile(id,k){const j=S.jobs.find(x=>x.id===id),f=j.qfiles[k];if(!confirm('ลบไฟล์ '+f.name+'?'))return;j.qfiles.splice(k,1);j.log.push({d:nowL(0),t:'ลบไฟล์ใบเสนอราคา: '+f.name});save();render();}
function saveQNote(id){const j=S.jobs.find(x=>x.id===id),v=document.getElementById('qn-'+id).value.trim();if(v===(j.qnote||''))return;j.qnote=v;j.log.push({d:nowL(0),t:'บันทึกคำอธิบายใบเสนอราคา'});save();render();toast('บันทึกคำอธิบายแล้ว');}
function checkTime(j,i,v){
 if(!v)return 'กรุณาระบุวันที่และเวลา';
 if(v<jobStart(j))return `เวลาต้องไม่ก่อนวันที่แจ้งงาน ${thDT(jobStart(j))}`;
 if(v>nowL(5))return 'เวลาที่เสร็จต้องไม่อยู่ในอนาคต';
 return '';
}
function advance(id,dir){const j=S.jobs.find(x=>x.id===id),r=route(j);UI.edit=null;UI.skip=null;
 if(j.hold&&dir>0){toast(`งานอยู่ในสถานะ ${j.hold==='cancel'?'Cancelled':'Pending'} กด "ดำเนินการต่อ" ก่อน`);return;}
 if(dir>0&&!isDone(j)){const el=document.getElementById('j-at'),bel=document.getElementById('j-by');
  if(markDone(j,j.step,el?el.value:nowL(0),bel?bel.value.trim():'',el,bel,false))return;
  toast(isDone(j)?`${j.id} ปิดงานแล้ว`:`บันทึกแล้ว ${j.id} ไปยังขั้นตอน (${r[j.step]}) ${STEPS[r[j.step]].n}`);}
 if(dir<0&&j.step>0){const i=j.step-1;j.times[i]='';if(j.by)j.by[i]='';syncStep(j);j.log.push({d:nowL(0),t:`ย้อนกลับไปที่ (${r[i]}) ${STEPS[r[i]].n}`});toast(`${j.id} ย้อนกลับไปขั้นตอน (${r[i]})`);}
 save();render();}
function markDone(j,i,v,by,el,bel,skip){const r=route(j),sc=r[i],er=checkTime(j,i,v);
 if(er){el&&el.classList.add('err');toast(er);return true;}
 if(sc==='05'&&!(j.qfiles&&j.qfiles.length)){toast('กรุณาแนบไฟล์ใบเสนอราคาอย่างน้อย 1 ไฟล์ก่อน');return true;}
 if(sc==='08'&&!by){bel&&bel.classList.add('err');toast('ขั้นตอนนี้ใครก็ทำได้ กรุณาระบุชื่อผู้ดำเนินการ');return true;}
 j.by=j.by||[];j.by[i]=by;j.times[i]=v;j.log.push({d:v,t:`${skip?'บันทึกข้ามขั้นตอน: ':''}เสร็จ (${sc}) ${STEPS[sc].n}${by?' โดย '+by:''}`});syncStep(j);return false;}
function saveSkip(id,i){const j=S.jobs.find(x=>x.id===id);if(route(j)[i]!=='08'){toast('บันทึกข้ามขั้นตอนได้เฉพาะ 08 In-house Fabrication');return;}const el=document.getElementById('st-'+i),bel=document.getElementById('sb-'+i);
 if(markDone(j,i,el.value,bel.value.trim(),el,bel,true))return;UI.skip=null;save();render();
 const code=route(j)[i];toast(isDone(j)?`${j.id} ครบทุกขั้นตอน ปิดงานแล้ว`:`บันทึกข้ามขั้นตอน (${code}) แล้ว ขั้นตอนปัจจุบันยังเป็น (${cur(j)})`);}
function unmark(id,i){const j=S.jobs.find(x=>x.id===id),code=route(j)[i];if(!confirm(`ลบการบันทึกขั้นตอน (${code})?`))return;
 j.times[i]='';if(j.by)j.by[i]='';syncStep(j);j.log.push({d:nowL(0),t:`ลบการบันทึกขั้นตอน (${code}) ${STEPS[code].n}`});UI.edit=null;save();render();toast(`ลบการบันทึก (${code}) แล้ว`);}
function saveTime(id,i){const j=S.jobs.find(x=>x.id===id),el=document.getElementById('te-'+i),v=el.value,er=checkTime(j,i,v);
 if(er){el.classList.add('err');toast(er);return;}
 const code=route(j)[i],bv=document.getElementById('tb-'+i).value.trim();j.by=j.by||[];
 if(code==='08'&&!bv){document.getElementById('tb-'+i).classList.add('err');toast('กรุณาระบุชื่อผู้ดำเนินการ');return;}
 const old=j.times[i],ob=j.by[i]||'';let ch=false;
 if(v!==old){j.times[i]=v;j.log.push({d:nowL(0),t:`แก้ไขเวลาเสร็จ (${code}) จาก ${old?thDT(old):'–'} เป็น ${thDT(v)}`});ch=true;}
 if(bv!==ob){j.by[i]=bv;j.log.push({d:nowL(0),t:`แก้ไขผู้ดำเนินการ (${code}) จาก ${ob||'–'} เป็น ${bv||'–'}`});ch=true;}
 if(ch){save();toast('แก้ไขเรียบร้อย');}
 UI.edit=null;render();}
function routeOk(j,k){const a=route(j),b=ROUTES[k].s;return b.length>j.step&&a.every((c,i)=>!j.times[i]||b[i]===c);}
function setRoute(id,k){const j=S.jobs.find(x=>x.id===id);j.route=k;j.sj='';j.log.push({d:nowL(0),t:'เปลี่ยนเส้นทางงานเป็น: '+ROUTES[k].n});save();render();}

/* ================= MAINTENANCE : DASHBOARD ================= */
function vMtDash(){
 const A=S.assets,cnt=k=>A.filter(a=>a.st===k).length;
 const open=S.cms.filter(c=>c.status!=='ปิดงาน').sort((a,b)=>b.urg-a.urg||diff(a.created,b.created));
 const pm=S.plans.map(p=>({p,s:pmState(p)})).filter(x=>x.s.dl<=7).sort((a,b)=>a.s.dl-b.s.dl);
 const pmOver=pm.filter(x=>x.s.dl<0).length;
 const low=S.parts.filter(p=>p.stock<=p.min);
 return `<h1>ภาพรวมงานซ่อมบำรุง</h1><p class="sub">ข้อมูล ณ วันที่ ${thDate(TODAY_S)}</p>
 <div class="kpis">${kpi('เครื่องจักรทั้งหมด',A.length,'var(--ink)')}${kpi('เดินเครื่อง',cnt('run'),'var(--ok)')}${kpi('หยุด / เสีย',cnt('down'),'var(--bad)')}${kpi('อยู่ระหว่าง PM',cnt('pm'),'var(--warn)')}${kpi('รอ User พิจารณาราคา',S.cms.filter(c=>c.costReq&&['pending','hold'].includes(c.costReq.status)).length,'var(--bad)')}${kpi('แจ้งซ่อมค้าง',open.length,'var(--t2)')}${kpi('PM เกินกำหนด',pmOver,'var(--bad)')}</div>
 <div class="cols mt">
  <div class="card"><h3>สถานะเครื่องจักรตามพื้นที่</h3>
   ${Object.entries(ZONES).map(([z,zn])=>{const ms=A.filter(a=>a.z===z),ab=ms.filter(a=>a.st!=='run');return `<div style="font-size:13.5px;font-weight:600">${zn} <span class="m">(${ms.length} เครื่อง)</span></div><div class="mini">${Object.entries(MST).map(([k,v])=>{const n=ms.filter(a=>a.st===k).length;return n?chip(v[0]+' '+n,v[1]):'';}).join(' ')}${ab.map(a=>`<button style="--c:${MST[a.st][2]}" onclick="openMachine('${a.id}')" title="${esc(a.name)}: ${MST[a.st][0]}">${a.id}</button>`).join('')}</div>`;}).join('')}
   <div class="legend" style="margin-top:0">${Object.values(MST).map(v=>`<span><b style="background:${v[2]}"></b>${v[0]}</span>`).join('')}</div></div>
  <div class="card"><div class="row between"><h3>แจ้งซ่อมที่ยังเปิดอยู่</h3><button class="btn sm" onclick="go('cm')">ดูทั้งหมด</button></div>
   ${open.length?open.map(c=>`<div class="li" onclick="openCM('${c.id}')"><div><b>${c.id}</b> ${esc(c.m)}<div class="m">${esc(c.need)}</div></div><div style="text-align:right">${uChip(c.urg)}<div class="m">${c.status}</div></div></div>`).join(''):'<p class="empty">ไม่มีงานค้าง</p>'}</div>
  <div class="card"><div class="row between"><h3>PM ค้าง และครบกำหนดใน 7 วัน</h3><button class="btn sm" onclick="go('plan')">ดูแผน PM</button></div>
   ${pm.length?pm.map(({p,s})=>`<div class="li" onclick="openMachine('${p.m}')"><div><b>${p.m}</b> ${esc(p.task)}<div class="m">ผู้รับผิดชอบ ${esc(p.who)}</div></div><div>${chip(s.t,s.c)}</div></div>`).join(''):'<p class="empty">ไม่มี PM ที่ใกล้ครบกำหนด</p>'}</div>
  ${(()=>{const C=S.cms,cnt=k=>C.filter(c=>c.mcat===k).length,b=cnt('01 Breakdown'),ab=cnt('02 Abnormality');
   const sys=MCATS['01 Breakdown'].map(([k,v])=>[k+' '+v,C.filter(c=>mjtsOf(c).includes(k)).length]),mx=Math.max(1,...sys.map(x=>x[1]));
   const cl=C.filter(c=>c.mcat==='01 Breakdown'&&c.status==='ปิดงาน'&&c.start&&c.end),mttr=cl.length?cl.reduce((x,c)=>x+hrs(c.start,c.end),0)/cl.length:null;
   return `<div class="card"><h3>แจ้งซ่อมแยกตาม Category</h3>${Object.keys(MCATS).map(k=>`<div class="hbar"><span>${k}</span><div class="prog"><i style="width:${cnt(k)/Math.max(1,C.length)*100}%;background:${k.startsWith('01')?'var(--bad)':k.startsWith('02')?'var(--warn)':'var(--info)'}"></i></div><b>${cnt(k)}</b></div>`).join('')}
   <p class="note">สัดส่วนพบความผิดปกติก่อนเสีย (02 ÷ (01+02)): <b>${b+ab?Math.round(ab/(b+ab)*100):0}%</b> ยิ่งสูงยิ่งดี | MTTR งาน 01 ที่ปิดแล้ว: <b>${mttr===null?'–':durTxt(mttr)}</b> (${cl.length} งาน)</p>
   <h3 style="margin-top:14px">ระบบที่เสีย (01 Breakdown, ช่างยืนยันแล้ว)</h3>${C.filter(c=>['01 Breakdown','02 Abnormality'].includes(c.mcat)&&!mjtsOf(c).length).length?`<p class="note" style="margin:0 0 6px">รอช่างยืนยัน Job Type ${C.filter(c=>['01 Breakdown','02 Abnormality'].includes(c.mcat)&&!mjtsOf(c).length).length} งาน</p>`:''}${sys.map(([k,n])=>`<div class="hbar"><span>${k}</span><div class="prog"><i style="width:${n/mx*100}%;background:var(--bad)"></i></div><b>${n}</b></div>`).join('')}</div>`;})()}
  
 </div>`;
}

/* ================= ASSET ================= */
function vAsset(){const A=UI.A;
 return `<h1>Asset Management</h1><p class="sub">ทะเบียนเครื่องจักร คลิกเพื่อดูประวัติ PM แจ้งซ่อม และอะไหล่ที่เกี่ยวข้อง</p>
 <div class="card"><div class="filters">
  <input type="search" placeholder="ค้นหารหัส ชื่อ รุ่น หรือผู้ผลิต" value="${esc(A.q)}" oninput="UI.A.q=this.value;fillAssets()" aria-label="ค้นหา">
  <select onchange="UI.A.z=this.value;fillAssets()" aria-label="พื้นที่">${opt([['','ทุกพื้นที่'],...Object.entries(ZONES)],A.z)}</select>
  <select onchange="UI.A.st=this.value;fillAssets()" aria-label="สถานะ">${opt([['','ทุกสถานะ'],...Object.entries(MST).map(([k,v])=>[k,v[0]])],A.st)}</select>
  <span></span></div><div id="al"></div></div>`;
}
function fillAssets(){const el=document.getElementById('al');if(!el)return;const A=UI.A,q=A.q.trim().toLowerCase();
 const l=S.assets.filter(a=>(!A.z||a.z===A.z)&&(!A.st||a.st===A.st)&&(!q||[a.id,a.name,a.model,a.maker,a.wi,a.line].join(' ').toLowerCase().includes(q)));
 el.innerHTML=l.length?`<p class="note" style="margin:0 0 8px">พบ ${l.length} เครื่อง</p><div class="tw"><table><thead><tr><th>รหัส</th><th>ชื่อเครื่องจักร</th><th>รุ่น / ผู้ผลิต</th><th>พื้นที่</th><th>WI-TPM</th><th>สถานะ</th><th>PM ถัดไป</th><th>แจ้งซ่อมค้าง</th></tr></thead><tbody>${l.map(a=>{
  const ps=S.plans.filter(p=>p.m===a.id).map(p=>nextDue(p)).sort()[0];const oc=S.cms.filter(c=>c.m===a.id&&c.status!=='ปิดงาน').length;
  return `<tr class="click" onclick="openMachine('${a.id}')"><td class="id">${a.id}</td><td>${esc(a.name)}</td><td>${esc(a.model)}<div class="m">${esc(a.maker)}</div></td><td>${ZONES[a.z]}${a.line?`<div class="m">${esc(a.line)}</div>`:''}</td><td style="white-space:nowrap">${esc(a.wi||'–')}</td><td>${mstChip(a.st)}</td><td style="white-space:nowrap">${ps?thDate(ps):'–'}</td><td>${oc?chip(oc+' รายการ','bad'):'–'}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="empty">ไม่พบเครื่องจักรที่ตรงกับเงื่อนไข</p>';
}
function openMachine(id){UI.modal={k:'mc',id};renderModal();}
function mMachine(a){
 const pl=S.plans.filter(p=>p.m===a.id), cm=S.cms.filter(c=>c.m===a.id).sort((x,y)=>diff(y.created,x.created)), pt=S.parts.filter(p=>p.for.includes(a.id)), jb=S.jobs.filter(j=>j.m===a.id);
 return `<div class="row"><span class="id">${a.id}</span>${mstChip(a.st)}</div>
 <h2>${esc(a.name)}</h2>
 <div class="info"><div><small>รุ่น</small>${esc(a.model)}</div><div><small>ผู้ผลิต</small>${esc(a.maker)}</div><div><small>พื้นที่</small>${ZONES[a.z]}${a.line?' / '+esc(a.line):''}</div><div><small>WI-TPM</small>${esc(a.wi||'–')}</div>
  <div><small>เปลี่ยนสถานะเครื่อง</small><select onchange="setMSt('${a.id}',this.value)">${opt(Object.entries(MST).map(([k,v])=>[k,v[0]]),a.st)}</select></div></div>
 <div class="sec"><h3>แผน PM</h3>${pl.length?`<div class="tw"><table><thead><tr><th>รายการ</th><th>ทุก</th><th>ครบกำหนด</th><th>สถานะ</th></tr></thead><tbody>${pl.map(p=>{const s=pmState(p);return `<tr><td>${esc(p.task)}</td><td>${p.freq} วัน</td><td>${thDate(nextDue(p))}</td><td>${chip(s.t,s.c)}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="empty">ยังไม่มีแผน PM</p>'}</div>
 ${csSec(a,cm)}
 <div class="sec"><h3>ประวัติแจ้งซ่อม</h3>${cm.length?cm.map(c=>`<div class="li" onclick="openCM('${c.id}')"><div><b>${c.id}</b> ${esc(c.need)}<div class="m">${thDate(c.created)} ${c.tech?'ช่าง '+esc(c.tech):''}</div></div><div>${chip(c.status,c.status==='ปิดงาน'?'ok':'warn')}</div></div>`).join(''):'<p class="empty">ไม่มีประวัติแจ้งซ่อม</p>'}</div>
 ${jb.length?`<div class="sec"><h3>งานออกแบบและผลิตที่เกี่ยวกับเครื่องนี้</h3>${jb.map(j=>`<div class="li" onclick="openJob('${j.id}')"><div><b>${j.id}</b> ${esc(j.need)}</div><div>${pct(j)}%</div></div>`).join('')}</div>`:''}
 <div class="actions"><button class="btn pri" onclick="reqFor('${a.id}')">แจ้งซ่อมเครื่องนี้</button></div>`;
}
function csSec(a,cm){const its=pmItemsOf(a.id);if(!its.length)return `<div class="sec"><h3>หัวข้อ PM ตาม Check sheet</h3><p class="empty">ยังไม่มี Check sheet ในระบบ${a.wi?' ('+esc(a.wi)+')':''}</p></div>`;
 const hit={};cm.forEach(c=>(c.pmLink&&c.pmLink.items||[]).forEach(x=>{(hit[x.id]=hit[x.id]||{A:0,B:0})[x.res]++;}));
 const tb=l=>`<div class="tw"><table><thead><tr><th>อุปกรณ์</th><th>อาการ (อ้างอิง TPM)</th><th>รอบ</th><th>งานซ่อมที่เกี่ยวข้อง</th></tr></thead><tbody>${l.map(i=>{const h=hit[i.id];return `<tr title="เกณฑ์ TPM: ${esc(i.o)}"><td><b>${esc(i.comp)}</b><div class="m">${esc(i.sec)}</div></td><td>${esc(i.t)}</td><td style="white-space:nowrap">${frqTxt(i.f)}</td><td style="white-space:nowrap">${h?(h.A?chip('ทำแล้วยังเสีย '+h.A,'bad'):'')+' '+(h.B?chip('เลยรอบ '+h.B,'warn'):''):'<span class="m">–</span>'}</td></tr>`;}).join('')}</tbody></table></div>`;
 const T=its.filter(i=>i.tech),O=its.filter(i=>!i.tech);
 return `<div class="sec"><h3>หัวข้อ PM ตาม Check sheet ${esc(wiKey(a.wi))} <span class="m">(${its.length} หัวข้อ)</span></h3>${T.length?`<details open><summary>ช่าง (Technician) ${T.length} หัวข้อ</summary>${tb(T)}</details>`:''}${O.length?`<details ${T.length?'':'open'}><summary>Operator (TPM) ${O.length} หัวข้อ</summary>${tb(O)}</details>`:''}</div>`;}
function setMSt(id,st){asset(id).st=st;save();render();toast(`${id} เปลี่ยนสถานะเป็น "${MST[st][0]}"`);}
function reqFor(id){UI.prefill={m:id,target:'cm'};closeModal();go('request');}

/* ================= MAP ================= */
function vMap(){
 const abn=!!UI.mapAbn;
 return `<h1>Machine Mapping</h1><p class="sub">เครื่องจักร ${S.assets.length} เครื่อง แยกตามพื้นที่และประเภทเครื่อง จุดสีแต่ละจุดคือเครื่อง 1 เครื่อง คลิกเพื่อดูรายละเอียด</p>
 <div class="row between" style="margin-bottom:12px"><div class="legend" style="margin:0">${Object.values(MST).map(v=>`<span><b style="background:${v[2]}"></b>${v[0]}</span>`).join('')}<span>วงขอบแดง = มีแจ้งซ่อมค้าง</span></div>
 <label class="sw"><input type="checkbox" ${abn?'checked':''} onchange="UI.mapAbn=this.checked;render()"> แสดงเฉพาะเครื่องที่ผิดปกติ / มีแจ้งซ่อมค้าง</label></div>
 <div class="zones">${Object.entries(ZONES).map(([z,zn])=>{const ms=S.assets.filter(a=>a.z===z),open=new Set(S.cms.filter(c=>c.status!=='ปิดงาน').map(c=>c.m));
  const cnt=k=>ms.filter(a=>a.st===k).length, bad=a=>a.st!=='run'||open.has(a.id);
  const types={};ms.forEach(a=>{if(!abn||bad(a))(types[a.name]=types[a.name]||[]).push(a);});
  return `<section class="zone"><h3>${zn}<span>${ms.length} เครื่อง</span></h3>
   <div class="row" style="gap:6px;margin-bottom:8px">${Object.entries(MST).map(([k,v])=>cnt(k)?chip(v[0]+' '+cnt(k),v[1]):'').join('')}</div>
   ${Object.keys(types).length?`<div class="mtypes">${Object.entries(types).map(([n,arr])=>`<div class="mtype"><span class="mtn" title="${esc(n)}">${esc(n)}</span><span class="mtc">${arr.length}</span><span class="dots">${arr.map(a=>`<button class="mdot${open.has(a.id)?' oc':''}" style="--c:${MST[a.st][2]}" title="${esc(a.id)} | ${MST[a.st][0]}${open.has(a.id)?' | มีแจ้งซ่อมค้าง':''}" aria-label="${esc(a.id)}" onclick="openMachine('${a.id}')"></button>`).join('')}</span></div>`).join('')}</div>`:'<p class="empty">ไม่มีเครื่องที่ผิดปกติ</p>'}</section>`;}).join('')}</div>`;}


/* ================= SCHEDULE ================= */
function vSchedule(){
 const {y,m}=UI.cal, first=new Date(y,m,1), start=new Date(y,m,1-first.getDay()), mS=iso(first), mE=iso(new Date(y,m+1,0));
 const ev={};
 S.plans.forEach(p=>{let dt=nextDue(p);while(diff(dt,mE)<=0){if(diff(dt,mS)>=0)(ev[dt]=ev[dt]||[]).push({p,first:dt===nextDue(p)});dt=addDays(dt,p.freq);}});
 let cells='';
 for(let i=0;i<42;i++){const x=new Date(start);x.setDate(start.getDate()+i);const s=iso(x),inM=x.getMonth()===m;
  if(i>=35&&!inM&&x.getDay()===0)break;
  cells+=`<div class="${inM?'':'out'} ${s===TODAY_S?'today':''}"><span class="n">${x.getDate()}</span>${(ev[s]||[]).map(e=>{const cls=e.first&&diff(s,TODAY_S)<0?'bad':(e.first&&diff(s,TODAY_S)===0?'warn':'');return `<button class="ev ${cls}" onclick="openMachine('${e.p.m}')" title="${e.p.m}: ${esc(e.p.task)} (${esc(e.p.who)})">${e.p.m} ${esc(e.p.task)}</button>`;}).join('')}</div>`;}
 const total=Object.values(ev).reduce((a,b)=>a+b.length,0);
 return `<h1>Maintenance Schedule</h1><p class="sub">ปฏิทินงาน PM คำนวณจากแผน PM (วันที่ทำล่าสุด + ความถี่) สีแดง = เลยกำหนดแล้วยังไม่ได้ทำ</p>
 <div class="card"><div class="row between" style="margin-bottom:12px">
  <div class="row"><button class="btn sm" onclick="calMove(-1)" aria-label="เดือนก่อน">‹ เดือนก่อน</button><h3 style="margin:0;min-width:150px;text-align:center">${TH_MF[m]} ${y+543}</h3><button class="btn sm" onclick="calMove(1)" aria-label="เดือนถัดไป">เดือนถัดไป ›</button><button class="btn sm" onclick="UI.cal={y:TODAY.getFullYear(),m:TODAY.getMonth()};render()">วันนี้</button></div>
  <span class="m">${total} งาน PM ในเดือนนี้</span></div>
  <div class="calw"><div class="cal">${['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'].map(h=>`<div class="h">${h}</div>`).join('')}${cells}</div></div></div>`;
}
function calMove(n){let {y,m}=UI.cal;m+=n;if(m<0){m=11;y--;}if(m>11){m=0;y++;}UI.cal={y,m};render();}

/* ================= PLAN ================= */
function vPlan(){
 const l=S.plans.slice().sort((a,b)=>diff(nextDue(a),nextDue(b))),np=UI.npPre||{};UI.npPre=null;
 return `<h1>Maintenance Plan</h1><p class="sub">แผนบำรุงรักษาเชิงป้องกัน (PM) เรียงตามวันครบกำหนด กด "บันทึกว่าทำแล้ว" เพื่อเลื่อนรอบถัดไปอัตโนมัติ</p>
 <div class="card"><div class="tw"><table><thead><tr><th>รหัส</th><th>เครื่องจักร</th><th>รายการ PM</th><th>ความถี่</th><th>ทำล่าสุด</th><th>ครบกำหนด</th><th>สถานะ</th><th>ผู้รับผิดชอบ</th><th></th></tr></thead><tbody>
 ${l.map(p=>{const s=pmState(p),a=asset(p.m);return `<tr><td class="id">${p.id}</td><td><b>${p.m}</b><div class="m">${a?esc(a.name):''}</div></td><td>${esc(p.task)}</td><td>ทุก ${p.freq} วัน</td><td style="white-space:nowrap">${thDate(p.last)}</td><td style="white-space:nowrap">${thDate(nextDue(p))}</td><td>${chip(s.t,s.c)}</td><td>${esc(p.who)}</td><td><button class="btn sm" onclick="pmDone('${p.id}')">บันทึกว่าทำแล้ว</button></td></tr>`;}).join('')}
 </tbody></table></div></div>
 <div class="card mt"><h3>เพิ่มแผน PM</h3><div class="fgrid">
  <label class="f">เครื่องจักร<select id="np-m">${mOpts(np.m||'')}</select></label>
  <label class="f">รายการ PM<input id="np-t" placeholder="เช่น ตรวจเช็คระดับน้ำมัน" value="${esc(np.t||'')}"></label>
  <label class="f">ความถี่ (วัน)<input id="np-f" type="number" min="1" value="30"></label>
  <label class="f">ผู้รับผิดชอบ<select id="np-w">${opt(TECHS.map(t=>[t,t]),'')}</select></label>
 </div><div class="actions"><button class="btn pri" onclick="addPlan()">เพิ่มแผน PM</button></div></div>`;
}
function pmDone(id){const p=S.plans.find(x=>x.id===id);(S.pmLog=S.pmLog||[]).push({plan:p.id,m:p.m,due:nextDue(p),done:TODAY_S});p.last=TODAY_S;save();render();toast(`บันทึก ${p.id} แล้ว รอบถัดไป ${thDate(nextDue(p))}`);}
function addPlan(){const t=document.getElementById('np-t'),f=+document.getElementById('np-f').value;
 if(!t.value.trim()){t.classList.add('err');toast('กรอกรายการ PM ก่อนเพิ่มแผน');return;}
 if(!(f>0)){toast('ความถี่ต้องมากกว่า 0 วัน');return;}
 const id='PM-'+pad(++S.seq.PM);S.plans.push({id,m:document.getElementById('np-m').value,task:t.value.trim(),freq:f,last:TODAY_S,who:document.getElementById('np-w').value});
 save();render();toast(`เพิ่มแผน ${id} แล้ว`);}

/* ================= SPARE ================= */
/* ================= CORRECTIVE MAINTENANCE ================= */
const urgCol=u=>URG[u][1]==='bad'?'var(--bad)':URG[u][1]==='warn'?'var(--warn)':'var(--idle)';
function vCM(){
 return `<div class="row between"><div><h1>Corrective Maintenance</h1><p class="sub">รายการแจ้งซ่อมทั้งหมด แยกตามสถานะ คลิกการ์ดเพื่ออัปเดตงาน</p></div>
 <div class="row"><button class="btn pri" onclick="UI.prefill={target:'cm'};go('request')">แจ้งซ่อมใหม่</button></div></div>
 <div class="seg" style="margin-bottom:10px">${[['','ทั้งหมด'],...Object.keys(MCATS).map(c=>[c,c])].map(([v,t])=>`<button class="${(UI.cmCat||'')===v?'on':''}" onclick="UI.cmCat='${v}';render()">${t} (${S.cms.filter(c=>!v||c.mcat===v).length})</button>`).join('')}</div>
 <div class="kb">${CMST.map(st=>{let l=S.cms.filter(c=>c.status===st&&(!UI.cmCat||c.mcat===UI.cmCat)).sort((a,b)=>b.urg-a.urg||diff(a.created,b.created));const tot=l.length;
  if(st==='ปิดงาน')l=l.sort((a,b)=>diff(b.closed,a.closed)).slice(0,6);
  return `<div class="kcol"><h3><span><span class="dot" style="--c:${CMC[st]}"></span> ${st}</span><span>${tot}</span></h3>${l.map(c=>`<button class="kcard" style="--c:${urgCol(c.urg)}" onclick="openCM('${c.id}')"><b>${c.id}</b> ${c.m||esc(c.mname)}<div class="m">${esc(mtLabel(c))}</div><div>${esc(c.need)}</div><div class="m">${st==='ปิดงาน'?'ใช้เวลา '+durTxt(hrs(c.start,c.end)):'ความคืบหน้า '+cmPct(c)+'% | แจ้ง '+thDate(c.created)} ${c.tech?'ช่าง '+esc(c.tech):'ยังไม่มีผู้รับงาน'}</div><div class="row" style="gap:4px;margin-top:4px">${uChip(c.urg)}${c.tpm?chip('TPM','tpm'):''}${MLIFE[c.mlife]?chip(MLIFE[c.mlife][0],'info'):''}${c.costReq?chip(CR_ST[c.costReq.status][0].replace(' (ยกเลิก)','')+(c.cost?' ฿'+money(c.cost):''),CR_ST[c.costReq.status][1]):''}${!c.tAssess&&c.status!=='ปิดงาน'?chip('รอช่างประเมิน','warn'):''}</div></button>`).join('')||'<p class="m" style="margin:8px 0 0">ไม่มีรายการ</p>'}${tot>l.length?'<p class="m">แสดง 6 รายการล่าสุด</p>':''}</div>`;}).join('')}</div>`;
}
function openCM(id){UI.cmEdit=null;UI.modal={k:'cm',id};renderModal();}
function cmPanels(c,code,editable){const ro=editable?'':' disabled';
 if(code==='M1')return assessPanel(c,ro);
 if(code==='M2')return `<div class="xbox"><div class="fgrid">
  <label class="f">Category<select id="cm-mc" onchange="syncJtChk(this,'cm-mjbox','cm-mj');document.getElementById('cm-pmbox').hidden=!pmRelCat({mcat:this.value})"${ro}>${opt(Object.keys(MCATS).map(x=>[x,x]),c.mcat)}</select></label>
  <div class="f req wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">Job Type (ระบบที่เสียจริง เลือกได้หลายข้อ)${!mjtsOf(c).length&&(c.sugJts||[]).length?` <span class="chip warn">ติ๊กไว้ให้จากอาการที่แจ้ง: ${c.sugJts.join(', ')}</span>`:''}${jtChecks(c.mcat,mjtsOf(c).length?mjtsOf(c):(c.sugJts||[]),'cm-mj','cm-mjbox',ro)}</div>
  ${cmCur(c)==='M5'||c.status==='ปิดงาน'?(c.pmLink?`<div class="f wide m" style="font-weight:400">เทียบหัวข้อ PM: ${esc(pmLinkTxt(c))} <small>(ยืนยัน/แก้ไขในขั้น M5)</small></div>`:''):pmBox(c,ro,'M2')}
  <label class="f wide">รายละเอียดอาการ / สาเหตุที่พบจริง<textarea id="cm-rc" placeholder="สิ่งที่ตรวจพบ"${ro}>${esc(c.rcause)}</textarea></label></div></div>`;
 if(code==='M3')return costPanel(c);
 if(code==='M5')return `<div class="xbox"><div class="fgrid">
  <label class="f req">เวลาเริ่มซ่อม<input id="cm-s" type="datetime-local" value="${c.start}" oninput="updDur('cm')"${ro}></label>
  <label class="f req">เวลาซ่อมเสร็จ<input id="cm-e" type="datetime-local" value="${c.end}" oninput="updDur('cm')"${ro}></label>
  <div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);display:flex;flex-direction:column;gap:5px">เวลาที่ใช้ซ่อม<div class="dur" id="cm-dur">${durTxt(hrs(c.start,c.end))}</div></div>
  <label class="f req wide">วิธีการแก้ไข<textarea id="cm-fx" placeholder="สิ่งที่ทำเพื่อแก้ไข อะไหล่ที่เปลี่ยน ผลการทดสอบ"${ro}>${esc(c.fix)}</textarea></label>
  ${pmBox(c,ro,'M5')}</div></div>`;
 return '';}
function mCM(c){const a=asset(c.m),r=cmRoute(c),cur=cmCur(c),p=cmPct(c),closed=c.status==='ปิดงาน';
 const canRoute=!closed&&!(c.mdone||{}).M3&&!(c.costReq&&c.costReq.status==='pending');
 const steps=r.map((k,i)=>{const d=(c.mdone||{})[k],state=d?'done':k===cur&&!closed?'cur':'';const s=MSTEPS[k];
  return `<li class="st ${state}${i===r.length-1?' last':''}"><span class="sd">${d?'✓':i+1}</span><div><b><span class="code">(${k})</span>${s.n}</b><small>ครอบคลุม: ${s.inc}</small>
   ${d?`<div class="tdone">เสร็จ ${thDT(d.t)}${d.by?' โดย '+esc(d.by):''}</div>`:state==='cur'?`<div class="tdone cur">ขั้นตอนปัจจุบัน</div>`:''}</div><div></div></li>
   ${c.cancelled?'':(state==='cur'||(d&&UI.cmEdit===c.id+':'+k&&!closed))?`<li class="xp">${cmPanels(c,k,!closed)}${d?`<div class="actions" style="margin-top:6px"><button class="btn sm" onclick="UI.cmEdit=null;renderModal()">ยกเลิก</button><button class="btn sm pri" onclick="cmSave('${c.id}')">บันทึกการแก้ไข</button></div>`:''}</li>`
    :d&&cmSummary(c,k)?`<li class="xp"><div class="xsum"><span>${cmSummary(c,k)}</span>${closed?'':`<button class="lnk" onclick="UI.cmEdit='${c.id}:${k}';renderModal()">แก้ไข</button>`}</div></li>`:''}`;}).join('');
 return `<div class="row"><span class="id">${c.id}</span>${uChip(c.urg)}${c.tpm?chip('แก้ไข TPM','tpm'):''}${MLIFE[c.mlife]?chip(MLIFE[c.mlife][0],'info'):''}${chip(c.cancelled?'ไม่ดำเนินการ':c.status,closed?(c.cancelled?'':'ok'):'warn')}</div>
 <h2>${esc(c.need)}</h2>
 <div class="info"><div><small>ผู้แจ้ง</small>${esc(c.user.name)}</div><div><small>วันที่แจ้ง</small>${c.repAt?thDT(c.repAt):thDate(c.created)}</div><div><small>พื้นที่</small>${esc(c.user.area)}</div><div><small>แผนก</small>${esc(c.user.dept)}</div>
  <div><small>เครื่องจักร</small>${esc(mName(c))} ${a?mstChip(a.st):''}</div><div><small>Machine Code</small>${esc(mModel(c))}</div><div><small>Category / Job Type</small>${esc(mtLabel(c))}</div><div><small>ช่าง</small>${esc(c.tech||'–')}</div>
  <div class="wide"><small>สาเหตุเบื้องต้น (ตอนแจ้ง)</small>${esc(c.cause||'–')}</div>
  ${(c.syms&&c.syms.length)?`<div class="wide"><small>อาการที่ผู้แจ้งพบ</small>${c.syms.map(k=>chip(SYM[k]?SYM[k].t:k,'info')).join(' ')}${c.alarm?' '+chip('Alarm: '+esc(c.alarm),'bad'):''}</div>`:''}
  ${(c.photos&&c.photos.length)?`<div class="wide"><small>รูป / วิดีโอที่แนบ</small>${c.photos.map(x=>ico('clip')+esc(x.name)).join(', ')}</div>`:''}</div>
 <div class="flowwrap">
  <div class="gauge"><div class="v">${p}%</div><div class="l">${closed?(c.cancelled?'ไม่ดำเนินการ (ปิดงาน)':'ปิดงานเรียบร้อย'):`ขั้นที่ ${r.indexOf(cur)+1} จาก ${r.length}`}</div>
   <div class="prog"><i style="width:${p}%"></i></div>
   <div class="l">เส้นทางงานซ่อม</div>
   <select onchange="setCmRoute('${c.id}',this.value)" ${canRoute?'':'disabled'} aria-label="เส้นทางงานซ่อม">${opt(Object.entries(MROUTES).map(([k,v])=>[k,v.n]),c.mroute||'fix')}</select>
   <div class="l" style="font-size:12px">${canRoute?'เลือกได้จนกว่าจะส่งใบเสนอราคา':'เส้นทางถูกล็อกแล้ว'}</div></div>
  <ol class="flow"><li class="st done reg"><span class="sd">✓</span><div><b><span class="code">(M0)</span>Registration – รับแจ้ง</b><small>บันทึกอัตโนมัติเมื่อแจ้งซ่อม ${c.repAt?thDT(c.repAt):thDate(c.created)}</small></div><div></div></li>${steps}</ol>
 </div>
 <div class="actions">${a?`<button class="btn" onclick="openMachine('${a.id}')">ดูข้อมูลเครื่องจักร</button>`:''}
  ${closed?'':`<button class="btn" onclick="cmBack('${c.id}')" ${r.indexOf(cur)<=0?'disabled':''}>ย้อนกลับ 1 ขั้น</button><button class="btn" onclick="cmSave('${c.id}')">บันทึกข้อมูล</button>
  <button class="btn pri" onclick="cmAdvance('${c.id}')" ${cur==='M3'&&!(c.costReq&&c.costReq.status==='approved')?'disabled title="รอ User อนุมัติ"':''}>${cur==='M5'?'ปิดงาน':'บันทึกว่าเสร็จ: ('+cur+') '+MSTEPS[cur].n.split(' – ')[1]}</button>`}</div>
 <details class="sec"><summary>ประวัติการดำเนินงาน (${(c.log||[]).length})</summary><ul class="log">${(c.log||[]).slice().reverse().map(l=>`<li>${fmtLogD(l.d)} – ${esc(l.t)}</li>`).join('')}</ul></details>`;}
function cmSummary(c,k){const t=c.tAssess;
 if(k==='M1')return `ช่าง: <b>${esc(c.tech||'–')}</b> | Job Level: <b>${t?URG[t.lvl][0]:'–'}</b>${t?' | '+esc(t.impact):''}${t&&t.est!=null?' | ประมาณ '+t.est+' ชม.':''}`;
 if(k==='M2')return `${esc(c.mcat||'–')} | <b>${esc(mjtTxt(c)||'–')}</b>${c.pmLink&&!(c.mdone||{}).M5?' | PM: '+esc(pmLinkTxt(c)):''}${c.rcause?' | สาเหตุ: '+esc(c.rcause):''}`;
 if(k==='M3')return `ใบเสนอราคา ${(c.qfiles||[]).length} ไฟล์${c.cost?' | '+money(c.cost)+' บาท':''}${c.costReq?' | '+CR_ST[c.costReq.status][0]+(c.costReq.decBy?' โดย '+esc(c.costReq.decBy):''):''}`;
 if(k==='M5')return `ซ่อม ${thDT(c.start)} – ${thDT(c.end)} (${durTxt(hrs(c.start,c.end))})${c.fix?' | '+esc(c.fix):''}${c.pmLink?' | PM: '+esc(pmLinkTxt(c)):''}`;
 return '';}
function cmSaveFields(c){const g=k=>document.getElementById(k);document.querySelectorAll('#mbody .err').forEach(x=>x.classList.remove('err'));
 if(g('tp-cm-t')){const tk=techsOf(g('mbody'),'cm-t');if(tk.includes('__dup')){g('tp-cm-t').classList.add('err');return 'เลือกช่างคนเดียวกันซ้ำ';}c.techs=tk;c.tech=tk.join(', ');}
 const lv=g('cm-lv'),imp=g('cm-imp'),est=g('cm-est');
 if(lv&&lv.value&&imp.value){const na={lvl:+lv.value,impact:imp.value,est:est.value===''?null:+est.value},o=c.tAssess||{};
  if(na.lvl!==o.lvl||na.impact!==o.impact||na.est!==o.est){c.tAssess=Object.assign(na,{by:(c.techs||[])[0]||'',at:nowL(0)});c.urg=na.lvl;cmLog(c,`ช่างประเมิน: Job Level ${URG[na.lvl][0]}, ${na.impact}${na.est!=null?', ประมาณ '+na.est+' ชม.':''}`);}}
 if(g('cm-mc')){c.mcat=g('cm-mc').value;c.mjts=[...document.querySelectorAll('#cm-mjbox [name="cm-mj"]:checked')].map(x=>x.value);c.mjt=c.mjts[0]||'';}
 if(g('cm-rc'))c.rcause=g('cm-rc').value.trim();
 if(g('cm-pmbox')&&!g('cm-pmbox').hidden){const items=[...document.querySelectorAll('#mbody [name="cm-pm"]:checked')].map(x=>({id:x.value,res:document.querySelector(`#mbody [data-pm="${x.value}"]`).value}));
  const ox=g('cm-pmx').checked,ot=ox?g('cm-pmo').value.trim():'',sy=ox?g('cm-pms').value:'',gp=ox?((document.querySelector('#mbody [name="cm-pmg"]:checked')||{}).value||'C'):'';
  const old=JSON.stringify(c.pmLink||null);c.pmLink=items.length||ot?{items,other:ot,sys:sy,gap:ot?gp:''}:null;if(JSON.stringify(c.pmLink)!==old&&c.pmLink)cmLog(c,'เทียบหัวข้อ PM: '+pmLinkTxt(c));}
 if(g('cm-s')){if(g('cm-s').value&&g('cm-e').value&&hrs(g('cm-s').value,g('cm-e').value)<0){g('cm-e').classList.add('err');return 'เวลาซ่อมเสร็จต้องอยู่หลังเวลาเริ่มซ่อม';}c.start=g('cm-s').value;c.end=g('cm-e').value;c.fix=g('cm-fx').value.trim();}
 return '';}
function cmSave(id){const c=S.cms.find(x=>x.id===id),er=cmSaveFields(c);if(er){toast(er);return;}cmLog(c,'บันทึกข้อมูล'+(UI.cmEdit&&UI.cmEdit.startsWith(id+':')?' (แก้ไขขั้นตอน '+UI.cmEdit.split(':')[1]+')':''));UI.cmEdit=null;save();render();toast(`บันทึกข้อมูล ${c.id} แล้ว`);}
function cmAdvance(id){const c=S.cms.find(x=>x.id===id),er=cmSaveFields(c);if(er){toast(er);return;}const k=cmCur(c),g=x=>document.getElementById(x);let msg='';
 if(k==='M1'){msg=techErr(c.techs||[]);if(msg)g('tp-cm-t')&&g('tp-cm-t').classList.add('err');else if(!c.tAssess){msg='ช่างต้องประเมิน Job Level และผลกระทบต่อการผลิตก่อน';['cm-lv','cm-imp'].forEach(x=>g(x)&&!g(x).value&&g(x).classList.add('err'));}}
 if(k==='M2'&&(MCATS[c.mcat]||[]).length&&!mjtsOf(c).length){msg='กรุณาเลือก Job Type (ระบบที่เสียจริง) อย่างน้อย 1 ข้อ';g('cm-mjbox')&&g('cm-mjbox').classList.add('err');}
 if((k==='M2'||k==='M5')&&!msg&&pmRelCat(c)){const L=c.pmLink,box=g('cm-pmbox');
  if(!L)msg=g('cm-pmx')&&g('cm-pmx').checked?'กรุณาเขียนจุดที่พบ (ไม่อยู่ในหัวข้อ PM)':'กรุณาระบุว่าอาการที่พบตรงกับหัวข้อ PM ใด หรือไม่อยู่ในหัวข้อ PM';
  else if(L.items.some(x=>!x.res))msg='กรุณาเลือกผลการทำ PM ของหัวข้อที่เลือก (ทำตามรอบแล้ว / เลยรอบ)';
  else if(L.other&&!L.sys)msg='กรุณาเลือกระบบ / ชิ้นส่วน ของอาการที่ไม่อยู่ในหัวข้อ PM';
  if(msg&&box)box.classList.add('err');}
 if(k==='M3'&&!(c.costReq&&c.costReq.status==='approved'))msg='ต้องรอ User อนุมัติใบเสนอราคาก่อน';
 if(k==='M5'){const miss=[['cm-s',c.start],['cm-e',c.end],['cm-fx',c.fix]].filter(x=>!x[1]);if(!c.rcause)miss.push(['cm-rc','']);
  if(miss.length){miss.forEach(x=>g(x[0])&&g(x[0]).classList.add('err'));msg='ปิดงานต้องกรอกสาเหตุที่พบจริง วิธีแก้ไข และเวลาเริ่ม–เสร็จ';}}
 if(msg){save();toast(msg);return;}
 const t=nowL(0);(c.mdone=c.mdone||{})[k]={t:k==='M5'&&c.end?c.end:t,by:(c.techs||[])[0]||''};cmLog(c,`เสร็จ (${k}) ${MSTEPS[k].n.split(' – ')[1]} โดย ${c.tech||'-'}`);cmSync(c);if(c.status==='ปิดงาน')cmLog(c,'ปิดงาน');let extra='';UI.cmEdit=null;
 if(c.status==='ปิดงาน'){c.closed=(c.end||t).slice(0,10);const a=asset(c.m),ns=c.cancelled||!a||!MLIFE[c.mlife]?'':MLIFE[c.mlife][2];if(ns&&a.st!==ns){a.st=ns;cmLog(c,`เปลี่ยนสถานะ ${a.id} เป็น "${MST[ns][0]}"`);extra=` และเปลี่ยน ${a.id} เป็น "${MST[ns][0]}"`;}else if(a&&a.st==='down'&&!S.cms.some(x=>x.m===a.id&&x.status!=='ปิดงาน')){a.st='run';extra=` และเปลี่ยน ${a.id} เป็น "เดินเครื่อง"`;}}
 save();render();toast(c.status==='ปิดงาน'?`ปิดงาน ${c.id} แล้ว${extra}`:`${c.id} ไปยังขั้นตอน (${cmCur(c)}) ${MSTEPS[cmCur(c)].n.split(' – ')[1]}`);}
function cmBack(id){const c=S.cms.find(x=>x.id===id),r=cmRoute(c),i=r.indexOf(cmCur(c));if(i<=0)return;const k=r[i-1];
 if(k==='M3'&&c.costReq){c.costReq.status='pending';delete c.costReq.decAt;delete c.costReq.decBy;}delete c.mdone[k];cmLog(c,`ย้อนกลับไปขั้นตอน (${k})`);cmSync(c);save();render();toast(`${c.id} ย้อนกลับไปขั้นตอน (${k})`);}
function setCmRoute(id,v){const c=S.cms.find(x=>x.id===id);cmSaveFields(c);cmLog(c,'เปลี่ยนเส้นทางงานเป็น: '+MROUTES[v].n);c.mroute=v;Object.keys(c.mdone||{}).forEach(k=>{if(!cmRoute(c).includes(k))delete c.mdone[k];});cmSync(c);save();render();toast(`${c.id} เส้นทาง: ${MROUTES[v].n}`);}

function updDur(k){k=k||'q';const s=document.getElementById(k+'-s'),e=document.getElementById(k+'-e'),o=document.getElementById(k+'-dur');
 if(s&&e&&o)o.textContent=durTxt(hrs(s.value,e.value));}


/* ================= MAINTENANCE : INTERNAL JOB (04–06) + CATEGORY HELPERS ================= */
function jtOpts(cat,cur){const a=MCATS[cat]||[];return a.length?`<option value="">– เลือก Job Type –</option>`+a.map(([k,v])=>`<option value="${k}" ${k===cur?'selected':''}>${k} ${v}</option>`).join(''):'<option value="">– ไม่มี Job Type –</option>';}
function syncJt(catEl,jtId,hintId){const c=catEl.value,el=document.getElementById(jtId);if(el){el.innerHTML=jtOpts(c,'');el.disabled=!(MCATS[c]||[]).length;}
 const h=hintId&&document.getElementById(hintId);if(h)h.textContent=c?MCAT_HINT[c]:'';}
function vMtNew(){
 return `<h1>สร้างงานซ่อมบำรุงภายใน</h1><p class="sub">สำหรับงาน 04 Preventive Maintenance, 05 Maintenance Improvement และ 06 Activity ที่ทีมซ่อมบำรุงสร้างเอง</p>
 <form id="mf" onsubmit="submitMtNew(event)" novalidate>
 <fieldset><legend>ประเภทงาน</legend><div class="fgrid">
  <label class="f req">Category<select name="mcat" onchange="syncJtChk(this,'mf-jtbox','mfjt','mf-hint')">${opt(MINT_CATS.map(c=>[c,c]),'04 Preventive Maintenance')}</select><span class="hint" id="mf-hint">${MCAT_HINT['04 Preventive Maintenance']}</span></label>
  <div class="f wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">Job Type (เลือกได้หลายข้อ)${jtChecks('04 Preventive Maintenance',[],'mfjt','mf-jtbox')}</div>
 </div></fieldset>
 <fieldset><legend>รายละเอียด</legend><div class="fgrid">
  <label class="f">เครื่องจักร<select name="m"><option value="">– ไม่ระบุ / หลายเครื่อง –</option>${mOpts(UI.prefill&&UI.prefill.m||'')}</select></label>
  <div class="f req wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">ช่างผู้รับผิดชอบ (อย่างน้อย ${MIN_TECH} คน)${techPick('mtech',[])}</div>
  <label class="f req wide">รายละเอียดงาน<textarea name="need" placeholder="เช่น Overhaul Spindle HAM-001, แก้ปัญหาลูกปืนเสียซ้ำ, อบรม TPM"></textarea></label>
  <label class="f wide">เหตุผล / ที่มา<textarea name="cause" placeholder="เช่น เสียซ้ำ 3 ครั้งใน 2 เดือน, ครบรอบสอบเทียบประจำปี"></textarea></label>
 </div></fieldset>
 <div class="actions"><button type="submit" class="btn pri">สร้างงาน</button></div></form>`;}
function submitMtNew(e){e.preventDefault();const f=e.target,E=f.elements;f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
 const cat=E.mcat.value,needJt=(MCATS[cat]||[]).length;
 const jts=[...f.querySelectorAll('[name=mfjt]:checked')].map(x=>x.value),tk=techsOf(f,'mtech'),miss=['need'].filter(k=>!String(E[k].value).trim());
 if(needJt&&!jts.length){document.getElementById('mf-jtbox').classList.add('err');miss.push('mjt');}miss.forEach(k=>E[k]&&E[k].classList&&E[k].classList.add('err'));
 if(techErr(tk)){document.getElementById('tp-mtech').classList.add('err');toast(techErr(tk));return;}
 if(miss.length){toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง`);return;}
 const a=asset(E.m.value),id=newCmId(E.m.value,'Maintenance'),t=nowL(0);
 S.cms.push({id,internal:true,mcat:cat,mjts:jts,mjt:jts[0]||'',m:a?a.id:'',mname:a?'':'ไม่ระบุ / หลายเครื่อง',model:a?a.model:'',need:E.need.value.trim(),qty:1,cause:E.cause.value.trim(),
  urg:cat==='05 Maintenance Improvement'?2:1,tpm:false,status:'รอรับงาน',techs:tk,tech:tk.join(', '),tAssess:{lvl:cat==='05 Maintenance Improvement'?2:1,impact:IMPACT[2],est:null,by:tk[0],at:t},rcause:'',fix:'',start:'',end:'',quick:false,closed:'',
  user:{name:tk[0],date:t.slice(0,10),area:a?ZONES[a.z]:'-',dept:'Maintenance'},created:t.slice(0,10)});
 S.cms.forEach(cmInit);save();UI.prefill=null;go('cm');openCM(id);toast(`สร้างงาน ${id} แล้ว`);}


/* ================= COST APPROVAL (รูปแบบเดียวกับงานออกแบบและผลิต: แนบใบเสนอราคา + คำอธิบาย → User พิจารณาราคา) ================= */
const CR_ST={pending:['รอ User พิจารณาราคา','warn'],approved:['อนุมัติดำเนินการต่อ','ok'],hold:['รองบประมาณ','bad'],rejected:['ไม่ดำเนินการ (ยกเลิก)','']};
const waitDays=c=>c.costReq?diff(TODAY_S,(c.costReq.decAt||c.costReq.reqAt||TODAY_S).slice(0,10)):0;
const fileList=(F,delFn)=>F.length?`<ul class="files">${F.map((f,k)=>`<li><span class="fi">${ico('clip')}</span><span class="fn">${esc(f.name)}</span><span class="m">${fsize(f.size)}${f.at?' แนบเมื่อ '+thDT(f.at):''}</span>${delFn?`<button class="lnk" onclick="${delFn}(${k})">ลบ</button>`:''}</li>`).join('')}</ul>`:'<p class="empty" style="margin-top:8px">ยังไม่มีไฟล์แนบ</p>';
function costPanel(c){const r=c.costReq,F=c.qfiles||[],locked=r&&!['hold'].includes(r.status);
 const head=r?`<div class="row between"><b>ใบเสนอราคา / ค่าใช้จ่าย${c.cost?' : '+money(c.cost)+' บาท':''}</b>${chip(CR_ST[r.status][0]+(['pending','hold'].includes(r.status)?` (${waitDays(c)} วัน)`:''),CR_ST[r.status][1])}</div>`
  :`<b>ใบเสนอราคา / ค่าใช้จ่าย</b> <span class="m">(ถ้าการซ่อมมีค่าใช้จ่าย ให้แนบใบเสนอราคาแล้วส่งให้ User พิจารณาราคาก่อนดำเนินการ)</span>`;
 if(!r&&c.status==='ปิดงาน')return '';
 return `<div class="sec xbox">${head}
  ${fileList(F,locked?null:`delCmFile.bind(null,'${c.id}')`)}
  ${locked?`${c.qnote?`<p style="margin:6px 0 0;font-size:14px"><b>คำอธิบายเพิ่มเติม:</b> ${esc(c.qnote)}</p>`:''}`
   :`<label class="btn sm" style="display:inline-block;margin-top:8px">+ แนบไฟล์ใบเสนอราคา<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.docx" hidden onchange="addCmFiles('${c.id}',this.files)"></label>
   <div class="fgrid" style="margin-top:10px"><label class="f wide">คำอธิบายเพิ่มเติม<textarea id="cq-n" placeholder="เช่น อะไหล่ที่ต้องเปลี่ยน ระยะเวลารอของ ทางเลือกระหว่างรอ (ใช้เครื่องอื่นผลิตแทน / ซ่อมชั่วคราว)">${esc(c.qnote||'')}</textarea></label>
   <label class="f">ค่าใช้จ่าย (บาท)<input id="cq-a" type="number" min="0" step="any" value="${c.cost||''}" placeholder="ถ้าทราบ"></label></div>
   <div class="actions" style="margin-top:8px">${cmCur(c)==='M3'?`<button class="btn pri" onclick="cmSaveFields(S.cms.find(x=>x.id==='${c.id}'));sendCost('${c.id}')">${r?'ส่งให้ User พิจารณาราคาอีกครั้ง':'ส่งให้ User พิจารณาราคา'}</button>`:'<span class="m">ส่งให้ User พิจารณาได้เมื่อถึงขั้นตอน M3</span>'}</div>`}
  ${r?`<p class="m" style="margin:6px 0 0">ส่งโดย ${esc(r.reqBy||'-')} เมื่อ ${thDT(r.reqAt)}${r.decBy?` | ตัดสินใจโดย ${esc(r.decBy)} เมื่อ ${thDT(r.decAt)}${r.decNote?' – '+esc(r.decNote):''}`:''}</p>`:''}
  ${r&&r.status==='pending'?decisionForm(c):''}</div>`;}
function addCmFiles(id,list){const c=S.cms.find(x=>x.id===id);c.qfiles=c.qfiles||[];const at=nowL(0);[...list].forEach(f=>{c.qfiles.push({name:f.name,size:f.size,at});cmLog(c,'แนบไฟล์ใบเสนอราคา: '+f.name);});save();render();toast(`แนบไฟล์แล้ว ${list.length} ไฟล์`);}
function delCmFile(id,k){const c=S.cms.find(x=>x.id===id),f=c.qfiles[k];if(!confirm('ลบไฟล์ '+f.name+'?'))return;c.qfiles.splice(k,1);cmLog(c,'ลบไฟล์ใบเสนอราคา: '+f.name);save();render();}
function decisionForm(c){return `<div class="decf"><b style="font-size:13.5px">ผลการพิจารณาของ User (ฝ่ายผลิต)</b><div class="fgrid" style="margin-top:6px">
  <label class="f req">ผู้พิจารณา<input id="dc-by-${c.id}" value="${esc(c.user.name||'')}"></label><label class="f wide">หมายเหตุ<input id="dc-n-${c.id}" placeholder="เช่น อนุมัติเฉพาะลูกปืน, ใช้เครื่องอื่นผลิตแทนไปก่อน"></label></div>
  <div class="actions" style="margin-top:6px"><button class="btn" onclick="decide('${c.id}','rejected')">ไม่ดำเนินการ</button><button class="btn pri" onclick="decide('${c.id}','approved')">อนุมัติดำเนินการต่อ</button></div></div>`;}
function sendCost(id){const c=S.cms.find(x=>x.id===id);
 if(!(c.qfiles&&c.qfiles.length)){toast('กรุณาแนบไฟล์ใบเสนอราคาอย่างน้อย 1 ไฟล์ก่อน');return;}
 const n=document.getElementById('cq-n'),a=document.getElementById('cq-a'),t=nowL(0);c.qnote=n?n.value.trim():c.qnote;if(a&&a.value!=='')c.cost=+a.value;
 c.costReq={reqBy:c.tech||'ทีมซ่อมบำรุง',reqAt:t,status:'pending'};cmLog(c,`ส่งใบเสนอราคา ${c.qfiles.length} ไฟล์ให้ User พิจารณา${c.cost?' ('+money(c.cost)+' บาท)':''}`);c.status='รออนุมัติ';save();render();toast(`ส่งให้ User (${c.user.dept}) พิจารณาราคาแล้ว`);}
function decide(id,st){const c=S.cms.find(x=>x.id===id),r=c.costReq,b=document.getElementById('dc-by-'+id),by=b.value.trim(),note=document.getElementById('dc-n-'+id).value.trim();
 if(!by){b.classList.add('err');toast('ระบุชื่อผู้พิจารณา');return;}
 if(st==='rejected'&&!confirm('ยืนยันไม่ดำเนินการซ่อม? งานจะถูกปิด'))return;
 Object.assign(r,{status:st,decBy:by,decAt:nowL(0),decNote:note});cmLog(c,`User ${CR_ST[st][0]} โดย ${by}${note?' – '+note:''}`);
 if(st==='approved'){(c.mdone=c.mdone||{}).M3={t:nowL(0),by};cmSync(c);}
 if(st==='rejected'){c.cancelled=true;cmSync(c);c.closed=TODAY_S;c.fix=c.fix||'ไม่ดำเนินการ: User ไม่อนุมัติค่าใช้จ่าย'+(note?' ('+note+')':'');}
 save();render();toast(`${c.id}: ${CR_ST[st][0]}`);}
function vApprove(){
 const P=S.cms.filter(c=>c.costReq&&c.costReq.status==='pending').sort((a,b)=>b.urg-a.urg);
 const H=S.cms.filter(c=>c.costReq&&c.costReq.status==='hold');
 const D=S.cms.filter(c=>c.costReq&&['approved','rejected'].includes(c.costReq.status)).sort((a,b)=>(b.costReq.decAt||'').localeCompare(a.costReq.decAt||'')).slice(0,10);
 const card=c=>{const a=asset(c.m);return `<div class="card mt apc ${c.costReq.status}"><div class="row between"><div><span class="id">${c.id}</span> ${uChip(c.urg)} ${chip(CR_ST[c.costReq.status][0]+` (${waitDays(c)} วัน)`,CR_ST[c.costReq.status][1])}</div>${c.cost?`<b style="font-size:18px">${money(c.cost)} บาท</b>`:''}</div>
  <h3 style="margin:8px 0 4px">${esc(c.need)}</h3><p class="m" style="margin:0">${esc(mName(c))} ${a?mstChip(a.st):''} | ${esc(c.user.dept)} | ผู้แจ้ง ${esc(c.user.name)}</p>
  <div style="margin-top:6px"><b style="font-size:13.5px">ใบเสนอราคา</b>${fileList(c.qfiles||[],null)}</div>${c.qnote?`<p style="margin:6px 0 0;font-size:14px"><b>คำอธิบายเพิ่มเติม:</b> ${esc(c.qnote)}</p>`:''}
  ${a&&a.st==='down'?`<p class="note" style="color:var(--bad);margin:6px 0 0">เครื่องหยุดอยู่ ทุกวันที่รอคือเวลาผลิตที่เสียไป</p>`:''}${c.costReq.status==='pending'?decisionForm(c):`<p class="m" style="margin:6px 0 0">รองบโดย ${esc(c.costReq.decBy)} ${c.costReq.decNote?'– '+esc(c.costReq.decNote):''} | เมื่อมีงบแล้ว ทีมซ่อมบำรุงจะส่งให้พิจารณาอีกครั้ง</p>`}</div>`;};
 return `<h1>User พิจารณาราคา (งานซ่อม)</h1><p class="sub">งานซ่อมที่มีค่าใช้จ่าย ทีมซ่อมบำรุงแนบใบเสนอราคามาให้พิจารณาว่าจะดำเนินการต่อหรือไม่</p>
 <h3 class="mt">รอพิจารณา (${P.length})</h3>${P.length?P.map(card).join(''):'<p class="empty">ไม่มีรายการรอพิจารณา</p>'}
 ${H.length?`<h3 class="mt">รองบประมาณ (${H.length})</h3>${H.map(card).join('')}`:''}
 <div class="card mt"><h3>พิจารณาล่าสุด</h3>${D.length?D.map(c=>`<div class="li" onclick="openCM('${c.id}')"><div><b>${c.id}</b> ${esc(c.need)}<div class="m">${c.cost?money(c.cost)+' บาท | ':''}${esc(c.costReq.decBy)} ${thDT(c.costReq.decAt)}</div></div><div>${chip(CR_ST[c.costReq.status][0],CR_ST[c.costReq.status][1])}</div></div>`).join(''):'<p class="empty">ยังไม่มี</p>'}</div>`;}


/* ================= MAINTENANCE ANALYTICS ================= */
function svgChart(o){// o:{labels,groups:[[{n,c,v:[]}]],lines:[{n,c,v:[]|num,dash,right}],top:[],click:[],rightMax,rightFmt,h}
 const W=760,H=o.h||260,L=40,R=o.lines&&o.lines.some(l=>l.right)?44:10,T=24,B=30,n=o.labels.length,gw=(W-L-R)/n,G=o.groups.length,bw=Math.min(28,gw*0.7/G);
 const mx=Math.max(1,...o.groups.flatMap(g=>o.labels.map((_,i)=>g.reduce((s,x)=>s+(x.v[i]||0),0))),...(o.lines||[]).filter(l=>!l.right).flatMap(l=>Array.isArray(l.v)?l.v:[l.v]).filter(v=>v!=null));
 const top=o.leftMax||niceTop(mx),y=v=>T+(H-T-B)*(1-v/top),rM=o.rightMax||100,yr=v=>T+(H-T-B)*(1-v/rM);
 let g='';for(let k=0;k<=4;k++){const v=top*k/4;g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" class="ax" text-anchor="end">${o.leftFmt?o.leftFmt(v):Math.round(v*10)/10}</text>`;
  if(R>10)g+=`<text x="${W-R+6}" y="${yr(rM*k/4)+4}" class="ax">${o.rightFmt?o.rightFmt(rM*k/4):Math.round(rM*k/4)}</text>`;}
 const bars=o.labels.map((lb,i)=>{const cx=L+gw*i+gw/2;let s='';o.groups.forEach((grp,gi)=>{const x=cx-(G*bw+(G-1)*3)/2+gi*(bw+3);let acc=0;
   grp.forEach(sr=>{const v=sr.v[i]||0;if(v>0)s+=`<rect x="${x}" y="${y(acc+v)}" width="${bw}" height="${y(acc)-y(acc+v)}" fill="${sr.c}"><title>${lb}: ${sr.n} ${fmtN(v)}</title></rect>`;acc+=v;});});
  const tl=o.top&&o.top[i]!=null?`<text x="${cx}" y="${y(Math.max(...o.groups.map(gr=>gr.reduce((s,x)=>s+(x.v[i]||0),0))))-6}" class="pk ${o.topCls?o.topCls[i]:''}" text-anchor="middle">${o.top[i]}</text>`:'';
  return `<g class="mg"${o.click?` onclick="${o.click[i]}"`:''}><rect x="${L+gw*i+2}" y="${T-18}" width="${gw-4}" height="${H-T-B+18+24}" class="hit"/>${s}${tl}<text x="${cx}" y="${H-B+16}" class="ax" text-anchor="middle">${lb}</text></g>`;}).join('');
 const lines=(o.lines||[]).map(l=>{const f=l.right?yr:y;if(!Array.isArray(l.v))return `<line x1="${L}" x2="${W-R}" y1="${f(l.v)}" y2="${f(l.v)}" stroke="${l.c}" stroke-width="2" stroke-dasharray="${l.dash||'6 4'}"/><text x="${W-R-4}" y="${f(l.v)-6}" fill="${l.c}" font-size="12" font-weight="700" text-anchor="end">${l.n}</text>`;
  const pts=l.v.map((v,i)=>v==null?null:[L+gw*i+gw/2,f(v)]);const seg=pts.filter(Boolean);
  return `<polyline points="${seg.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${l.c}" stroke-width="2"${l.dash?` stroke-dasharray="${l.dash}"`:''}/>`+pts.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--panel)" stroke="${l.c}" stroke-width="2"><title>${o.labels[i]}: ${l.n} ${fmtN(l.v[i])}${l.unit||''}</title></circle>`:'').join('');}).join('');
 const lg=[...o.groups.flat().map(s=>`<span><b style="background:${s.c}"></b>${s.n}</span>`),...(o.lines||[]).map(l=>`<span><b style="background:${l.c};height:3px;vertical-align:3px"></b>${l.n}${l.right?' (แกนขวา)':''}</span>`)].join('');
 return `<div class="tw"><svg class="mch" viewBox="0 0 ${W} ${H}" role="img">${g}${bars}${lines}</svg></div><div class="legend">${lg}</div>`;}
const niceTop=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;};
const fmtN=v=>v==null?'–':Math.abs(v)>=100?Math.round(v).toLocaleString('th-TH'):Math.round(v*10)/10;
function maintData(){
 const Y=TODAY.getFullYear(),curM=TODAY.getMonth()+1,ms=[];for(let m=1;m<=curM;m++)ms.push(Y+'-'+pad(m));
 const C=S.cms.filter(c=>c.mcat&&c.created.slice(0,4)==String(Y)),lab=ms.map(k=>MON_EN[+k.slice(5)-1]);
 const inM=k=>C.filter(c=>c.created.slice(0,7)===k), clM=k=>C.filter(c=>c.status==='ปิดงาน'&&(c.closed||'').slice(0,7)===k);
 const isB=c=>c.mcat==='01 Breakdown', dtH=c=>isB(c)&&c.end?Math.max(0,hrs(c.downAt||c.repAt||c.start,c.end)):0, rpH=c=>c.start&&c.end?hrs(c.start,c.end):null;
 const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return {Y,ms,lab,C,inM,clM,isB,dtH,rpH,avg,full:ms.slice(0,-1)};}
function vMtAna(){
 const D=maintData(),pg=UI.maPage||1,P=['ปิดงานได้กี่ %','งานเข้า / ปิด / ค้าง','สัดส่วนประเภทงาน','ตัวชี้วัดงานซ่อมบำรุง','ความสัมพันธ์กับแผน PM'];
 return `<h1>วิเคราะห์งานซ่อมบำรุง ปี ${D.Y+543}</h1><p class="sub"><span class="chip warn">ข้อมูลจำลอง</span> ใช้สาธิตรูปแบบกราฟ ${D.C.length} งาน (ม.ค. – ปัจจุบัน) เมื่อมีข้อมูลจริงจะคำนวณจากข้อมูลจริงทันที</p>
 <div class="seg" style="margin-bottom:12px">${P.map((t,i)=>`<button class="${pg===i+1?'on':''}" onclick="UI.maPage=${i+1};render()">${i+1}. ${t}</button>`).join('')}</div>
 ${[maP1,maP2,maP3,maP4,maP5][pg-1](D)}`;}
function pmAdvice(it,a,b){if(a>=2)return [it.f<=1?'ทบทวนเกณฑ์/วิธีตรวจ (ตรวจทุกวันแล้วยังเสีย)':'ลดรอบ ('+frqTxt(it.f)+' → '+frqTxt(Math.max(1,Math.round(it.f/2)))+') หรือปรับเกณฑ์ตรวจ','bad'];if(b>=2)return ['ทำให้ตรงรอบ (ไม่ต้องปรับแผน)','warn'];if(a===1)return ['เฝ้าดู: ถ้าเกิดซ้ำให้ลดรอบ',''];return ['เฝ้าดู',''];}
function maP5(D){
 const T=D.C.filter(c=>pmRelCat(c)&&!c.cancelled&&(c.mdone||{}).M2),K=['A','B','C','D'],cnt={A:0,B:0,C:0,D:0};let un=0;
 T.forEach(c=>{const cl=pmClasses(c);if(!cl.length)un++;cl.forEach(k=>cnt[k]++);});const tot=K.reduce((s,k)=>s+cnt[k],0)||1;
 const groups=[K.map(k=>({n:k+'. '+PMREL[k][0],c:PMREL[k][1],v:D.ms.map(m=>T.filter(c=>c.created.slice(0,7)===m).reduce((s,c)=>s+pmClasses(c).filter(x=>x===k).length,0))}))];
 const agg={};T.forEach(c=>(c.pmLink&&c.pmLink.items||[]).forEach(x=>{const g=agg[x.id]=agg[x.id]||{id:x.id,a:0,b:0,m:new Set()};g[x.res==='A'?'a':'b']++;g.m.add(c.m);}));
 const rows=Object.values(agg).map(g=>Object.assign(g,{it:pmItem(g.id)})).filter(g=>g.it).sort((x,y)=>(y.a*2+y.b)-(x.a*2+x.b));
 const gap={},sysc={};T.forEach(c=>{const L=c.pmLink;if(L&&L.other&&L.gap!=='D'){const k=c.m+'|'+L.other;(gap[k]=gap[k]||{m:c.m,t:L.other,sys:L.sys,n:0,last:''}).n++;if(c.created>gap[k].last)gap[k].last=c.created;sysc[L.sys||'อื่น ๆ']=(sysc[L.sys||'อื่น ๆ']||0)+1;}});
 const G=Object.values(gap).sort((a,b)=>b.n-a.n||b.last.localeCompare(a.last)),SY=Object.entries(sysc).sort((a,b)=>b[1]-a[1]),smax=SY.length?SY[0][1]:1;
 const nA=S.assets.length,nCS=S.assets.filter(a=>PMI[wiKey(a.wi)]).length,nIt=Object.values(PMI).reduce((s,x)=>s+x[1].length,0);
 return `<div class="card"><div class="kpis">${K.map(k=>`<div class="kpi" style="border-top:4px solid ${PMREL[k][1]}"><small>${k}. ${PMREL[k][0]}</small><b>${cnt[k]}</b><span class="m">${Math.round(cnt[k]/tot*100)}% · ${PMREL[k][2]}</span></div>`).join('')}</div>
  <p class="note">นับจากงาน Breakdown และ Abnormality ที่ช่างตรวจสอบ (M2) แล้ว ${T.length} งาน${un?` (ยังไม่ระบุ ${un} งาน)`:''} · Check sheet PM ครอบคลุม ${nCS} จาก ${nA} เครื่อง (${Object.keys(PMI).length} WI, ${nIt.toLocaleString()} หัวข้อ)</p>
  ${svgChart({labels:D.lab,groups,h:240})}</div>
 <div class="card mt"><h3>หัวข้อ PM ที่เกี่ยวข้องกับงานซ่อม (${rows.length} หัวข้อ)</h3><div class="tw"><table class="pmt"><thead><tr><th>อุปกรณ์ – อาการ (อ้างอิง TPM)</th><th>ผู้ทำ</th><th>รอบ</th><th class="num">A ทำแล้วยังเสีย</th><th class="num">B เลยรอบ/ไม่ได้ทำ</th><th>เครื่องที่เกิด</th><th>ข้อเสนอ</th></tr></thead><tbody>
  ${rows.slice(0,25).map(r=>{const ad=pmAdvice(r.it,r.a,r.b);return `<tr><td><b>${esc(r.it.comp)}</b> – ${esc(r.it.t)}<div class="m" style="font-size:11.5px">${r.it.wi} · ${esc(r.it.mt)}</div></td><td>${r.it.tech?'ช่าง':'Operator'}</td><td style="white-space:nowrap">${frqTxt(r.it.f)}</td><td class="num"><b>${r.a}</b></td><td class="num">${r.b}</td><td>${[...r.m].join(', ')}</td><td>${chip(ad[0],ad[1])}</td></tr>`;}).join('')}</tbody></table></div>${rows.length>25?`<p class="m">แสดง 25 จาก ${rows.length} หัวข้อ</p>`:''}
  <p class="note">เกณฑ์ตัวอย่าง: A ซ้ำ 2 ครั้งขึ้นไป → ลดรอบหรือปรับเกณฑ์ตรวจ · B ซ้ำ 2 ครั้งขึ้นไป → แก้ที่การปฏิบัติ ไม่ต้องปรับแผน</p></div>
 <div class="card mt"><h3>อาการนอกหัวข้อ PM ที่ป้องกันได้ (C) – ผู้สมัครเป็นหัวข้อ PM ใหม่</h3>
  ${SY.length?`<h4>แยกตามระบบที่เสีย</h4><div class="pmbars">${SY.map(([k,v])=>`<div><span>${esc(k)}</span><i style="width:${v/smax*100}%"></i><b>${v}</b></div>`).join('')}</div>`:''}
  ${G.length?`<div class="tw mt"><table><thead><tr><th>เครื่องจักร</th><th>ระบบ</th><th>จุดที่พบ</th><th class="num">ครั้ง</th><th>ล่าสุด</th><th></th></tr></thead><tbody>
  ${G.slice(0,15).map(x=>`<tr><td><b>${esc(x.m)}</b><div class="m">${asset(x.m)?esc(asset(x.m).name):''}</div></td><td>${esc(x.sys||'–')}</td><td>${esc(x.t)}</td><td class="num"><b>${x.n}</b></td><td>${thDate(x.last)}</td><td><button type="button" class="btn sm" data-nppre-m="${esc(x.m)}" data-nppre-t="${esc(x.t)}">+ สร้างแผน PM</button></td></tr>`).join('')}</tbody></table></div>${G.length>15?`<p class="m">แสดง 15 จาก ${G.length} รายการ</p>`:''}`:'<p class="m">ยังไม่มีข้อมูล</p>'}</div>`;}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nppre-m]');if(!b)return;UI.npPre={m:b.dataset.nppreM,t:'ตรวจเช็ค: '+b.dataset.nppreT};go('plan');});
function maP1(D){
 const L=D.ms.map(D.inM),done=L.map(l=>l.filter(c=>c.status==='ปิดงาน'&&!c.cancelled).length),can=L.map(l=>l.filter(c=>c.cancelled).length),op=L.map(l=>l.filter(c=>c.status!=='ปิดงาน').length);
 const pc=L.map((l,i)=>l.length?Math.round((done[i]+can[i])/l.length*100):null),fullN=D.full.map(D.inM).map(l=>l.length),av=D.avg(fullN);
 const rows=D.ms.map((k,i)=>`<tr><td>${D.lab[i]}</td><td class="num">${L[i].length}</td><td class="num">${done[i]}</td><td class="num">${can[i]}</td><td class="num">${op[i]}</td><td class="num"><b>${pc[i]==null?'–':pc[i]+'%'}</b></td></tr>`).join('');
 return `<div class="card">${svgChart({labels:D.lab,groups:[[{n:'ปิดงานแล้ว',c:'var(--ok)',v:done},{n:'ไม่ดำเนินการ',c:'var(--idle)',v:can},{n:'ยังไม่เสร็จ',c:'#f0a35e',v:op}]],
  top:pc.map(v=>v==null?'':v+'%'),topCls:pc.map(v=>v>=90?'pk-ok':v>=70?'pk-mid':'pk-low'),lines:av?[{n:`เฉลี่ย ${av.toFixed(1)} งาน/เดือน`,c:'#d0312d',v:av}]:[]})}
  <div class="tw mpanel"><table class="qt"><thead><tr><th>เดือน</th><th class="num">แจ้งซ่อม</th><th class="num">ปิดงาน</th><th class="num">ไม่ดำเนินการ</th><th class="num">ยังไม่เสร็จ</th><th class="num">% ปิดงาน</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;}
function maP2(D){
 const inn=D.ms.map(k=>D.inM(k).length),cl=D.ms.map(k=>D.clM(k).length),bl=D.ms.map(k=>{const e=k+'-31';return D.C.filter(c=>c.created<=e&&!(c.status==='ปิดงาน'&&(c.closed||'')<=e)).length;});
 return `<div class="card">${svgChart({labels:D.lab,groups:[[{n:'แจ้งซ่อมเข้า',c:'var(--info)',v:inn}],[{n:'ปิดงาน',c:'var(--ok)',v:cl}]],lines:[{n:'งานค้าง ณ สิ้นเดือน',c:'#e46c1f',v:bl}]})}
  <p class="note">เดือนที่แท่งเขียวสูงกว่าแท่งน้ำเงิน ทีมเคลียร์งานค้างได้ เส้นสีส้มบอกว่างานค้างสะสมเพิ่มหรือลด</p></div>`;}
function maP3(D){
 const dim=UI.maDim||'mcat',DM={mcat:['Category',c=>c.mcat,Object.keys(MCATS)],mjt:['ระบบที่เสีย (Job Type)',c=>c.mjt?c.mjt+' '+MJT[c.mjt]:'รอช่างยืนยัน',null],m:['เครื่องจักร',c=>c.m,null],zone:['พื้นที่',c=>c.user.area,null],dept:['แผนกผู้แจ้ง',c=>c.user.dept,null]},[t,f,order]=DM[dim];
 const vals=c=>dim==='mjt'?(mjtsOf(c).length?mjtsOf(c).map(k=>k+' '+MJT[k]):['รอช่างยืนยัน']):[f(c)];
 const cnt={};D.C.forEach(c=>vals(c).forEach(v=>{cnt[v]=(cnt[v]||0)+1;}));const keys=(order||Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])).filter(k=>cnt[k]),sum=D.C.length||1;
 const col=k=>PAL[keys.indexOf(k)%PAL.length];
 const groups=[keys.map(k=>({n:k,c:col(k),v:D.ms.map(m=>{const l=D.inM(m);return l.length?l.filter(c=>vals(c).includes(k)).length/l.length*100:0;})}))];
 return `<div class="card"><div class="seg" style="margin-bottom:10px">${Object.entries(DM).map(([k,v])=>`<button class="${dim===k?'on':''}" onclick="UI.maDim='${k}';render()">${v[0]}</button>`).join('')}</div>
  <div class="cols2"><div><h4>ภาพรวมทั้งปี (${D.C.length} งาน)</h4><div class="sbarx">${keys.map(k=>`<i style="flex:${cnt[k]};background:${col(k)}" title="${esc(k)}: ${cnt[k]}"></i>`).join('')}</div>
   <ul class="shl">${keys.slice().sort((a,b)=>cnt[b]-cnt[a]).map(k=>`<li><b style="background:${col(k)}"></b><span>${esc(k)}</span><em>${cnt[k]}</em><small>${Math.round(cnt[k]/sum*100)}%</small></li>`).join('')}</ul></div>
  <div><h4>สัดส่วนรายเดือน (100%)</h4>${svgChart({labels:D.lab,groups,leftMax:100,leftFmt:v=>v+'%',h:240}).replace(/<div class="legend">.*<\/div>$/s,'')}</div></div></div>`;}
function maP4(D){
 const B=D.C.filter(c=>D.isB(c)&&c.status==='ปิดงาน'&&!c.cancelled&&c.end);
 const dt=D.ms.map(k=>B.filter(c=>c.end.slice(0,7)===k).reduce((s,c)=>s+D.dtH(c),0)), mttr=D.ms.map(k=>D.avg(B.filter(c=>c.end.slice(0,7)===k).map(D.rpH).filter(v=>v!=null)));
 // Pareto downtime by machine
 const byM={};B.forEach(c=>{byM[c.m]=(byM[c.m]||0)+D.dtH(c);});const pm=Object.entries(byM).sort((a,b)=>b[1]-a[1]),tot=pm.reduce((s,x)=>s+x[1],0)||1;let cum=0;
 // MTBF table
 const RUN=UI.runH||16,elapsedH=(diff(TODAY_S,D.Y+'-01-01')+1)*RUN;
 const mt=S.assets.map(a=>{const f=B.filter(c=>c.m===a.id),d=f.reduce((s,c)=>s+D.dtH(c),0),n=f.length;return {a,n,d,mttr:D.avg(f.map(D.rpH).filter(v=>v!=null)),mtbf:n?(elapsedH-d)/n:null,av:(elapsedH-d)/elapsedH*100};}).sort((x,y)=>y.d-x.d);
 // abnormality ratio + PM compliance
 const ab=D.ms.map(k=>{const l=D.inM(k),b=l.filter(c=>c.mcat==='01 Breakdown').length,a=l.filter(c=>c.mcat==='02 Abnormality').length;return b+a?a/(b+a)*100:null;});
 const PL=S.pmLog||[], pmc=D.ms.map(k=>{const l=PL.filter(p=>p.due.slice(0,7)===k&&p.due<TODAY_S);return l.length?l.filter(p=>p.done&&diff(p.done,p.due)<=3).length/l.length*100:null;});
 // response + approval wait
 const resp=D.ms.map(k=>{const l=D.C.filter(c=>D.isB(c)&&c.repAt&&c.start&&!c.costReq&&c.created.slice(0,7)===k).map(c=>hrs(c.repAt,c.start));return l.length?median(l.map(v=>Math.round(v*10)))/10:null;});
 const appr=D.ms.map(k=>{const l=D.C.filter(c=>c.costReq&&c.costReq.decAt&&c.created.slice(0,7)===k).map(c=>hrs(c.costReq.reqAt,c.costReq.decAt)/24);return l.length?D.avg(l):null;});
 const cost=D.ms.map(k=>D.C.filter(c=>c.costReq&&c.costReq.status==='approved'&&(c.costReq.decAt||'').slice(0,7)===k).reduce((s,c)=>s+(c.cost||0),0));
 // repeat failures within 30 days (same machine + same job type)
 const rep=[];const bs=D.C.filter(c=>D.isB(c)&&mjtsOf(c).length).sort((a,b)=>(a.repAt||a.created).localeCompare(b.repAt||b.created));
 bs.forEach((c,i)=>{for(let j=i-1;j>=0;j--){const p=bs[j];const dd=diff(c.created,p.created);if(dd>30)break;const sh=mjtsOf(p).find(x=>mjtsOf(c).includes(x));if(p.m===c.m&&sh){rep.push({c,p,dd,sh});break;}}});
 const repBy={};rep.forEach(r=>{const k=r.c.m+'|'+r.sh;repBy[k]=(repBy[k]||0)+1;});const repTop=Object.entries(repBy).sort((a,b)=>b[1]-a[1]).slice(0,6);
 const card=(t,sub,body)=>`<div class="card mt"><h3 style="margin-bottom:2px">${t}</h3><p class="note" style="margin:0 0 8px">${sub}</p>${body}</div>`;
 const li=D.ms.length>1?D.ms.length-2:0, last=v=>v[li], lm=D.lab[li];
 return `<div class="kpis">${kpi('Downtime รวมปีนี้',fmtN(dt.reduce((a,b)=>a+b,0))+' ชม.','var(--bad)')}${kpi('MTTR เฉลี่ย',fmtN(D.avg(B.map(D.rpH).filter(v=>v!=null)))+' ชม.','var(--warn)')}${kpi(`พบก่อนเสีย (${lm})`,fmtN(last(ab))+'%','var(--ok)')}${kpi(`PM ตรงรอบ (${lm})`,fmtN(last(pmc))+'%','var(--info)')}${kpi('ค่าใช้จ่ายซ่อมปีนี้',money(cost.reduce((a,b)=>a+b,0))+' ฿','var(--t4)')}${kpi('เสียซ้ำใน 30 วัน',rep.length+' ครั้ง','var(--bad)')}</div>
 ${card('Downtime และ MTTR รายเดือน','Downtime = ชั่วโมงที่เครื่องหยุดจากงาน 01 Breakdown (ตั้งแต่เครื่องหยุดจนซ่อมเสร็จ รวมเวลารออนุมัติและรออะไหล่) | MTTR = เวลาลงมือซ่อมเฉลี่ยต่อครั้ง',
  svgChart({labels:D.lab,groups:[[{n:'Downtime (ชม.)',c:'var(--bad)',v:dt}]],lines:[{n:'MTTR (ชม.)',c:'#2e6da4',v:mttr,right:true,unit:' ชม.'}],rightMax:niceTop(Math.max(1,...mttr.filter(v=>v!=null))*1.2)}))}
 <div class="cols mt" style="margin-top:0">
 ${card('Pareto: เครื่องที่หยุดนานที่สุด','สะสม Downtime ทั้งปี เครื่องที่อยู่ในกลุ่ม 80% แรกควรได้รับการแก้ไขก่อน',pm.slice(0,8).map(([m,h])=>{cum+=h;const pc=cum/tot*100;return `<div class="hbar" style="grid-template-columns:70px 1fr 110px"><span>${m}</span><div class="prog"><i style="width:${h/pm[0][1]*100}%;background:${pc<=80?'var(--bad)':'var(--idle)'}"></i></div><b style="font-weight:600">${fmtN(h)} ชม. <small class="m">(${Math.round(pc)}%)</small></b></div>`;}).join(''))}
 ${card('เสียซ้ำ (เครื่องเดิม ระบบเดิม ภายใน 30 วัน)','ควรเปิดงาน 05 Recurrence Prevention สำหรับรายการด้านบน',repTop.length?repTop.map(([k,n])=>{const [m,j]=k.split('|');return `<div class="li"><div><b>${m}</b> ${j} ${MJT[j]}</div><div>${chip(n+' ครั้ง','bad')}</div></div>`;}).join(''):'<p class="empty">ไม่พบ</p>')}
 </div>
 ${card('พบความผิดปกติก่อนเสีย และ PM ตรงรอบ','พบก่อนเสีย = 02 ÷ (01 + 02) ยิ่งสูงยิ่งดี | PM ตรงรอบ = ทำภายใน 3 วันหลังครบกำหนด ÷ PM ที่ครบกำหนดในเดือน',
  svgChart({labels:D.lab,groups:[[{n:'PM ตรงรอบ (%)',c:'#9fc5e8',v:pmc.map(v=>v||0)}]],leftMax:100,leftFmt:v=>v+'%',lines:[{n:'พบก่อนเสีย (%)',c:'var(--ok)',v:ab,unit:'%'}]}))}
 <div class="cols mt" style="margin-top:0">
 ${card('เวลาตอบสนองและเวลารออนุมัติ','แท่ง = แจ้งซ่อม → เริ่มซ่อม ของงาน 01 ที่ไม่มีค่าใช้จ่าย (มัธยฐาน, ชม.) | เส้น = เวลารอ User พิจารณาราคา (เฉลี่ย, วัน)',
  svgChart({labels:D.lab,groups:[[{n:'เวลาตอบสนอง (ชม.)',c:'#2e6da4',v:resp.map(v=>v||0)}]],lines:[{n:'รออนุมัติ (วัน)',c:'#d0312d',v:appr,right:true,unit:' วัน'}],rightMax:niceTop(Math.max(1,...appr.filter(v=>v!=null))*1.2),h:220}))}
 ${card('ค่าใช้จ่ายงานซ่อมรายเดือน','ยอดใบเสนอราคาที่ User อนุมัติ (บาท)',svgChart({labels:D.lab,groups:[[{n:'ค่าใช้จ่าย (บาท)',c:'var(--t4)',v:cost}]],leftFmt:v=>v>=1000?Math.round(v/1000)+'k':v,h:220}))}
 </div>
 ${card('MTBF และ Availability รายเครื่อง',`คำนวณจากเวลาเดินเครื่อง <select onchange="UI.runH=+this.value;render()" style="width:auto;padding:2px 6px">${opt([[8,'8 ชม./วัน (1 กะ)'],[16,'16 ชม./วัน (2 กะ)'],[24,'24 ชม./วัน']],RUN)}</select> ตั้งแต่ 1 ม.ค. | MTBF = เวลาเดินเครื่อง ÷ จำนวนครั้งที่เสีย`,
  `<div class="tw"><table class="qt"><thead><tr><th>เครื่องจักร</th><th class="num">เสีย (ครั้ง)</th><th class="num">Downtime (ชม.)</th><th class="num">MTTR (ชม.)</th><th class="num">MTBF</th><th class="num">Availability</th></tr></thead><tbody>
  ${mt.map(r=>`<tr class="click" onclick="openMachine('${r.a.id}')"><td><b>${r.a.id}</b> <span class="m">${esc(r.a.name)}</span></td><td class="num">${r.n}</td><td class="num">${fmtN(r.d)}</td><td class="num">${fmtN(r.mttr)}</td><td class="num">${r.mtbf==null?'–':Math.round(r.mtbf/RUN)+' วัน'}</td><td class="num"><b style="color:${r.av<97?'var(--bad)':r.av<99?'var(--warn)':'var(--ok)'}">${r.av.toFixed(1)}%</b></td></tr>`).join('')}</tbody></table></div>`)}`;}


/* ================= MAINTENANCE : ALL JOBS LIST ================= */
function vMtList(){const F=UI.ML=UI.ML||{q:'',st:'',cat:'',z:'',tech:'',mon:''};
 const mons=[...new Set(S.cms.map(c=>c.created.slice(0,7)))].sort().reverse();
 const sel=(k,pairs,ph)=>`<select onchange="UI.ML.${k}=this.value;fillMt()" aria-label="${ph}">${opt([['',ph],...pairs],F[k])}</select>`;
 return `<h1>รายการงานซ่อมบำรุงทั้งหมด</h1><p class="sub"><span class="chip warn">ข้อมูลจำลอง</span> รวมงานแจ้งซ่อมและงานภายในทีม คลิกรายการเพื่อดูรายละเอียดและอัปเดตงาน</p>
 <div class="card"><div class="filters" style="grid-template-columns:2fr repeat(3,1fr)">
  <input type="search" placeholder="ค้นหาเลขที่ อาการ เครื่องจักร Machine Code หรือช่าง" value="${esc(F.q)}" oninput="UI.ML.q=this.value;fillMt()" aria-label="ค้นหา">
  ${sel('st',[['open','ยังไม่ปิดงาน'],...CMST.map(x=>[x,x])],'ทุกสถานะ')}
  ${sel('cat',Object.keys(MCATS).map(x=>[x,x]),'ทุก Category')}
  ${sel('z',Object.entries(ZONES),'ทุกพื้นที่')}
  ${sel('tech',TECHS.map(x=>[x,x]),'ช่างทุกคน')}
  ${sel('mon',mons.map(k=>[k,mLabel(k)]),'ทุกเดือนที่แจ้ง')}
  ${sel('kind',[['req','แจ้งซ่อม'],['int','งานภายในทีม']],'ทุกช่องทาง')}
  <button class="btn sm" onclick="UI.ML={q:'',st:'',cat:'',z:'',tech:'',mon:'',kind:''};render()">ล้างตัวกรอง</button>
 </div><div id="ml"></div></div>`;}
function fillMt(){const el=document.getElementById('ml');if(!el)return;const F=UI.ML,q=(F.q||'').trim().toLowerCase();
 const l=S.cms.filter(c=>{const a=asset(c.m);
  if(F.st==='open'&&c.status==='ปิดงาน')return false;if(F.st&&F.st!=='open'&&c.status!==F.st)return false;
  if(F.cat&&c.mcat!==F.cat)return false;if(F.z&&(!a||a.z!==F.z))return false;if(F.tech&&!(c.techs||[]).includes(F.tech))return false;
  if(F.mon&&c.created.slice(0,7)!==F.mon)return false;
  if(F.kind==='quick'&&!c.quick)return false;if(F.kind==='int'&&!c.internal)return false;if(F.kind==='req'&&(c.quick||c.internal))return false;
  if(q&&![c.id,c.need,c.m,mName(c),mModel(c),c.tech,c.user.name].join(' ').toLowerCase().includes(q))return false;return true;})
  .sort((a,b)=>((a.status==='ปิดงาน')-(b.status==='ปิดงาน'))||(b.repAt||b.created).localeCompare(a.repAt||a.created));
 const dtTot=l.reduce((s,c)=>s+(c.mcat==='01 Breakdown'&&c.end?Math.max(0,hrs(c.downAt||c.repAt||c.start,c.end)):0),0);
 el.innerHTML=`<p class="note" style="margin:0 0 8px">พบ ${l.length} งาน | ยังไม่ปิด ${l.filter(c=>c.status!=='ปิดงาน').length} งาน | Downtime รวม ${fmtN(dtTot)} ชม.</p>`+(l.length?`<div class="tw"><table><thead><tr><th>เลขที่</th><th>อาการ / งาน</th><th>เครื่องจักร</th><th>Category / Job Type</th><th>สถานะ</th><th>ช่าง</th><th>วันที่แจ้ง</th><th class="num">เวลาซ่อม</th><th class="num">ค่าใช้จ่าย</th></tr></thead><tbody>
 ${l.slice(0,300).map(c=>{const a=asset(c.m),rp=c.start&&c.end?hrs(c.start,c.end):null;return `<tr class="click" onclick="openCM('${c.id}')"><td class="id">${c.id}<div class="m">${c.internal?'งานภายใน':'แจ้งซ่อม'}</div></td>
  <td><div class="t clamp" title="${esc(c.need)}">${esc(c.need)}</div><div class="m">${c.tAssess?uChip(c.urg)+' <span class="m">(ช่างประเมิน)</span>':chip('รอช่างประเมิน','warn')} ${c.tpm?chip('TPM','tpm'):''}</div></td>
  <td><b>${esc(mModel(c))}</b><div class="m">${a?esc(a.name):esc(c.mname||'–')}</div><div class="m">${a?ZONES[a.z]:''}</div></td>
  <td>${esc(c.mcat||'–')}<div class="m">${mjtsOf(c).length?mjtTxt(c):'รอช่างยืนยัน'}</div></td>
  <td>${chip(c.cancelled?'ไม่ดำเนินการ':c.status,c.status==='ปิดงาน'?(c.cancelled?'':'ok'):c.status==='รออนุมัติ'?'bad':'warn')}<div class="pw" style="margin-top:4px"><div class="prog"><i style="width:${cmPct(c)}%"></i></div><span>${cmPct(c)}%</span></div></td>
  <td style="white-space:nowrap">${(c.techs||[]).map(esc).join('<br>')||'–'}</td>
  <td style="white-space:nowrap">${c.repAt?thDT(c.repAt):thDate(c.created)}</td>
  <td class="num">${rp==null?'–':durTxt(rp)}</td><td class="num">${c.cost?money(c.cost):'–'}</td></tr>`;}).join('')}</tbody></table></div>${l.length>300?'<p class="note">แสดง 300 รายการแรก ใช้ตัวกรองเพื่อจำกัดรายการ</p>':''}`:'<p class="empty">ไม่พบรายการ</p>');}

/* ================= QUICK REPAIR ================= */
function vQuick(){const pf=UI.prefill||{};
 const recent=S.cms.filter(c=>c.quick).sort((a,b)=>(b.end||'').localeCompare(a.end||'')).slice(0,5);
 return `<h1>⚡ บันทึกซ่อมด่วน</h1><p class="sub">สำหรับงานที่ช่างแก้ไขหน้างานทันทีโดยไม่ผ่านใบแจ้งซ่อม ซ่อมเสร็จแล้วบันทึกที่นี่ ระบบจะสร้างรายการแจ้งซ่อมแบบปิดงานให้อัตโนมัติ</p>
 <form id="qf" onsubmit="submitQuick(event)" novalidate>
 <fieldset><legend>เครื่องจักรและประเภทงาน</legend><div class="fgrid">
  <label class="f req">เครื่องจักร<select name="m"><option value="">– เลือกเครื่องจักร –</option>${mOpts(pf.m||'')}</select></label>
  <div class="f req wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">ช่างผู้ซ่อม (อย่างน้อย ${MIN_TECH} คน)${techPick('qtech',[])}</div>
  <label class="f">ผู้พบปัญหา / ผู้แจ้ง <span class="hint">(ถ้าไม่กรอก จะใช้ชื่อช่าง)</span><input name="rep"></label>
 </div>
  <div class="fgrid"><label class="f">Category<select name="mcat" onchange="syncJt(this,'q-jt','q-hint')">${opt(['01 Breakdown','02 Abnormality'].map(x=>[x,x]),'01 Breakdown')}</select><span class="hint" id="q-hint">${MCAT_HINT['01 Breakdown']}</span></label>
  <label class="f req">Job Type (ระบบที่เสีย)<select name="mjt" id="q-jt">${jtOpts('01 Breakdown','')}</select></label></div>
 </fieldset>
 <fieldset><legend>ผลการซ่อม</legend><div class="fgrid">
  <label class="f req wide">อาการที่พบ<textarea name="need" placeholder="เช่น เครื่องหยุดกลางรอบ ขึ้น Alarm ..."></textarea></label>
  <label class="f req wide">สาเหตุ<textarea name="rcause" placeholder="สาเหตุที่ตรวจพบจริง"></textarea></label>
  <label class="f req wide">วิธีการแก้ไข<textarea name="fix" placeholder="สิ่งที่ทำ อะไหล่ที่เปลี่ยน ผลการทดสอบหลังซ่อม"></textarea></label>
 </div></fieldset>
 <fieldset><legend>เวลาและการประเมิน</legend><div class="fgrid">
  <label class="f req">เวลาเริ่มซ่อม<input id="q-s" name="start" type="datetime-local" value="${nowL(-60)}" oninput="updDur()"></label>
  <label class="f req">เวลาซ่อมเสร็จ<input id="q-e" name="end" type="datetime-local" value="${nowL(0)}" oninput="updDur()"></label>
  <div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);display:flex;flex-direction:column;gap:5px">เวลาที่ใช้ซ่อม<div class="dur" id="q-dur">–</div></div>
  <label class="f">ความเร่งด่วน<select name="urg">${opt([4,3,2,1].map(u=>[u,URG[u][0]+' – '+URG[u][2]]),4)}</select></label>
  <label class="f">แก้ไข TPM หรือไม่<select name="tpm"><option value="0">ไม่ใช่</option><option value="1">ใช่</option></select></label>
  <label class="sw wide" style="margin-top:4px"><input type="checkbox" name="run" checked> เครื่องกลับมาเดินเครื่องได้แล้ว (เปลี่ยนสถานะเครื่องเป็น "เดินเครื่อง")</label>
 </div></fieldset>
 <div class="actions"><button type="submit" class="btn pri">บันทึกซ่อมด่วน</button></div>
 </form>
 <div class="card mt"><h3>ซ่อมด่วนล่าสุด</h3>${recent.length?recent.map(c=>`<div class="li" onclick="openCM('${c.id}')"><div><b>${c.id}</b> ${c.m} ${esc(c.need)}<div class="m">${esc(mtLabel(c))} โดย ${esc(c.tech)} เมื่อ ${thDT(c.end)}</div></div><div style="white-space:nowrap">${durTxt(hrs(c.start,c.end))}</div></div>`).join(''):'<p class="empty">ยังไม่มีการบันทึกซ่อมด่วน</p>'}</div>`;
}
function submitQuick(e){e.preventDefault();const f=e.target,E=f.elements;
 f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
 const qt=techsOf(f,'qtech'),miss=['m','mjt','need','rcause','fix','start','end'].filter(k=>!String(E[k].value).trim());
 miss.forEach(k=>E[k].classList.add('err'));
 if(techErr(qt)){document.getElementById('tp-qtech').classList.add('err');toast(techErr(qt));return;}
 if(miss.length){toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง (ช่องที่มีกรอบสีแดง)`);return;}
 const h=hrs(E.start.value,E.end.value);
 if(h<0){E.end.classList.add('err');toast('เวลาซ่อมเสร็จต้องอยู่หลังเวลาเริ่มซ่อม');return;}
 const a=asset(E.m.value),id=newCmId(E.m.value,'Maintenance'),tech=qt.join(', ');
 S.cms.push({id,repAt:E.start.value,downAt:E.mcat.value==='01 Breakdown'?E.start.value:'',m:a.id,mname:'',model:a.model,mcat:E.mcat.value,mjt:E.mjt.value,need:E.need.value.trim(),qty:1,cause:E.rcause.value.trim(),rcause:E.rcause.value.trim(),fix:E.fix.value.trim(),
  urg:+E.urg.value,tAssess:{lvl:+E.urg.value,impact:E.mcat.value==='01 Breakdown'?IMPACT[0]:IMPACT[2],est:null,by:qt[0],at:E.start.value},tpm:E.tpm.value==='1',status:'ปิดงาน',techs:qt,tech,start:E.start.value,end:E.end.value,
  user:{name:E.rep.value.trim()||qt[0],date:E.start.value.slice(0,10),area:ZONES[a.z],dept:'Maintenance'},created:E.start.value.slice(0,10),closed:E.end.value.slice(0,10)});
 let extra='';if(E.run.checked&&a.st!=='run'){if(S.cms.some(x=>x.m===a.id&&x.status!=='ปิดงาน'))extra=` (${a.id} ยังมีแจ้งซ่อมค้าง สถานะเครื่องจึงยังไม่เปลี่ยน)`;else{a.st='run';extra=` ${a.id} กลับมาเดินเครื่อง`;}}
 S.cms.forEach(cmInit);save();UI.prefill=null;
 if(S.role==='maint'){go('cm');openCM(id);}else go('quick');
 toast(`บันทึกซ่อมด่วน ${id} แล้ว (ใช้เวลา ${durTxt(h)})${extra}`);
}

/* ================= REQUEST FORM ================= */
function vRequest(){
 const pf=UI.prefill||{}, target=pf.target||(S.role==='maint'?'cm':'pt'), fix=S.role==='prod';
 return `${fix?`<div class="ubar">${uSteps(2)}<button class="btn" onclick="go('svc')">← เปลี่ยนบริการ</button></div>`:''}<h1 id="rf-h">${fix?(target==='cm'?'Machine · แจ้งซ่อมเครื่องจักร':'Design · แจ้งงานออกแบบและผลิต'):'แจ้งงานออกแบบและผลิต / แจ้งซ่อมเครื่องจักร'}</h1><p class="sub">ช่องที่มี * ต้องกรอก กรอกสาเหตุเบื้องต้นให้ชัดเจน เพื่อให้ทีมคัดกรองไม่ต้องตามถามข้อมูลซ้ำ</p>
 <form id="rf" onsubmit="submitReq(event)" novalidate>
 <fieldset ${fix?'hidden':''}><legend>ส่งคำขอถึง</legend><div class="opts" id="g-target">
  <label class="opt"><input type="radio" name="dest" value="pt" ${target==='pt'?'checked':''} onchange="togglePT()"><span><b>แจ้งงานออกแบบและผลิต</b><small>ออกแบบ จัดทำ ดัดแปลง ซ่อมแซมชิ้นส่วน ปรับปรุง และจัดผังพื้นที่</small></span></label>
  <label class="opt"><input type="radio" name="dest" value="cm" ${target==='cm'?'checked':''} onchange="togglePT()"><span><b>แจ้งซ่อมเครื่องจักร</b><small>ส่งถึงทีมซ่อมบำรุง (Corrective Maintenance)</small></span></label>
 </div></fieldset>
 <fieldset><legend>1. ข้อมูลผู้แจ้ง</legend><div class="fgrid">
  <label class="f req">ชื่อ-นามสกุล<input name="uname" autocomplete="name"></label>
  <label class="f req">วันที่แจ้ง<input name="date" type="date" value="${TODAY_S}"></label>
  <label class="f req">แผนก<select name="dept" onchange="deptArea()"><option value="">– เลือกแผนก –</option>${opt(DEPTS.map(x=>[x,x]),'')}</select></label>
  <label class="f req">พื้นที่<select name="area" onchange="filterMachines()"><option value="">– เลือกพื้นที่ –</option>${opt(Object.values(ZONES).map(z=>[z,z]),'')}<option value="อื่น ๆ">อื่น ๆ</option></select></label>
 </div></fieldset>
 <fieldset><legend>2. ข้อมูลเครื่องจักร</legend><div class="fgrid">
  <label class="f req">ชื่อเครื่องจักร<select name="m" onchange="fillModel()"><option value="">– เลือกเครื่องจักร (เลือกพื้นที่ก่อนเพื่อกรองรายการ) –</option>${mOpts(pf.m||'',pf.m&&asset(pf.m)?asset(pf.m).z:'')}<option value="_other">อื่น ๆ / ไม่อยู่ในทะเบียน</option></select></label>
  <label class="f req" id="w-mname" hidden>ระบุชื่อเครื่องจักร / อุปกรณ์<input name="mname"></label>
  <label class="f req">Machine Code<input name="model" placeholder="เลือกเครื่องจักรแล้วระบบใส่ให้อัตโนมัติ"></label>
 </div></fieldset>
 <fieldset><legend>3. รายละเอียดความต้องการ</legend><div class="fgrid">
  <label class="f req pt-only">Category<select name="cat" onchange="jtGroup()"><option value="">– เลือก Category –</option>${opt(REQ_CATS.map(x=>[x,x]),'')}</select><span class="hint" id="cat-hint">เลือก Category ก่อน แล้วจึงเลือก Job Type</span></label>
  <div class="f req pt-only wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">Job Type (เลือกได้หลายข้อ)<div class="jtg" id="g-jt">${Object.entries(JT_BY_CAT).map(([c,a])=>`<span class="jtc" data-cat="${c}" hidden>${a.map(([k,v])=>`<label class="sw"><input type="checkbox" name="jt" value="${k}"> ${k} ${v}</label>`).join('')}</span>`).join('')}<span class="m" id="jt-empty">เลือก Category ก่อน</span></div></div>
  <label class="f req">จำนวน<input name="qty" type="number" min="1" value="1"></label>
  <div class="f req cm-only wide" style="font-size:13.5px;font-weight:600;color:var(--muted)">ตอนนี้เครื่องยังทำงานได้ไหม?<div class="opts" id="g-mstate" style="margin-top:6px">${MSTATE.map(([v,t,h])=>`<label class="opt"><input type="radio" name="mstate" value="${v}" onchange="symGroup()"><span><b>${t}</b><small>${h}</small></span></label>`).join('')}</div></div>
  <div class="f req cm-only wide" id="w-sym" hidden style="font-size:13.5px;font-weight:600;color:var(--muted)">อาการที่พบ (เลือกได้หลายข้อ ไม่ต้องรู้สาเหตุ ช่างจะตรวจสอบให้)<div class="jtg" id="g-sym">${SYMS.map(([k,t])=>`<label class="sw"><input type="checkbox" name="sym" value="${k}" ${k==='alarm'?'onchange="symGroup()"':''}> ${t}</label>`).join('')}</div>
   <label class="f" id="w-alarm" hidden style="margin-top:8px;max-width:320px">เลข Alarm / ข้อความที่ขึ้นบนหน้าจอ<input name="alarm" placeholder="เช่น SV0436, EX1023"></label></div>
  <label class="f cm-only" id="w-down" hidden>เครื่องหยุดตั้งแต่<input type="datetime-local" name="downAt" value="${nowL(0)}"></label>
  <div class="f req cm-only wide" id="w-mjt3" hidden style="font-size:13.5px;font-weight:600;color:var(--muted)">งานที่ต้องการ (เลือกได้หลายข้อ)${jtChecks('03 Machine Modification',[],'mjt3','rf-mjtbox')}</div>
  <label class="f cm-only">รูปหรือวิดีโอ (ไม่บังคับ)<input type="file" name="photos" multiple accept="image/*,video/*"></label>
  <label class="f req pt-only">ต้องการภายในวันที่<input name="due" type="date" value="${d(14)}"></label>
  <label class="f req wide"><span id="l-need">ความต้องการ</span><textarea name="need" placeholder="อธิบายสิ่งที่ต้องการ หรืออาการที่พบ"></textarea></label>
  <label class="f req wide">สาเหตุเบื้องต้น <span class="hint">(ทำไมจึงเกิดปัญหา ไม่ใช่แค่เป้าหมาย)</span><textarea name="cause" placeholder="เช่น ชิ้นส่วนสึกหรอจนชิ้นงานติดขัด เกิดซ้ำทุกกะ"></textarea></label>
 </div></fieldset>
 <fieldset><legend>4. การประเมิน</legend>
  <div class="f req" style="font-size:13.5px;font-weight:600;color:var(--muted);margin-bottom:6px">ประเมินความเร่งด่วนเบื้องต้น (Initial level of urgency)</div>
  <div class="opts" id="g-urg">${Object.entries(IURG).map(([k,v])=>`<label class="opt"><input type="radio" name="iurg" value="${k}"><span><b>${v[0]}</b><small>Job Level เริ่มต้น: ${URG[v[1]][0]} (ทีมออกแบบและผลิตปรับได้ภายหลัง)</small></span></label>`).join('')}</div>
  <label class="sw pt-only" style="margin:14px 0 0"><input type="checkbox" name="src5s"> งานนี้เกิดจากรอบตรวจ 5ส</label>
  <div class="f req" style="font-size:13.5px;font-weight:600;color:var(--muted);margin:14px 0 6px">แก้ไข TPM หรือไม่</div>
  <div class="opts" id="g-tpm"><label class="opt"><input type="radio" name="tpm" value="1"><span><b>ใช่</b><small>เป็นการแก้ไขจากกิจกรรม TPM (เช่น ป้าย F-Tag)</small></span></label><label class="opt"><input type="radio" name="tpm" value="0"><span><b>ไม่ใช่</b></span></label></div>
  <div class="cm-only"><div class="f" style="font-size:13.5px;font-weight:600;color:var(--muted);margin:14px 0 6px">หัวข้องานสถานะเครื่องจักร (ถ้ามี)</div>
  <div class="opts" id="g-mlife"><label class="opt"><input type="radio" name="mlife" value="" checked><span><b>ไม่เกี่ยวข้อง</b><small>งานซ่อม / ดัดแปลงทั่วไป</small></span></label>${Object.entries(MLIFE).map(([k,v])=>`<label class="opt"><input type="radio" name="mlife" value="${k}"><span><b>${v[0]}</b><small>${v[1]} · ปิดงานแล้วสถานะเครื่องเป็น "${MST[v[2]][0]}"</small></span></label>`).join('')}</div></div>
 </fieldset>
 <div class="actions"><button type="button" class="btn" onclick="go('request')">ล้างฟอร์ม</button><button type="submit" class="btn pri">ส่งคำขอ</button></div>
 </form>`;
}
function initForm(){togglePT();fillModel();jtGroup();}
function symGroup(){const f=document.getElementById('rf');if(!f)return;const st=(f.querySelector('[name=mstate]:checked')||{}).value||'',pt=f.elements.dest.value==='pt';
 document.getElementById('w-sym').hidden=pt||!st||st==='03 Machine Modification';document.getElementById('w-mjt3').hidden=pt||st!=='03 Machine Modification';document.getElementById('w-down').hidden=pt||st!=='01 Breakdown';
 document.getElementById('w-alarm').hidden=pt||!f.querySelector('[name=sym][value=alarm]:checked');}
function togglePT(){const f=document.getElementById('rf');if(!f)return;const pt=f.elements.dest.value==='pt';
 f.querySelectorAll('.pt-only').forEach(e=>e.hidden=!pt);f.querySelectorAll('.cm-only').forEach(e=>e.hidden=pt);document.getElementById('l-need').textContent=pt?'ความต้องการ':'อธิบายอาการ / สิ่งที่ต้องการ';symGroup();}
function deptArea(){const f=document.getElementById('rf');const z=DEPT_AREA[f.elements.dept.value];if(z&&!f.elements.area.value){f.elements.area.value=ZONES[z];filterMachines();}}
function filterMachines(){const f=document.getElementById('rf');if(!f)return;const zv=f.elements.area.value,z=Object.keys(ZONES).find(k=>ZONES[k]===zv)||'',cur=f.elements.m.value;
 f.elements.m.innerHTML=`<option value="">– เลือกเครื่องจักร –</option>${mOpts(asset(cur)&&(!z||asset(cur).z===z)?cur:'',z)}<option value="_other" ${cur==='_other'?'selected':''}>อื่น ๆ / ไม่อยู่ในทะเบียน</option>`;fillModel();}
function fillModel(){const f=document.getElementById('rf');if(!f)return;const v=f.elements.m.value;document.getElementById('w-mname').hidden=v!=='_other';
 if(v&&v!=='_other'){f.elements.model.value=asset(v).code||asset(v).id;const a=asset(v);if(!f.elements.area.value)f.elements.area.value=ZONES[a.z];}else if(v==='_other')f.elements.model.value='';}
function jtGroup(){const f=document.getElementById('rf');if(!f)return;const c=f.elements.cat.value;
 f.querySelectorAll('.jtc').forEach(g=>{const on=g.dataset.cat===c;g.hidden=!on;if(!on)g.querySelectorAll('input').forEach(x=>x.checked=false);});
 document.getElementById('jt-empty').hidden=!!c;document.getElementById('cat-hint').textContent=c?CAT_HINT[c]:'เลือก Category ก่อน แล้วจึงเลือก Job Type';}
function newJobId(dept){const pre=DEPT_PRE[dept]||'PT',yy=String(TODAY.getFullYear()).slice(2),rx=new RegExp('^'+pre+'-J'+yy+'-(\\d+)');
 let mx=0;S.jobs.forEach(j=>{const m=j.id.match(rx);if(m)mx=Math.max(mx,+m[1]);});return `${pre}-J${yy}-${pad3(mx+1)}`;}
function submitReq(e){e.preventDefault();const f=e.target,pt=f.elements.dest.value==='pt';
 f.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
 const need=['uname','date','area','dept','m','model','qty','need','cause'];if(pt)need.push('due','cat');if(f.elements.m.value==='_other')need.push('mname');
 const miss=need.filter(k=>!String(f.elements[k].value).trim()||(k==='qty'&&!(+f.elements.qty.value>0)));
 miss.forEach(k=>f.elements[k].classList.add('err'));
 if(!pt){const st=f.querySelector('[name=mstate]:checked');if(!st){document.getElementById('g-mstate').classList.add('err');miss.push('mstate');}
  else if(st.value==='03 Machine Modification'){if(!f.querySelector('[name=mjt3]:checked')){document.getElementById('rf-mjtbox').classList.add('err');miss.push('mjt');}}
  else if(!f.querySelector('[name=sym]:checked')){document.getElementById('g-sym').classList.add('err');miss.push('sym');}}
 if(pt&&!f.querySelector('[name=jt]:checked')){document.getElementById('g-jt').classList.add('err');miss.push('jt');}
 if(!f.querySelector('[name=iurg]:checked')){document.getElementById('g-urg').classList.add('err');miss.push('urg');}
 if(!f.querySelector('[name=tpm]:checked')){document.getElementById('g-tpm').classList.add('err');miss.push('tpm');}
 if(miss.length){toast(`ยังกรอกไม่ครบ ${miss.length} ช่อง (ช่องที่มีกรอบสีแดง)`);const first=f.querySelector('.err');first&&first.scrollIntoView({block:'center'});return;}
 const other=f.elements.m.value==='_other';
 const base={m:other?'':f.elements.m.value,mname:other?f.elements.mname.value.trim():'',model:f.elements.model.value.trim(),need:f.elements.need.value.trim(),qty:+f.elements.qty.value,cause:f.elements.cause.value.trim(),
  iurg:f.querySelector('[name=iurg]:checked').value,urg:IURG[f.querySelector('[name=iurg]:checked').value][1],tpm:f.querySelector('[name=tpm]:checked').value==='1',...(pt?{}:{mlife:(f.querySelector('[name=mlife]:checked')||{}).value||''}),user:{name:f.elements.uname.value.trim(),date:f.elements.date.value,area:f.elements.area.value,dept:f.elements.dept.value},created:f.elements.date.value};
 let id;
 if(pt){id=newJobId(base.user.dept);const jt=[...f.querySelectorAll('[name=jt]:checked')].map(x=>x.value);S.jobs.push(Object.assign(base,{id,jt,sec:'',support:'',route:hasDesign(jt)?'DI':'II',src5s:!!f.querySelector('[name=src5s]:checked'),step:0,due:f.elements.due.value,createdAt:f.elements.date.value+'T'+nowL(0).slice(11),times:[],by:[],cost:0,costNote:'',cat:f.elements.cat.value,designer:'',toolman:'',hold:'',qfiles:[],qnote:'',log:[{d:f.elements.date.value+'T'+nowL(0).slice(11),t:'สร้างคำขอ'}]}));}
 else{id=newCmId(f.elements.m.value,f.elements.dept.value);const repNow=nowL(0),mst=f.querySelector('[name=mstate]:checked').value,syms=[...f.querySelectorAll('[name=sym]:checked')].map(x=>x.value),is3=mst==='03 Machine Modification';
 S.cms.push(Object.assign(base,{id,repAt:repNow,downAt:mst==='01 Breakdown'?((f.elements.downAt&&f.elements.downAt.value)||repNow):'',mcat:mst,...(()=>{const m3=is3?[...f.querySelectorAll('[name=mjt3]:checked')].map(x=>x.value):[];return {mjts:m3,mjt:m3[0]||''};})(),syms:is3?[]:syms,sugJts:is3?[]:suggestJts(mst,syms),sugJt:is3?'':suggestJt(mst,syms),alarm:is3?'':f.elements.alarm.value.trim(),photos:[...(f.elements.photos.files||[])].map(x=>({name:x.name,size:x.size})),status:'รอรับงาน',tech:'',rcause:'',fix:'',start:'',end:'',quick:false,closed:''}));}
 S.cms.forEach(cmInit);save();UI.prefill=null;
 if(S.role==='prod'){UI.my={dept:base.user.dept,name:base.user.name,tab:pt?'pt':'cm',st:'act'};go('my');openTrack(pt?'pt':'cm',id);toast(`ส่งคำขอ ${id} แล้ว ติดตามสถานะได้ที่หน้านี้`);return;}
 const canSee=pt?S.role!=='maint':S.role==='maint';
 if(canSee){go(pt?'pt-list':'cm');if(pt)openJob(id);else openCM(id);}else{go('request');}
 toast(`ส่งคำขอ ${id} แล้ว${canSee?'':' ถึง'+(pt?'ทีมออกแบบและผลิต':'ทีมซ่อมบำรุง')}`);
}

/* ---------- modal ---------- */
function renderModal(){const md=document.getElementById('modal'),b=document.getElementById('mbody');
 if(!UI.modal){md.hidden=true;return;}
 const {k,id}=UI.modal;let html='';
 if(k==='job'){const j=S.jobs.find(x=>x.id===id);html=j?mJob(j):'';}
 if(k==='cm'){const c=S.cms.find(x=>x.id===id);html=c?mCM(c):'';}
 if(k==='mc'){const a=asset(id);html=a?mMachine(a):'';}
 if(k==='flow')html=id==='cm'?flowCM():flowPT();
 if(k==='trk')html=mTrack(id);
 const wasHidden=md.hidden; b.innerHTML=html; md.hidden=false;
 if(wasHidden){md.scrollTop=0;md.querySelector('.x').focus();}
}
function closeModal(){UI.modal=null;document.getElementById('modal').hidden=true;}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&UI.modal)closeModal();});

/* ---------- sign-in gate (same accounts as Machine Repair) ---------- */
const $g=id=>document.getElementById(id);
function gate(html){let g=$g('gate');if(!g){g=document.createElement('div');g.id='gate';g.className='gate';document.body.appendChild(g);}
 g.innerHTML=html||'';g.hidden=!html;document.querySelector('.app').hidden=!!html;document.querySelector('.rolebox').hidden=!!html;}
const gBox=body=>`<div class="gbox"><div class="gbrand"><img class="gmark" src="../shared/favicon.svg" alt=""><b>Production Technology Job Request</b></div>${body}</div>`;
function gateLogin(m){gate(gBox(`<p class="sub">เข้าสู่ระบบด้วยรหัสพนักงานและ PIN 6 หลัก<br>ใช้บัญชีเดียวกับระบบ Machine</p>
 <form id="gForm" novalidate><label class="f">รหัสพนักงาน<input id="gCode" inputmode="numeric" autocomplete="username"></label>
 <label class="f">PIN<input id="gPin" type="password" inputmode="numeric" autocomplete="current-password"></label>
 <p class="gerr" id="gMsg" role="alert">${esc(m||'')}</p><button class="btn pri" id="gGo">เข้าสู่ระบบ</button></form>`));
 const pin=$g('gPin');pin.addEventListener('input',()=>{const v=pin.value.replace(/\D/g,'').slice(0,6);if(v!==pin.value)pin.value=v;});
 $g('gCode').focus();$g('gForm').onsubmit=gLogin;FB.ready();}
async function gLogin(e){e.preventDefault();if(gateBusy)return;const code=$g('gCode').value.trim(),pin=$g('gPin').value,m=t=>{$g('gMsg').textContent=t;gateBusy=false;$g('gGo').disabled=false;};
 if(!/^\d{3,10}$/.test(code))return m('รหัสพนักงานต้องเป็นตัวเลข 3–10 หลัก');if(!/^\d{6}$/.test(pin))return m('PIN ต้องเป็นตัวเลข 6 หลัก');
 gateBusy=true;$g('gGo').disabled=true;$g('gMsg').textContent='';let L=null;
 try{const d=await FB.db.collection('logins').doc(code).get();L=d.exists?d.data():null;}catch(err){return m(FB.msg(err));}
 if(!L)return m('ไม่พบรหัสพนักงานนี้');if(!L.active)return m('บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแลระบบ');if(L.locked)return m('บัญชีถูกล็อกเพราะกรอก PIN ผิดหลายครั้ง ติดต่อผู้ดูแลระบบ');
 try{await FB.auth.signInWithEmailAndPassword(L.email,pin);}
 catch(err){if(/wrong-password|invalid-credential|invalid-login-credentials|user-not-found/.test(err.code||'')){
   let mf=5;try{const c=await FB.db.collection('config').doc('app').get();if(c.exists&&c.data().maxFail)mf=c.data().maxFail;}catch(_){}
   const f=(L.fails||0)+1,canLock=code!=='20523',lock=canLock&&f>=mf;FB.db.collection('logins').doc(code).update(lock?{fails:f,locked:true}:{fails:f}).catch(()=>{});
   return m(lock?`กรอก PIN ผิด ${mf} ครั้ง บัญชีถูกล็อกแล้ว ติดต่อผู้ดูแลระบบ`:!canLock?'PIN ไม่ถูกต้อง':`PIN ไม่ถูกต้อง (เหลืออีก ${mf-f} ครั้งก่อนบัญชีถูกล็อก)`);}
  return m(FB.msg(err));}
 gateBusy=false;}
function logoutWS(){FB.auth.signOut().catch(()=>{});}
/* top-bar icons: home, admin tools, account menu */
function showWho(u){const w=$g('who'),admin=(u.roles||[]).includes('admin');
 w.innerHTML=`<button class="ib" id="wHome" title="กลับหน้าหลัก" aria-label="กลับหน้าหลัก">${ico('home')}</button>${admin?Chrome.previewBtn():''}
  ${Chrome.userMenu(u,[...(admin?[{id:'wReset',ic:'undo',t:'รีเซ็ตข้อมูลตัวอย่าง'}]:[]),{id:'wOut',ic:'logout',t:'ออกจากระบบ',cls:'danger'}])}`;
 w.hidden=false;Chrome.bindMenu();$g('wHome').onclick=goHome;$g('wOut').onclick=logoutWS;
 if($g('wReset'))$g('wReset').onclick=resetData;if($g('mobPrev'))$g('mobPrev').onclick=Chrome.mobilePreview;}
/* re-draw when someone else changes data, but never while the user is typing */
let pendingRender=false;
function remoteRender(){const a=document.activeElement;if(a&&a.matches&&a.matches('input,textarea,select')&&(a.closest('main')||a.closest('#modal'))){pendingRender=true;return;}render();}
document.addEventListener('focusout',()=>{if(pendingRender)setTimeout(()=>{const a=document.activeElement;if(!(a&&a.matches&&a.matches('input,textarea,select'))){pendingRender=false;render();}},0);});
function stopWS(){if(wsUnsub){wsUnsub();wsUnsub=null;}wsReady=false;}
FB.auth.onAuthStateChanged(async user=>{
 if(!user){stopWS();ME=MEU=null;$g('who').hidden=true;$g('who').innerHTML='';gateLogin();return;}
 const code=FB.codeOf(user);gate(gBox('<p class="sub">กำลังตรวจสอบบัญชี…</p>'));
 try{const [ud,ld]=await Promise.all([FB.db.collection('users').doc(code).get(),FB.db.collection('logins').doc(code).get()]);const u=ud.exists&&ud.data(),L=ld.exists&&ld.data();
  if(!u||!u.active||u.uid!==user.uid||(L&&L.locked)){await FB.auth.signOut();return gateLogin('บัญชีนี้ใช้งานไม่ได้ ติดต่อผู้ดูแลระบบ');}
  if(u.mustChange){gate(gBox(`<p class="sub">บัญชีนี้ต้องตั้ง PIN ใหม่ก่อนใช้งาน<br>เข้าสู่ระบบที่ระบบ Machine หนึ่งครั้งเพื่อตั้ง PIN ใหม่</p>
   <div class="actions" style="justify-content:center"><a class="btn pri" href="../machine-dashboard/index.html#mine">ไปที่ระบบแจ้งซ่อม</a><button class="btn" onclick="logoutWS()">ออกจากระบบ</button></div>`));FB.ready();return;}
  ME=code;MEU=u;showWho(u);if(L&&L.fails)FB.db.collection('logins').doc(code).update({fails:0}).catch(()=>{});
  gate(gBox('<p class="sub">กำลังโหลดข้อมูล…</p>'));stopWS();
  wsUnsub=WS.listen(d=>{
   if(!wsReady){if(d.empty){const r=S.role;S=seed();S.role=r;}else WS.apply(S,d);normalize();wsReady=true;WS.save(S).catch(e=>toast(FB.msg(e)));gate('');render();FB.ready();return;}
   WS.apply(S,d);normalize();remoteRender();},
   e=>{FB.ready();gate(gBox(`<p class="gerr">${esc(FB.msg(e))}</p><div class="actions" style="justify-content:center"><button class="btn" onclick="location.reload()">ลองใหม่</button><button class="btn" onclick="logoutWS()">ออกจากระบบ</button></div>`));});}
 catch(e){gateLogin(FB.msg(e));}});

/* phones: wide tables become one card per row, each cell labelled with its column header, so nothing scrolls sideways */
function cardify(root){root.querySelectorAll('table:not(.jtab):not(.cardt)').forEach(t=>{const hr=t.tHead&&t.tHead.rows[t.tHead.rows.length-1];if(!hr)return;
 const H=[];[...hr.cells].forEach(c=>{for(let i=0;i<(c.colSpan||1);i++)H.push(c.textContent.trim());});
 t.classList.add('cardt');[...t.tBodies].forEach(b=>[...b.rows].forEach(r=>{let k=0;[...r.cells].forEach(c=>{c.dataset.l=H[k]||'';if(!c.textContent.trim()&&!c.querySelector('input,select,button,textarea'))c.classList.add('blank');k+=c.colSpan||1;});if([...r.cells].slice(1).every(c=>c.classList.contains('blank')))r.classList.add('blankrow');}));});}
{let q=0;const run=()=>{q=0;cardify(document);};new MutationObserver(()=>{if(!q)q=requestAnimationFrame(run);}).observe(document.body,{childList:true,subtree:true});}
