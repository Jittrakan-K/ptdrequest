/* Live camera + full-screen photo viewer, shared by Machine and Design.
   Each app defines CAM_OPT = {title, prefix, meta(photo) -> [caption parts]} and the PH_ICO icons before use. */
let camState=null,camShotSeq=0;
function captureVideoFrame(video){
 const sw=video&&video.videoWidth,sh=video&&video.videoHeight;
 if(!sw||!sh)throw new Error('กล้องยังไม่พร้อมถ่ายภาพ');
 const out=FB.photos.shrink(video,sw,sh);
 const d=new Date(),p2=n=>String(n).padStart(2,'0');
 const name=`${CAM_OPT.prefix}-${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${++camShotSeq}.jpg`;
 return {data:out.data,name,w:out.w,h:out.h,bytes:out.data.length};
}
function closeCameraModal(commit=false){
 const st=camState;if(!st)return;
 camState=null;
 st.closed=true;
 if(st.stream){try{st.stream.getTracks().forEach(t=>t.stop());}catch(e){}st.stream=null;}
 const v=st.el&&st.el.querySelector('#camVid');if(v){try{v.srcObject=null;}catch(e){}}
 if(st.el)st.el.remove();
 document.removeEventListener('keydown',st.onKey,true);
 window.removeEventListener('pagehide',st.onHide);
 if(commit&&st.onDone&&st.snaps.length)st.onDone(st.snaps.slice());
}
function openCameraModal(opt={}){
 closeCameraModal(false);
 const el=document.createElement('div');el.id='camModal';el.className='cam';
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','กล้องถ่ายรูปหน้างาน');
 el.innerHTML=`<div class="cam-top">
   <div class="cam-hd"><span class="cam-title">${CAM_OPT.title}</span><span class="cam-cnt" id="camCnt" hidden></span></div>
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
  if(n==='NotAllowedError'||n==='PermissionDeniedError')return 'ไม่ได้รับอนุญาตให้เปิดกล้อง — กรุณากดอนุญาตสิทธิ์กล้องที่เบราว์เซอร์แล้วลองใหม่';
  if(n==='NotFoundError'||n==='DevicesNotFoundError')return 'ไม่พบกล้องในอุปกรณ์นี้ — หากต้องการเลือกไฟล์รูปภาพ ให้ใช้ปุ่ม "แนบรูปภาพ" ด้านขวา';
  if(n==='NotReadableError'||n==='TrackStartError')return 'ไม่สามารถเปิดกล้องได้ อาจมีแอปหรือแท็บอื่นใช้งานกล้องอยู่';
  if(n==='SecurityError')return 'เบราว์เซอร์ไม่อนุญาตให้เปิดกล้องบนการเชื่อมต่อที่ไม่ปลอดภัย (ต้องใช้ HTTPS)';
  return 'ไม่สามารถเปิดกล้องได้'+(e&&e.message?' ('+e.message+')':'');
 };
 const updateCount=()=>{
  const n=st.snaps.length;
  cntEl.hidden=!n;cntEl.textContent=`ถ่ายแล้ว ${n} รูป`;
  lastBtn.hidden=!n;
  if(n){lastImg.src=st.snaps[n-1].data;lastCnt.textContent=n;}
  doneBtn.textContent=n?`เสร็จสิ้น (${n})`:'ยกเลิก';
  doneBtn.classList.toggle('has',n>0);
 };
 async function startCam(useDevId){
  stopStream();
  msg.hidden=false;retry.hidden=true;msgT.textContent='กำลังเปิดกล้อง…';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
   msgT.textContent='เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องสด (ต้องเปิดผ่าน HTTPS) — ใช้ปุ่ม "แนบรูปภาพ" แทนได้';
   return;
  }
  const want=useDevId?{video:{deviceId:{exact:useDevId},width:{ideal:1920},height:{ideal:1080}},audio:false}:{video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}},audio:false};
  let s=null;
  try{s=await navigator.mediaDevices.getUserMedia(want);}
  catch(e){
   if(e&&(e.name==='OverconstrainedError'||e.name==='ConstraintNotSatisfiedError')){
    try{s=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}catch(e2){e=e2;}
   }
   if(!s){if(!st.closed){msgT.textContent=camErrMsg(e);retry.hidden=false;}return;}
  }
  if(st.closed){try{s.getTracks().forEach(t=>t.stop());}catch(e){}return;}
  st.stream=s;vid.srcObject=s;
  try{await vid.play();}catch(e){}
  const onReady=()=>{
   if(st.closed||ready)return;
   if(vid.videoWidth&&vid.videoHeight){ready=true;msg.hidden=true;frame.hidden=false;snap.disabled=false;}
  };
  vid.onloadedmetadata=onReady;vid.onplaying=onReady;
  onReady();setTimeout(onReady,300);
  try{
   const all=await navigator.mediaDevices.enumerateDevices();
   devices=all.filter(d=>d.kind==='videoinput');
   const track=s.getVideoTracks()[0],curId=track&&track.getSettings?track.getSettings().deviceId:'';
   if(curId)devIdx=devices.findIndex(d=>d.deviceId===curId);
   flip.hidden=devices.length<2;
  }catch(e){flip.hidden=true;}
 }
 const doSnap=()=>{
  if(!ready||st.closed)return;
  try{
   const photo=captureVideoFrame(vid);
   flash.classList.remove('on');void flash.offsetWidth;flash.classList.add('on');
   st.snaps.push(photo);
   updateCount();
   if(st.onSnap)st.onSnap(photo);
  }catch(e){toast(e.message||'ถ่ายรูปไม่สำเร็จ');}
 };
 st.onKey=e=>{
  if(!document.querySelector('#camModal')||document.querySelector('#lightbox'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeCameraModal(true);}
  else if((e.key===' '||e.key==='Enter')&&ready&&document.activeElement!==el.querySelector('#camClose')&&document.activeElement!==flip&&document.activeElement!==doneBtn&&document.activeElement!==lastBtn){e.preventDefault();doSnap();}
 };
 st.onHide=()=>closeCameraModal(false);
 document.addEventListener('keydown',st.onKey,true);
 window.addEventListener('pagehide',st.onHide);
 snap.onclick=doSnap;
 el.querySelector('#camClose').onclick=()=>closeCameraModal(true);
 doneBtn.onclick=()=>closeCameraModal(true);
 retry.onclick=()=>startCam();
 flip.onclick=()=>{
  if(devices.length>1){devIdx=(devIdx+1+devices.length)%devices.length;startCam(devices[devIdx].deviceId);}
  else{facing=facing==='environment'?'user':'environment';startCam();}
 };
 lastBtn.onclick=()=>{if(st.snaps.length)openLightbox(st.snaps,st.snaps.length-1);};
 startCam();
}
let lbState=null;
function closeLightbox(){
 const el=document.querySelector('#lightbox');if(el)el.remove();
 if(lbState){document.removeEventListener('keydown',lbState.onKey,true);lbState=null;}
}
function openLightbox(items,startIdx=0){
 if(!items||!items.length)return;
 closeLightbox();
 let idx=((startIdx%items.length)+items.length)%items.length;
 const el=document.createElement('div');el.id='lightbox';el.className='lb';
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','ดูรูปภาพขนาดเต็ม');
 el.innerHTML=`<div class="lb-top"><span class="lb-cnt" id="lbCnt"></span><span class="lb-meta" id="lbMeta"></span><button type="button" class="lb-x" id="lbClose" aria-label="ปิด">×</button></div>
  <div class="lb-stage" id="lbStage">
   ${items.length>1?`<button type="button" class="lb-nav lb-prev" id="lbPrev" aria-label="รูปก่อนหน้า">${PH_ICO.prev}</button>`:''}
   <img class="lb-img" id="lbImg" alt="">
   ${items.length>1?`<button type="button" class="lb-nav lb-next" id="lbNext" aria-label="รูปถัดไป">${PH_ICO.next}</button>`:''}
  </div>
  ${items.length>1?`<div class="lb-strip" id="lbStrip">${items.map((p,i)=>`<button type="button" class="lb-th" data-lbi="${i}" aria-label="รูปที่ ${i+1}"><img src="${p.data}" alt=""></button>`).join('')}</div>`:''}`;
 document.body.appendChild(el);
 const paint=()=>{
  const p=items[idx],img=el.querySelector('#lbImg');
  img.src=p.data;img.alt=p.name||`รูปที่ ${idx+1}`;
  el.querySelector('#lbCnt').textContent=`${idx+1} / ${items.length}`;
  const meta=CAM_OPT.meta(p);
  el.querySelector('#lbMeta').textContent=meta.join(' · ');
  el.querySelectorAll('.lb-th').forEach((b,i)=>{b.classList.toggle('on',i===idx);if(i===idx)b.scrollIntoView({block:'nearest',inline:'center'});});
 };
 const step=d=>{idx=(idx+d+items.length)%items.length;paint();};
 const onKey=e=>{
  if(!document.querySelector('#lightbox'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeLightbox();}
  else if(items.length>1&&e.key==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();step(-1);}
  else if(items.length>1&&e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();step(1);}
 };
 lbState={onKey};
 document.addEventListener('keydown',onKey,true);
 el.querySelector('#lbClose').onclick=closeLightbox;
 if(items.length>1){el.querySelector('#lbPrev').onclick=e=>{e.stopPropagation();step(-1);};el.querySelector('#lbNext').onclick=e=>{e.stopPropagation();step(1);};}
 el.querySelector('#lbStage').onclick=e=>{if(e.target.id==='lbStage')closeLightbox();};
 const strip=el.querySelector('#lbStrip');if(strip)strip.onclick=e=>{const b=e.target.closest('[data-lbi]');if(b){idx=+b.dataset.lbi;paint();}};
 let tx0=null;
 el.querySelector('#lbStage').addEventListener('touchstart',e=>{if(e.touches.length===1)tx0=e.touches[0].clientX;},{passive:true});
 el.querySelector('#lbStage').addEventListener('touchend',e=>{if(tx0===null||items.length<2)return;const dx=e.changedTouches[0].clientX-tx0;tx0=null;if(Math.abs(dx)>45)step(dx<0?1:-1);},{passive:true});
 paint();el.querySelector('#lbClose').focus();
}
