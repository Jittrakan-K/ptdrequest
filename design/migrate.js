/* One-time (re-runnable) copy of the Design app's data from its old Supabase database into Firestore (design/ds-firebase.js layout).
   Jobs and settings only: the old Design accounts are dropped, people sign in with their Machine account.
   Needs: signed in here with a Machine account that may write Design data, and any account + PIN of the old Design system. */
const SUPA={url:'https://zzqdbpxvjtregxwuqnbg.supabase.co',key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp6cWRicHh2anRyZWd4d3VxbmJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMjMxNTEsImV4cCI6MjExMTU5OTE1MX0.jvUgSEbiP6t0fAu6CD_7R0Chotdu1LV_FKUqnTQXt94'};
/* same PIN hash as the Design app (its server compares hashes, never the PIN) */
function hashPin(code,pin){let h1=0xdeadbeef^code.length,h2=0x41c6ce57;const s='pt|'+code+'|'+pin;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (4294967296*(2097151&h2)+(h1>>>0)).toString(36);}
async function rpc(fn,args){const r=await fetch(`${SUPA.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{apikey:SUPA.key,Authorization:'Bearer '+SUPA.key,'Content-Type':'application/json'},body:JSON.stringify(args)});
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null;}catch(e){}if(!r.ok)throw new Error((d&&(d.message||d.hint))||t||r.status);return d;}
const $=s=>document.querySelector(s),say=m=>{$('#log').textContent+=m+'\n';};
FB.auth.onAuthStateChanged(u=>{
  if(!u){$('#who').innerHTML='ต้อง<a href="../machine-dashboard/index.html">เข้าสู่ระบบที่หน้า Machine</a>ก่อน (บัญชีที่มีสิทธิ์ admin, supervisor, design หรือ tooling) แล้วกลับมาที่หน้านี้';$('#f').hidden=true;return;}
  $('#who').textContent='เข้าสู่ระบบอยู่: '+FB.codeOf(u);$('#f').hidden=false;});
$('#f').onsubmit=async e=>{e.preventDefault();const b=$('#go'),code=$('#c').value.trim(),pin=$('#p').value;b.disabled=true;$('#log').textContent='';
  try{
    say('เข้าสู่ระบบ Design เดิม…');const r=await rpc('pt_login',{p_code:code,p_hash:hashPin(code,pin)});$('#p').value='';
    if(r.error)throw new Error(r.error);
    const d=await rpc('pt_load',{p_token:r.token});rpc('pt_logout',{p_token:r.token}).catch(()=>{});
    const jobs=d.jobs||[],kv={};Object.entries(d.kv||{}).forEach(([k,v])=>{if(!k.includes(':'))kv[k]=v;});
    say(`พบ ${jobs.length} งาน, ${Object.keys(kv).length} ชุดการตั้งค่า (ไม่ย้ายบัญชีผู้ใช้ ใช้บัญชี Machine แทน)`);
    say('กำลังบันทึก…');
    await DS.saveJobs(jobs);await DS.saveKv(kv);
    say('เสร็จแล้ว เปิดระบบ Design ได้ที่ ../design/ ด้วยบัญชี Machine');
  }catch(err){say('ไม่สำเร็จ: '+(err.message==='NO_PERMISSION'?'บัญชี Machine นี้ไม่มีสิทธิ์บันทึกข้อมูล Design':err.message));}
  b.disabled=false;};
