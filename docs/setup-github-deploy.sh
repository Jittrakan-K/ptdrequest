#!/bin/bash
# One-time setup (run in Google Cloud Shell, project pt-job-request): lets GitHub Actions in
# Jittrakan-K/ptdrequest (branch main only) deploy Firebase Hosting via Workload Identity Federation.
# No key file and no GitHub secret are created. Safe to re-run.
set -e
P=pt-job-request; R=Jittrakan-K/ptdrequest; SA=github-deploy@$P.iam.gserviceaccount.com
gcloud config set project $P
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com firebasehosting.googleapis.com
gcloud iam service-accounts describe $SA >/dev/null 2>&1 || gcloud iam service-accounts create github-deploy --display-name='GitHub Actions deploy (ptdrequest)'
for r in roles/firebasehosting.admin roles/firebase.viewer roles/serviceusage.serviceUsageConsumer; do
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
