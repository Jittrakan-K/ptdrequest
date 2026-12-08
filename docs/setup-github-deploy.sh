#!/bin/bash
# One-time setup (run in Google Cloud Shell, project pt-job-request): lets GitHub Actions in
# Jittrakan-K/ptdrequest (branch main only) deploy Firebase Hosting + Firestore rules via Workload Identity Federation.
# No key file and no GitHub secret are created. Safe to re-run.
set -e
P=pt-job-request; R=Jittrakan-K/ptdrequest; SA=github-deploy@$P.iam.gserviceaccount.com
gcloud config set project $P
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com firebasehosting.googleapis.com
gcloud iam service-accounts describe $SA >/dev/null 2>&1 || gcloud iam service-accounts create github-deploy --display-name='GitHub Actions deploy (ptdrequest)'
for r in roles/firebasehosting.admin roles/firebaserules.admin roles/firebase.viewer roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=$r --condition=None --quiet >/dev/null
done
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create github --location=global --display-name=GitHub
gcloud iam workload-identity-pools providers describe ptdrequest --location=global --workload-identity-pool=github >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc ptdrequest --location=global --workload-identity-pool=github \
    --display-name=ptdrequest --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref \
    --attribute-condition="assertion.repository=='$R' && assertion.ref=='refs/heads/main'"
PN=$(gcloud projects describe $P --format='value(projectNumber)')
gcloud iam service-accounts add-iam-policy-binding $SA --role=roles/iam.workloadIdentityUser \
  --member=principalSet://iam.googleapis.com/projects/$PN/locations/global/workloadIdentityPools/github/attribute.repository/$R --quiet >/dev/null
echo "SETUP_DONE provider=projects/$PN/locations/global/workloadIdentityPools/github/providers/ptdrequest sa=$SA"
# compare the Firestore rules live now with the repo copy, so the first automatic rules deploy overwrites nothing newer
T=$(gcloud auth print-access-token)
RS=$(curl -s -H "Authorization: Bearer $T" https://firebaserules.googleapis.com/v1/projects/$P/releases/cloud.firestore | python3 -c 'import sys,json;print(json.load(sys.stdin)["rulesetName"])')
curl -s -H "Authorization: Bearer $T" https://firebaserules.googleapis.com/v1/$RS | python3 -c 'import sys,json;print(json.load(sys.stdin)["source"]["files"][0]["content"],end="")' > /tmp/live.rules
curl -s https://raw.githubusercontent.com/$R/main/firestore.rules > /tmp/repo.rules
if diff -q -w /tmp/live.rules /tmp/repo.rules >/dev/null; then echo RULES_SAME; else echo RULES_DIFFER; diff -w /tmp/repo.rules /tmp/live.rules | head -40; fi
echo BILLING=$(gcloud billing projects describe $P --format='value(billingEnabled)' 2>/dev/null)
