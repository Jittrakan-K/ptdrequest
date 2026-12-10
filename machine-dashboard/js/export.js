/* Orbray (Thailand) Production Technology — Maintenance Engineering Report Exporter
   - PowerPoint (.pptx): Faithful Orbray Monthly Report Template (16:9 10x5.625", official ribbon/logo, PDCA, Job Request, MoM, Task of Finished cohort, Bad Actors, Others)
   - Excel (.xlsx): Maintenance Engineering Workbook with live Excel formulas, cohort matrix, Pareto analysis, full 23-col Master Log, Open Backlog & TPM tracker
   - Word (.docx): Formal A4 Maintenance Engineering Monthly Report with Document Control, PDCA, KPIs, MoM, Cohort, Bad-Actor Root Cause, Bottlenecks & Sign-off */

let excelLib = null, pptxLib = null, docxLib = null, brandCache = null;

function loadScriptSeq(urls, check) {
  if (check()) return Promise.resolve();
  return new Promise((ok, no) => {
    const tryAt = i => {
      if (i >= urls.length) return no(new Error('โหลดไลบรารีไม่สำเร็จ'));
      const sc = document.createElement('script');
      sc.src = urls[i];
      sc.onload = () => check() ? ok() : tryAt(i + 1);
      sc.onerror = () => { sc.remove(); tryAt(i + 1); };
      document.head.appendChild(sc);
    };
    tryAt(0);
  });
}

const loadExcelJS = () => excelLib = excelLib || loadScriptSeq(
  ['https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js', 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'],
  () => !!window.ExcelJS
).catch(e => { excelLib = null; throw e; });

const loadPptxGenJS = () => pptxLib = pptxLib || loadScriptSeq(
  ['https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js', 'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'],
  () => !!window.PptxGenJS
).catch(e => { pptxLib = null; throw e; });

const loadDocx = () => docxLib = docxLib || loadScriptSeq(
  ['https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js', 'https://unpkg.com/docx@8.5.0/dist/index.umd.js'],
  () => !!window.docx
).catch(e => { docxLib = null; throw e; });

async function fetchAsDataUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise(ok => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = () => ok(null);
      r.readAsDataURL(blob);
    });
  } catch { return null; }
}

async function loadBrandAssets() {
  if (brandCache) return brandCache;
  const [ribbon, logo] = await Promise.all([
    fetchAsDataUrl('assets/orbray-ppt-ribbon.png'),
    fetchAsDataUrl('assets/orbray-ppt-logo.png')
  ]);
  brandCache = { ribbon, logo };
  return brandCache;
}

/* ================= Corporate Constants & Helpers ================= */
const TH_M_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const EN_M_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Official Orbray Monthly Report Dept Mapping (matches company PPTX template)
const CORP_DEPTS = [
  { z: 'E', key: 'Motor Production', corp: 'MOTOR PRODUCTION DEPT.', short: 'Motor', color: '0070C0', slice: '#4472C4' },
  { z: 'A', key: 'Ferrule Production', corp: 'FERRULE PRODUCTION DEPT.', short: 'Ferrule', color: '70AD47', slice: '#ED7D31' },
  { z: 'B', key: 'Optical Production', corp: 'FIBER ASSY PRODUCTION DEPT.', short: 'Fiber/OPT', color: '7030A0', slice: '#A5A5A5' }
];
const MOM_DEPT_ORDER = ['A', 'B', 'E']; // Ferrule -> Fiber Assy -> Motor (matches Slide 14 comparison table)

const XL = {
  navy: 'FF1F3864', blue: 'FF0070C0', pdca: 'FF5B9BD5', totalBg: 'FFD9E1F2', pctBg: 'FFFFF2CC', dailyBg: 'FF00B0F0',
  cohGrey: 'FFBFBFBF', cohGreen: 'FFA9F5BC', cohYellow: 'FFFFE699', cohRedTot: 'FFF4B084',
  ink: 'FF111827', muted: 'FF595959', border: 'FF8EA9DB', black: 'FF000000', line: 'FFD9D9D9', zebra: 'FFF9FAFB',
  ok: 'FF008000', okSoft: 'FFE2EFDA', warn: 'FF9C6500', warnSoft: 'FFFFEB9C', bad: 'FF9C0006', badSoft: 'FFFFC7CE',
  font: 'Tahoma'
};

const xDate = s => {
  if (!s) return null;
  const [d, t = '00:00'] = s.split('T');
  const [y, m, dd] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, dd, h || 0, mi || 0));
};
const xH = (a, b) => { const h = safeHrs(a, b); return h != null ? Math.round(h * 100) / 100 : null; };
const xM = (a, b) => { const h = safeHrs(a, b); return h != null ? Math.round(h * 60) : null; };
const xStatus = j => { const k = curStep(j); return j.cancelled ? 'ปิดงาน (ไม่ดำเนินการ)' : k ? `${k} ${MSTEPS[k][1]}` : 'ปิดงาน'; };
const xDept = j => deptName(j.dept || ZDEPT[j.z]) || ZONES[j.z] || 'ไม่ระบุ';
const corpDeptOf = j => {
  const found = CORP_DEPTS.find(d => d.z === j.z || xDept(j) === d.key);
  if (found) return found.corp;
  const raw = xDept(j);
  return raw ? raw.toUpperCase() : 'OTHER DEPT.';
};
const shortDeptOf = j => {
  const found = CORP_DEPTS.find(d => d.z === j.z || xDept(j) === d.key);
  return found ? found.short : xDept(j).replace(/\s*Production$/i, '');
};
const dataUrlToU8 = du => {
  const b64 = (du || '').split(',')[1] || '';
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
};
const fmtF = (v, d = 1) => v == null || isNaN(v) ? '–' : Number(v).toFixed(d);
const fmtPct = (a, b, d = 1) => b ? (a / b * 100).toFixed(d) + '%' : '0.0%';
const fmtPctInt = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
const ageDaysOf = repAt => {
  if (!repAt) return 0;
  const ms = Date.now() - new Date(repAt).getTime();
  return Math.max(0, Math.round(ms / 86400000 * 10) / 10);
};
const topFrequent = arr => {
  const clean = arr.map(s => String(s || '').trim()).filter(Boolean);
  if (!clean.length) return '–';
  const freq = {};
  clean.forEach(s => { freq[s] = (freq[s] || 0) + 1; });
  return Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
};
const clip = (s, n) => { const t = String(s || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

/* ================= Shared Maintenance Engineering Analytics Engine ================= */
function computeAnalytics(jobs, label, periodYM) {
  const me = meUser();
  const all = (DB.jobs || []).slice();
  const isMonthly = !!(periodYM && /^\d{4}-\d{2}$/.test(periodYM));
  const nowYM = ymOf(new Date());
  const anchorYM = isMonthly ? periodYM : nowYM;
  const prevYMKey = prevYM(anchorYM);

  const Y = +anchorYM.slice(0, 4), M0 = +anchorYM.slice(5) - 1;
  const pY = +prevYMKey.slice(0, 4), pM0 = +prevYMKey.slice(5) - 1;
  const daysInMonth = new Date(Y, M0 + 1, 0).getDate();
  const elapsedDays = anchorYM === nowYM ? Math.max(1, new Date().getDate()) : daysInMonth;

  const enMonYr = `${EN_M[M0]}-${Y}`;
  const enMonSpace = `${EN_M[M0]} ${Y}`;
  const enMonFullYr = `${EN_M_FULL[M0]} ${Y}`;
  const prevEnFullYr = `${EN_M_FULL[pM0]} ${pY}`;
  const curShortTag = `${EN_M[M0]}-${String(Y).slice(-2)}`;
  const prevShortTag = `${EN_M[pM0]}-${String(pY).slice(-2)}`;
  const thMonthFull = `${TH_M_FULL[M0]} ${Y + 543}`;
  const prevThMonthFull = `${TH_M_FULL[pM0]} ${pY + 543}`;
  const periodStr = isMonthly ? `01~${pad(daysInMonth)} ${EN_M[M0]} ${Y}` : label;

  // Core counts on exported dataset
  const closed = jobs.filter(j => !isOpen(j));
  const open = jobs.filter(isOpen);
  const done = closed.filter(j => !j.cancelled);
  const cancelled = closed.filter(j => j.cancelled);
  const bd = jobs.filter(isDown);
  const arr = jobs.filter(arrived);
  const m1s = jobs.filter(j => j.done && j.done.M1 && validT(j.done.M1.t));
  const fixd = done.filter(j => arrived(j) && j.done && j.done.M5);
  const bdFixd = fixd.filter(isDown);

  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const claimMins = m1s.map(j => safeHrs(j.repAt, j.done.M1.t)).filter(v => v != null).map(h => h * 60);
  const waitMins = arr.map(j => safeHrs(j.repAt, j.arrive.t)).filter(v => v != null).map(h => h * 60);
  const fixHrs = fixd.map(j => safeHrs(j.arrive.t, j.done.M5.t)).filter(v => v != null);
  const bdFixHrs = bdFixd.map(j => safeHrs(j.arrive.t, j.done.M5.t)).filter(v => v != null);
  const totHrs = done.map(j => safeHrs(j.repAt, closedAt(j))).filter(v => v != null);

  const avgClaimM = avg(claimMins);
  const slaClaim1h = claimMins.length ? Math.round(claimMins.filter(m => m <= 60).length / claimMins.length * 100) : null;
  const avgWaitM = avg(waitMins);
  const avgFixH = avg(fixHrs);
  const totalFixH = Math.round(fixHrs.reduce((s, x) => s + x, 0) * 10) / 10;
  const bdMttrH = avg(bdFixHrs);
  const avgTotH = avg(totHrs);
  const closeRate = jobs.length ? Math.round(closed.length / jobs.length * 1000) / 10 : 0;
  const openRate = jobs.length ? Math.round(open.length / jobs.length * 1000) / 10 : 0;
  const bdRate = jobs.length ? Math.round(bd.length / jobs.length * 1000) / 10 : 0;

  // Daily average calculation
  let spanDays = elapsedDays;
  if (!isMonthly && jobs.length > 1) {
    const dates = jobs.map(j => j.repAt ? new Date(j.repAt).getTime() : 0).filter(Boolean).sort((a, b) => a - b);
    if (dates.length > 1) spanDays = Math.max(1, Math.round((dates[dates.length - 1] - dates[0]) / 86400000) + 1);
  }
  const dailyAvg = Math.round((jobs.length / Math.max(1, spanDays)) * 10) / 10;

  // Department table rows matching company Job Request template
  const extraCorpDepts = [...new Set(jobs.map(corpDeptOf))].filter(c => !CORP_DEPTS.some(d => d.corp === c));
  const deptOrder = [
    ...CORP_DEPTS.map(d => ({ ...d, isStd: true })),
    ...extraCorpDepts.map((c, idx) => ({ z: 'X' + idx, key: c, corp: c, short: c, color: '595959', slice: '#FFC000', isStd: false }))
  ];
  const deptRows = deptOrder.map(d => {
    const js = jobs.filter(j => corpDeptOf(j) === d.corp);
    const rep = js.filter(j => catOf(j) === 'M/C Repair').length;
    const set = js.filter(j => catOf(j) === 'Setting').length;
    const oth = js.filter(j => catOf(j) === 'Other').length;
    const uns = js.filter(j => catOf(j) === '').length;
    const fin = js.filter(j => !isOpen(j)).length;
    const inp = js.length - fin;
    const fx = js.filter(j => !isOpen(j) && !j.cancelled && arrived(j) && j.done && j.done.M5);
    const mttr = avg(fx.map(j => safeHrs(j.arrive.t, j.done.M5.t)).filter(v => v != null));
    const wt = avg(js.filter(arrived).map(j => safeHrs(j.repAt, j.arrive.t)).filter(v => v != null).map(h => h * 60));
    return {
      ...d, input: js.length, repair: rep, setting: set, other: oth, unspec: uns,
      finish: fin, inProg: inp, bd: js.filter(isDown).length,
      sharePct: jobs.length ? js.length / jobs.length : 0,
      closePct: js.length ? fin / js.length : 0,
      mttrH: mttr, avgWaitM: wt
    };
  });

  const totals = {
    input: jobs.length,
    repair: jobs.filter(j => catOf(j) === 'M/C Repair').length,
    setting: jobs.filter(j => catOf(j) === 'Setting').length,
    other: jobs.filter(j => catOf(j) === 'Other').length,
    unspec: jobs.filter(j => catOf(j) === '').length,
    finish: closed.length,
    inProg: open.length,
    bd: bd.length
  };
  const hasUnspec = totals.unspec > 0;

  // Month-over-Month (always uses anchorYM vs prevYMKey from DB.jobs for accurate MoM comparison)
  const curMonthJobs = isMonthly ? jobs : all.filter(j => (j.repAt || '').startsWith(anchorYM));
  const prevMonthJobs = all.filter(j => (j.repAt || '').startsWith(prevYMKey));
  const catList = ['M/C Repair', 'Setting', 'Other'];
  if (curMonthJobs.some(j => !catOf(j)) || prevMonthJobs.some(j => !catOf(j))) catList.push('');
  const momCat = catList.map(c => {
    const p = prevMonthJobs.filter(j => catOf(j) === c).length;
    const cu = curMonthJobs.filter(j => catOf(j) === c).length;
    const diff = cu - p;
    const pct = p ? Math.round((diff / p) * 1000) / 10 : null;
    return { k: c, name: c || 'รอช่างระบุ', prev: p, cur: cu, diff, pct };
  });
  const momDept = MOM_DEPT_ORDER.map(z => {
    const meta = CORP_DEPTS.find(d => d.z === z);
    const p = prevMonthJobs.filter(j => corpDeptOf(j) === meta.corp).length;
    const cu = curMonthJobs.filter(j => corpDeptOf(j) === meta.corp).length;
    const diff = cu - p;
    const pct = p ? Math.round((diff / p) * 1000) / 10 : null;
    return { ...meta, prev: p, cur: cu, diff, pct };
  });
  const momTotal = {
    prev: prevMonthJobs.length,
    cur: curMonthJobs.length,
    diff: curMonthJobs.length - prevMonthJobs.length,
    pct: prevMonthJobs.length ? Math.round(((curMonthJobs.length - prevMonthJobs.length) / prevMonthJobs.length) * 1000) / 10 : null
  };

  // 12-Month Cohort Matrix (Task of Finished) for year Y
  const cohRows = cohort(Y);
  const cohColTotals = EN_M.map((_, ci) => cohRows.reduce((s, r) => s + r.fin[ci], 0));
  const cohGrandInput = cohRows.reduce((s, r) => s + r.n, 0);
  const cohGrandOpen = cohRows.reduce((s, r) => s + r.open, 0);
  const cohYtdInput = cohRows.slice(0, M0 + 1).reduce((s, r) => s + r.n, 0);
  const cohCurInput = cohRows[M0] ? cohRows[M0].n : 0;
  const cohCurSameClosed = cohRows[M0] ? cohRows[M0].fin[M0] : 0;
  const cohCurAllClosed = cohColTotals[M0] || 0;
  const cohCurPrevClosed = Math.max(0, cohCurAllClosed - cohCurSameClosed);

  // Monthly In-Progress Rate (%) across Jan..M0 (or all months with data up to M0)
  const monthlyTrend = [];
  let cumIn = 0, cumOut = 0;
  const maxTrendM = Y === new Date().getFullYear() ? Math.max(M0, new Date().getMonth()) : Math.max(M0, 11);
  for (let m = 0; m <= Math.min(11, maxTrendM); m++) {
    const ym = `${Y}-${pad(m + 1)}`;
    const ins = cohRows[m].n;
    const outs = all.filter(j => !isOpen(j) && (closedAt(j) || '').startsWith(ym)).length;
    cumIn += ins;
    cumOut += cohColTotals[m]; // closures of Y-cohort jobs in month m
    const backlog = Math.max(0, cumIn - cumOut);
    const rate = cumIn ? Math.round((backlog / cumIn) * 1000) / 10 : 0;
    monthlyTrend.push({ m, lbl: EN_M[m], thLbl: TH_M[m], ins, outs, backlog, rate });
  }

  // Backlog Bottleneck Breakdown (M1-M5) & Aging
  const stageCounts = { M1: 0, M2: 0, M3: 0, M4: 0, M5: 0 };
  const agingBuckets = { lt3: 0, d3to7: 0, d7to30: 0, gt30: 0 };
  const openJobs = open.map(j => {
    const st = curStep(j) || 'M1';
    if (stageCounts[st] != null) stageCounts[st]++;
    const days = ageDaysOf(j.repAt);
    if (days < 3) agingBuckets.lt3++;
    else if (days <= 7) agingBuckets.d3to7++;
    else if (days <= 30) agingBuckets.d7to30++;
    else agingBuckets.gt30++;
    return {
      ...j,
      stage: st,
      stageLabel: MSTEPS[st] ? `${st} ${MSTEPS[st][1]}` : st,
      ageDays: days,
      deptShort: shortDeptOf(j),
      mName: (AMAP[j.m] || {}).name || ''
    };
  }).sort((a, b) => b.ageDays - a.ageDays);

  // Urgency Breakdown
  const urgRows = [...Object.entries(IURG).map(([k, [, l]]) => [k, l]), ['', 'ยังไม่ประเมิน']].map(([k, l]) => {
    const js = jobs.filter(j => (j.iurg || '') === k);
    return { k, label: l, total: js.length, closed: js.filter(j => !isOpen(j)).length, open: js.filter(isOpen).length };
  }).filter(r => r.total > 0 || r.k);

  // Bad-Actor Machine Pareto Analysis
  const groupedM = jobs.reduce((o, j) => { (o[j.m] = o[j.m] || []).push(j); return o; }, {});
  let runningCount = 0;
  const badActors = Object.entries(groupedM).map(([m, js]) => {
    const a = AMAP[m] || {};
    const fx = js.filter(j => !isOpen(j) && !j.cancelled && arrived(j) && j.done && j.done.M5);
    const fhArr = fx.map(j => safeHrs(j.arrive.t, j.done.M5.t)).filter(v => v != null);
    const fixH = Math.round(fhArr.reduce((s, x) => s + x, 0) * 10) / 10;
    const mttrH = fhArr.length ? Math.round((fixH / fhArr.length) * 10) / 10 : null;
    return {
      m, name: a.name || '', model: a.model || '', tpmSheet: a.tpm || '–',
      dept: shortDeptOf(js[0]), corpDept: corpDeptOf(js[0]),
      count: js.length, bd: js.filter(isDown).length, open: js.filter(isOpen).length,
      fixH, mttrH,
      sharePct: jobs.length ? Math.round(js.length / jobs.length * 1000) / 10 : 0,
      topSymptom: topFrequent(js.map(j => j.reqNeed)),
      topCause: topFrequent(js.map(j => j.rcause)),
      topFix: topFrequent(js.map(j => j.cancelled ? '' : j.fix))
    };
  }).sort((a, b) => b.count - a.count || b.bd - a.bd || b.fixH - a.fixH || a.m.localeCompare(b.m))
    .map(row => {
      runningCount += row.count;
      return { ...row, cumPct: jobs.length ? Math.round(runningCount / jobs.length * 1000) / 10 : 0 };
    });

  // Technician Workload & Reliability Performance
  const techNames = [...new Set(jobs.flatMap(j => j.techs || []))];
  const techRows = techNames.map(t => {
    const js = jobs.filter(j => (j.techs || []).includes(t));
    const cl = js.filter(j => !isOpen(j)).length;
    const op = js.length - cl;
    const fx = js.filter(j => !isOpen(j) && !j.cancelled && arrived(j) && j.done && j.done.M5);
    const fhArr = fx.map(j => safeHrs(j.arrive.t, j.done.M5.t)).filter(v => v != null);
    const fh = Math.round(fhArr.reduce((s, x) => s + x, 0) * 10) / 10;
    const clm = js.filter(j => j.done && j.done.M1 && validT(j.done.M1.t)).map(j => safeHrs(j.repAt, j.done.M1.t)).filter(v => v != null).map(h => h * 60);
    return {
      name: t, total: js.length, closed: cl, open: op,
      bd: js.filter(isDown).length,
      closeRate: js.length ? Math.round(cl / js.length * 100) : 0,
      avgClaimM: clm.length ? Math.round(avg(clm)) : null,
      fixH: fh, mttrH: fhArr.length ? Math.round(fh / fhArr.length * 10) / 10 : null
    };
  }).sort((a, b) => b.closed - a.closed || b.total - a.total || a.name.localeCompare(b.name));

  // TPM Review Recommendations
  const tpmRows = jobs.filter(j => j.tpmChk && j.tpmChk.rel && j.tpmChk.rel !== 'no').map(j => {
    const tp = j.tpmChk, a = AMAP[j.m] || {};
    const action = tp.rel === 'unsure' ? 'รอหัวหน้าตรวจสอบความเชื่อมโยง' : tp.rel === 'item' ? (tp.review ? 'เสนอทบทวนรอบตรวจ TPM' : 'มีจุดตรวจใน TPM แล้ว') : 'เสนอเพิ่มจุดตรวจ TPM ใหม่';
    const detail = tp.rel === 'item' ? `${tp.part || ''} – ${tp.chk || ''} (ทุก ${tp.cur || '–'} วัน)` : tp.rel === 'new' ? `${tp.part || ''} (เสนอทุก ${tp.freq || '–'} วัน)` : 'ตรวจสอบความสอดคล้องกับ WI-TPM';
    return { id: j.id, m: j.m, mName: a.name || '', dept: shortDeptOf(j), sheet: tp.sheet || a.tpm || '–', action, detail, rcause: j.rcause || '–' };
  });

  // Others Activities by Dept (matches Slide 17 format)
  const othersByDept = [
    { title: 'OPT, Fiber Dept.', items: jobs.filter(j => j.z === 'B' && catOf(j) === 'Other') },
    { title: 'Ferrule Dept.', items: jobs.filter(j => j.z === 'A' && catOf(j) === 'Other') },
    { title: 'Motor Dept.', items: jobs.filter(j => j.z === 'E' && catOf(j) === 'Other') }
  ].map(g => ({
    title: g.title,
    lines: g.items.length
      ? g.items.slice(0, 4).map((j, i) => `${i + 1}. ${j.m} (${j.id}): ${clip(j.reqNeed || 'งานปรับปรุง/ติดตั้ง', 75)} [${xStatus(j)}]`)
      : ['- ไม่มีรายการพิเศษ']
  }));

  /* ===== Authentic Maintenance Engineer Commentary & PDCA (No AI Fluff) ===== */
  const stageParts = [];
  if (stageCounts.M1) stageParts.push(`รอช่างรับงาน ${stageCounts.M1} รายการ`);
  if (stageCounts.M2) stageParts.push(`กำลังตรวจสอบ ${stageCounts.M2} รายการ`);
  if (stageCounts.M3) stageParts.push(`รอเสนอราคา/อนุมัติ ${stageCounts.M3} รายการ`);
  if (stageCounts.M4) stageParts.push(`รอสั่งซื้อ/รับอะไหล่ ${stageCounts.M4} รายการ`);
  if (stageCounts.M5) stageParts.push(`กำลังดำเนินการซ่อม ${stageCounts.M5} รายการ`);
  const stageDesc = stageParts.length ? ` (${stageParts.join(', ')})` : '';

  const topDept = deptRows.slice().sort((a, b) => b.input - a.input)[0];
  const topRepeat = badActors.filter(m => m.count >= 2);

  const summaryComment =
    `งาน Job Request ประจำเดือน ${thMonthFull} มีทั้งหมด ${jobs.length} รายการ (เฉลี่ย ${dailyAvg.toFixed(1)} งาน/วัน) ` +
    `ดำเนินการแล้วเสร็จ ${closed.length} รายการ (${fmtPct(closed.length, jobs.length)}) และคงค้างอยู่ระหว่างดำเนินการ ${open.length} รายการ (${fmtPct(open.length, jobs.length)})${stageDesc}` +
    (bd.length ? ` พบเครื่องจักรหยุด (Breakdown) ${bd.length} รายการ (${fmtPct(bd.length, jobs.length)})` : ' ไม่พบเหตุการณ์เครื่องจักรหยุดฉุกเฉิน (Breakdown = 0)') +
    (open.length ? ' — ทีมช่างติดตามงานค้างอย่างใกล้ชิดเพื่อไม่ให้กระทบแผนการผลิต' : ' — สามารถปิดงานได้ครบถ้วนตามเป้าหมาย');

  const pdca = {
    P: `1. รับและดำเนินการใบแจ้งซ่อม (Job Request) ฝ่าย Motor, Ferrule และ Optical ประจำเดือน ${thMonthFull}\n2. ควบคุมเวลารับงานไม่เกิน 60 นาที และป้องกันเครื่องจักรเสียซ้ำ`,
    D: `1. รับแจ้งซ่อมทั้งหมด ${jobs.length} รายการ (M/C Repair ${totals.repair}, Setting ${totals.setting}, Other ${totals.other}${hasUnspec ? `, รอระบุ ${totals.unspec}` : ''})\n2. แผนกที่แจ้งสูงสุด: ${topDept && topDept.input ? `${topDept.short} ${topDept.input} รายการ (${fmtPctInt(topDept.input, jobs.length)})` : '–'}`,
    C: `1. ปิดงานแล้ว ${closed.length}/${jobs.length} รายการ (${fmtPct(closed.length, jobs.length)}), คงค้าง ${open.length} รายการ${stageParts.length ? `\n2. สถานะค้าง: ${stageParts.slice(0, 2).join(', ')}` : `\n2. MTTR เฉลี่ย ${fmtF(avgFixH)} ชม. · รอช่าง ${avgWaitM != null ? Math.round(avgWaitM) + ' นาที' : '–'}`}`,
    A: `1. ${open.length ? `ติดตามเร่งรัดงานค้าง ${open.length} รายการ` + (stageCounts.M3 + stageCounts.M4 > 0 ? ' (เร่ง PO/อะไหล่ M3-M4)' : '') : 'รักษามาตรฐานการตอบสนองและการปิดงาน 100%'}\n2. ${topRepeat.length ? `วิเคราะห์ Root Cause เครื่องเสียซ้ำ (${topRepeat[0].m}: ${topRepeat[0].count} ครั้ง) และทบทวน TPM` : `ดำเนินงาน Job Request ประจำเดือนถัดไปและทบทวน TPM (${tpmRows.length} รายการ)`}`
  };

  let momComment;
  if (momTotal.prev === 0 && momTotal.cur === 0) {
    momComment = `ยังไม่มีข้อมูลใบแจ้งซ่อมในเดือน ${prevEnFullYr} และ ${enMonFullYr} สำหรับเปรียบเทียบ`;
  } else if (momTotal.prev === 0) {
    momComment = `เดือน ${enMonFullYr} มีใบแจ้งซ่อมทั้งหมด ${momTotal.cur} รายการ (เดือน ${prevEnFullYr} ไม่มีข้อมูลในระบบ) โดยกลุ่มงานหลักคือ M/C Repair ${momCat[0].cur} รายการ และแผนกที่มีปริมาณงานสูงสุดคือ ${momDept.slice().sort((a, b) => b.cur - a.cur)[0].short} (${momDept.slice().sort((a, b) => b.cur - a.cur)[0].cur} รายการ)`;
  } else {
    const dir = momTotal.diff < 0 ? `ลดลง ${Math.abs(momTotal.diff)} รายการ (${Math.abs(momTotal.pct)}%)` : momTotal.diff > 0 ? `เพิ่มขึ้น ${momTotal.diff} รายการ (+${momTotal.pct}%)` : 'เท่ากับเดือนก่อนหน้า (0.0%)';
    const biggestDeptDelta = momDept.slice().sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
    const biggestCatDelta = momCat.slice().sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
    momComment =
      `จากการเปรียบเทียบข้อมูลใบแจ้งซ่อมระหว่างเดือน ${prevShortTag} (${momTotal.prev} รายการ) และ ${curShortTag} (${momTotal.cur} รายการ) พบว่าปริมาณงาน${dir} ` +
      (biggestCatDelta && biggestCatDelta.diff !== 0 ? `โดยประเภทงานที่เปลี่ยนแปลงมากที่สุดคือ ${biggestCatDelta.name} (${biggestCatDelta.diff > 0 ? '+' : ''}${biggestCatDelta.diff} รายการ) ` : '') +
      (biggestDeptDelta && biggestDeptDelta.diff !== 0 ? `และแผนก ${biggestDeptDelta.short} (${biggestDeptDelta.diff > 0 ? '+' : ''}${biggestDeptDelta.diff} รายการ) ` : '') +
      `ทั้งนี้ทีมช่างยังคงให้ความสำคัญกับการวิเคราะห์หาสาเหตุที่แท้จริง (Root Cause) และทบทวนจุดตรวจ TPM เพื่อป้องกันปัญหาซ้ำและลด Machine Downtime`;
  }

  const cohortComment =
    `มีงานลงทะเบียนสะสมตั้งแต่ต้นปี ${Y} ถึงเดือน ${thMonthFull} ทั้งหมด ${cohYtdInput} รายการ ` +
    `โดยในเดือน ${thMonthFull} มีงานเข้าใหม่ ${cohCurInput} รายการ ดำเนินการปิดงานของเดือนนี้ได้ ${cohCurSameClosed} รายการ ` +
    `รวมปิดงานค้างจากเดือนก่อนอีก ${cohCurPrevClosed} รายการ รวมปิดงานในเดือนนี้ทั้งหมด ${cohCurAllClosed} รายการ ` +
    `และมียอดงานค้างสะสมทั้งปีคงเหลือ ${cohGrandOpen} รายการ` +
    (cohGrandOpen > 0 ? ' ซึ่งทีมช่างจะติดตามและรายงานความคืบหน้าต่อเนื่องในเดือนถัดไป' : '');

  const engNotes = [];
  if (topRepeat.length) {
    engNotes.push(`เครื่องจักรที่เกิดปัญหาซ้ำ (Repeat Failure >= 2 ครั้ง): พบ ${topRepeat.length} เครื่อง สูงสุดคือ ${topRepeat[0].m} (${topRepeat[0].name || '–'}, แผนก ${topRepeat[0].dept}) จำนวน ${topRepeat[0].count} ครั้ง (MTTR ${fmtF(topRepeat[0].mttrH)} ชม.) สาเหตุหลัก: ${clip(topRepeat[0].topCause, 65)}`);
  } else {
    engNotes.push(`ไม่พบเครื่องจักรที่แจ้งซ่อมซ้ำเกิน 1 ครั้งในช่วงข้อมูลนี้ — ควรติดตามประวัติอาการซ้ำข้ามเดือนอย่างต่อเนื่อง`);
  }
  engNotes.push(
    `ประสิทธิภาพการตอบสนองและซ่อมบำรุง: เวลารอช่างกดรับงาน (M1) เฉลี่ย ${avgClaimM != null ? Math.round(avgClaimM) + ' นาที' : '–'}` +
    (slaClaim1h != null ? ` (รับงานภายใน 1 ชม. = ${slaClaim1h}%)` : '') +
    ` · เวลารอเข้าหน้าเครื่อง (MTTA) เฉลี่ย ${avgWaitM != null ? Math.round(avgWaitM) + ' นาที' : '–'} · เวลาซ่อมจริง (MTTR) เฉลี่ย ${fmtF(avgFixH)} ชม.` +
    (bdMttrH != null ? ` (Breakdown MTTR = ${fmtF(bdMttrH)} ชม.)` : '') + ` · ชม.ซ่อมสะสม ${totalFixH.toFixed(1)} ชม.`
  );
  if (open.length) {
    const oldest = openJobs[0];
    engNotes.push(`คอขวดงานคงค้าง (${open.length} งาน):${stageDesc} · งานที่ค้างนานที่สุดคือ ${oldest.id} (${oldest.m}, ${oldest.deptShort}) ค้างมาแล้ว ${oldest.ageDays.toFixed(1)} วัน อยู่ขั้นตอน ${oldest.stageLabel}`);
  } else {
    engNotes.push(`ไม่มีงานคงค้างในงวดนี้ (Backlog = 0 งาน) ทุกใบแจ้งซ่อมปิดงานเรียบร้อยแล้ว`);
  }
  engNotes.push(
    tpmRows.length
      ? `ข้อเสนอปรับปรุงเชิงป้องกัน (TPM): พบ ${tpmRows.length} รายการที่เชื่อมโยงกับใบตรวจ WI-TPM ควรนำเข้าประชุมทบทวนรอบตรวจและเพิ่มจุดตรวจในแผน Preventive Maintenance`
      : `ข้อเสนอ TPM: ยังไม่มีรายการเสนอเพิ่ม/ปรับรอบตรวจ WI-TPM ในช่วงนี้`
  );

  return {
    label, isMonthly, anchorYM, prevYMKey, Y, M0, pY, pM0,
    enMonYr, enMonSpace, enMonFullYr, prevEnFullYr, curShortTag, prevShortTag,
    thMonthFull, prevThMonthFull, periodStr, daysInMonth, elapsedDays, dailyAvg,
    issuedAt: enDT(now()), issuedBy: me ? me.name : 'Production Technology',
    jobs, closed, open, done, cancelled, bd,
    closeRate, openRate, bdRate, avgClaimM, slaClaim1h, avgWaitM, avgFixH, totalFixH, bdMttrH, avgTotH,
    deptRows, totals, hasUnspec,
    momCat, momDept, momTotal,
    cohRows, cohColTotals, cohGrandInput, cohGrandOpen, cohYtdInput, cohCurInput, cohCurSameClosed, cohCurAllClosed, cohCurPrevClosed,
    monthlyTrend, stageCounts, agingBuckets, openJobs, urgRows, badActors, techRows, tpmRows, othersByDept,
    summaryComment, pdca, momComment, cohortComment, engNotes
  };
}

/* ================= Ultra-Crisp Corporate Engineering Chart Renderers (4x DPI, Aspect-Matched PNG) ================= */
function makeCanvas(w, h) {
  const dpr = 4, c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  return { c, ctx, w, h };
}

function drawExcelBorder(ctx, w, h, title) {
  const font = '"Arial","IBM Plex Sans Thai","Tahoma",sans-serif';
  ctx.strokeStyle = '#BFBFBF';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  if (title) {
    ctx.fillStyle = '#333333';
    ctx.font = `700 14px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(title, w / 2, 11);
  }
}

function renderCorporateCharts(A) {
  const font = '"Arial","IBM Plex Sans Thai","Tahoma",sans-serif';

  // 1. Official Company Pie Chart with Callout Boxes — exact 560x323 (ratio 1.734 = 3.173/1.83, 2240x1292 px @ 4x)
  const deptPie = (() => {
    const { c, ctx, w, h } = makeCanvas(560, 323);
    drawExcelBorder(ctx, w, h, `Job Request in ${A.enMonYr}`);
    const rows = A.deptRows.filter(d => d.isStd || d.input > 0);
    const total = A.totals.input;
    const cx = w / 2, cy = 160, rx = 104, ry = 66, depth = 16;

    if (!total) {
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#E5E7EB'; ctx.fill();
      ctx.fillStyle = '#595959'; ctx.font = `600 13px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('No Data (0 Jobs)', cx, cy);
    } else {
      const nonZero = rows.filter(d => d.input > 0);
      const slices = [];
      let ang = -Math.PI / 2;
      rows.forEach(d => {
        const sweep = (d.input / total) * Math.PI * 2;
        slices.push({ ...d, a0: ang, a1: ang + sweep, mid: ang + sweep / 2 });
        ang += sweep;
      });

      // Subtle 3D bottom extrusion (smooth 120-step arc)
      slices.forEach(s => {
        if (s.input <= 0) return;
        ctx.save();
        ctx.beginPath();
        const steps = Math.max(24, Math.ceil((s.a1 - s.a0) * 60));
        ctx.moveTo(cx + rx * Math.cos(s.a0), cy + ry * Math.sin(s.a0));
        for (let i = 0; i <= steps; i++) {
          const a = s.a0 + (s.a1 - s.a0) * (i / steps);
          ctx.lineTo(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
        }
        for (let i = steps; i >= 0; i--) {
          const a = s.a0 + (s.a1 - s.a0) * (i / steps);
          ctx.lineTo(cx + rx * Math.cos(a), cy + depth + ry * Math.sin(a));
        }
        ctx.closePath();
        ctx.fillStyle = s.slice;
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();
        ctx.restore();
      });

      // Top pie surface (no internal seam line if single 100% slice)
      if (nonZero.length === 1) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = nonZero[0].slice;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        slices.forEach(s => {
          if (s.input <= 0) return;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          const steps = Math.max(24, Math.ceil((s.a1 - s.a0) * 60));
          for (let i = 0; i <= steps; i++) {
            const a = s.a0 + (s.a1 - s.a0) * (i / steps);
            ctx.lineTo(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
          }
          ctx.closePath();
          ctx.fillStyle = s.slice;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        });
      }

      // Wide crisp callout boxes (full dept names, ZERO truncation!)
      const callSlots = [
        { x: 360, y: 204, w: 186, h: 44, zeroAng: 0.35 },    // Motor (bottom-right)
        { x: 14, y: 44, w: 186, h: 44, zeroAng: -2.45 },     // Ferrule (top-left)
        { x: 360, y: 44, w: 186, h: 44, zeroAng: -0.75 },    // Fiber Assy (top-right)
        { x: 14, y: 204, w: 186, h: 44, zeroAng: 2.65 }      // Extra (bottom-left)
      ];
      // Each slice gets the callout box closest to it (all 4! slot orders tried, shortest total leader wins),
      // so a label never points across the pie to the wrong slice.
      const shown = slices.slice(0, 4);
      const anchor = (s, box) => {
        if (s.input > 0 && nonZero.length === 1) return [cx + rx * 0.45 * Math.cos(box.zeroAng), cy + ry * 0.45 * Math.sin(box.zeroAng)];
        if (s.input > 0) return [cx + rx * 0.72 * Math.cos(s.mid), cy + ry * 0.72 * Math.sin(s.mid)];
        return [cx + rx * 0.96 * Math.cos(box.zeroAng), cy + ry * 0.96 * Math.sin(box.zeroAng)];
      };
      const edge = box => [box.x + (box.x < cx ? box.w : 0), box.y + box.h / 2];
      const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
      let best = null, bestD = Infinity;
      perms([0, 1, 2, 3]).forEach(order => {
        // slices with jobs count fully; empty slices only lightly, so real data gets the nearest boxes
        const d = shown.reduce((t, s, i) => { const box = callSlots[order[i]], [px, py] = anchor(s, box), [bx, by] = edge(box); return t + Math.hypot(px - bx, py - by) * (s.input > 0 ? 1 : 0.2); }, 0);
        if (d < bestD) { bestD = d; best = order; }
      });
      shown.forEach((s, idx) => {
        const box = callSlots[best[idx]];
        const [px, py] = anchor(s, box);
        const bx = box.x + (box.x < cx ? box.w : 0);
        const by = box.y + box.h / 2;

        ctx.save();
        ctx.strokeStyle = s.input > 0 ? '#666666' : '#A6A6A6';
        ctx.lineWidth = 1.1;
        if (s.input <= 0) ctx.setLineDash([3, 2]);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(px, py); ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

        ctx.fillStyle = '#1F2937';
        ctx.font = `700 9.5px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.corp, box.x + box.w / 2, box.y + 15);
        ctx.font = `700 11px ${font}`;
        ctx.fillStyle = s.input > 0 ? '#111827' : '#6B7280';
        ctx.fillText(`${s.input} (${fmtPctInt(s.input, total)})`, box.x + box.w / 2, box.y + 32);
      });
    }

    // Bottom legend
    const legRows = rows.slice(0, 4);
    ctx.font = `400 10.5px ${font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const positions = [[16, 280], [290, 280], [16, 301], [290, 301]];
    legRows.forEach((d, i) => {
      const [lx, ly] = positions[i];
      ctx.fillStyle = d.slice; ctx.fillRect(lx, ly - 4.5, 9, 9);
      ctx.fillStyle = '#333333'; ctx.fillText(d.corp, lx + 14, ly);
    });
    return c.toDataURL('image/png');
  })();

  // 2. MoM Comparison Bar Chart by Job Category — exact 529x250 (ratio 2.116 = 4.55/2.15, 2116x1000 px @ 4x)
  const momCatBar = (() => {
    const { c, ctx, w, h } = makeCanvas(529, 250);
    drawExcelBorder(ctx, w, h, 'จำนวนงานเปรียบเทียบตามประเภทงาน');
    const items = A.momCat.slice(0, 4);
    const groups = [
      { lbl: A.prevShortTag, vals: items.map(x => x.prev) },
      { lbl: A.curShortTag, vals: items.map(x => x.cur) }
    ];
    const palette = ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000'];
    const maxV = Math.max(2, ...items.flatMap(x => [x.prev, x.cur]));
    const step = maxV <= 5 ? 1 : maxV <= 15 ? 3 : maxV <= 30 ? 5 : Math.ceil(maxV / 5);
    const topV = Math.ceil(maxV / step) * step;
    const x0 = 44, y0 = 44, x1 = w - 122, y1 = h - 34;

    for (let v = 0; v <= topV; v += step) {
      const yy = y1 - (y1 - y0) * (v / topV);
      ctx.strokeStyle = '#D9D9D9'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
      ctx.fillStyle = '#595959'; ctx.font = `400 10.5px ${font}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(String(v), x0 - 7, yy);
    }
    const gw = (x1 - x0) / groups.length;
    const bw = Math.min(30, (gw - 32) / items.length);
    groups.forEach((g, gi) => {
      const cx = x0 + gw * gi + gw / 2;
      const totW = items.length * bw + (items.length - 1) * 6;
      const sx = cx - totW / 2;
      g.vals.forEach((v, k) => {
        const bh = (y1 - y0) * (v / topV), bx = sx + k * (bw + 6), by = y1 - bh;
        ctx.fillStyle = palette[k % palette.length];
        ctx.fillRect(bx, by, bw, Math.max(v ? 2 : 0, bh));
        ctx.fillStyle = '#111827'; ctx.font = `700 10.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(String(v), bx + bw / 2, by - 4);
      });
      ctx.fillStyle = '#262626'; ctx.font = `700 11.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(g.lbl, cx, y1 + 8);
    });
    items.forEach((it, k) => {
      const ly = 94 + k * 24;
      ctx.fillStyle = palette[k % palette.length]; ctx.fillRect(x1 + 14, ly, 10, 10);
      ctx.fillStyle = '#333333'; ctx.font = `400 10.5px ${font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(it.name, x1 + 29, ly + 5);
    });
    return c.toDataURL('image/png');
  })();

  // 3. MoM Comparison Bar Chart by Department — exact 558x250 (ratio 2.232 = 4.80/2.15, 2232x1000 px @ 4x)
  const momDeptBar = (() => {
    const { c, ctx, w, h } = makeCanvas(558, 250);
    drawExcelBorder(ctx, w, h, 'เปรียบเทียบจำนวนงานแยกตามแผนก');
    const items = A.momDept;
    const groups = [
      { lbl: A.prevShortTag, vals: items.map(x => x.prev) },
      { lbl: A.curShortTag, vals: items.map(x => x.cur) }
    ];
    const palette = ['#4472C4', '#ED7D31', '#A5A5A5'];
    const maxV = Math.max(2, ...items.flatMap(x => [x.prev, x.cur]));
    const step = maxV <= 5 ? 1 : maxV <= 15 ? 3 : maxV <= 30 ? 5 : Math.ceil(maxV / 5);
    const topV = Math.ceil(maxV / step) * step;
    const x0 = 44, y0 = 44, x1 = w - 138, y1 = h - 34;

    for (let v = 0; v <= topV; v += step) {
      const yy = y1 - (y1 - y0) * (v / topV);
      ctx.strokeStyle = '#D9D9D9'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
      ctx.fillStyle = '#595959'; ctx.font = `400 10.5px ${font}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(String(v), x0 - 7, yy);
    }
    const gw = (x1 - x0) / groups.length;
    const bw = Math.min(30, (gw - 30) / items.length);
    groups.forEach((g, gi) => {
      const cx = x0 + gw * gi + gw / 2;
      const totW = items.length * bw + (items.length - 1) * 6;
      const sx = cx - totW / 2;
      g.vals.forEach((v, k) => {
        const bh = (y1 - y0) * (v / topV), bx = sx + k * (bw + 6), by = y1 - bh;
        ctx.fillStyle = palette[k % palette.length];
        ctx.fillRect(bx, by, bw, Math.max(v ? 2 : 0, bh));
        ctx.fillStyle = '#111827'; ctx.font = `700 10.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(String(v), bx + bw / 2, by - 4);
      });
      ctx.fillStyle = '#262626'; ctx.font = `700 11.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(g.lbl, cx, y1 + 8);
    });
    items.forEach((it, k) => {
      const ly = 94 + k * 24;
      ctx.fillStyle = palette[k % palette.length]; ctx.fillRect(x1 + 14, ly, 10, 10);
      ctx.fillStyle = '#333333'; ctx.font = `400 10.5px ${font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(it.short + ' Dept.', x1 + 29, ly + 5);
    });
    return c.toDataURL('image/png');
  })();

  // 4. Monthly Input vs Closed + In-Progress Rate (%) — exact 460x339 (ratio 1.357 = 3.559/2.624, 1840x1356 px @ 4x)
  const inProgTrend = (() => {
    const { c, ctx, w, h } = makeCanvas(460, 339);
    drawExcelBorder(ctx, w, h, `Monthly Input / Closed & In-Progress Rate (${A.Y})`);
    const rows = A.monthlyTrend;
    const x0 = 38, x1 = w - 44, y0 = 64, y1 = h - 38;
    const legs = [['#B4C6E7', 'Input'], ['#1F3864', 'Closed'], ['#15803D', 'In-Progress % (ลดลง/คงที่)'], ['#DC2626', 'เพิ่มขึ้น']];
    let lx = 16; ctx.font = `400 9.5px ${font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    legs.forEach(([col, lbl], idx) => {
      ctx.fillStyle = col;
      if (idx < 2) ctx.fillRect(lx, 38, 10, 8);
      else { ctx.fillRect(lx, 41, 12, 2.5); ctx.beginPath(); ctx.arc(lx + 6, 42, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#404040'; ctx.fillText(lbl, lx + 14, 42);
      lx += ctx.measureText(lbl).width + 24;
    });

    const maxBar = Math.max(4, ...rows.flatMap(r => [r.ins, r.outs]));
    const step = maxBar <= 8 ? 2 : maxBar <= 20 ? 5 : Math.ceil(maxBar / 4);
    const topBar = Math.ceil(maxBar / step) * step;
    const maxRate = Math.max(25, Math.ceil(Math.max(10, ...rows.map(r => r.rate)) / 10) * 10);

    for (let i = 0; i <= 4; i++) {
      const yy = y1 - (y1 - y0) * (i / 4);
      ctx.strokeStyle = '#E5E7EB'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
      ctx.fillStyle = '#595959'; ctx.font = `400 10px ${font}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.round(topBar * i / 4)), x0 - 6, yy);
      ctx.textAlign = 'left'; ctx.fillText(`${Math.round(maxRate * i / 4)}%`, x1 + 6, yy);
    }

    const cw = (x1 - x0) / Math.max(1, rows.length);
    const bw = Math.min(12, Math.max(5, (cw - 6) / 2));
    const pts = [];
    rows.forEach((r, i) => {
      const cx = x0 + cw * i + cw / 2;
      const hIn = (y1 - y0) * (r.ins / topBar);
      const hOut = (y1 - y0) * (r.outs / topBar);
      ctx.fillStyle = '#B4C6E7'; ctx.fillRect(cx - bw - 1, y1 - hIn, bw, hIn);
      ctx.fillStyle = '#1F3864'; ctx.fillRect(cx + 1, y1 - hOut, bw, hOut);
      ctx.fillStyle = i === A.M0 ? '#C00000' : '#404040';
      ctx.font = `${i === A.M0 ? '700' : '400'} 10px ${font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(r.lbl, cx, y1 + 8);
      const py = y1 - (y1 - y0) * (r.rate / maxRate);
      pts.push({ x: cx, y: py, rate: r.rate });
    });

    for (let i = 1; i < pts.length; i++) {
      const up = pts[i].rate > pts[i - 1].rate;
      ctx.strokeStyle = up ? '#DC2626' : '#15803D';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
    }
    pts.forEach((p, i) => {
      const up = i > 0 && p.rate > pts[i - 1].rate;
      ctx.fillStyle = up ? '#DC2626' : '#15803D';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.stroke();
      if (p.rate > 0 || i === pts.length - 1) {
        ctx.fillStyle = up ? '#B91C1C' : '#166534';
        ctx.font = `700 9.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(`${p.rate.toFixed(0)}%`, p.x, p.y - 6);
      }
    });
    return c.toDataURL('image/png');
  })();

  // 5. Maintenance Engineering Pareto Chart — exact 560x291 (ratio 1.924, 2240x1164 px @ 4x)
  const paretoChart = (() => {
    const { c, ctx, w, h } = makeCanvas(560, 291);
    drawExcelBorder(ctx, w, h, `Bad-Actor Machine Pareto Analysis (${A.label})`);
    const rows = A.badActors.slice(0, 8);
    if (!rows.length) {
      ctx.fillStyle = '#595959'; ctx.font = `400 12px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('ไม่มีข้อมูลเครื่องจักรในช่วงนี้', w / 2, h / 2);
      return c.toDataURL('image/png');
    }
    const x0 = 42, x1 = w - 48, y0 = 56, y1 = h - 46;
    ctx.font = `400 9.5px ${font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    [['#1F3864', 'จำนวนแจ้งซ่อม'], ['#C00000', 'มี Breakdown'], ['#ED7D31', 'สัดส่วนสะสม (Cum. %)']].forEach(([col, lbl], idx) => {
      const lx = 20 + idx * 145;
      ctx.fillStyle = col;
      if (idx < 2) ctx.fillRect(lx, 36, 10, 8);
      else ctx.fillRect(lx, 39, 14, 2.5);
      ctx.fillStyle = '#404040'; ctx.fillText(lbl, lx + 16, 40);
    });

    const maxV = Math.max(2, ...rows.map(r => r.count));
    const step = maxV <= 5 ? 1 : maxV <= 15 ? 3 : Math.ceil(maxV / 5);
    const topV = Math.ceil(maxV / step) * step;

    for (let i = 0; i <= 5; i++) {
      const yy = y1 - (y1 - y0) * (i / 5);
      ctx.strokeStyle = '#E5E7EB'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
      ctx.fillStyle = '#595959'; ctx.font = `400 9.5px ${font}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.round(topV * i / 5)), x0 - 6, yy);
      ctx.textAlign = 'left'; ctx.fillText(`${i * 20}%`, x1 + 6, yy);
    }
    const y80 = y1 - (y1 - y0) * 0.8;
    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#DC2626'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y80); ctx.lineTo(x1, y80); ctx.stroke(); ctx.restore();

    const cw = (x1 - x0) / rows.length;
    const bw = Math.min(34, cw - 14);
    const pts = [];
    rows.forEach((r, i) => {
      const cx = x0 + cw * i + cw / 2;
      const bh = (y1 - y0) * (r.count / topV);
      ctx.fillStyle = r.bd > 0 ? '#C00000' : '#1F3864';
      ctx.fillRect(cx - bw / 2, y1 - bh, bw, bh);
      ctx.fillStyle = '#111827'; ctx.font = `700 10px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(String(r.count), cx, y1 - bh - 3);
      ctx.fillStyle = '#262626'; ctx.font = `600 9.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(clip(r.m, 10), cx, y1 + 6);
      ctx.fillStyle = '#7F7F7F'; ctx.font = `400 8.5px ${font}`;
      ctx.fillText(clip(r.dept, 8), cx, y1 + 20);
      pts.push({ x: cx, y: y1 - (y1 - y0) * (Math.min(100, r.cumPct) / 100), pct: r.cumPct });
    });

    ctx.strokeStyle = '#ED7D31'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
    pts.forEach(p => {
      ctx.fillStyle = '#ED7D31'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9A3412'; ctx.font = `700 8.5px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(`${Math.round(p.pct)}%`, p.x, p.y - 5);
    });
    return c.toDataURL('image/png');
  })();

  return { deptPie, momCatBar, momDeptBar, inProgTrend, paretoChart };
}

/* ================= 1. Orbray Company Template PowerPoint (.pptx — Exact Reference Layout, 6 Slides) ================= */
async function buildPptx(jobs, label, periodYM) {
  const [A, brand] = await Promise.all([Promise.resolve(computeAnalytics(jobs, label, periodYM)), loadBrandAssets()]);
  const charts = renderCorporateCharts(A);
  const pptx = new window.PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // EXACT 10.0 x 5.625 in
  pptx.author = A.issuedBy;
  pptx.company = 'Orbray (Thailand) Co., Ltd.';
  pptx.subject = `PRODUCTION TECHNOLOGY MONTHLY REPORT - ${A.enMonSpace}`;
  pptx.title = `Machine Repair and Maintenance Team Report (${A.enMonSpace})`;

  const FONT = 'Arial', FOOT_FONT = 'Tahoma';
  const NAVY = '1F3864', BLUE = '0070C0', GREEN = '00B050', PDCA_HDR = '5B9BD5';
  const TOT_BG = 'D9E1F2', PCT_BG = 'FFF2CC', DAILY_BG = '00B0F0', COMMENT_BLUE = '0033CC';
  const INK = '000000', MUTED = '595959', WHITE = 'FFFFFF', LINE = '808080', SOFT = 'F5F7FA';
  const bBlk = { type: 'solid', pt: 0.75, color: '000000' };
  const bThin = { type: 'solid', pt: 0.5, color: 'A6A6A6' };

  const addMasterChrome = (sl, pageNo, isCover = false) => {
    sl.background = { color: WHITE };
    if (brand.ribbon) {
      sl.addImage({ data: brand.ribbon, x: 0, y: 0, w: 8.78, h: 0.56 });
    } else {
      sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 8.35, h: 0.52, fill: { color: NAVY } });
    }
    if (brand.logo) {
      sl.addImage({ data: brand.logo, x: 8.52, y: 0.16, w: 1.24, h: 0.36 });
    } else {
      sl.addText('Orbray', { x: 8.45, y: 0.12, w: 1.35, h: 0.38, fontFace: 'Georgia', fontSize: 18, bold: true, color: NAVY, align: 'right' });
    }
    if (!isCover) {
      sl.addText('PRO.TECHNOLOGY MONTHLY REPORT', { x: 0.11, y: 0.07, w: 5.10, h: 0.24, fontFace: FONT, fontSize: 11, bold: true, color: WHITE, valign: 'middle' });
      sl.addText('Machine Repair and Maintenance Team', { x: 0.11, y: 0.275, w: 5.10, h: 0.22, fontFace: FONT, fontSize: 9.5, color: WHITE, valign: 'middle' });
      sl.addText(`Report by : ${A.issuedBy}`, { x: 4.63, y: 0.155, w: 2.95, h: 0.26, fontFace: FONT, fontSize: 10, bold: true, color: WHITE, align: 'right', valign: 'middle' });
    }
    sl.addText('Company Confidential', { x: 7.75, y: 5.33, w: 1.55, h: 0.22, fontFace: FOOT_FONT, fontSize: 7.5, color: '7F7F7F', align: 'right', valign: 'middle' });
    sl.addText(String(pageNo), { x: 9.35, y: 5.33, w: 0.45, h: 0.22, fontFace: FOOT_FONT, fontSize: 8.5, bold: true, color: '44546A', align: 'right', valign: 'middle' });
  };

  /* ---- Slide 1: Section Cover (Exact match to user reference Slide 1) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 1, true);
    s.addText('PRODUCTION TECHNOLOGY MONTHLY REPORT', { x: 0.14, y: 0.13, w: 6.50, h: 0.28, fontFace: FONT, fontSize: 11.5, bold: true, color: WHITE, valign: 'middle' });
    s.addText('Machine Repair and Maintenance team.', { x: 0.50, y: 1.65, w: 9.00, h: 0.72, fontFace: FONT, fontSize: 28, bold: true, color: INK, align: 'center', valign: 'middle' });
    s.addText(`Month: ${A.enMonSpace}`, { x: 0.50, y: 2.48, w: 9.00, h: 0.44, fontFace: FONT, fontSize: 19, color: INK, align: 'center', valign: 'middle' });
    s.addText(`(Period: ${A.periodStr})`, { x: 0.50, y: 2.81, w: 9.00, h: 0.44, fontFace: FONT, fontSize: 19, color: INK, align: 'center', valign: 'middle' });
    s.addText(`Report by : ${A.issuedBy}   |   Issued : ${A.issuedAt}`, { x: 0.50, y: 4.58, w: 9.00, h: 0.30, fontFace: FONT, fontSize: 10, bold: true, italic: true, color: MUTED, align: 'center', valign: 'middle' });
  }

  /* ---- Slide 2: Monthly Job Request Summary + Pie + PDCA + Comment (Exact match to user reference Slide 2) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 2);
    s.addText(`1. งาน Job Request ซ่อมแซมเครื่องจักร ของฝ่าย Motor, Ferrule และ Optical ในเดือน ${A.thMonthFull} มีทั้งหมด ${A.totals.input} รายการตามตารางด้านล่าง`, {
      x: 0.18, y: 0.60, w: 9.64, h: 0.30, fontFace: FONT, fontSize: 10.5, bold: true, color: INK, valign: 'middle'
    });

    const activeDepts = A.deptRows.filter(d => d.isStd || d.input > 0);
    const colCount = A.hasUnspec ? 9 : 8;
    const jrRows = [
      [{ text: `Job Request  in  ${A.enMonYr}`, options: { colspan: colCount, bold: true, fontSize: 10, color: BLUE, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } }],
      [
        { text: 'Dept.', options: { rowspan: 2, bold: true, fontSize: 7, color: INK, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
        { text: 'Status Job Request', options: { colspan: colCount - 1, bold: true, fontSize: 7, color: GREEN, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } }
      ],
      [
        'Input', 'M/C\nRepair', 'Setting', 'Other', ...(A.hasUnspec ? ['รอระบุ'] : []), 'Finish', 'In\nProgress', 'Share\n(%)'
      ].map(h => ({ text: h, options: { bold: true, fontSize: 6, color: INK, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } })),
      ...activeDepts.map(d => [
        { text: d.corp, options: { bold: true, fontSize: 6, color: d.color, align: 'left', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
        { text: String(d.input), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(d.repair), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(d.setting), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(d.other), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        ...(A.hasUnspec ? [{ text: String(d.unspec), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } }] : []),
        { text: String(d.finish), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(d.inProg), options: { fontSize: 7, align: 'center', valign: 'middle', color: d.inProg ? 'C00000' : INK, bold: d.inProg > 0, fontFace: FONT } },
        { text: fmtPctInt(d.input, A.totals.input), options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } }
      ]),
      [
        { text: 'TOTAL', options: { bold: true, fontSize: 6, align: 'left', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.totals.input), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.totals.repair), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.totals.setting), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.totals.other), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        ...(A.hasUnspec ? [{ text: String(A.totals.unspec), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } }] : []),
        { text: String(A.totals.finish), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.totals.inProg), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: TOT_BG }, color: A.totals.inProg ? 'C00000' : INK, fontFace: FONT } },
        { text: '100%', options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } }
      ],
      [
        { text: 'Percentage (%)', options: { colspan: 2, bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        { text: fmtPct(A.totals.repair, A.totals.input), options: { fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        { text: fmtPct(A.totals.setting, A.totals.input), options: { fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        { text: fmtPct(A.totals.other, A.totals.input), options: { fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        ...(A.hasUnspec ? [{ text: fmtPct(A.totals.unspec, A.totals.input), options: { fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } }] : []),
        { text: fmtPct(A.totals.finish, A.totals.input), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        { text: fmtPct(A.totals.inProg, A.totals.input), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: PCT_BG }, fontFace: FONT } },
        { text: '', options: { fill: { color: PCT_BG } } }
      ],
      [
        { text: `Daily average (${A.elapsedDays} days)`, options: { colspan: colCount - 1, bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: DAILY_BG }, color: INK, fontFace: FONT } },
        { text: A.dailyAvg.toFixed(1), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: DAILY_BG }, color: INK, fontFace: FONT } }
      ]
    ];
    const colW = A.hasUnspec ? [2.16, 0.46, 0.56, 0.52, 0.48, 0.48, 0.50, 0.52, 0.54] : [2.30, 0.52, 0.62, 0.54, 0.52, 0.56, 0.58, 0.58];
    s.addTable(jrRows, { x: 0.20, y: 0.94, w: 6.22, colW, rowH: 0.22, border: bBlk });

    // Right: Crisp 4x DPI Pie Chart (exact reference position & size)
    s.addImage({ data: charts.deptPie, x: 6.545, y: 0.982, w: 3.173, h: 1.83 });

    // Middle: Official Bilingual PDCA Table (exact reference position y=3.211)
    const pdcaRows = [
      [
        { text: 'P (Plan)\nP（当月計画）', options: { bold: true, fontSize: 7, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: 'D (Do)\nD（当月実績）', options: { bold: true, fontSize: 7, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: 'C (Check)\nC（進捗・評価）', options: { bold: true, fontSize: 7, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: 'A (Action / Next month target)\nA（改善/次月目標）', options: { bold: true, fontSize: 7, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT } }
      ],
      [A.pdca.P, A.pdca.D, A.pdca.C, A.pdca.A].map(t => ({
        text: t, options: { fontSize: 6, color: INK, fill: { color: WHITE }, align: 'left', valign: 'top', fontFace: FONT }
      }))
    ];
    s.addTable(pdcaRows, { x: 0.20, y: 3.211, w: 9.60, colW: [2.4, 2.4, 2.4, 2.4], rowH: [0.28, 0.61], border: bThin });

    // Bottom: Comment: (Arial 8pt Italic Blue matching reference)
    s.addText([
      { text: 'Comment:\n', options: { bold: true, italic: true, fontSize: 8, color: COMMENT_BLUE } },
      { text: A.summaryComment, options: { italic: true, fontSize: 8, color: COMMENT_BLUE } }
    ], { x: 0.22, y: 4.275, w: 9.56, h: 0.96, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.2 });
  }

  /* ---- Slide 3: MoM Comparison (Exact match to user reference Slide 3) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 3);
    s.addText(`2. Comparison of Machine Repair & Job Request between ${A.prevEnFullYr} and ${A.enMonFullYr}`, {
      x: 0.18, y: 0.60, w: 9.64, h: 0.30, fontFace: FONT, fontSize: 11, bold: true, color: INK, valign: 'middle'
    });

    const diffTxt = d => d > 0 ? `+${d}` : d < 0 ? `${d}` : '0';
    // Top-left: Category MoM Table (exact width 4.55 aligned with chart below)
    const catTbl = [
      ['ประเภทงาน', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง'].map(h => ({ text: h, options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: SOFT }, fontFace: FONT } })),
      ...A.momCat.map(c => [
        { text: c.name, options: { fontSize: 6, align: 'left', valign: 'middle', fontFace: FONT } },
        { text: String(c.prev), options: { fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(c.cur), options: { fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: diffTxt(c.diff), options: { fontSize: 6, align: 'center', valign: 'middle', bold: c.diff !== 0, color: c.diff > 0 ? 'C00000' : c.diff < 0 ? '008000' : INK, fontFace: FONT } }
      ]),
      [
        { text: 'รวม', options: { bold: true, fontSize: 6, align: 'left', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.momTotal.prev), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.momTotal.cur), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: diffTxt(A.momTotal.diff), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, color: A.momTotal.diff > 0 ? 'C00000' : A.momTotal.diff < 0 ? '008000' : INK, fontFace: FONT } }
      ]
    ];
    s.addTable(catTbl, { x: 0.22, y: 0.96, w: 4.55, colW: [1.83, 0.89, 0.89, 0.94], rowH: 0.22, border: bBlk });

    // Top-right: Dept MoM Table (exact x=4.975, w=4.80 aligned with chart below)
    const deptTbl = [
      ['Dept.', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง', '%'].map(h => ({ text: h, options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: SOFT }, fontFace: FONT } })),
      ...A.momDept.map(d => [
        { text: d.corp, options: { bold: true, fontSize: 6, color: d.color, align: 'left', valign: 'middle', fontFace: FONT } },
        { text: String(d.prev), options: { fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(d.cur), options: { fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: diffTxt(d.diff), options: { fontSize: 6, align: 'center', valign: 'middle', bold: d.diff !== 0, color: d.diff > 0 ? 'C00000' : d.diff < 0 ? '008000' : INK, fontFace: FONT } },
        { text: d.pct == null ? '–' : `${d.pct > 0 ? '+' : ''}${d.pct}%`, options: { fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT } }
      ]),
      [
        { text: 'TOTAL', options: { bold: true, fontSize: 6, align: 'left', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.momTotal.prev), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: String(A.momTotal.cur), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } },
        { text: diffTxt(A.momTotal.diff), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, color: A.momTotal.diff > 0 ? 'C00000' : A.momTotal.diff < 0 ? '008000' : INK, fontFace: FONT } },
        { text: A.momTotal.pct == null ? '–' : `${A.momTotal.pct > 0 ? '+' : ''}${A.momTotal.pct}%`, options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: TOT_BG }, fontFace: FONT } }
      ]
    ];
    s.addTable(deptTbl, { x: 4.975, y: 0.962, w: 4.801, colW: [2.161, 0.624, 0.624, 0.749, 0.643], rowH: 0.22, border: bBlk });

    // Middle: Side-by-side 4x DPI MoM Charts
    s.addImage({ data: charts.momCatBar, x: 0.22, y: 2.18, w: 4.55, h: 2.15 });
    s.addImage({ data: charts.momDeptBar, x: 4.98, y: 2.18, w: 4.80, h: 2.15 });

    // Bottom: Comment:
    s.addText([
      { text: 'Comment:\n', options: { bold: true, italic: true, fontSize: 9, color: COMMENT_BLUE } },
      { text: A.momComment, options: { italic: true, fontSize: 8, color: COMMENT_BLUE } }
    ], { x: 0.22, y: 4.38, w: 9.56, h: 0.90, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.18 });
  }

  /* ---- Slide 4: Overview of Task <YYYY> (Exact match to user reference Slide 4) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 4);
    s.addText(`3. ภาพรวมการดำเนินงาน Job Request — Overview of Task ${A.Y}`, {
      x: 0.18, y: 0.60, w: 9.64, h: 0.30, fontFace: FONT, fontSize: 11, bold: true, color: INK, valign: 'middle'
    });
    s.addText('Task of Finished', { x: 0.20, y: 0.90, w: 5.50, h: 0.24, fontFace: FONT, fontSize: 10.5, bold: true, color: INK, align: 'center', valign: 'middle' });

    const cohHeader = [
      { text: 'Month', options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
      { text: 'In', options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
      ...EN_M.map((m, ci) => ({
        text: m, options: {
          bold: true, fontSize: 6, align: 'center', valign: 'middle', fontFace: FONT,
          fill: { color: ci === A.M0 ? 'FCE4D6' : WHITE },
          color: ci === A.M0 ? 'C00000' : INK
        }
      })),
      { text: 'Open', options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: 'FFE699' }, fontFace: FONT } }
    ];
    const cohBody = A.cohRows.map((r, ri) => {
      const isActiveRow = ri === A.M0;
      const rowTint = isActiveRow ? 'FCE4D6' : WHITE;
      return [
        { text: EN_M[ri], options: { bold: isActiveRow, fontSize: 6, align: 'left', valign: 'middle', fill: { color: rowTint }, color: isActiveRow ? 'C00000' : INK, fontFace: FONT } },
        { text: r.n ? String(r.n) : '', options: { bold: isActiveRow, fontSize: 6, align: 'center', valign: 'middle', fill: { color: rowTint }, fontFace: FONT } },
        ...r.fin.map((v, ci) => {
          const pre = ci < ri;
          const bg = pre ? 'BFBFBF' : v > 0 ? 'A9F5BC' : (ci <= A.M0 && ri <= A.M0 ? 'BFBFBF' : WHITE);
          return {
            text: (!pre && v > 0) ? String(v) : '',
            options: { bold: ci === A.M0 || isActiveRow, fontSize: 6, align: 'center', valign: 'middle', fill: { color: bg }, color: INK, fontFace: FONT }
          };
        }),
        { text: (ri <= A.M0 || r.n > 0) ? String(r.open) : '', options: { bold: isActiveRow || r.open > 0, fontSize: 6, align: 'center', valign: 'middle', fill: { color: 'FFE699' }, color: r.open > 0 ? '9C0006' : INK, fontFace: FONT } }
      ];
    });
    const cohTotal = [
      { text: 'Total', options: { bold: true, fontSize: 6, align: 'left', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
      { text: String(A.cohGrandInput), options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: WHITE }, fontFace: FONT } },
      ...A.cohColTotals.map((v, ci) => ({
        text: v ? String(v) : '',
        options: { bold: true, fontSize: 6, align: 'center', valign: 'middle', fill: { color: ci === A.M0 ? 'FCE4D6' : WHITE }, color: ci === A.M0 ? 'C00000' : INK, fontFace: FONT }
      })),
      { text: String(A.cohGrandOpen), options: { bold: true, fontSize: 7, align: 'center', valign: 'middle', fill: { color: 'F4B084' }, color: '9C0006', fontFace: FONT } }
    ];
    s.addTable([cohHeader, ...cohBody, cohTotal], {
      x: 0.20, y: 1.15, w: 5.837,
      colW: [0.563, 0.396, ...Array(12).fill(0.37), 0.438],
      rowH: 0.18, border: bBlk
    });

    // Right: 4x DPI In-Progress Rate Trend Chart (exact reference position & size)
    s.addImage({ data: charts.inProgTrend, x: 6.241, y: 1.268, w: 3.559, h: 2.624 });

    // Bottom: Comment: (exact reference y=4.144)
    s.addText([
      { text: 'Comment:\n', options: { bold: true, italic: true, fontSize: 9, color: COMMENT_BLUE } },
      { text: A.cohortComment, options: { italic: true, fontSize: 8, color: COMMENT_BLUE } }
    ], { x: 0.22, y: 4.144, w: 9.56, h: 0.96, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.2 });
  }

  /* ---- Slide 5: Maintenance Engineering Reliability KPI & Bad-Actor Analysis (Exact match to user reference Slide 5) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 5);
    s.addText(`4. Maintenance Engineering KPI & Bad-Actor Machine Analysis (${A.enMonYr})`, {
      x: 0.18, y: 0.60, w: 9.64, h: 0.30, fontFace: FONT, fontSize: 11, bold: true, color: INK, valign: 'middle'
    });

    const kpiRows = [
      ['Total Jobs', 'Finished (%)', 'Breakdown (%)', 'Daily Avg', 'Mean Claim (M1)', 'Mean Response', 'MTTR (Repair)', 'Mean Lead Time'].map(h => ({
        text: h, options: { bold: true, fontSize: 8, color: WHITE, fill: { color: NAVY }, align: 'center', valign: 'middle', fontFace: FONT }
      })),
      [
        `${A.totals.input} งาน`,
        `${A.totals.finish} (${fmtPct(A.totals.finish, A.totals.input)})`,
        `${A.totals.bd} (${fmtPct(A.totals.bd, A.totals.input)})`,
        `${A.dailyAvg.toFixed(1)} /วัน`,
        A.avgClaimM != null ? `${Math.round(A.avgClaimM)} นาที` : '–',
        A.avgWaitM != null ? `${Math.round(A.avgWaitM)} นาที` : '–',
        A.avgFixH != null ? `${A.avgFixH.toFixed(1)} ชม.` : '–',
        A.avgTotH != null ? `${A.avgTotH.toFixed(1)} ชม.` : '–'
      ].map((v, i) => ({
        text: v, options: {
          bold: true, fontSize: 9, align: 'center', valign: 'middle', fontFace: FONT,
          fill: { color: SOFT }, color: (i === 2 && A.totals.bd > 0) ? 'C00000' : NAVY
        }
      }))
    ];
    s.addTable(kpiRows, { x: 0.20, y: 0.94, w: 9.60, colW: Array(8).fill(1.2), rowH: [0.24, 0.30], border: bBlk });

    s.addText('Top Recurring / High-Downtime Machines (Bad Actors)', { x: 0.20, y: 1.56, w: 6.10, h: 0.24, fontFace: FONT, fontSize: 9.5, bold: true, color: NAVY, valign: 'middle' });
    const baRows = [
      ['M/C Code', 'Dept', 'Freq', 'BD', 'MTTR', 'Main Root Cause / Countermeasure'].map(h => ({
        text: h, options: { bold: true, fontSize: 7.5, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT }
      })),
      ...(A.badActors.length ? A.badActors.slice(0, 8).map((m, i) => [
        { text: `${m.m}`, options: { bold: true, fontSize: 7.5, align: 'left', valign: 'middle', fontFace: FONT } },
        { text: m.dept, options: { fontSize: 7.5, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(m.count), options: { bold: true, fontSize: 8, align: 'center', valign: 'middle', color: m.count >= 2 ? 'C00000' : INK, fontFace: FONT } },
        { text: String(m.bd), options: { fontSize: 7.5, align: 'center', valign: 'middle', color: m.bd ? 'C00000' : MUTED, fontFace: FONT } },
        { text: m.mttrH != null ? `${m.mttrH.toFixed(1)}h` : '–', options: { fontSize: 7.5, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: clip(m.topCause !== '–' ? `${m.topCause}${m.topFix !== '–' ? ' → ' + m.topFix : ''}` : m.topSymptom, 52), options: { fontSize: 7, align: 'left', valign: 'middle', fontFace: FONT } }
      ].map(c => ({ ...c, options: { fill: { color: i % 2 ? SOFT : WHITE }, ...c.options } })))
        : [[{ text: 'ไม่มีข้อมูลเครื่องจักรในช่วงนี้', options: { colspan: 6, fontSize: 8, align: 'center', valign: 'middle', color: MUTED, fontFace: FONT } }]])
    ];
    s.addTable(baRows, { x: 0.20, y: 1.82, w: 6.25, colW: [0.95, 0.72, 0.45, 0.38, 0.55, 3.20], rowH: 0.27, border: bThin });

    s.addText('Technician Workload & MTTR', { x: 6.60, y: 1.56, w: 3.20, h: 0.24, fontFace: FONT, fontSize: 9.5, bold: true, color: NAVY, valign: 'middle' });
    const tRows = [
      ['Technician', 'All', 'Done', 'Open', 'Hrs', 'MTTR'].map(h => ({
        text: h, options: { bold: true, fontSize: 7.5, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT }
      })),
      ...(A.techRows.length ? A.techRows.slice(0, 8).map((t, i) => [
        { text: clip(t.name, 14), options: { bold: true, fontSize: 7.5, align: 'left', valign: 'middle', fontFace: FONT } },
        { text: String(t.total), options: { fontSize: 7.5, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: String(t.closed), options: { fontSize: 7.5, align: 'center', valign: 'middle', color: '008000', fontFace: FONT } },
        { text: String(t.open), options: { fontSize: 7.5, align: 'center', valign: 'middle', color: t.open ? 'C00000' : MUTED, fontFace: FONT } },
        { text: t.fixH.toFixed(1), options: { fontSize: 7.5, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: t.mttrH != null ? t.mttrH.toFixed(1) : '–', options: { fontSize: 7.5, align: 'center', valign: 'middle', fontFace: FONT } }
      ].map(c => ({ ...c, options: { fill: { color: i % 2 ? SOFT : WHITE }, ...c.options } })))
        : [[{ text: 'ยังไม่มีข้อมูลช่าง', options: { colspan: 6, fontSize: 8, align: 'center', valign: 'middle', color: MUTED, fontFace: FONT } }]])
    ];
    s.addTable(tRows, { x: 6.60, y: 1.82, w: 3.20, colW: [1.20, 0.36, 0.42, 0.40, 0.41, 0.41], rowH: 0.27, border: bThin });

    s.addText([
      { text: 'Engineering Note: ', options: { bold: true, italic: true, fontSize: 8, color: COMMENT_BLUE } },
      { text: `${A.engNotes[0]} | ${A.engNotes[1]}`, options: { italic: true, fontSize: 8, color: COMMENT_BLUE } }
    ], { x: 0.22, y: 4.506, w: 9.56, h: 0.68, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.18 });
  }

  /* ---- Slide 6: Open Backlog Follow-up, TPM Review & Others by Dept (Exact match to user reference Slide 6) ---- */
  {
    const s = pptx.addSlide();
    addMasterChrome(s, 6);
    s.addText(`5. Open Backlog Tracking, TPM Review & Others (${A.enMonYr})`, {
      x: 0.18, y: 0.60, w: 9.64, h: 0.30, fontFace: FONT, fontSize: 11, bold: true, color: INK, valign: 'middle'
    });

    // title and stage counts as two runs so the line stays inside its 5.45in box
    s.addText([
      { text: `Open Backlog (${A.openJobs.length} งาน)   `, options: { bold: true, fontSize: 8.5, color: NAVY } },
      { text: ['M1', 'M2', 'M3', 'M4', 'M5'].map(k => `${k}: ${A.stageCounts[k]}`).join('  ·  '), options: { fontSize: 7.5, color: MUTED } }
    ], { x: 0.20, y: 0.94, w: 5.45, h: 0.24, fontFace: FONT, valign: 'middle', fit: 'shrink' });
    const oRows = [
      ['ID', 'M/C', 'Dept', 'Stage', 'Days', 'Tech / Remark'].map(h => ({
        text: h, options: { bold: true, fontSize: 7.5, color: WHITE, fill: { color: NAVY }, align: 'center', valign: 'middle', fontFace: FONT }
      })),
      ...(A.openJobs.length ? A.openJobs.slice(0, 9).map((j, i) => [
        { text: j.id, options: { bold: true, fontSize: 7.5, valign: 'middle', fontFace: FONT } },
        { text: clip(j.m, 14), options: { fontSize: 7.5, valign: 'middle', fontFace: FONT } },
        { text: j.deptShort, options: { fontSize: 7, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: j.stageLabel, options: { fontSize: 7, valign: 'middle', color: j.stage === 'M3' || j.stage === 'M4' ? '9C6500' : INK, fontFace: FONT } },
        { text: j.ageDays.toFixed(0) + 'd', options: { bold: j.ageDays >= 7, fontSize: 7.5, align: 'center', valign: 'middle', color: j.ageDays >= 7 ? 'C00000' : INK, fontFace: FONT } },
        { text: clip((j.techs || []).join(', ') || 'รอรับงาน', 18), options: { fontSize: 7, valign: 'middle', fontFace: FONT } }
      ].map(c => ({ ...c, options: { fill: { color: i % 2 ? SOFT : WHITE }, ...c.options } })))
        : [[{ text: 'ไม่มีงานคงค้างในช่วงข้อมูลนี้', options: { colspan: 6, fontSize: 8.5, align: 'center', valign: 'middle', color: '008000', fontFace: FONT } }]])
    ];
    s.addTable(oRows, { x: 0.20, y: 1.20, w: 5.45, colW: [0.80, 0.90, 0.70, 1.25, 0.45, 1.35], rowH: 0.26, border: bThin });

    s.addText(`TPM Check-Item Review (${A.tpmRows.length} รายการ)`, { x: 5.82, y: 0.94, w: 3.98, h: 0.24, fontFace: FONT, fontSize: 8.5, bold: true, color: NAVY, valign: 'middle' });
    const tpRows = [
      ['M/C', 'WI-TPM', 'Action / Point'].map(h => ({
        text: h, options: { bold: true, fontSize: 7.5, color: WHITE, fill: { color: PDCA_HDR }, align: 'center', valign: 'middle', fontFace: FONT }
      })),
      ...(A.tpmRows.length ? A.tpmRows.slice(0, 4).map((x, i) => [
        { text: x.m, options: { bold: true, fontSize: 7.5, valign: 'middle', fontFace: FONT } },
        { text: x.sheet, options: { fontSize: 6.5, align: 'center', valign: 'middle', fontFace: FONT } },
        { text: clip(`${x.action}: ${x.detail}`, 34), options: { fontSize: 7, valign: 'middle', fontFace: FONT } }
      ].map(c => ({ ...c, options: { fill: { color: i % 2 ? SOFT : WHITE }, ...c.options } })))
        : [[{ text: 'ไม่มีรายการเสนอทบทวน TPM ในเดือนนี้', options: { colspan: 3, fontSize: 8, align: 'center', valign: 'middle', color: MUTED, fontFace: FONT } }]])
    ];
    s.addTable(tpRows, { x: 5.82, y: 1.20, w: 3.98, colW: [0.72, 1.18, 2.08], rowH: 0.26, border: bThin });

    // "Others" starts below the TPM table (header + up to 4 rows), never on top of it
    const oy = 1.20 + 0.26 * (Math.min(4, Math.max(1, A.tpmRows.length)) + 1) + 0.14;
    s.addText('Others (งานติดตั้ง / ดัดแปลง / ปรับปรุง แยกตามแผนก)', { x: 5.82, y: oy, w: 3.98, h: 0.24, fontFace: FONT, fontSize: 8.5, bold: true, color: NAVY, valign: 'middle' });
    const otherRuns = [];
    A.othersByDept.forEach(g => {
      otherRuns.push({ text: g.title + '\n', options: { bold: true, fontSize: 8.5, color: NAVY } });
      g.lines.forEach(ln => otherRuns.push({ text: '  ' + clip(ln, 62) + '\n', options: { fontSize: 7.5, color: INK } }));
    });
    // keep the list inside the box: about 13 lines fit; the rest becomes one "and N more" line
    const room = Math.max(4, Math.floor((5.17 - (oy + 0.26) - 0.12) / 0.155));
    const shownRuns = otherRuns.length > room ? [...otherRuns.slice(0, room - 1), { text: `  … และอีก ${otherRuns.length - room + 1} บรรทัด`, options: { fontSize: 7.5, italic: true, color: MUTED } }] : otherRuns;
    s.addShape(pptx.ShapeType.rect, { x: 5.82, y: oy + 0.26, w: 3.98, h: 5.17 - (oy + 0.26), fill: { color: SOFT }, line: { color: LINE, width: 0.5 } });
    s.addText(shownRuns, { x: 5.92, y: oy + 0.32, w: 3.78, h: 5.17 - (oy + 0.32) - 0.06, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.1 });
  }

  return pptx.write({ outputType: 'blob' });
}

/* ================= 2. Maintenance Engineering Excel Workbook (.xlsx) ================= */
async function buildReport(jobs, label, periodYM) {
  const A = computeAnalytics(jobs, label, periodYM);
  const wb = new ExcelJS.Workbook();
  wb.creator = A.issuedBy;
  wb.created = new Date();
  wb.company = 'Orbray (Thailand) Co., Ltd.';

  // Refined executive palette (Orbray Navy + crisp neutral slate; zero harsh neon or overlapping logos)
  const C = {
    navy: 'FF15366F', navyDark: 'FF0F2752', steel: 'FF2456A4', ice: 'FFEEF3FA', iceDark: 'FFDCE6F5',
    ink: 'FF0F172A', ink2: 'FF334155', muted: 'FF64748B', white: 'FFFFFFFF', zebra: 'FFF8FAFC',
    line: 'FFCBD5E1', lineSoft: 'FFE2E8F0', lineNavy: 'FF15366F',
    ok: 'FF166534', okBg: 'FFDCFCE7', warn: 'FF92400E', warnBg: 'FFFEF3C7',
    bad: 'FF991B1B', badBg: 'FFFEE2E2', redAcc: 'FFC00000', roseBg: 'FFFEE2E2',
    cohPre: 'FFE2E8F0', cohGreen: 'FFDCFCE7', cohAmber: 'FFFEF3C7', cohTotal: 'FFFECACA',
    pctBg: 'FFFFFBEB', dailyBg: 'FFE0ECFF'
  };
  const FONT = 'Tahoma';
  const F = (o = {}) => ({ name: FONT, size: 10, color: { argb: C.ink }, ...o });
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
  const bThin = { style: 'thin', color: { argb: C.line } };
  const bNavy = { style: 'thin', color: { argb: C.lineNavy } };
  const bMedNavy = { style: 'medium', color: { argb: C.lineNavy } };
  const bMedRed = { style: 'medium', color: { argb: C.redAcc } };
  const box = { top: bThin, left: bThin, bottom: bThin, right: bThin };
  const colLet = n => {
    let s = '';
    for (let x = n; x > 0;) { const r = (x - 1) % 26; s = String.fromCharCode(65 + r) + s; x = Math.floor((x - 1) / 26); }
    return s;
  };

  // Accurate Thai/Latin wrapped line estimator so NO cell text ever clips vertically
  const estLines = (txt, colChars) => {
    const s = String(txt ?? '');
    if (!s) return 1;
    const effW = Math.max(8, colChars - 2.2);
    return s.split('\n').reduce((sum, seg) => {
      if (!seg.length) return sum + 1;
      let units = 0;
      for (const ch of seg) units += /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(ch) ? 0.05 : /[\u0E00-\u0E7F]/.test(ch) ? 1.05 : 0.92;
      return sum + Math.max(1, Math.ceil(units / effW));
    }, 0);
  };
  const autoHeight = (pairs, minH = 22, lineH = 15.5, pad = 9) => {
    let maxL = 1;
    pairs.forEach(([txt, w]) => { const l = estLines(txt, w); if (l > maxL) maxL = l; });
    return Math.max(minH, Math.ceil(maxL * lineH + pad));
  };

  const styleBanner = (ws, mainTitle, badgeTxt, subTitle, ncols) => {
    const badgeSpan = Math.min(2, Math.max(1, Math.floor(ncols / 4)));
    const titleEnd = ncols - badgeSpan;
    ws.mergeCells(1, 1, 1, titleEnd);
    ws.mergeCells(1, titleEnd + 1, 1, ncols);
    const c1 = ws.getCell(1, 1);
    c1.value = mainTitle;
    c1.font = F({ size: 13, bold: true, color: { argb: C.white } });
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    const cb = ws.getCell(1, titleEnd + 1);
    cb.value = badgeTxt;
    cb.font = F({ size: 11, bold: true, color: { argb: 'FFDBEAFE' } });
    cb.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    for (let c = 1; c <= ncols; c++) ws.getCell(1, c).fill = fill(C.navy);
    ws.getRow(1).height = 32;

    ws.mergeCells(2, 1, 2, ncols);
    const c2 = ws.getCell(2, 1);
    c2.value = subTitle;
    c2.font = F({ size: 9, color: { argb: C.ink2 } });
    c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let c = 1; c <= ncols; c++) {
      ws.getCell(2, c).fill = fill(C.ice);
      ws.getCell(2, c).border = { bottom: bMedNavy };
    }
    ws.getRow(2).height = 20;
    ws.getRow(3).height = 10;
  };

  const secHdr = (ws, r, text, ncols) => {
    ws.mergeCells(r, 1, r, ncols);
    const c = ws.getCell(r, 1);
    c.value = text;
    c.font = F({ size: 10.5, bold: true, color: { argb: C.navy } });
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let col = 1; col <= ncols; col++) {
      ws.getCell(r, col).fill = fill(C.ice);
      ws.getCell(r, col).border = {
        top: bThin, bottom: bNavy,
        left: col === 1 ? { style: 'thick', color: { argb: C.navy } } : undefined,
        right: col === ncols ? bThin : undefined
      };
    }
    ws.getRow(r).height = 24;
  };

  const tblHead = (ws, r, cols, bg = C.navy, fg = C.white, height = 28) => {
    const row = ws.getRow(r);
    cols.forEach((txt, i) => {
      const c = row.getCell(i + 1);
      c.value = txt;
      c.font = F({ size: 9.5, bold: true, color: { argb: fg } });
      c.fill = fill(bg);
      c.border = box;
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    row.height = height;
  };

  const pageSetup = (ws, printRow, landscape = true, fitTall = 0) => {
    ws.pageSetup = {
      orientation: landscape ? 'landscape' : 'portrait',
      paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: fitTall,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
    };
    if (printRow) ws.pageSetup.printTitlesRow = printRow;
    ws.headerFooter.oddFooter = `&L&8Orbray (Thailand) Co., Ltd. · Production Technology Monthly Report (${A.enMonYr})&C&8Company Confidential&R&8Page &P / &N`;
  };

  /* ================= Sheet 1: Monthly_Summary (Unified 8/9-Column Executive Report) ================= */
  const N1 = A.hasUnspec ? 9 : 8;
  const W1 = A.hasUnspec ? [34, 12, 13, 12, 18, 12, 12, 13, 15] : [34, 13, 14, 13, 20, 13, 14, 16];
  const S1 = wb.addWorksheet('Monthly_Summary', { views: [{ showGridLines: false }] });
  S1.columns = W1.map(width => ({ width }));
  styleBanner(S1,
    'ORBRAY (THAILAND) · PRODUCTION TECHNOLOGY MONTHLY REPORT',
    A.enMonYr,
    `Machine Repair & Maintenance Team   |   Period: ${A.periodStr}   |   Prepared by: ${A.issuedBy}   |   Issued: ${A.issuedAt}`,
    N1
  );

  // Executive KPI Highlight Cards (Rows 4–6) across 4 clean equal-ish spans
  const kpiSpans = N1 === 9 ? [[1, 2], [3, 4], [5, 6], [7, 9]] : [[1, 2], [3, 4], [5, 6], [7, 8]];
  const kpiCards = [
    ['TOTAL JOB REQUEST', `${A.totals.input} งาน`, `เฉลี่ย ${A.dailyAvg.toFixed(1)} งาน/วัน (${A.elapsedDays} วัน)`],
    ['COMPLETION RATE', `${A.closeRate}%`, `ปิดงาน ${A.totals.finish} / ${A.totals.input} งาน · ค้าง ${A.totals.inProg} งาน`],
    ['MEAN RESPONSE (MTTA)', A.avgWaitM != null ? `${Math.round(A.avgWaitM)} นาที` : '–', `รับงาน ≤ 1 ชม.: ${A.slaClaim1h != null ? A.slaClaim1h + '%' : '–'} · เฉลี่ยรับงาน ${A.avgClaimM != null ? Math.round(A.avgClaimM) + ' นาที' : '–'}`],
    ['MEAN REPAIR (MTTR)', A.avgFixH != null ? `${A.avgFixH.toFixed(2)} ชม.` : '–', `Breakdown ${A.totals.bd} งาน (${fmtPct(A.totals.bd, A.totals.input)}) · BD MTTR ${A.bdMttrH != null ? A.bdMttrH.toFixed(2) + ' ชม.' : '–'}`]
  ];
  let r = 4;
  kpiSpans.forEach(([c1, c2], idx) => {
    const [lbl, big, sub] = kpiCards[idx];
    S1.mergeCells(r, c1, r, c2);
    S1.mergeCells(r + 1, c1, r + 1, c2);
    S1.mergeCells(r + 2, c1, r + 2, c2);
    const lCell = S1.getCell(r, c1);
    lCell.value = lbl; lCell.font = F({ size: 8.5, bold: true, color: { argb: C.muted } }); lCell.alignment = { horizontal: 'center', vertical: 'middle' };
    const vCell = S1.getCell(r + 1, c1);
    vCell.value = big; vCell.font = F({ size: 15, bold: true, color: { argb: idx === 1 && A.totals.inProg === 0 ? C.ok : C.navy } }); vCell.alignment = { horizontal: 'center', vertical: 'middle' };
    const sCell = S1.getCell(r + 2, c1);
    sCell.value = sub; sCell.font = F({ size: 8.5, color: { argb: C.ink2 } }); sCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    for (let c = c1; c <= c2; c++) {
      S1.getCell(r, c).fill = fill(C.white);
      S1.getCell(r + 1, c).fill = fill(C.white);
      S1.getCell(r + 2, c).fill = fill(C.zebra);
      S1.getCell(r, c).border = { top: bMedNavy, left: c === c1 ? bThin : undefined, right: c === c2 ? bThin : undefined };
      S1.getCell(r + 1, c).border = { left: c === c1 ? bThin : undefined, right: c === c2 ? bThin : undefined };
      S1.getCell(r + 2, c).border = { bottom: bThin, top: { style: 'hair', color: { argb: C.lineSoft } }, left: c === c1 ? bThin : undefined, right: c === c2 ? bThin : undefined };
    }
  });
  S1.getRow(r).height = 18;
  S1.getRow(r + 1).height = 26;
  S1.getRow(r + 2).height = 20;
  r += 3;
  S1.getRow(r).height = 10; r++;

  // Section 1: Official Job Request Summary Table (Live Formulas)
  const activeDepts = A.deptRows.filter(d => d.isStd || d.input > 0);
  secHdr(S1, r, `1. สรุปใบแจ้งซ่อมตามแผนก (Job Request Summary — ${A.enMonYr})`, N1); r++;

  const subHeads = ['Dept.', 'Input', 'M/C Repair', 'Setting', 'Other', ...(A.hasUnspec ? ['รอระบุ'] : []), 'Finish', 'In Progress', 'Share (%)'];
  tblHead(S1, r, subHeads, C.navy, C.white, 26); r++;

  const dStart = r;
  const finColIdx = A.hasUnspec ? 7 : 6;
  const pctColIdx = N1;
  const dEnd = dStart + activeDepts.length - 1;
  const totRow = dEnd + 1;

  activeDepts.forEach((d, idx) => {
    const row = S1.getRow(r);
    const vals = [
      d.corp, d.input, d.repair, d.setting, d.other,
      ...(A.hasUnspec ? [d.unspec] : []),
      d.finish,
      { formula: `B${r}-${colLet(finColIdx)}${r}` },
      { formula: `IF($B$${totRow}>0,B${r}/$B$${totRow},0)` }
    ];
    vals.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v;
      cell.border = box;
      cell.fill = fill(idx % 2 ? C.zebra : C.white);
      cell.font = i === 0 ? F({ size: 9.5, bold: true, color: { argb: 'FF' + d.color } }) : F({ size: 10 });
      cell.alignment = { horizontal: i === 0 ? 'left' : 'center', vertical: 'middle', indent: i === 0 ? 1 : 0 };
      if (i + 1 === pctColIdx) cell.numFmt = '0%';
    });
    row.height = 22;
    r++;
  });

  // TOTAL row (live SUM formulas)
  const tRow = S1.getRow(r);
  tRow.getCell(1).value = 'TOTAL';
  tRow.getCell(1).font = F({ bold: true, color: { argb: C.navy } });
  tRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  for (let c = 2; c <= N1; c++) {
    const cell = tRow.getCell(c);
    const L = colLet(c);
    cell.value = { formula: `SUM(${L}${dStart}:${L}${dEnd})` };
    cell.font = F({ bold: true, color: { argb: C.navy } });
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    if (c === pctColIdx) cell.numFmt = '0%';
  }
  for (let c = 1; c <= N1; c++) { tRow.getCell(c).fill = fill(C.iceDark); tRow.getCell(c).border = { top: bNavy, bottom: bNavy, left: bThin, right: bThin }; }
  tRow.height = 23; r++;

  // Percentage (%) row (live division formulas)
  S1.mergeCells(r, 1, r, 2);
  const pRow = S1.getRow(r);
  pRow.getCell(1).value = 'Percentage (%)';
  pRow.getCell(1).font = F({ size: 9.5, bold: true, color: { argb: C.ink2 } });
  pRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 3; c < N1; c++) {
    const L = colLet(c);
    pRow.getCell(c).value = { formula: `IF($B$${totRow}>0,${L}${totRow}/$B$${totRow},0)` };
    pRow.getCell(c).numFmt = '0.0%';
    pRow.getCell(c).font = F({ size: 9.5, bold: c >= finColIdx, color: { argb: c === finColIdx ? C.ok : C.ink } });
    pRow.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
  }
  for (let c = 1; c <= N1; c++) { pRow.getCell(c).fill = fill(C.pctBg); pRow.getCell(c).border = box; }
  pRow.height = 21; r++;

  // Daily average row (refined corporate ice-blue)
  S1.mergeCells(r, 1, r, N1 - 1);
  const daRow = S1.getRow(r);
  daRow.getCell(1).value = `Daily Average (${A.elapsedDays} days)`;
  daRow.getCell(1).font = F({ size: 9.5, bold: true, color: { argb: C.navy } });
  daRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
  daRow.getCell(N1).value = { formula: `B${totRow}/${Math.max(1, A.elapsedDays)}` };
  daRow.getCell(N1).numFmt = '0.0';
  daRow.getCell(N1).font = F({ size: 10, bold: true, color: { argb: C.navy } });
  daRow.getCell(N1).alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 1; c <= N1; c++) { daRow.getCell(c).fill = fill(C.dailyBg); daRow.getCell(c).border = { top: bThin, bottom: bNavy, left: bThin, right: bThin }; }
  daRow.height = 22; r++;
  S1.getRow(r).height = 10; r++;

  // Section 2: PDCA Table (100% flush with N1 columns)
  secHdr(S1, r, '2. สรุปการดำเนินงานตามวงจร PDCA (Plan – Do – Check – Action)', N1); r++;
  const pdcaCols = [
    [kpiSpans[0][0], kpiSpans[0][1], 'P (Plan)\nP（当月計画）', A.pdca.P],
    [kpiSpans[1][0], kpiSpans[1][1], 'D (Do)\nD（当月実績）', A.pdca.D],
    [kpiSpans[2][0], kpiSpans[2][1], 'C (Check)\nC（進捗・評価）', A.pdca.C],
    [kpiSpans[3][0], kpiSpans[3][1], 'A (Action / Next Target)\nA（改善/次月目標）', A.pdca.A]
  ];
  const pdcaPairs = [];
  pdcaCols.forEach(([c1, c2, h, bodyTxt]) => {
    S1.mergeCells(r, c1, r, c2);
    S1.mergeCells(r + 1, c1, r + 1, c2);
    const hc = S1.getCell(r, c1);
    hc.value = h; hc.font = F({ size: 9.5, bold: true, color: { argb: C.white } }); hc.fill = fill(C.steel); hc.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    const bc = S1.getCell(r + 1, c1);
    bc.value = bodyTxt; bc.font = F({ size: 9.5, color: { argb: C.ink } }); bc.fill = fill(C.white); bc.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
    for (let c = c1; c <= c2; c++) { S1.getCell(r, c).border = box; S1.getCell(r + 1, c).border = box; }
    let wSpan = 0; for (let c = c1; c <= c2; c++) wSpan += W1[c - 1];
    pdcaPairs.push([bodyTxt, wSpan]);
  });
  S1.getRow(r).height = 30;
  S1.getRow(r + 1).height = autoHeight(pdcaPairs, 72, 15.5, 16);
  r += 2;
  S1.getRow(r).height = 10; r++;

  // Section 3: Month-over-Month Comparison (100% flush across N1 columns — Col E is wide enough so Dept names NEVER clip!)
  secHdr(S1, r, `3. เปรียบเทียบกับเดือนก่อนหน้า (${A.prevShortTag} vs ${A.curShortTag})`, N1); r++;
  const leftMomHdr = ['ประเภทงาน', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง'];
  const rightMomHdr = N1 === 9 ? ['แผนก (Dept.)', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง', '% Change'] : ['แผนก (Dept.)', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง'];
  tblHead(S1, r, [...leftMomHdr, ...rightMomHdr], C.navy, C.white, 24);
  // Subtle divider between left and right comparison halves
  S1.getCell(r, 4).border = { ...box, right: bMedNavy };
  S1.getCell(r, 5).border = { ...box, left: bMedNavy };
  r++;

  const mStart = r;
  const maxMomRows = Math.max(A.momCat.length, A.momDept.length);
  for (let i = 0; i < maxMomRows; i++) {
    const cr = A.momCat[i], dr = A.momDept[i];
    const rowBg = fill(i % 2 ? C.zebra : C.white);
    for (let c = 1; c <= N1; c++) {
      S1.getCell(r, c).border = box;
      S1.getCell(r, c).fill = rowBg;
    }
    if (cr) {
      S1.getCell(r, 1).value = cr.name;
      S1.getCell(r, 2).value = cr.prev;
      S1.getCell(r, 3).value = cr.cur;
      S1.getCell(r, 4).value = { formula: `C${r}-B${r}` };
      S1.getCell(r, 4).numFmt = '+#,##0;-#,##0;0';
      for (let c = 1; c <= 4; c++) {
        S1.getCell(r, c).font = F({ size: 9.5, bold: c === 1 });
        S1.getCell(r, c).alignment = { horizontal: c === 1 ? 'left' : 'center', vertical: 'middle', indent: c === 1 ? 1 : 0 };
      }
    }
    if (dr) {
      S1.getCell(r, 5).value = dr.short + ' Dept.';
      S1.getCell(r, 6).value = dr.prev;
      S1.getCell(r, 7).value = dr.cur;
      S1.getCell(r, 8).value = { formula: `G${r}-F${r}` };
      S1.getCell(r, 8).numFmt = '+#,##0;-#,##0;0';
      if (N1 === 9) {
        S1.getCell(r, 9).value = { formula: `IF(F${r}>0,(G${r}-F${r})/F${r},0)` };
        S1.getCell(r, 9).numFmt = '+0.0%;-0.0%;0.0%';
      }
      for (let c = 5; c <= N1; c++) {
        S1.getCell(r, c).font = c === 5 ? F({ size: 9.5, bold: true, color: { argb: 'FF' + dr.color } }) : F({ size: 9.5 });
        S1.getCell(r, c).alignment = { horizontal: c === 5 ? 'left' : 'center', vertical: 'middle', indent: c === 5 ? 1 : 0 };
      }
    }
    S1.getCell(r, 4).border = { ...box, right: bMedNavy };
    S1.getCell(r, 5).border = { ...box, left: bMedNavy };
    S1.getRow(r).height = 22;
    r++;
  }
  // MoM Totals row
  S1.getCell(r, 1).value = 'รวมทั้งหมด';
  S1.getCell(r, 2).value = { formula: `SUM(B${mStart}:B${mStart + A.momCat.length - 1})` };
  S1.getCell(r, 3).value = { formula: `SUM(C${mStart}:C${mStart + A.momCat.length - 1})` };
  S1.getCell(r, 4).value = { formula: `C${r}-B${r}` };
  S1.getCell(r, 4).numFmt = '+#,##0;-#,##0;0';
  S1.getCell(r, 5).value = 'TOTAL';
  S1.getCell(r, 6).value = { formula: `SUM(F${mStart}:F${mStart + A.momDept.length - 1})` };
  S1.getCell(r, 7).value = { formula: `SUM(G${mStart}:G${mStart + A.momDept.length - 1})` };
  S1.getCell(r, 8).value = { formula: `G${r}-F${r}` };
  S1.getCell(r, 8).numFmt = '+#,##0;-#,##0;0';
  if (N1 === 9) {
    S1.getCell(r, 9).value = { formula: `IF(F${r}>0,(G${r}-F${r})/F${r},0)` };
    S1.getCell(r, 9).numFmt = '+0.0%;-0.0%;0.0%';
  }
  for (let c = 1; c <= N1; c++) {
    S1.getCell(r, c).fill = fill(C.iceDark);
    S1.getCell(r, c).border = { top: bNavy, bottom: bNavy, left: c === 5 ? bMedNavy : bThin, right: c === 4 ? bMedNavy : bThin };
    S1.getCell(r, c).font = F({ size: 9.5, bold: true, color: { argb: C.navy } });
    S1.getCell(r, c).alignment = { horizontal: (c === 1 || c === 5) ? 'left' : 'center', vertical: 'middle', indent: (c === 1 || c === 5) ? 1 : 0 };
  }
  S1.getRow(r).height = 23; r++;
  S1.getRow(r).height = 10; r++;

  // Section 4: Maintenance Engineering KPIs & Bottleneck Summary (auto-height so NOTHING clips!)
  secHdr(S1, r, '4. ตัวชี้วัดวิศวกรรมซ่อมบำรุงและคอขวดงานค้าง (Maintenance Engineering KPIs & Backlog)', N1); r++;
  const kpiPairs = [
    ['Mean Time to Claim (M1 รับงาน)', A.avgClaimM != null ? `${Math.round(A.avgClaimM)} นาที` : '–', 'รับงานภายใน 1 ชม. (SLA ≤ 60m)', A.slaClaim1h != null ? `${A.slaClaim1h}%` : '–'],
    ['Mean Response Time (MTTA ถึงหน้าเครื่อง)', A.avgWaitM != null ? `${Math.round(A.avgWaitM)} นาที` : '–', 'Breakdown (เครื่องจักรหยุด)', `${A.totals.bd} งาน (${fmtPct(A.totals.bd, A.totals.input)})`],
    ['Mean Time to Repair (MTTR)', A.avgFixH != null ? `${A.avgFixH.toFixed(2)} ชม.` : '–', 'Breakdown MTTR', A.bdMttrH != null ? `${A.bdMttrH.toFixed(2)} ชม.` : '–'],
    ['Mean Total Lead Time (แจ้ง → ปิดงาน)', A.avgTotH != null ? `${A.avgTotH.toFixed(2)} ชม.` : '–', 'เวลาซ่อมสะสมทั้งหมด (Total Hrs)', `${A.totalFixH.toFixed(1)} ชม.`],
    ['สถานะงานค้างตามขั้นตอน (M1–M5)', `M1 รับงาน: ${A.stageCounts.M1}  |  M2 ตรวจ: ${A.stageCounts.M2}  |  M3 ราคา: ${A.stageCounts.M3}  |  M4 อะไหล่: ${A.stageCounts.M4}  |  M5 ซ่อม: ${A.stageCounts.M5}`, 'อายุงานค้าง (Aging)', `<3d: ${A.agingBuckets.lt3}  |  3-7d: ${A.agingBuckets.d3to7}  |  7-30d: ${A.agingBuckets.d7to30}  |  >30d: ${A.agingBuckets.gt30}`]
  ];
  const spanW = (c1, c2) => { let w = 0; for (let c = c1; c <= c2; c++) w += W1[c - 1]; return w; };
  kpiPairs.forEach(([l1, v1, l2, v2]) => {
    const [a1, a2] = kpiSpans[0], [b1, b2] = kpiSpans[1], [e1, e2] = kpiSpans[2], [g1, g2] = kpiSpans[3];
    S1.mergeCells(r, a1, r, a2); S1.mergeCells(r, b1, r, b2); S1.mergeCells(r, e1, r, e2); S1.mergeCells(r, g1, r, g2);
    const setK = (c1, c2, val, isLbl) => {
      const cell = S1.getCell(r, c1);
      cell.value = val;
      cell.font = isLbl ? F({ size: 9.5, bold: true, color: { argb: C.navy } }) : F({ size: 9.5, color: { argb: C.ink } });
      cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };
      for (let c = c1; c <= c2; c++) { S1.getCell(r, c).border = box; S1.getCell(r, c).fill = fill(isLbl ? C.zebra : C.white); }
    };
    setK(a1, a2, l1, true); setK(b1, b2, v1, false); setK(e1, e2, l2, true); setK(g1, g2, v2, false);
    S1.getRow(r).height = autoHeight([
      [l1, spanW(a1, a2) - 2], [v1, spanW(b1, b2) - 2], [l2, spanW(e1, e2) - 2], [v2, spanW(g1, g2) - 2]
    ], 24, 15.5, 10);
    r++;
  });
  S1.getRow(r).height = 10; r++;

  // Section 5: Engineering Commentary
  secHdr(S1, r, '5. บทวิเคราะห์วิศวกรซ่อมบำรุง (Engineering Commentary & Action Focus)', N1); r++;
  const totalW1 = spanW(1, N1) - 3;
  [A.summaryComment, A.momComment, ...A.engNotes].forEach((txt, idx, arr) => {
    S1.mergeCells(r, 1, r, N1);
    const c = S1.getCell(r, 1);
    c.value = '•  ' + txt;
    c.font = F({ size: 9.5, color: { argb: C.ink } });
    c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
    for (let col = 1; col <= N1; col++) {
      S1.getCell(r, col).fill = fill(C.white);
      S1.getCell(r, col).border = {
        left: col === 1 ? bThin : undefined,
        right: col === N1 ? bThin : undefined,
        bottom: idx === arr.length - 1 ? bThin : { style: 'hair', color: { argb: C.lineSoft } }
      };
    }
    S1.getRow(r).height = autoHeight([['•  ' + txt, totalW1]], 24, 15.5, 10);
    r++;
  });
  pageSetup(S1, null, true, 1);

  /* ================= Sheet 2: Overview_Task_Cohort (Clean Cohort Matrix + Native Monthly Summary) ================= */
  const W2 = [15, 10, ...Array(12).fill(8.5), 10.5];
  const S2 = wb.addWorksheet('Overview_Task_Cohort', { views: [{ showGridLines: false }] });
  S2.columns = W2.map(width => ({ width }));
  styleBanner(S2,
    `OVERVIEW OF TASK ${A.Y} — TASK OF FINISHED (COHORT MATRIX)`,
    A.enMonYr,
    `แถว = เดือนที่แจ้งซ่อม   |   คอลัมน์ = เดือนที่ปิดงานสำเร็จ   |   กรอบแดง = เดือนรายงาน (${A.enMonYr})   |   สีเขียว = จำนวนงานที่ปิดได้ในเดือนนั้น`,
    15
  );

  let r2 = 4;
  secHdr(S2, r2, `1. ตารางติดตามการปิดงานรายเดือน (Task of Finished — ${A.Y})`, 15); r2++;

  const cHdr = S2.getRow(r2);
  ['Month', 'Input', ...EN_M, 'Open'].forEach((h, i) => {
    const c = cHdr.getCell(i + 1);
    c.value = h;
    const isAct = i - 2 === A.M0;
    c.font = F({ size: 9.5, bold: true, color: { argb: i === 14 ? C.warn : isAct ? C.white : C.white } });
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = box;
    c.fill = fill(i === 14 ? C.cohAmber : isAct ? C.redAcc : C.navy);
  });
  cHdr.height = 25; r2++;

  const cohStart = r2;
  A.cohRows.forEach((row, ri) => {
    const xr = S2.getRow(r2);
    const isAct = ri === A.M0;
    xr.getCell(1).value = EN_M[ri];
    xr.getCell(1).font = F({ size: 9.5, bold: isAct, color: { argb: isAct ? C.redAcc : C.ink } });
    xr.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    xr.getCell(1).fill = fill(isAct ? 'FFFFF5F5' : (ri % 2 ? C.zebra : C.white));
    xr.getCell(1).border = box;

    xr.getCell(2).value = row.n || null;
    xr.getCell(2).font = F({ size: 9.5, bold: isAct || row.n > 0 });
    xr.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    xr.getCell(2).fill = fill(isAct ? 'FFFFF5F5' : C.white);
    xr.getCell(2).border = box;

    row.fin.forEach((v, ci) => {
      const cell = xr.getCell(ci + 3);
      const pre = ci < ri;
      cell.value = (!pre && v > 0) ? v : null;
      cell.font = F({ size: 9.5, bold: v > 0 || ci === A.M0 || isAct, color: { argb: v > 0 ? C.ok : C.ink } });
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = box;
      if (pre) cell.fill = fill(C.cohPre);
      else if (v > 0) cell.fill = fill(C.cohGreen);
      else if (ci <= A.M0 && ri <= A.M0) cell.fill = fill(C.cohPre);
      else cell.fill = fill(C.white);
    });

    const opCell = xr.getCell(15);
    opCell.value = (ri <= A.M0 || row.n > 0) ? row.open : null;
    opCell.font = F({ size: 9.5, bold: row.open > 0 || isAct, color: { argb: row.open > 0 ? C.bad : C.ink2 } });
    opCell.alignment = { horizontal: 'center', vertical: 'middle' };
    opCell.fill = fill(C.cohAmber);
    opCell.border = box;

    if (isAct) {
      for (let c = 1; c <= 15; c++) {
        const prevB = xr.getCell(c).border || box;
        xr.getCell(c).border = { ...prevB, top: bMedRed, bottom: bMedRed };
      }
    }
    xr.height = 21; r2++;
  });

  // Grand Total row with live SUM formulas
  const cohEnd = r2 - 1;
  const gRow = S2.getRow(r2);
  gRow.getCell(1).value = 'Grand Total';
  gRow.getCell(1).font = F({ size: 9.5, bold: true, color: { argb: C.navy } });
  gRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  gRow.getCell(1).fill = fill(C.iceDark);
  gRow.getCell(1).border = { top: bNavy, bottom: bNavy, left: bThin, right: bThin };
  for (let c = 2; c <= 15; c++) {
    const L = colLet(c);
    const cell = gRow.getCell(c);
    cell.value = { formula: `SUM(${L}${cohStart}:${L}${cohEnd})` };
    cell.font = F({ size: 9.5, bold: true, color: { argb: c === 15 ? C.bad : C.navy } });
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = { top: bNavy, bottom: bNavy, left: bThin, right: bThin };
    cell.fill = fill(c === 15 ? C.cohTotal : c - 3 === A.M0 ? C.roseBg : C.iceDark);
  }
  gRow.height = 23;

  // Red vertical outline on active report month column
  const actCol = A.M0 + 3;
  for (let rr = cohStart - 1; rr <= r2; rr++) {
    const cell = S2.getCell(rr, actCol);
    cell.border = { ...(cell.border || box), left: bMedRed, right: bMedRed };
  }
  r2++;
  S2.getRow(r2).height = 10; r2++;

  // Clean bordered Executive Summary Comment Callout (fits 100% inside A..O)
  S2.mergeCells(r2, 1, r2, 15);
  const cc = S2.getCell(r2, 1);
  const cohNoteTxt = 'สรุปผล (Comment) :  ' + A.cohortComment;
  cc.value = cohNoteTxt;
  cc.font = F({ size: 9.5, bold: true, color: { argb: C.navy } });
  cc.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  for (let c = 1; c <= 15; c++) {
    S2.getCell(r2, c).fill = fill(C.ice);
    S2.getCell(r2, c).border = {
      top: bThin, bottom: bThin,
      left: c === 1 ? { style: 'thick', color: { argb: C.navy } } : undefined,
      right: c === 15 ? bThin : undefined
    };
  }
  S2.getRow(r2).height = autoHeight([[cohNoteTxt, W2.reduce((s, x) => s + x, 0) - 4]], 32, 15.5, 14);
  r2++;
  S2.getRow(r2).height = 12; r2++;

  // Section 2: Native 12-Month Performance Summary Table (Live Formulas — replaces floating PNGs cleanly!)
  secHdr(S2, r2, `2. สรุปสถิติงานเข้า–ปิดงานรายเดือน ปี ${A.Y} (Monthly Input vs Closed Trend)`, 15); r2++;
  tblHead(S2, r2, ['รายการ (Metric)', 'YTD Total', ...EN_M, 'Note'], C.navy, C.white, 24); r2++;
  const mInRow = r2, mClRow = r2 + 1, mRateRow = r2 + 2;
  const trendMeta = [
    ['งานเข้า (Input)', r => ({ formula: `SUM(C${r}:N${r})` }), (ci) => ({ formula: `B${cohStart + ci}` }), '0', C.ink, 'จำนวนใบแจ้งซ่อมใหม่'],
    ['ปิดงานสำเร็จ (Closed)', r => ({ formula: `SUM(C${r}:N${r})` }), (ci) => ({ formula: `${colLet(ci + 3)}${cohEnd + 1}` }), '0', C.ok, 'ปิดงานในเดือนนั้น'],
    ['อัตราปิดงาน (%)', () => ({ formula: `IF(B${mInRow}>0,B${mClRow}/B${mInRow},0)` }), (ci) => { const L = colLet(ci + 3); return { formula: `IF(${L}${mInRow}>0,${L}${mClRow}/${L}${mInRow},0)` }; }, '0%', C.navy, 'Closed / Input']
  ];
  trendMeta.forEach(([lbl, totFn, monFn, fmt, fg, note], idx) => {
    const row = S2.getRow(r2);
    const bg = fill(idx === 2 ? C.iceDark : (idx % 2 ? C.zebra : C.white));
    row.getCell(1).value = lbl;
    row.getCell(1).font = F({ size: 9.5, bold: true, color: { argb: fg } });
    row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    row.getCell(1).fill = bg; row.getCell(1).border = box;

    row.getCell(2).value = totFn(r2);
    row.getCell(2).numFmt = fmt;
    row.getCell(2).font = F({ size: 9.5, bold: true, color: { argb: fg } });
    row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(2).fill = bg; row.getCell(2).border = box;

    for (let ci = 0; ci < 12; ci++) {
      const cell = row.getCell(ci + 3);
      cell.value = monFn(ci);
      cell.numFmt = fmt;
      cell.font = F({ size: 9.5, bold: ci === A.M0 || idx === 2, color: { argb: fg } });
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill = fill(ci === A.M0 ? 'FFFFF5F5' : (idx === 2 ? C.iceDark : (idx % 2 ? C.zebra : C.white)));
      cell.border = box;
    }
    row.getCell(15).value = note;
    row.getCell(15).font = F({ size: 8.5, color: { argb: C.muted } });
    row.getCell(15).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    row.getCell(15).fill = bg; row.getCell(15).border = box;
    row.height = 22; r2++;
  });
  pageSetup(S2, null, true, 1);

  /* ================= Sheet 3: Bad_Actors_&_Tech (Aligned 14-Column Pareto + Tech Performance) ================= */
  const W3 = [6, 14, 30, 12, 11, 10, 10, 10, 12, 12, 28, 26, 26, 19];
  const S3 = wb.addWorksheet('Bad_Actors_&_Tech', { views: [{ showGridLines: false }] });
  S3.columns = W3.map(width => ({ width }));
  styleBanner(S3,
    `BAD-ACTOR MACHINE PARETO & TECHNICIAN RELIABILITY (${A.label})`,
    A.enMonYr,
    'วิเคราะห์เครื่องจักรที่เกิดปัญหาซ้ำ (Pareto 80/20) พร้อมสาเหตุหลัก วิธีแก้ไข และประสิทธิภาพการปิดงานของทีมช่างซ่อมบำรุง',
    14
  );

  let r3 = 4;
  secHdr(S3, r3, '1. เครื่องจักรที่แจ้งซ่อมบ่อยและหยุดทำงาน (Bad-Actor Machine Pareto Analysis)', 14); r3++;
  tblHead(S3, r3, ['#', 'รหัสเครื่อง', 'ชื่อเครื่องจักร', 'แผนก', 'จำนวนครั้ง', '% Share', 'Cum. %', 'BD', 'ชม.ซ่อมรวม', 'MTTR (ชม.)', 'อาการหลักที่พบ', 'สาเหตุหลัก (Root Cause)', 'แนวทางแก้ไข', 'ใบตรวจ TPM'], C.navy, C.white, 28);
  r3++;

  const baStart = r3;
  const baList = A.badActors.slice(0, 25);
  const baEnd = baStart + Math.max(0, baList.length - 1);
  if (baList.length) {
    baList.forEach((m, i) => {
      const row = S3.getRow(r3);
      row.values = [
        i + 1, m.m, m.name, m.dept, m.count,
        { formula: `IF(SUM($E$${baStart}:$E$${baEnd})>0,E${r3}/SUM($E$${baStart}:$E$${baEnd}),0)` },
        { formula: i === 0 ? `F${r3}` : `G${r3 - 1}+F${r3}` },
        m.bd, m.fixH, m.mttrH, m.topSymptom, m.topCause, m.topFix, m.tpmSheet
      ];
      for (let c = 1; c <= 14; c++) {
        const cell = row.getCell(c);
        cell.border = box;
        cell.fill = fill(i % 2 ? C.zebra : C.white);
        cell.font = c === 2 ? F({ size: 9.5, bold: true, color: { argb: C.navy } }) : F({ size: 9.5 });
        cell.alignment = { vertical: 'middle', wrapText: true, horizontal: [1, 2, 4, 5, 6, 7, 8, 9, 10, 14].includes(c) ? 'center' : 'left' };
      }
      row.getCell(6).numFmt = '0.0%';
      row.getCell(7).numFmt = '0.0%';
      row.getCell(9).numFmt = '0.0';
      if (typeof m.mttrH === 'number') row.getCell(10).numFmt = '0.0';
      if (m.count >= 2) { row.getCell(5).fill = fill(C.warnBg); row.getCell(5).font = F({ size: 9.5, bold: true, color: { argb: C.warn } }); }
      if (m.bd > 0) { row.getCell(8).fill = fill(C.badBg); row.getCell(8).font = F({ size: 9.5, bold: true, color: { argb: C.bad } }); }
      row.height = autoHeight([
        [m.name, W3[2]], [m.topSymptom, W3[10]], [m.topCause, W3[11]], [m.topFix, W3[12]], [m.tpmSheet, W3[13]]
      ], 24, 15, 10);
      r3++;
    });
  } else {
    S3.mergeCells(r3, 1, r3, 14);
    const ec = S3.getCell(r3, 1); ec.value = 'ไม่มีข้อมูลเครื่องจักรในช่วงนี้'; ec.font = F({ color: { argb: C.muted } }); ec.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 14; c++) { S3.getCell(r3, c).border = box; S3.getCell(r3, c).fill = fill(C.white); }
    S3.getRow(r3).height = 24; r3++;
  }
  S3.getRow(r3).height = 14; r3++;

  // Table 2: Technician Workload & MTTR — spans FULL A..N width with merged B:C for full technician names (ZERO clipping!)
  secHdr(S3, r3, '2. ประสิทธิภาพและจำนวนงานที่ปิดของทีมช่างซ่อมบำรุง (Technician Performance — เรียงจากปิดงานมากที่สุด)', 14); r3++;
  S3.mergeCells(r3, 2, r3, 3);
  S3.mergeCells(r3, 12, r3, 14);
  const techHdrs = [
    [1, '#'], [2, 'ชื่อช่าง'], [4, 'ปิดงานแล้ว'], [5, 'รับงานทั้งหมด'], [6, 'คงค้าง'],
    [7, '% ปิดงาน'], [8, 'BD ที่ดูแล'], [9, 'รอรับงาน (นาที)'], [10, 'ชม.ซ่อมรวม'], [11, 'MTTR เฉลี่ย (ชม.)'], [12, 'สรุปสถานะการทำงาน']
  ];
  for (let c = 1; c <= 14; c++) { S3.getCell(r3, c).fill = fill(C.navy); S3.getCell(r3, c).border = box; }
  techHdrs.forEach(([col, txt]) => {
    const cell = S3.getCell(r3, col);
    cell.value = txt;
    cell.font = F({ size: 9.5, bold: true, color: { argb: C.white } });
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  S3.getRow(r3).height = 28; r3++;

  const techStart = r3;
  if (A.techRows.length) {
    A.techRows.forEach((t, i) => {
      S3.mergeCells(r3, 2, r3, 3);
      S3.mergeCells(r3, 12, r3, 14);
      const row = S3.getRow(r3);
      const bg = fill(i % 2 ? C.zebra : C.white);
      for (let c = 1; c <= 14; c++) { row.getCell(c).border = box; row.getCell(c).fill = bg; }
      const noteTxt = t.open === 0
        ? `ปิดงานครบ 100% (${t.closed} งาน · ไม่มีงานค้าง)`
        : `ปิดแล้ว ${t.closed} งาน · กำลังดำเนินการค้าง ${t.open} งาน`;
      const cells = [
        [1, i + 1, 'center'], [2, t.name, 'left'], [4, t.closed, 'center'], [5, t.total, 'center'],
        [6, t.open, 'center'], [7, { formula: `IF(E${r3}>0,D${r3}/E${r3},0)` }, 'center'],
        [8, t.bd, 'center'], [9, t.avgClaimM != null ? t.avgClaimM : '–', 'center'],
        [10, t.fixH, 'center'], [11, t.mttrH != null ? t.mttrH : '–', 'center'], [12, noteTxt, 'left']
      ];
      cells.forEach(([col, val, align]) => {
        const cell = row.getCell(col);
        cell.value = val;
        cell.font = col === 2 || col === 4 ? F({ size: 9.5, bold: true, color: { argb: col === 4 ? C.navy : C.ink } }) : F({ size: 9.5, color: { argb: col === 12 ? (t.open === 0 ? C.ok : C.warn) : C.ink } });
        cell.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0, wrapText: true };
      });
      row.getCell(7).numFmt = '0%';
      row.getCell(10).numFmt = '0.0';
      if (typeof t.mttrH === 'number') row.getCell(11).numFmt = '0.0';
      if (t.open > 0) { row.getCell(6).fill = fill(C.warnBg); row.getCell(6).font = F({ size: 9.5, bold: true, color: { argb: C.warn } }); }
      row.height = 23; r3++;
    });
    // Team Summary Footer Row
    const techEnd = r3 - 1;
    S3.mergeCells(r3, 2, r3, 3);
    S3.mergeCells(r3, 12, r3, 14);
    const fRow = S3.getRow(r3);
    for (let c = 1; c <= 14; c++) {
      fRow.getCell(c).fill = fill(C.iceDark);
      fRow.getCell(c).border = { top: bNavy, bottom: bNavy, left: bThin, right: bThin };
      fRow.getCell(c).font = F({ size: 9.5, bold: true, color: { argb: C.navy } });
      fRow.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
    }
    fRow.getCell(1).value = '';
    fRow.getCell(2).value = `รวมทีมช่าง (${A.techRows.length} คน)`;
    fRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    fRow.getCell(4).value = { formula: `SUM(D${techStart}:D${techEnd})` };
    fRow.getCell(5).value = { formula: `SUM(E${techStart}:E${techEnd})` };
    fRow.getCell(6).value = { formula: `SUM(F${techStart}:F${techEnd})` };
    fRow.getCell(7).value = { formula: `IF(E${r3}>0,D${r3}/E${r3},0)` }; fRow.getCell(7).numFmt = '0%';
    fRow.getCell(8).value = { formula: `SUM(H${techStart}:H${techEnd})` };
    fRow.getCell(9).value = A.avgClaimM != null ? Math.round(A.avgClaimM) : '–';
    fRow.getCell(10).value = { formula: `SUM(J${techStart}:J${techEnd})` }; fRow.getCell(10).numFmt = '0.0';
    fRow.getCell(11).value = A.avgFixH != null ? Number(A.avgFixH.toFixed(1)) : '–'; if (typeof fRow.getCell(11).value === 'number') fRow.getCell(11).numFmt = '0.0';
    fRow.getCell(12).value = 'หมายเหตุ: งานที่มีช่างร่วมทีมหลายคนจะนับในผลงานของสมาชิกทุกคนในทีม';
    fRow.getCell(12).font = F({ size: 8.5, italic: true, color: { argb: C.muted } });
    fRow.getCell(12).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    fRow.height = 24; r3++;
  } else {
    S3.mergeCells(r3, 1, r3, 14);
    const ec = S3.getCell(r3, 1); ec.value = 'ยังไม่มีข้อมูลการรับงานของช่างในช่วงนี้'; ec.font = F({ color: { argb: C.muted } }); ec.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 14; c++) { S3.getCell(r3, c).border = box; S3.getCell(r3, c).fill = fill(C.white); }
    S3.getRow(r3).height = 24; r3++;
  }
  pageSetup(S3, null, true, 0);

  /* ================= Sheet 4: Job_Master_Log (Clean 24-Column Filterable Register) ================= */
  // Extra width buffer on every header so Excel AutoFilter arrows NEVER overlap header labels
  const cols4 = [
    ['เลขที่', 15], ['วันเวลาที่แจ้ง', 19], ['รหัสเครื่อง', 15], ['ชื่อเครื่องจักร', 30], ['แผนก', 20], ['ผู้แจ้ง', 17],
    ['ประเภทงาน', 16], ['Breakdown', 15], ['ความเร่งด่วน', 16], ['เส้นทางงาน', 16], ['อาการที่แจ้ง', 32],
    ['ทีมช่าง', 22], ['สถานะปัจจุบัน', 18], ['M1 รับงาน', 19], ['M2 ตรวจสอบ', 19], ['ช่างถึงหน้าเครื่อง', 19],
    ['วันเวลาปิดงาน', 19], ['รอรับงาน (นาที)', 17], ['รอถึงหน้าเครื่อง (นาที)', 20], ['เวลาซ่อม MTTR (ชม.)', 20],
    ['เวลารวม (ชม.)', 16], ['สาเหตุที่พบ (Root Cause)', 28], ['วิธีแก้ไข / หมายเหตุ', 30], ['TPM', 30]
  ];
  const S4 = wb.addWorksheet('Job_Master_Log', { views: [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: true }] });
  S4.columns = cols4.map(([, w]) => ({ width: w }));
  styleBanner(S4,
    `COMPLETE MACHINE MAINTENANCE JOB REGISTER (${A.label})`,
    `${jobs.length} JOBS`,
    `ข้อมูลใบแจ้งซ่อมทั้งหมด ${jobs.length} รายการ พร้อมเวลาทุกขั้นตอนสำหรับวิเคราะห์ Pivot และตรวจสอบมาตรฐาน ISO/IATF`,
    cols4.length
  );
  tblHead(S4, 4, cols4.map(c => c[0]), C.navy, C.white, 32);

  jobs.forEach((j, i) => {
    const a = AMAP[j.m] || {};
    const ca = closedAt(j);
    const m1t = j.done && j.done.M1 && validT(j.done.M1.t) ? j.done.M1.t : null;
    const m2t = j.done && j.done.M2 && validT(j.done.M2.t) ? j.done.M2.t : null;
    const art = arrived(j) ? j.arrive.t : null;
    const fx = art && j.done && j.done.M5 && !j.cancelled;
    const row = S4.getRow(5 + i);
    const fixTxt = j.cancelled ? (j.fix || '').replace(/^ไม่ดำเนินการ: /, '') : j.fix || '';
    const tpmTxt = j.tpmChk ? tpmText(j.tpmChk) : '';
    const vals = [
      j.id, xDate(j.repAt), j.m, a.name || '', xDept(j), j.reqName || '',
      CSHORT[catOf(j)], isDown(j) ? 'YES' : '', (IURG[j.iurg] || [])[1] || 'ยังไม่ประเมิน',
      j.route === 'buy' ? 'สั่งซื้ออะไหล่' : 'ซ่อมได้ทันที', j.reqNeed || '',
      (j.techs || []).join(', '), xStatus(j), xDate(m1t), xDate(m2t), xDate(art), xDate(ca),
      m1t ? xM(j.repAt, m1t) : null, art ? xM(j.repAt, art) : null,
      fx ? xH(art, j.done.M5.t) : null, ca ? xH(j.repAt, ca) : null,
      j.rcause || '', fixTxt, tpmTxt
    ];
    row.values = vals;
    for (let c = 1; c <= cols4.length; c++) {
      const cell = row.getCell(c);
      cell.border = box;
      cell.fill = fill(i % 2 ? C.zebra : C.white);
      cell.font = c === 1 ? F({ bold: true, size: 9.5, color: { argb: C.navy } }) : F({ size: 9.5 });
      cell.alignment = { vertical: 'middle', wrapText: true, horizontal: [1, 2, 3, 7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21].includes(c) ? 'center' : 'left' };
    }
    [2, 14, 15, 16, 17].forEach(c => { row.getCell(c).numFmt = 'd mmm yyyy hh:mm'; });
    [20, 21].forEach(c => { row.getCell(c).numFmt = '0.00'; });
    if (isDown(j)) { row.getCell(8).fill = fill(C.badBg); row.getCell(8).font = F({ bold: true, size: 9.5, color: { argb: C.bad } }); }
    const stCell = row.getCell(13);
    stCell.font = F({ bold: true, size: 9.5, color: { argb: j.cancelled ? C.muted : isOpen(j) ? C.warn : C.ok } });
    if (!j.cancelled && !isOpen(j)) stCell.fill = fill(C.okBg);
    else if (isOpen(j)) stCell.fill = fill(C.warnBg);
    row.height = autoHeight([
      [a.name || '', cols4[3][1]], [j.reqNeed || '', cols4[10][1]], [(j.techs || []).join(', '), cols4[11][1]],
      [j.rcause || '', cols4[21][1]], [fixTxt, cols4[22][1]], [tpmTxt, cols4[23][1]]
    ], 24, 15, 10);
  });
  S4.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(5, 4 + jobs.length), column: cols4.length } };
  pageSetup(S4, '4:4', true, 0);

  /* ================= Sheet 5: Open_Backlog_&_TPM (Unified 11-Column Action Tracker) ================= */
  const W5 = [13, 14, 30, 13, 19, 13, 12, 18, 28, 26, 24];
  const S5 = wb.addWorksheet('Open_Backlog_&_TPM', { views: [{ showGridLines: false }] });
  S5.columns = W5.map(width => ({ width }));
  styleBanner(S5,
    `OPEN BACKLOG ACTION TRACKER & TPM REVIEW (${A.label})`,
    A.enMonYr,
    'ใช้ติดตามงานคงค้างตามอายุงาน (Aging) และรายการทบทวนใบตรวจ WI-TPM ในการประชุมประจำสัปดาห์และประจำเดือน',
    11
  );

  let r5 = 4;
  secHdr(S5, r5, `1. งานคงค้างที่ต้องติดตาม (${A.openJobs.length} งาน — เรียงจากค้างนานที่สุด)`, 11); r5++;
  tblHead(S5, r5, ['เลขที่', 'รหัสเครื่อง', 'ชื่อเครื่องจักร', 'แผนก', 'ขั้นตอนปัจจุบัน', 'อายุงาน (วัน)', 'Breakdown', 'ทีมช่าง', 'อาการที่แจ้ง', 'สาเหตุเบื้องต้น', 'แผนติดตาม / ETA'], C.navy, C.white, 28); r5++;
  if (A.openJobs.length) {
    A.openJobs.forEach((j, i) => {
      const row = S5.getRow(r5);
      row.values = [j.id, j.m, j.mName, j.deptShort, j.stageLabel, j.ageDays, isDown(j) ? 'YES' : '', (j.techs || []).join(', ') || 'รอรับงาน', j.reqNeed || '', j.rcause || '', ''];
      for (let c = 1; c <= 11; c++) {
        const cell = row.getCell(c);
        cell.border = box;
        cell.fill = fill(i % 2 ? C.zebra : C.white);
        cell.font = c === 1 ? F({ size: 9.5, bold: true, color: { argb: C.navy } }) : F({ size: 9.5 });
        cell.alignment = { vertical: 'middle', wrapText: true, horizontal: [1, 2, 4, 6, 7].includes(c) ? 'center' : 'left' };
      }
      row.getCell(6).numFmt = '0.0';
      if (j.ageDays >= 14) { row.getCell(6).fill = fill(C.badBg); row.getCell(6).font = F({ size: 9.5, bold: true, color: { argb: C.bad } }); }
      else if (j.ageDays >= 7) { row.getCell(6).fill = fill(C.warnBg); row.getCell(6).font = F({ size: 9.5, bold: true, color: { argb: C.warn } }); }
      if (isDown(j)) { row.getCell(7).fill = fill(C.badBg); row.getCell(7).font = F({ size: 9.5, bold: true, color: { argb: C.bad } }); }
      row.height = autoHeight([
        [j.mName, W5[2]], [(j.techs || []).join(', '), W5[7]], [j.reqNeed || '', W5[8]], [j.rcause || '', W5[9]]
      ], 24, 15, 10);
      r5++;
    });
  } else {
    S5.mergeCells(r5, 1, r5, 11);
    const oc = S5.getCell(r5, 1);
    oc.value = '✓  ไม่มีงานคงค้างในช่วงข้อมูลนี้ — ปิดงานครบทุกรายการ';
    oc.font = F({ size: 10, color: { argb: C.ok }, bold: true });
    oc.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 11; c++) { S5.getCell(r5, c).fill = fill(C.okBg); S5.getCell(r5, c).border = box; }
    S5.getRow(r5).height = 28; r5++;
  }
  S5.getRow(r5).height = 14; r5++;

  // Table 2: TPM Proposals — spans FULL A..K width with merged F:G, H:I, J:K so ZERO text is truncated!
  secHdr(S5, r5, `2. รายการข้อเสนอทบทวนและเพิ่มจุดตรวจ TPM (${A.tpmRows.length} รายการ)`, 11); r5++;
  S5.mergeCells(r5, 6, r5, 7);
  S5.mergeCells(r5, 8, r5, 9);
  S5.mergeCells(r5, 10, r5, 11);
  for (let c = 1; c <= 11; c++) { S5.getCell(r5, c).fill = fill(C.navy); S5.getCell(r5, c).border = box; }
  [[1, 'เลขที่'], [2, 'รหัสเครื่อง'], [3, 'ชื่อเครื่องจักร'], [4, 'แผนก'], [5, 'ใบตรวจ WI-TPM'], [6, 'ข้อเสนอ'], [8, 'จุดตรวจ / รอบตรวจ'], [10, 'สาเหตุที่พบ']].forEach(([col, txt]) => {
    const cell = S5.getCell(r5, col);
    cell.value = txt;
    cell.font = F({ size: 9.5, bold: true, color: { argb: C.white } });
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  S5.getRow(r5).height = 28; r5++;

  if (A.tpmRows.length) {
    A.tpmRows.forEach((x, i) => {
      S5.mergeCells(r5, 6, r5, 7);
      S5.mergeCells(r5, 8, r5, 9);
      S5.mergeCells(r5, 10, r5, 11);
      const row = S5.getRow(r5);
      const bg = fill(i % 2 ? C.zebra : C.white);
      for (let c = 1; c <= 11; c++) { row.getCell(c).border = box; row.getCell(c).fill = bg; }
      const vals = [
        [1, x.id, 'center'], [2, x.m, 'center'], [3, x.mName, 'left'], [4, x.dept, 'center'],
        [5, x.sheet, 'center'], [6, x.action, 'left'], [8, x.detail, 'left'], [10, x.rcause, 'left']
      ];
      vals.forEach(([col, val, align]) => {
        const cell = row.getCell(col);
        cell.value = val;
        cell.font = col === 1 ? F({ size: 9.5, bold: true, color: { argb: C.navy } }) : F({ size: 9.5 });
        cell.alignment = { vertical: 'middle', wrapText: true, horizontal: align };
      });
      row.height = autoHeight([
        [x.mName, W5[2]], [x.sheet, W5[4]], [x.action, W5[5] + W5[6]],
        [x.detail, W5[7] + W5[8]], [x.rcause, W5[9] + W5[10]]
      ], 26, 15.5, 10);
      r5++;
    });
  } else {
    S5.mergeCells(r5, 1, r5, 11);
    const tc = S5.getCell(r5, 1);
    tc.value = 'ไม่มีรายการข้อเสนอ TPM ในช่วงข้อมูลนี้';
    tc.font = F({ color: { argb: C.muted } });
    tc.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 11; c++) { S5.getCell(r5, c).border = box; S5.getCell(r5, c).fill = fill(C.white); }
    S5.getRow(r5).height = 24; r5++;
  }
  pageSetup(S5, null, true, 0);

  return wb.xlsx.writeBuffer();
}

/* ================= 3. Formal Maintenance Engineering Word Report (.docx) ================= */
async function buildDocx(jobs, label, periodYM) {
  const [A, brand] = await Promise.all([Promise.resolve(computeAnalytics(jobs, label, periodYM)), loadBrandAssets()]);
  const charts = renderCorporateCharts(A);
  const D = window.docx;
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Header, Footer, PageNumber, AlignmentType, WidthType, BorderStyle, ShadingType, VerticalAlign } = D;

  const FONT = 'Tahoma', NAVY = '1F3864', BLUE = '0070C0', PDCA_HDR = '5B9BD5';
  const TOT_BG = 'D9E1F2', PCT_BG = 'FFF2CC', ZEBRA = 'F8FAFC', LINE = 'BFBFBF', BLK = '333333', INK = '111827', MUTED = '595959';
  const bThin = { style: BorderStyle.SINGLE, size: 4, color: LINE };
  const bBlk = { style: BorderStyle.SINGLE, size: 6, color: BLK };
  const bAll = { top: bThin, bottom: bThin, left: bThin, right: bThin };
  const bBox = { top: bBlk, bottom: bBlk, left: bBlk, right: bBlk };

  const pTxt = (text, o = {}) => new Paragraph({
    alignment: o.align || AlignmentType.LEFT,
    spacing: { before: o.before ?? 30, after: o.after ?? 60, line: o.line || 260 },
    children: [new TextRun({ text: String(text ?? ''), font: FONT, size: o.size || 19, bold: !!o.bold, color: o.color || INK })]
  });

  const secHead = titleTxt => new Paragraph({
    spacing: { before: 220, after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: NAVY } },
    children: [new TextRun({ text: titleTxt, font: FONT, size: 22, bold: true, color: NAVY })]
  });

  const makeCell = (text, o = {}) => new TableCell({
    shading: o.bg ? { type: ShadingType.CLEAR, fill: o.bg } : undefined,
    verticalAlign: o.valign || VerticalAlign.CENTER,
    borders: o.borders || bAll,
    columnSpan: o.span,
    rowSpan: o.rspan,
    margins: { top: 65, bottom: 65, left: 90, right: 90 },
    children: String(text ?? '').split('\n').map((ln, idx, arr) =>
      pTxt(ln, { size: o.size || 17, bold: o.bold, color: o.color || INK, align: o.align || AlignmentType.LEFT, before: 0, after: idx < arr.length - 1 ? 25 : 0 })
    )
  });

  const makeTable = (headers, rows, hdrBg = NAVY, borders = bAll) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map(h => makeCell(h, { bg: hdrBg, color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17, borders }))
      }),
      ...rows.map((r, ri) => new TableRow({
        children: r.map(cell => {
          const cfg = typeof cell === 'object' && cell !== null ? cell : { t: cell };
          return makeCell(cfg.t, {
            bg: cfg.bg || (ri % 2 ? ZEBRA : 'FFFFFF'),
            bold: cfg.bold, color: cfg.color || INK, align: cfg.align || AlignmentType.LEFT,
            size: cfg.size || 17, span: cfg.span, borders
          });
        })
      }))
    ]
  });

  const imgPara = (du, wPx, hPx) => new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 100 },
    children: [new ImageRun({ data: dataUrlToU8(du), transformation: { width: wPx, height: hPx } })]
  });

  // Clean Corporate Document Control Header (No flashy AI banner)
  const logoCellChildren = brand.logo
    ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 }, children: [new ImageRun({ data: dataUrlToU8(brand.logo), transformation: { width: 105, height: 31 } })] })]
    : [pTxt('ORBRAY', { size: 24, bold: true, color: NAVY, align: AlignmentType.CENTER, before: 20, after: 20 })];

  const docHeaderTbl = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({ borders: bBox, verticalAlign: VerticalAlign.CENTER, margins: { top: 80, bottom: 80, left: 100, right: 100 }, children: logoCellChildren }),
          new TableCell({
            borders: bBox, verticalAlign: VerticalAlign.CENTER, margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              pTxt('PRO.TECHNOLOGY MONTHLY REPORT', { size: 18, bold: true, color: BLUE, align: AlignmentType.CENTER, before: 0, after: 20 }),
              pTxt('รายงานสรุปผลการซ่อมบำรุงเครื่องจักรประจำเดือน', { size: 22, bold: true, color: NAVY, align: AlignmentType.CENTER, before: 0, after: 20 }),
              pTxt('Machine Repair and Maintenance Team · Orbray (Thailand) Co., Ltd.', { size: 16, color: MUTED, align: AlignmentType.CENTER, before: 0, after: 0 })
            ]
          }),
          new TableCell({
            borders: bBox, verticalAlign: VerticalAlign.CENTER, margins: { top: 60, bottom: 60, left: 90, right: 90 },
            children: [
              pTxt(`Period: ${A.periodStr}`, { size: 16, bold: true, before: 0, after: 20 }),
              pTxt(`Report by: ${A.issuedBy}`, { size: 16, before: 0, after: 20 }),
              pTxt(`Issued: ${A.issuedAt}`, { size: 15, color: MUTED, before: 0, after: 0 })
            ]
          })
        ]
      })
    ]
  });

  // Section 1: PDCA + Dense Engineering KPI Table
  const pdcaTbl = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: ['P(Plan)\nP（当月計画）', 'D(Do)\nD（当月実績）', 'C(Check)\nC（進捗・評価）', 'A(Action / Next target)\nA（改善/次月目標）'].map(h =>
          makeCell(h, { bg: PDCA_HDR, color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16, borders: bBox })
        )
      }),
      new TableRow({
        children: [A.pdca.P, A.pdca.D, A.pdca.C, A.pdca.A].map(t =>
          makeCell(t, { bg: 'FFFFFF', size: 16, valign: VerticalAlign.TOP, borders: bBox })
        )
      })
    ]
  });

  const kpiTbl = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: ['ใบแจ้งซ่อมทั้งหมด', 'ปิดงานสำเร็จ', 'คงค้าง (Backlog)', 'Breakdown (เครื่องหยุด)', 'เฉลี่ยต่อวัน'].map(h =>
          makeCell(h, { bg: TOT_BG, color: NAVY, bold: true, align: AlignmentType.CENTER, size: 16 })
        )
      }),
      new TableRow({
        children: [
          makeCell(`${A.totals.input} งาน`, { bold: true, align: AlignmentType.CENTER, size: 19, color: NAVY }),
          makeCell(`${A.totals.finish} งาน (${fmtPct(A.totals.finish, A.totals.input)})`, { bold: true, align: AlignmentType.CENTER, size: 18, color: '008000' }),
          makeCell(`${A.totals.inProg} งาน (${fmtPct(A.totals.inProg, A.totals.input)})`, { bold: true, align: AlignmentType.CENTER, size: 18, color: A.totals.inProg ? '9C6500' : '008000' }),
          makeCell(`${A.totals.bd} งาน (${fmtPct(A.totals.bd, A.totals.input)})`, { bold: true, align: AlignmentType.CENTER, size: 18, color: A.totals.bd ? 'C00000' : '008000' }),
          makeCell(`${A.dailyAvg.toFixed(1)} งาน/วัน`, { bold: true, align: AlignmentType.CENTER, size: 18 })
        ]
      }),
      new TableRow({
        children: ['รอรับงานเฉลี่ย (M1)', 'รอเข้าหน้าเครื่อง (MTTA)', 'เวลาซ่อมเฉลี่ย (MTTR)', 'เวลารวมเฉลี่ย (Lead Time)', 'ชม.ซ่อมสะสมทั้งหมด'].map(h =>
          makeCell(h, { bg: TOT_BG, color: NAVY, bold: true, align: AlignmentType.CENTER, size: 16 })
        )
      }),
      new TableRow({
        children: [
          makeCell(A.avgClaimM != null ? `${Math.round(A.avgClaimM)} นาที${A.slaClaim1h != null ? `\n(<=1h: ${A.slaClaim1h}%)` : ''}` : '–', { bold: true, align: AlignmentType.CENTER, size: 17 }),
          makeCell(A.avgWaitM != null ? `${Math.round(A.avgWaitM)} นาที` : '–', { bold: true, align: AlignmentType.CENTER, size: 18 }),
          makeCell(A.avgFixH != null ? `${A.avgFixH.toFixed(1)} ชม.` : '–', { bold: true, align: AlignmentType.CENTER, size: 18, color: NAVY }),
          makeCell(A.avgTotH != null ? `${A.avgTotH.toFixed(1)} ชม.` : '–', { bold: true, align: AlignmentType.CENTER, size: 18 }),
          makeCell(`${A.totalFixH.toFixed(1)} ชม.`, { bold: true, align: AlignmentType.CENTER, size: 18 })
        ]
      })
    ]
  });

  // Section 2: Official Company Job Request Summary Table
  const activeDepts = A.deptRows.filter(d => d.isStd || d.input > 0);
  const deptTbl = makeTable(
    ['Dept.', 'Input', 'M/C Repair', 'Setting', 'Other', ...(A.hasUnspec ? ['รอระบุ'] : []), 'Finish', 'In Progress', 'Share (%)'],
    [
      ...activeDepts.map(d => [
        { t: d.corp, bold: true, color: d.color, size: 16 },
        { t: String(d.input), align: AlignmentType.CENTER },
        { t: String(d.repair), align: AlignmentType.CENTER },
        { t: String(d.setting), align: AlignmentType.CENTER },
        { t: String(d.other), align: AlignmentType.CENTER },
        ...(A.hasUnspec ? [{ t: String(d.unspec), align: AlignmentType.CENTER }] : []),
        { t: String(d.finish), align: AlignmentType.CENTER, color: '008000' },
        { t: String(d.inProg), align: AlignmentType.CENTER, color: d.inProg ? 'C00000' : MUTED, bold: d.inProg > 0 },
        { t: fmtPctInt(d.input, A.totals.input), align: AlignmentType.CENTER }
      ]),
      [
        { t: 'TOTAL', bold: true, bg: TOT_BG },
        { t: String(A.totals.input), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.totals.repair), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.totals.setting), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.totals.other), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        ...(A.hasUnspec ? [{ t: String(A.totals.unspec), bold: true, bg: TOT_BG, align: AlignmentType.CENTER }] : []),
        { t: String(A.totals.finish), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.totals.inProg), bold: true, bg: TOT_BG, align: AlignmentType.CENTER, color: A.totals.inProg ? 'C00000' : INK },
        { t: '100%', bold: true, bg: TOT_BG, align: AlignmentType.CENTER }
      ],
      [
        { t: 'Percentage (%)', bold: true, bg: PCT_BG, span: 2, align: AlignmentType.CENTER },
        { t: fmtPct(A.totals.repair, A.totals.input), bg: PCT_BG, align: AlignmentType.CENTER },
        { t: fmtPct(A.totals.setting, A.totals.input), bg: PCT_BG, align: AlignmentType.CENTER },
        { t: fmtPct(A.totals.other, A.totals.input), bg: PCT_BG, align: AlignmentType.CENTER },
        ...(A.hasUnspec ? [{ t: fmtPct(A.totals.unspec, A.totals.input), bg: PCT_BG, align: AlignmentType.CENTER }] : []),
        { t: fmtPct(A.totals.finish, A.totals.input), bold: true, bg: PCT_BG, align: AlignmentType.CENTER },
        { t: fmtPct(A.totals.inProg, A.totals.input), bold: true, bg: PCT_BG, align: AlignmentType.CENTER },
        { t: `Avg ${A.dailyAvg.toFixed(1)}/d`, bold: true, bg: PCT_BG, align: AlignmentType.CENTER, size: 15 }
      ]
    ],
    NAVY, bBox
  );

  // Section 3: MoM Tables
  const diffTxt = d => d > 0 ? `+${d}` : d < 0 ? `${d}` : '0';
  const momCatTbl = makeTable(
    ['ประเภทงาน', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง', '% เปลี่ยนแปลง'],
    [
      ...A.momCat.map(c => [
        { t: c.name, bold: true },
        { t: String(c.prev), align: AlignmentType.CENTER },
        { t: String(c.cur), align: AlignmentType.CENTER },
        { t: diffTxt(c.diff), align: AlignmentType.CENTER, bold: c.diff !== 0, color: c.diff > 0 ? 'C00000' : c.diff < 0 ? '008000' : INK },
        { t: c.pct == null ? '–' : `${c.pct > 0 ? '+' : ''}${c.pct}%`, align: AlignmentType.CENTER }
      ]),
      [
        { t: 'รวมทั้งหมด', bold: true, bg: TOT_BG },
        { t: String(A.momTotal.prev), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.momTotal.cur), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: diffTxt(A.momTotal.diff), bold: true, bg: TOT_BG, align: AlignmentType.CENTER, color: A.momTotal.diff > 0 ? 'C00000' : A.momTotal.diff < 0 ? '008000' : INK },
        { t: A.momTotal.pct == null ? '–' : `${A.momTotal.pct > 0 ? '+' : ''}${A.momTotal.pct}%`, bold: true, bg: TOT_BG, align: AlignmentType.CENTER }
      ]
    ], NAVY, bBox
  );

  const momDeptTbl = makeTable(
    ['Dept.', A.prevShortTag, A.curShortTag, 'เปลี่ยนแปลง', '% เปลี่ยนแปลง'],
    [
      ...A.momDept.map(d => [
        { t: d.corp, bold: true, color: d.color, size: 16 },
        { t: String(d.prev), align: AlignmentType.CENTER },
        { t: String(d.cur), align: AlignmentType.CENTER },
        { t: diffTxt(d.diff), align: AlignmentType.CENTER, bold: d.diff !== 0, color: d.diff > 0 ? 'C00000' : d.diff < 0 ? '008000' : INK },
        { t: d.pct == null ? '–' : `${d.pct > 0 ? '+' : ''}${d.pct}%`, align: AlignmentType.CENTER }
      ]),
      [
        { t: 'TOTAL', bold: true, bg: TOT_BG },
        { t: String(A.momTotal.prev), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: String(A.momTotal.cur), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: diffTxt(A.momTotal.diff), bold: true, bg: TOT_BG, align: AlignmentType.CENTER },
        { t: A.momTotal.pct == null ? '–' : `${A.momTotal.pct > 0 ? '+' : ''}${A.momTotal.pct}%`, bold: true, bg: TOT_BG, align: AlignmentType.CENTER }
      ]
    ], NAVY, bBox
  );

  // Section 4: Native Word 12-Month Cohort Matrix (Task of Finished)
  const cohTbl = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: ['Month', 'In', ...EN_M, 'Open'].map((h, i) =>
          makeCell(h, {
            bg: i === 14 ? 'FFE699' : (i - 2 === A.M0 ? 'FCE4D6' : TOT_BG),
            color: i - 2 === A.M0 ? 'C00000' : INK, bold: true, align: AlignmentType.CENTER, size: 14, borders: bBox
          })
        )
      }),
      ...A.cohRows.map((row, ri) => new TableRow({
        children: [
          makeCell(EN_M[ri], { bg: ri === A.M0 ? 'FCE4D6' : 'FFFFFF', bold: ri === A.M0, color: ri === A.M0 ? 'C00000' : INK, size: 14, borders: bBox }),
          makeCell(row.n ? String(row.n) : '', { bg: ri === A.M0 ? 'FCE4D6' : 'FFFFFF', bold: ri === A.M0, align: AlignmentType.CENTER, size: 14, borders: bBox }),
          ...row.fin.map((v, ci) => {
            const pre = ci < ri;
            const bg = pre ? 'BFBFBF' : v > 0 ? 'A9F5BC' : (ci <= A.M0 && ri <= A.M0 ? 'BFBFBF' : 'FFFFFF');
            return makeCell((!pre && v > 0) ? String(v) : '', { bg, bold: ci === A.M0 || ri === A.M0, align: AlignmentType.CENTER, size: 14, borders: bBox });
          }),
          makeCell((ri <= A.M0 || row.n > 0) ? String(row.open) : '', { bg: 'FFE699', bold: row.open > 0 || ri === A.M0, color: row.open > 0 ? '9C0006' : INK, align: AlignmentType.CENTER, size: 14, borders: bBox })
        ]
      })),
      new TableRow({
        children: [
          makeCell('Total', { bg: TOT_BG, bold: true, size: 14, borders: bBox }),
          makeCell(String(A.cohGrandInput), { bg: TOT_BG, bold: true, align: AlignmentType.CENTER, size: 14, borders: bBox }),
          ...A.cohColTotals.map((v, ci) => makeCell(v ? String(v) : '', { bg: ci === A.M0 ? 'FCE4D6' : TOT_BG, bold: true, color: ci === A.M0 ? 'C00000' : INK, align: AlignmentType.CENTER, size: 14, borders: bBox })),
          makeCell(String(A.cohGrandOpen), { bg: 'F4B084', bold: true, color: '9C0006', align: AlignmentType.CENTER, size: 15, borders: bBox })
        ]
      })
    ]
  });

  // Section 5: Bad-Actor Machines & Tech Performance
  const badActorTbl = makeTable(
    ['รหัสเครื่อง', 'แผนก', 'ครั้ง', 'BD', 'MTTR', 'อาการ / สาเหตุหลัก (Root Cause)', 'แนวทางแก้ไข'],
    A.badActors.length ? A.badActors.slice(0, 12).map(m => [
      { t: `${m.m}\n${clip(m.name, 22)}`, bold: true, size: 15 },
      { t: m.dept, align: AlignmentType.CENTER, size: 15 },
      { t: String(m.count), bold: true, align: AlignmentType.CENTER, color: m.count >= 2 ? 'C00000' : INK, size: 16 },
      { t: String(m.bd), align: AlignmentType.CENTER, color: m.bd ? 'C00000' : MUTED, size: 16 },
      { t: m.mttrH != null ? `${m.mttrH.toFixed(1)} ชม.` : '–', align: AlignmentType.CENTER, size: 15 },
      { t: clip(m.topCause !== '–' ? `${m.topSymptom} | สาเหตุ: ${m.topCause}` : m.topSymptom, 80), size: 15 },
      { t: clip(m.topFix, 60), size: 15 }
    ]) : [[{ t: 'ไม่มีข้อมูลเครื่องจักรในช่วงนี้', span: 7, align: AlignmentType.CENTER, color: MUTED }]]
  );

  const techTbl = makeTable(
    ['ชื่อช่าง', 'รับงาน', 'ปิดแล้ว', 'ค้าง', '% ปิดงาน', 'รอรับงาน (นาที)', 'ชม.ซ่อมรวม', 'MTTR (ชม.)'],
    A.techRows.length ? A.techRows.map(t => [
      { t: t.name, bold: true },
      { t: String(t.total), align: AlignmentType.CENTER },
      { t: String(t.closed), align: AlignmentType.CENTER, color: '008000' },
      { t: String(t.open), align: AlignmentType.CENTER, color: t.open ? 'C00000' : MUTED },
      { t: `${t.closeRate}%`, align: AlignmentType.CENTER },
      { t: t.avgClaimM != null ? String(t.avgClaimM) : '–', align: AlignmentType.CENTER },
      { t: t.fixH.toFixed(1), align: AlignmentType.CENTER },
      { t: t.mttrH != null ? t.mttrH.toFixed(1) : '–', align: AlignmentType.CENTER }
    ]) : [[{ t: 'ยังไม่มีข้อมูลช่างรับงานในช่วงนี้', span: 8, align: AlignmentType.CENTER, color: MUTED }]]
  );

  // Section 6: Open Backlog & TPM & Others
  const openTbl = makeTable(
    ['เลขที่', 'รหัสเครื่อง', 'แผนก', 'ขั้นตอนปัจจุบัน', 'ค้าง (วัน)', 'ทีมช่าง', 'อาการ / สาเหตุเบื้องต้น'],
    A.openJobs.length ? A.openJobs.slice(0, 20).map(j => [
      { t: j.id, bold: true, size: 15 },
      { t: j.m, size: 15 },
      { t: j.deptShort, align: AlignmentType.CENTER, size: 15 },
      { t: j.stageLabel, size: 15, color: (j.stage === 'M3' || j.stage === 'M4') ? '9C6500' : INK },
      { t: j.ageDays.toFixed(1), align: AlignmentType.CENTER, bold: j.ageDays >= 7, color: j.ageDays >= 7 ? 'C00000' : INK, size: 15 },
      { t: (j.techs || []).join(', ') || 'รอรับงาน', size: 15 },
      { t: clip((j.reqNeed || '') + (j.rcause ? ` | ${j.rcause}` : ''), 70), size: 15 }
    ]) : [[{ t: 'ไม่มีงานคงค้างในช่วงข้อมูลนี้', span: 7, align: AlignmentType.CENTER, color: '008000' }]]
  );

  const tpmTbl = makeTable(
    ['เลขที่', 'เครื่องจักร', 'ใบตรวจ WI-TPM', 'ข้อเสนอ TPM', 'จุดตรวจ / รายละเอียด'],
    A.tpmRows.length ? A.tpmRows.map(x => [
      { t: x.id, bold: true, size: 15 },
      { t: `${x.m} (${x.dept})`, size: 15 },
      { t: x.sheet, align: AlignmentType.CENTER, size: 15 },
      { t: x.action, size: 15 },
      { t: x.detail, size: 15 }
    ]) : [[{ t: 'ไม่มีรายการเสนอทบทวน TPM ในช่วงข้อมูลนี้', span: 5, align: AlignmentType.CENTER, color: MUTED }]]
  );

  // Section 7: Approval Sign-off
  const signTbl = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: ['ผู้จัดทำ (Prepared by)', 'ผู้ตรวจสอบ (Checked by)', 'ผู้อนุมัติ (Approved by)'].map(h =>
          makeCell(h, { bg: TOT_BG, color: NAVY, bold: true, align: AlignmentType.CENTER, size: 17, borders: bBox })
        )
      }),
      new TableRow({
        children: [A.issuedBy, '', ''].map(nm => new TableCell({
          borders: bBox, margins: { top: 240, bottom: 120, left: 100, right: 100 },
          children: [
            pTxt('____________________________', { align: AlignmentType.CENTER, size: 17, after: 30 }),
            pTxt(nm ? `( ${nm} )` : '(                                        )', { align: AlignmentType.CENTER, size: 17, bold: !!nm, after: 30 }),
            pTxt('Date: ........ / ........ / ........', { align: AlignmentType.CENTER, size: 15, color: MUTED, after: 0 })
          ]
        }))
      })
    ]
  });

  const doc = new Document({
    creator: A.issuedBy,
    title: `PRO.TECHNOLOGY MONTHLY REPORT - Machine Maintenance (${A.enMonYr})`,
    sections: [{
      properties: { page: { margin: { top: 820, right: 760, bottom: 820, left: 760 } } },
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `Orbray (Thailand) Co., Ltd. · PRO.TECHNOLOGY MONTHLY REPORT (${A.enMonYr})`, font: FONT, size: 15, color: MUTED })]
          })]
        })
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({ text: 'Company Confidential  |  Machine Repair & Maintenance Team  |  Page ', font: FONT, size: 15, color: MUTED }),
              new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 15, bold: true, color: NAVY }),
              new TextRun({ text: ' / ', font: FONT, size: 15, color: MUTED }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 15, bold: true, color: NAVY })
            ]
          })]
        })
      },
      children: [
        docHeaderTbl,
        secHead('1. สรุปการดำเนินงานตามวงจร PDCA และตัวชี้วัดวิศวกรรมซ่อมบำรุง (PDCA & Maintenance KPIs)'),
        pdcaTbl,
        pTxt('', { before: 0, after: 40 }),
        kpiTbl,
        secHead(`2. สรุปปริมาณงาน Job Request ประจำเดือน ${A.thMonthFull} (แยกตามแผนกและประเภทงาน)`),
        deptTbl,
        imgPara(charts.deptPie, 430, 248),
        pTxt('Comment. : ' + A.summaryComment, { color: '0033CC', size: 18, before: 40, after: 80 }),
        secHead(`3. การเปรียบเทียบผลดำเนินงานกับเดือนก่อนหน้า (${A.prevShortTag} vs ${A.curShortTag})`),
        pTxt('3.1 เปรียบเทียบตามประเภทงาน', { bold: true, color: NAVY, size: 18 }),
        momCatTbl,
        imgPara(charts.momCatBar, 450, 213),
        pTxt('3.2 เปรียบเทียบตามแผนก', { bold: true, color: NAVY, size: 18, before: 80 }),
        momDeptTbl,
        imgPara(charts.momDeptBar, 460, 206),
        pTxt('Comment. : ' + A.momComment, { color: '0033CC', size: 18, before: 40, after: 80 }),
        secHead(`4. ภาพรวมงานสะสมตลอดปี ${A.Y} (Task of Finished Cohort & In-Progress Rate)`),
        cohTbl,
        imgPara(charts.inProgTrend, 390, 287),
        pTxt('Comment. : ' + A.cohortComment, { color: '0033CC', size: 18, before: 40, after: 80 }),
        secHead('5. การวิเคราะห์เครื่องจักรเสียซ้ำ (Bad-Actor Pareto) และประสิทธิภาพทีมช่าง'),
        imgPara(charts.paretoChart, 470, 244),
        pTxt('5.1 รายการเครื่องจักรที่แจ้งซ่อมบ่อย พร้อมสาเหตุและแนวทางแก้ไข', { bold: true, color: NAVY, size: 18 }),
        badActorTbl,
        pTxt('5.2 ภาระงานและ MTTR รายบุคคล', { bold: true, color: NAVY, size: 18, before: 100 }),
        techTbl,
        secHead('6. การติดตามงานคงค้าง (Backlog Bottleneck), ข้อเสนอ TPM และงานอื่นๆ (Others)'),
        pTxt(`สรุปคอขวดงานคงค้าง (${A.openJobs.length} งาน): M1 รอรับงาน ${A.stageCounts.M1} · M2 กำลังตรวจสอบ ${A.stageCounts.M2} · M3 รอเสนอราคา/อนุมัติ ${A.stageCounts.M3} · M4 รออะไหล่ ${A.stageCounts.M4} · M5 กำลังซ่อม ${A.stageCounts.M5}`, { bold: true, size: 17, color: NAVY }),
        openTbl,
        pTxt(`6.1 ข้อเสนอทบทวนใบตรวจ TPM (${A.tpmRows.length} รายการ)`, { bold: true, color: NAVY, size: 18, before: 100 }),
        tpmTbl,
        pTxt('6.2 งานอื่นๆ แยกตามแผนก (Others)', { bold: true, color: NAVY, size: 18, before: 100 }),
        ...A.othersByDept.flatMap(g => [
          pTxt(g.title, { bold: true, size: 17, color: NAVY, before: 40, after: 15 }),
          ...g.lines.map(ln => pTxt('   ' + ln, { size: 16, before: 0, after: 20 }))
        ]),
        secHead('7. ข้อเสนอแนะวิศวกรซ่อมบำรุงและการรับรองรายงาน (Recommendations & Sign-off)'),
        ...A.engNotes.map(n => pTxt('•  ' + n, { size: 18, before: 20, after: 40 })),
        pTxt('', { before: 40, after: 20 }),
        signTbl
      ]
    }]
  });

  return Packer.toBlob(doc);
}

/* ================= Unified Export Runner & Dialog ================= */
function triggerBlobDownload(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

async function runFormalExport(fmt, jobs, label, fileTag, periodYM) {
  if (typeof canExport === 'function' && !canExport()) return toast('บัญชีสิทธิ์ดูอย่างเดียวไม่สามารถส่งออกรายงานได้');
  if (!jobs || !jobs.length) return toast('ไม่มีข้อมูลใบแจ้งซ่อมในช่วงที่เลือก');
  const names = { xlsx: 'Excel (.xlsx)', pptx: 'PowerPoint (.pptx)', docx: 'Word (.docx)' };
  toast(`กำลังสร้างรายงาน ${names[fmt] || fmt} (${jobs.length} งาน)...`);
  try {
    const tag = fileTag || now().slice(0, 10);
    if (fmt === 'xlsx') {
      await loadExcelJS();
      const buf = await buildReport(jobs, label, periodYM);
      triggerBlobDownload(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Orbray_Machine_Maintenance_Report_${tag}.xlsx`);
    } else if (fmt === 'pptx') {
      await loadPptxGenJS();
      const blob = await buildPptx(jobs, label, periodYM);
      triggerBlobDownload(blob, `Orbray_Machine_Monthly_Report_${tag}.pptx`);
    } else if (fmt === 'docx') {
      await loadDocx();
      const blob = await buildDocx(jobs, label, periodYM);
      triggerBlobDownload(blob, `Orbray_Machine_Engineering_Report_${tag}.docx`);
    }
    toast(`ดาวน์โหลดรายงาน ${names[fmt]} สำเร็จ (${jobs.length} งาน)`);
  } catch (err) {
    console.error('Export failed:', err);
    toast(`สร้างไฟล์ ${names[fmt] || fmt} ไม่สำเร็จ: ${err && err.message ? err.message : 'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'}`);
  }
}

async function exportDialog(defaultPeriod) {
  if (typeof canExport === 'function' && !canExport()) return toast('บัญชีสิทธิ์ดูอย่างเดียวไม่สามารถส่งออกรายงานได้');
  const months = [...new Set(DB.jobs.map(j => (j.repAt || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  const cur = now().slice(0, 7);
  if (!months.includes(cur)) months.unshift(cur);
  const shown = typeof filtered === 'function' ? filtered().length : DB.jobs.length;
  const defVal = defaultPeriod || ('m:' + cur);
  const d = document.createElement('div');
  d.className = 'dlg';
  d.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="xT">
    <h3 id="xT" style="margin:0 0 4px">ส่งออกรายงานซ่อมบำรุง (Orbray Standard)</h3>
    <p class="m" style="margin:0 0 12px">เลือกระยะเวลาข้อมูล แล้วเลือกรูปแบบรายงานวิศวกรรมซ่อมบำรุงที่ต้องการ</p>
    <label>ช่วงข้อมูลที่จะส่งออก
      <select id="xM">
        ${months.map(k => `<option value="m:${k}" ${defVal === 'm:' + k ? 'selected' : ''}>ประจำเดือน ${mName(k)}</option>`).join('')}
        <option value="all" ${defVal === 'all' ? 'selected' : ''}>ข้อมูลทั้งหมดในระบบ (${DB.jobs.length} งาน)</option>
        ${curView === 'list' ? `<option value="list" ${defVal === 'list' ? 'selected' : ''}>ตามตัวกรองที่แสดงในหน้านี้ (${shown} งาน)</option>` : ''}
      </select>
    </label>
    <div class="exp-dlg-grid">
      <button type="button" class="exp-fmt xl" data-fmt="xlsx">${ico('sheet')}<b>Excel (.xlsx)</b><small>5 ชีตพร้อมสูตรคำนวณ: Monthly Summary, Cohort 12 เดือน, Pareto &amp; ช่าง, Master Log, Backlog &amp; TPM</small></button>
      <button type="button" class="exp-fmt ppt" data-fmt="pptx">${ico('slides')}<b>PowerPoint (.pptx)</b><small>Template บริษัท Orbray 6 สไลด์ (ภาพคมชัด 4x DPI): PDCA, Job Request, MoM, Task of Finished, Bad Actors, Others</small></button>
      <button type="button" class="exp-fmt doc" data-fmt="docx">${ico('doc')}<b>Word (.docx)</b><small>รายงานวิศวกรรม A4 ทางการ: Document Control, PDCA, MTTR/MTTA, Pareto, Cohort และช่องลงนาม</small></button>
    </div>
    <div class="actions" style="margin-top:14px"><button class="btn" data-a="0" type="button">ปิด</button></div>
  </div>`;
  document.body.appendChild(d);
  const sel = d.querySelector('#xM');
  sel.focus();
  const picked = await new Promise(res => {
    d.onclick = e => {
      const fb = e.target.closest('[data-fmt]');
      if (fb) return res({ fmt: fb.dataset.fmt, v: sel.value });
      if (e.target.closest('[data-a]') || e.target === d) return res(null);
    };
    d.onkeydown = e => { if (e.key === 'Escape') res(null); };
  });
  d.remove();
  if (!picked) return;
  const v = picked.v;
  let jobs, label, tag, pYM = null;
  if (v === 'list') {
    jobs = filtered().slice().sort((a, b) => (a.repAt || '').localeCompare(b.repAt || ''));
    label = `ตามรายการที่แสดง (${[LF.st && 'สถานะ', LF.z && ZONES[LF.z], LF.c, LF.q && 'ค้นหา “' + LF.q + '”'].filter(Boolean).join(', ') || 'ทั้งหมด'})`;
    tag = 'filtered_' + now().slice(0, 10);
  } else if (v === 'all') {
    jobs = DB.jobs.slice().sort((a, b) => (a.repAt || '').localeCompare(b.repAt || ''));
    label = `ข้อมูลทั้งหมด (${DB.jobs.length} งาน)`;
    tag = 'all_' + now().slice(0, 10);
  } else {
    pYM = v.slice(2);
    jobs = DB.jobs.filter(j => (j.repAt || '').startsWith(pYM)).slice().sort((a, b) => (a.repAt || '').localeCompare(b.repAt || ''));
    label = mName(pYM);
    tag = pYM;
  }
  await runFormalExport(picked.fmt, jobs, label, tag, pYM);
}
