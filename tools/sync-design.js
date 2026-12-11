/* Copy the Design app (built index.html of github.com/sutthipongm57-ctr/pt-job-request, data in its own Supabase)
   into design/index.html, adding our home link and theme layer. Run again whenever the Design app changes:
   node tools/sync-design.js            (downloads the latest main)
   node tools/sync-design.js file.html  (uses a local copy) */
const fs=require('fs'),path=require('path');
const SRC='https://raw.githubusercontent.com/sutthipongm57-ctr/pt-job-request/main/index.html';
const OUT=path.join(__dirname,'..','design','index.html');
const V='20261211a';   // bump with design/design.css
const patch=s=>{
  const rep=(a,b)=>{if(s.split(a).length!==2)throw new Error('Design app changed, patch not found: '+a);s=s.replace(a,b);};
  rep('</head>',`<link rel="icon" href="../shared/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="design.css?v=${V}">\n</head>`);
  rep('<header class="top">\n  <div class="brand">','<header class="top">\n  <div class="brand"><a class="dshome" href="../index.html" title="กลับหน้าหลัก" aria-label="กลับหน้าหลัก"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>');
  return s;
};
(async()=>{
  const f=process.argv[2];
  const s=f?fs.readFileSync(f,'utf8'):await (await fetch(SRC)).text();
  if(!/<header class="top">/.test(s))throw new Error('not the Design app page');
  fs.writeFileSync(OUT,patch(s));console.log('design/index.html updated ('+(s.length/1e6).toFixed(2)+' MB)');
})().catch(e=>{console.error(e.message);process.exit(1);});
