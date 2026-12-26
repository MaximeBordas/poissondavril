#!/bin/bash
# À lancer une seule fois dans Google Cloud Shell : autorise ce dépôt GitHub (branche main) à publier le site, et rien d'autre.
set -e
P=poissonavril; N=694748301858; DEPOT=1512394157
C="publication-site@$P.iam.gserviceaccount.com"
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com --project $P
gcloud iam service-accounts describe $C --project $P >/dev/null 2>&1 || { gcloud iam service-accounts create publication-site --display-name "Publication du site" --project $P; sleep 10; }
gcloud projects add-iam-policy-binding $P --member "serviceAccount:$C" --role roles/firebasehosting.admin --condition None --quiet >/dev/null
gcloud iam workload-identity-pools describe github --location global --project $P >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location global --display-name GitHub --project $P
gcloud iam workload-identity-pools providers describe poissondavril --workload-identity-pool github --location global --project $P >/dev/null 2>&1 || \
gcloud iam workload-identity-pools providers create-oidc poissondavril --workload-identity-pool github --location global --project $P \
  --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping "google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition "assertion.repository_id == '$DEPOT' && assertion.ref == 'refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding $C --project $P --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$DEPOT" --quiet >/dev/null
echo "GITHUB RELIE"
