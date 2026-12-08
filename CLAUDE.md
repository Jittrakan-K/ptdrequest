# CLAUDE.md — Multi-Agent Sync & Project Guide (Production Technology)

This repository (`Jittrakan-K/ptdrequest`) is worked on continuously across **multiple machines and multiple AI agents (Claude Code and Antigravity)**. Both GitHub Pages and Firebase Hosting (`pt-job-request`) serve the live site, and all deployments share one live Firestore database (`pt-job-request`).

---

## 1. Mandatory Pre-Work Sync (ALWAYS run first!)

Before inspecting code to make changes or editing any file in a new session:

1. Check working tree status: `git status --short`
2. Pull the latest commits from other machines/agents:
   - `git pull --rebase origin main`
   - On Windows, if `schannel` TLS fails because `GIT_SSL_CAINFO` is set, use:
     `git -c http.sslBackend=openssl pull --rebase origin main`
3. If there are local uncommitted edits, review `git diff --stat` and never discard work from another session without asking the user.

**CRITICAL RULE:** Never run `firebase deploy` from an outdated local branch. Always ensure local `main` is synced with and pushed to `origin/main` **before** deploying to Firebase so newer changes from another machine/agent are never overwritten.

---

## 2. Project Architecture Quick Reference

- **Live URLs:**
  - Firebase Hosting: `https://pt-job-request.web.app` (Firebase project: `pt-job-request`)
  - GitHub Pages: `https://jittrakan-k.github.io/ptdrequest/`
  - GitHub Remote: `https://github.com/Jittrakan-K/ptdrequest.git` (`main` branch)
- **Root Launcher:**
  - `index.html`, `shared/launcher.css`, `shared/launcher.js` — Main Menu: **Machine** card links to `machine-dashboard/`; the **Design** card is a non-clickable "กำลังพัฒนา" placeholder (see note below).
- **Machine System (`machine-dashboard/`):**
  - `index.html`, `js/app.js`, `js/data.js`, `js/export.js`, `css/style.css`, `css/dash.css`
  - Public repair request form (`MR{YY}-0001`), live camera + unlimited photo uploads, Overview Dashboard (KPIs, 4-state soft pastel open-job queue with PNG snapshot, 3-factory Donut/Pie charts, TV Full-Screen fit mode), Teams/Email webhooks, Excel report export, User Management (shared `ROLES`: `admin`, `supervisor`, `tech`, `design`, `tooling`, `viewer`).
  - **TPM Check Sheet (`QR-PT-046-D`):** `js/checksheets-data.js` (35 Ferrule Technician sheets), `js/checksheet.js`, `css/checksheet.css`. Faithful 43-column Excel layout (`Calibri` + `Tahoma`, `#D9D9D9` fills with `print-color-adjust: exact`, crisp `#000000` borders), 1-click blue ballpoint handwritten signatures (`Caveat`/`Charm` + SVG flourish) + optional custom hand-drawn SVG signature pad stored in `store/md__cs_sig__{code}`.
  - **Note:** The legacy `cmms/` module was intentionally removed at the user's request — do **not** re-add `machine-dashboard/cmms/`.
- **Design System: removed on 2026-12-08 at the user's request.** A colleague is building the Design app separately; the two will be merged later. Do **not** re-add `pt-workspace/` unless asked. Its Firestore data (`store/ds__*`, `designActions`, `ds` photos, `{PRE}-J{YY}` counters) and the `ds__`/`isDesignStaff()` rules are intentionally kept for that merge. The old code is in git history before commit that deleted `pt-workspace/`.
- **Shared Layer (`shared/`):**
  - `firebase-config.js`, `fb.js` (`FB.Store` saves only changed fields; `FB.diff`/`FB.setIn` reused by the Check Sheet; `FB.photos.shrink` = the single photo size rule, ~250KB; `delByApp('md'|'ds')`), `camera.js` (live camera + photo lightbox, configured per app by `CAM_OPT`), `chrome.js`, `icons.js`, `tokens.css`, `theme.css`, `chrome.css`, `loader.css`.
  - Note: `shared/theme.css` sets `th { color: var(--muted) !important }` globally, so formal paper print views (like `checksheet.css`) explicitly override `color: #000000 !important`.
- **Security Rules:**
  - `firestore.rules` — protects `users`, `logins`, `config`, `counters`, `store` (`md__*` = `isStaff()`, `ds__*` = `isDesignStaff()`, `ws__*` = `isAdmin()`), `designActions`, and `photos`.

---

## 3. Mandatory Post-Change Verification & Auto-Deploy Workflow

Whenever you finish implementing a requested change (unless the user explicitly asks to keep it local):

1. **Verify before committing:**
   - Run `node tests/run.js` (data-safety tests; the GitHub Action also runs them and `node --check` on every JS file, and refuses to deploy if any fail).
   - Run `node --check <modified.js>` on every edited JavaScript file.
   - Bump static cache-busting query strings (`?v=YYYYMMDDx`) consistently in any HTML file referencing modified CSS/JS files.
   - Check `git status --short` and `git diff --stat`. **Never** stage or commit `.firebase/`, `*.zip`, `.env`, credentials, or temporary files.
2. **Sync, Commit & Push to GitHub (`origin main`) FIRST:**
   - Stage only intended project files (avoid blind `git add -A` when untracked local files like `*.zip` exist).
   - Commit with a clear, concise summary message.
   - Push to `origin main` (use `git -c http.sslBackend=openssl push origin main` on Windows if `schannel` fails). If rejected because another machine pushed first, `git pull --rebase origin main`, re-verify, then push.
3. **Deploy to Firebase (`pt-job-request`) AFTER pushing to GitHub:**
   - **Hosting + Firestore rules auto-deploy:** `.github/workflows/firebase-hosting-merge.yml` deploys Hosting and `firestore.rules` on every push to `main` (keyless Workload Identity, service account `github-deploy@pt-job-request.iam.gserviceaccount.com`, no secrets; one-time setup in `docs/setup-github-deploy.sh`). Check the run at `https://github.com/Jittrakan-K/ptdrequest/actions`. A manual `firebase.cmd deploy` is only a fallback if the Action fails. The repo `firestore.rules` is the source of truth — never edit rules in the Firebase console (the next push overwrites them).
   - On Windows PowerShell, call `firebase.cmd` explicitly (not bare `firebase`, which hits `firebase.ps1` ExecutionPolicy).
   - If `firestore.rules` changed → run `firebase.cmd deploy` (deploys both Firestore rules and Hosting).
   - Otherwise, if hosted web files changed (`index.html`, `machine-dashboard/`, `shared/`, `firebase.json`) → run `firebase.cmd deploy --only hosting`.
   - If only `CLAUDE.md`, `.agents/`, `docs/`, or `README.md` changed → skip Hosting deploy (all ignored by `firebase.json`).
   - If Firebase CLI reports `No authorized accounts`, notify the user to run `firebase.cmd login` — never silently skip deployment.
4. **Report status clearly:**
   - Always include the short Git commit hash pushed to GitHub (`https://github.com/Jittrakan-K/ptdrequest`) and the Firebase deploy result (`https://pt-job-request.web.app`).

---

## 4. Windows Environment Notes

- Shell may be Windows PowerShell 5.1: avoid `&&` / `||` chaining (use `;` and check `$LASTEXITCODE`).
- Always invoke Firebase CLI via `firebase.cmd` (fallback: `"$env:LocalAppData\Programs\node\firebase.cmd"`).
- Keep responses concise and in Thai when the user writes in Thai.

---

## Latest Status

- **2026-12-08 (reverted at the user's request):** The overview is back to how it was before c2002ea — the overview trial commits c2002ea, 0c0287a, 91529dd and 83941bf are all undone (their code in `app.js`, `dash.css`, `checksheet.js`, `tokens.css` restored from c2002ea^; the later two had to go too because they were built on the first two). The status entries for those four below are history only. `app.js?v=20261208j`, `dash.css?v=20261208f`, `checksheet.js?v=20261208g`, `tokens.css?v=20261208c`.
- **2026-12-08:** Overview tidy-up (user feedback): KPI tiles are 3 lines (caption one line, shorter wording) and each value has its own colour (open/reported blue `--cat-repair`, waiting amber, down/Downtime red, closed green, response/MTTR violet `--k-time`, Check Sheet teal `--k-cs` in `tokens.css`); a slower response/MTTR caption turns red via `T(...,al='var(--bad)')` → `--ka`. Grid is now queue 3/5 wide full height, right column 2/5: ประเภทงาน sized to content (88px donuts, legend with counts under them, '' = ยังไม่ระบุ) and เครื่องที่แจ้งซ่อมซ้ำ fills the rest and scrolls. Waiting jobs are one-line chips (`.fc.wi`, max 3 + "ดูทั้ง N งาน"); claimed jobs get a "งานที่รับแล้ว" head with the legend beside it (`.qh`). `app.js?v=20261208i`, `dash.css?v=20261208e`, `tokens.css?v=20261208b`.
- **2026-12-08:** Follow-up to overview trial 2 (user feedback): factory chart is donuts again (`deptPies` restored from c2002ea, now with blue/grey type colours and the open count in orange; stacked `deptBars` removed); TV mode no longer looks different — `fitZoom` uses the same scale as the normal view (`avH-64` in TV, as if the top bar were still there) so the layout is identical, only taller, and the larger TV KPI font was dropped. The pink flash on a waiting card is the existing new-request highlight (`.fc.flash`, 3 blinks). `app.js?v=20261208h`, `dash.css?v=20261208d`.
- **2026-12-08 (trial, user deciding):** Overview items 4–8: factory donuts replaced by one stacked bar per factory (`deptBars`, colour split by job type, done/open beside it; `deptPies` removed); job-type colours are blue/grey shades only (`--cat-setting/--cat-other/--cat-none` in `tokens.css`) so red/orange/green mean status; "เครื่องที่แจ้งซ่อมซ้ำ" lists only machines reported ≥2 times with name and Breakdown downtime (empty state otherwise); TV mode hides the filter bar and adds a plain "เดือนนี้ · ทุกพื้นที่ · ทุกหมวดงาน" line, KPI numbers 32px; "Check Sheet เดือนนี้" tile in สถานะปัจจุบัน (By-signed / total machines, CHECK count, machines with FAIL this year; via `CSAPI`, home refreshes on index change). kgrid 4fr/5fr (`app.js?v=20261208g`, `dash.css?v=20261208c`, `checksheet.js?v=20261208f`, `tokens.css?v=20261208a`). Rejecting it = `git revert` this commit only.
- **2026-12-08 (accepted by user):** Overview items 1–3 from the dashboard review: summary KPIs now show averages (เวลาตอบสนองเฉลี่ย = report→arrive, เวลาซ่อมเฉลี่ย MTTR = arrive→M5) with "เร็วขึ้น/ช้าลง X จากเดือนก่อน" (caption turns alert colour when slower) plus a new "Downtime เครื่องหยุด" tile (sum report→M5 of closed `isDown` jobs); the separate "การแจ้งเตือน" card is gone — unclaimed jobs (`pool()`) show at the top of the "งานที่ยังเปิด" card with the same ดูงาน/รับงาน buttons; when nothing is open the card shows a small all-clear line + "งานที่ปิดล่าสุด" (6 latest closed, repair time). Grid is 3 cards (queue left, types top-right, frequent machines bottom-right spanning 2 columns); kgrid 3fr/5fr (`app.js?v=20261208f`, `dash.css?v=20261208b`). If the user rejects it, `git revert` this commit to restore the previous overview exactly.
- **2026-12-08:** Check Sheet one-click month fill: each month's PASS / FAIL / Not Operate sub-header (`th[data-bulk="m|v"]`, editable users only) fills every empty cell of that month with the value; clicking again when all are that value clears them; cells already ticked differently are kept. Page no longer jumps on ticks: `applyCSSnap` skips the repaint when the incoming copy equals what is on screen (our own save echo), `paintCSSheet` restores the page/main scroll, and `.cs-savest` has a fixed min-width so the toolbar does not shift (`checksheet.js?v=20261208e`, `checksheet.css?v=20261208e`).
- **2026-12-08:** Rebuilt "ทบทวน TPM" (`vTpm` in `app.js?v=20261208e`, styles `.tpa/.tpc/.tpf` in `dash.css?v=20261208a`): plain-language intro, 5 KPI tiles (closed / preventable by TPM with % / check more often / add a check point / waiting for supervisor), "สิ่งที่ต้องปรับในใบ WI-TPM" grouping jobs by the same check point (sheet, interval, machines, job links), preventable-breakdown machines with their Check Sheet status this month + open button, and this month's Check Sheet progress + FAIL list. KPI tile helpers `T`/`U` are now top-level. `checksheet.js` (an IIFE) exposes `window.CSAPI` {index,start,machinesForWi,normWi,months,open(wi,m)}; the cs index listener refreshes the TPM page.
- **2026-12-08:** TPM Check Sheet filed copies (replaces the short-lived change log): pressing "บันทึก" saves and files a frozen copy of the whole sheet (`rec` + `sheet_def` layout) as `store/md__csa__{wi}__{machine}__{year}__{ms}` (`app:'csa'`, `sheet`, `at`, `by`, `code`; skipped when identical to the newest copy). "เอกสารที่เก็บไว้" lists copies; "ดู / PDF" renders the copy read-only in place of the live sheet (`csView`, yellow bar) and prints with the normal A4 print CSS; supervisors/admins can delete one or all copies (confirm). Copies survive sheet resets. Old `md__csh__*` change-log docs from the first version are unused (`checksheet.js?v=20261208c`, `checksheet.css?v=20261208d`).
- **2026-12-08:** Removed the Design app (`pt-workspace/`, `pt-workspace.html`) at the user's request; home page keeps both cards, Design shows "กำลังพัฒนา". Redrew the home illustrations (`index.html`, `shared/launcher.css?v=20261208a`): Machine = machine with working window, control panel, meshing gears and an Andon tower (red waiting → amber on hover with spindle/sparks → green on pick); Design = drawing sheet whose part is redrawn by a pencil on hover + floating 3D block. Reduced motion stops all animation.
- **2026-12-08:** Audit fixes: photos now ~250KB each via one rule `FB.photos.shrink` (`maxEdge 1280`, `quality .62`), used by file uploads and the camera; camera + lightbox moved to `shared/camera.js`; Check Sheet `saveCSNow()` writes only changed cells (`FB.diff`), keeps others' edits that arrive while typing (`csSkipped`), tracks the server copy in `csBase`; `delByApp` pages through only that app's photos; GitHub Action runs `node --check` on all JS and `node tests/run.js` before deploying; staff emails removed from `docs/`.
- **2026-12-08:** Email notification header: replaced the remote `<img>` logo (blocked by Outlook's default "don't download external pictures", showing a broken image) with a text wordmark `Orbray` in Georgia serif `#15366f`; removed `emailLogoUrl()` (`machine-dashboard/js/app.js?v=20261208c`).
- **2026-12-08:** GitHub Action now also deploys `firestore.rules` (`--only hosting,firestore:rules`; `github-deploy` SA got `roles/firebaserules.admin`). Live rules were verified identical to the repo before enabling. Project is on the Spark plan (no billing), so there are no Cloud Functions.
- **2026-12-08:** Check Sheet `N/A` label now uses the signature font at normal weight (`400 24px Kaushan Script`, no text-stroke) so it reads as pen handwriting instead of a heavy cartoon brush (`checksheet.css?v=20261208b`).
- **2026-12-08:** `shared/fb.js` `FB.Store.save()` now writes only the changed fields of an existing record (nested objects diffed key by key, append-only arrays like `log` written with `arrayUnion`, removed fields with `FieldValue.delete()`), so two people editing the same job or a phone syncing after being offline no longer overwrite each other's steps/log. New records are still written whole. `fb.js?v=20261208a` in both apps.
- **2026-12-08:** TPM Check Sheet N/A overlay: removed the white box behind the `N/A` label (it hid the table borders); the diagonal line now breaks around the label with a fixed-width CSS mask (`.cs-ab-na-svg --g`), on screen and in print (`checksheet.css?v=20261208a`).
- **2026-12-08:** Added GitHub Actions auto-deploy for Firebase Hosting (`.github/workflows/firebase-hosting-merge.yml`): every push to `main` deploys `pt-job-request` live, so work pushed from Claude Code (cloud) or any machine reaches Firebase without a local `firebase deploy`. Auth is keyless Workload Identity Federation (pool `github`, provider `ptdrequest`, only `Jittrakan-K/ptdrequest` branch `main`), set up once via `docs/setup-github-deploy.sh` in Cloud Shell. Firestore rules still deploy manually.
- **2026-12-07:** Fixed TPM Check Sheet window/text alignment and added automatic cross-monitor Fit-Width scaling (`machine-dashboard/css/checksheet.css`, `js/checksheet.js`, `js/app.js`, `index.html?v=20261207j`): centered `main#main` (`max-width: 1540px; zoom: 1 !important`), tightened topbar/filter/legend density and signature inner margins (`data-fit="86"`), wrapped `.cs-paper` in `.cs-paper-shell` with `fitCheckSheet()` + `ResizeObserver` so laptop screens (`1280px` / high DPI) scale the 1420px form cleanly with zero horizontal clipping while preserving full A4 Landscape print layout, and added `watchDpr()` in `app.js` to re-fit automatically when dragging the browser window across monitors with different DPI scaling.
- **2026-12-07:** Normalized period spacing in `machine-dashboard/js/checksheets-data.js` (`24เดือน` → `24 เดือน` and `12เดือน` → `12 เดือน`) for consistent formatting across all 35 Check Sheets.
- **2026-12-07:** Styled the diagonal `N/A` label (`.cs-ab-na-txt`) in the TPM Check Sheet Abnormal table using the same bold handwritten signature script font (`Kaushan Script`) as the technician signatures (`machine-dashboard/css/checksheet.css`, `index.html`).
- **2026-12-07:** Added diagonal `N/A` strike-through toggle (`#csToggleNA` / `csRec.abNA`) for trailing empty rows in the TPM Check Sheet Abnormal detail table (`machine-dashboard/js/checksheet.js`, `css/checksheet.css`, `index.html`) — draws a crisp bottom-left to top-right diagonal line with centered `N/A` cutout across empty rows, dynamically adjusts when rows are typed or added, persists in Firestore, and prints cleanly on A4 Landscape.
- **2026-12-07:** Enlarged Check Sheet digital signatures (`viewBox="0 0 100 58"`, bidirectional auto-fit filling ~94% of cell width/height) and switched the date line (`DD-MMM-YY`) to the exact same bold handwritten script font as the name (`machine-dashboard/js/checksheet.js`, `css/checksheet.css`, `index.html`).
- **2026-12-07:** Switched default Check Sheet digital signature font to condensed Bold Brush (`Kaushan Script` matching *Voravit C.* / *Nawapon M.* style, auto-upgrading pre-v2 auto-default signatures) and tightened bold date typography (`07-Dec-26`) by sizing naturally via `font-size` without stretched `lengthAdjust="spacing"` gaps (`machine-dashboard/js/checksheet.js`, `css/checksheet.css`, `index.html`).
- **2026-12-07:** Made Check Sheet digital signature names and dates bold (`#111111` bold ink + subtle stroke reinforcement on thin scripts) and auto-matched the date width to the exact rendered width of the signature name in `fitSigTexts()` (`machine-dashboard/js/checksheet.js`, `css/checksheet.css`, `index.html`).
- **2026-12-07:** Upgraded TPM Check Sheet digital signatures (`machine-dashboard/js/checksheet.js`, `css/checksheet.css`, `index.html`) to match Orbray BPM black-ink script signatures — added 5 signature font presets (`Parisienne` Fine Cursive, `Kaushan Script` Bold Brush, `Satisfy` Flowing Script, `Dancing Script` Classic Script, `Courgette` Executive Italic) with automatic per-person mapping (`Jittrakan K.`, `Sarawut I.`, `Voravit C.`, `Nawapon M.`, `Naruebodee`, `sutthinan k.`, `Sutthipong M.`, `Nanthapong S.`), natural zero-distortion auto-fit SVG typography + crisp `Calibri` date line (`DD-MMM-YY`), and an interactive style picker + custom signature text + optional black-ink drawing pad in "ลายเซ็นของฉัน" persisted to `store/md__cs_sig__{code}`.
- **2026-12-07:** Redesigned Machine email notification card (`closeEmailHtml` and `eventEmailHtml` in `machine-dashboard/js/app.js`) into the clean corporate Orbray (Thailand) Power Automate/Outlook template — centered Orbray logo + `(Thailand) Co., Ltd.` header, centered bold document title (`ID Machine Repair MACHINE DEPT : Completed`), blue `Machine Maintenance | Production Technology` subtitle, `Requested by` + `Date Created`, bold-italic key-value metadata/repair sections separated by crisp thin dividers, and bottom sign-off/timestamp log (`Requester`, `Accepted (M1)`, `Started Repair (M2)`, `Completed (M5)` with wait/repair durations). Cleaned up stray `</script>` tags in `machine-dashboard/index.html` and polished `.eprev` preview modal in `machine-dashboard/css/dash.css`.
