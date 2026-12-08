---
trigger: always_on
description: Automatically commit, push to GitHub (Jittrakan-K/ptdrequest), and deploy to Firebase (pt-job-request) after making changes to this project.
---

# Auto-Sync & Deploy Workflow (GitHub + Firebase)

This project (`Jittrakan-K/ptdrequest`) is worked on across multiple machines and hosted on both GitHub Pages and Firebase Hosting (`pt-job-request`).

## Before Editing
- Before making code changes in a new session, check `git status` and run `git pull --rebase origin main` (if the working tree is clean) so you start from the latest commits pushed from other machines.

## After Completing Changes (Automatic)
Whenever you finish modifying project files (unless the user explicitly asks NOT to push or deploy yet), automatically perform the following steps without asking for confirmation:

1. **Review changes**: Check `git status` and `git diff --stat` to ensure no unintended temporary files, `.firebase/`, `*.zip`, or secrets are included.
2. **Commit & Push to GitHub (`origin main`) FIRST**:
   - Remote: `https://github.com/Jittrakan-K/ptdrequest.git`
   - Stage only intended project files and run `git commit -m "<clear concise summary of changes>"`
   - Run `git push origin main` (use `-c http.sslBackend=openssl` on Windows if `schannel` fails). If another machine/agent (e.g. Claude Code) pushed in the meantime, run `git pull --rebase origin main`, re-verify, then push before deploying.
3. **Deploy to Firebase (`pt-job-request`) AFTER pushing**:
   - Hosting and `firestore.rules` auto-deploy via GitHub Actions (`.github/workflows/firebase-hosting-merge.yml`) on every push to `main`; check `https://github.com/Jittrakan-K/ptdrequest/actions`. Run the manual deploy below only if that run fails. Never edit rules in the Firebase console: the repo `firestore.rules` is the source of truth.
   - Never deploy to Firebase from an outdated branch behind `origin/main`.
   - On Windows PowerShell, call `firebase.cmd` explicitly (not bare `firebase`, which resolves to `firebase.ps1` and may be blocked by PowerShell ExecutionPolicy): e.g. `& "$env:LocalAppData\Programs\node\firebase.cmd" deploy --only hosting`.
   - If `firestore.rules` was modified, run `firebase.cmd deploy` (deploys both Firestore rules and Hosting).
   - Otherwise, if any hosted web files changed (e.g., `index.html`, `machine-dashboard/`, `pt-workspace/`, `shared/`, `firebase.json`), run `firebase.cmd deploy --only hosting`.
   - Note: Changes only inside `CLAUDE.md`, `.agents/`, `docs/`, or `README.md` are ignored by `firebase.json`, so Hosting deploy can be skipped unless requested.
4. **Report completion**: Include the Git commit hash, GitHub repository link (`https://github.com/Jittrakan-K/ptdrequest`), and live Firebase Hosting URL (`https://pt-job-request.web.app`).

## Windows Tool Path Notes
- If `git` is not yet in the current shell `PATH`, fall back to `"$env:LocalAppData\Programs\Git\cmd\git.exe"`.
- Always invoke Firebase CLI via `firebase.cmd` (or `"$env:LocalAppData\Programs\node\firebase.cmd"`) to avoid PowerShell script execution policy errors on `firebase.ps1`.
