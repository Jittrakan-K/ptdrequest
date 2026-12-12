/* Copy the Design app (built index.html of github.com/sutthipongm57-ctr/pt-job-request) into design/index.html,
   adding our home link and theme layer, and moving it from its own Supabase onto our Firebase with the Machine
   login: its rpc() is answered by design/ds-firebase.js. Run again whenever the Design app changes:
   node tools/sync-design.js            (downloads the latest main)
   node tools/sync-design.js file.html  (uses a local copy) */
const fs=require('fs'),path=require('path');
const SRC='https://raw.githubusercontent.com/sutthipongm57-ctr/pt-job-request/main/index.html';
const OUT=path.join(__dirname,'..','design','index.html');
const V='20261212a';   // bump with design/design.css or design/ds-firebase.js
const patch=s=>{
  const rep=(a,b)=>{if(s.split(a).length!==2)throw new Error('Design app changed, patch not found: '+a);s=s.replace(a,b);};
  rep('</head>',`<link rel="icon" href="../shared/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="../shared/tokens.css?v=20261208c">\n<link rel="stylesheet" href="../shared/theme.css?v=20261204f">\n<link rel="stylesheet" href="../shared/chrome.css?v=20261204f">\n<link rel="stylesheet" href="design.css?v=${V}">
<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"></script>
<script src="../shared/firebase-config.js?v=20261204f"></script>
<script src="../shared/fb.js?v=20261208b"></script>
<script src="../shared/icons.js?v=20261205i"></script>
<script src="../shared/chrome.js?v=20261204f"></script>
<script src="ds-firebase.js?v=${V}"></script>
<link rel="stylesheet" href="../shared/layout.css?v=${V}">
<script src="../shared/layout.js?v=${V}"></script>\n</head>`);
  rep('<script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>\n','');
  rep('async function rpc(fn,args){\n','async function rpc(fn,args){if(window.DSRPC)return DSRPC(fn,args);\n');
  // top bar like Machine: menu toggle, title, icon pill (design/ds-firebase.js fills it after each renderShell)
  rep('<header class="top">\n  <div class="brand">','<header class="top">\n  <div class="brand"><button class="ib navtg" id="navTg" type="button" aria-controls="nav"></button>');
  rep('<b>Pro. Technology Dept. Job Request</b><small>ระบบลงทะเบียนและติดตามงาน</small>','<b>Production Technology (Job Request)</b><small>ระบบลงทะเบียนและติดตามงานออกแบบ</small>');
  rep('<div class="row" style="gap:8px;align-items:center"><button class="thm" id="thm" title="โหมดกลางคืน / กลางวัน"></button>','<div class="tools"><button class="thm ib" id="thm" title="โหมดกลางคืน / กลางวัน"></button><a class="ib" id="dsHome" href="../index.html"></a>');
  rep('<nav>','<nav id="nav">');
  rep('W=1100,L=120,','W=1100,L=150,');   // คิวงาน Gantt: room for "6 งาน · ว่าง 01-Jan-2027" beside the bars
  // auto-logout can be turned off like in CMMS (user request): option 0 = never; the idle timer skips 0
  rep("${n} นาที</option>`).join('')}</select></label>","${n} นาที</option>`).join('')}<option value=\"0\" ${A.idleMin===0?'selected':''}>ไม่ออกจากระบบอัตโนมัติ</option></select></label>");
  rep('if(ME&&Date.now()-lastAct>','if(ME&&DB.authCfg.idleMin!==0&&Date.now()-lastAct>');
  rep('<title>Pro. Technology Dept. Job Request</title>','<title>Job Request | Production Technology</title>');
  // status + step + % + bar in one cell (user's other app), stProg() is in ds-firebase.js
  rep('<th>ขั้นตอน</th><th>เป้าขั้นนี้</th><th>ความคืบหน้า</th>','<th>สถานะ</th><th>เป้าขั้นนี้</th>');
  rep('<td>${stChip(j)}<div class="m">${esc(j.subStatus)}</div></td><td>${(()=>{const p=curPhase(j)','<td class="stp">${stProg(j)}</td><td>${(()=>{const p=curPhase(j)');
  rep("})()}</td><td>${prog(j)}</td><td class=\"num ${overdue(j)?'over':''}\">${fmtD(j.planDate)}${daysLeft","})()}</td><td class=\"num ${overdue(j)?'over':''}\">${fmtD(j.planDate)}${daysLeft");
  rep('<th>Sub Status</th><th>ความคืบหน้า</th>','<th>สถานะ</th>');
  rep('<td>${stChip(j)}<div class="m" style="white-space:nowrap">${esc(j.subStatus)}</div></td>','<td class="stp">${stProg(j,(p=>p.k!=null&&![\'Cancel\',\'Pending\'].includes(j.subStatus)?`ขั้น ${p.k}/${p.n}`:\'\')(stepPos(j)))}</td>');
  rep("<td>${prog(j)}${(()=>{const p=stepPos(j);return p.k!=null&&!['Cancel','Pending'].includes(j.subStatus)?`<div class=\"m\">ขั้น ${p.k}/${p.n}</div>`:''})()}</td>",'');
  return s;
};
(async()=>{
  const f=process.argv[2];
  const s=f?fs.readFileSync(f,'utf8'):await (await fetch(SRC)).text();
  if(!/<header class="top">/.test(s))throw new Error('not the Design app page');
  fs.writeFileSync(OUT,patch(s));console.log('design/index.html updated ('+(s.length/1e6).toFixed(2)+' MB)');
})().catch(e=>{console.error(e.message);process.exit(1);});
