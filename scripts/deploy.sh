#!/bin/bash
# Puts the website online on Google Cloud Run. This can cost money: check the limits below first.
#   PROJECT=your-google-project CLOSES_AT=2027-06-30T22:00:00Z scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT=${PROJECT:?Set PROJECT to the ID of your Google Cloud project}
CLOSES_AT=${CLOSES_AT:?Set CLOSES_AT to the moment the website closes, such as 2027-06-30T22:00:00Z}
REGION=${REGION:-northamerica-northeast1}
SERVICE=${SERVICE:-seven-circuits}
ACCOUNT=$SERVICE-web@$PROJECT.iam.gserviceaccount.com
REPO=$REGION-docker.pkg.dev/$PROJECT/$SERVICE
export CLOUDSDK_CORE_DISABLE_PROMPTS=1

gcloud projects describe "$PROJECT" --format='value(projectId)' >/dev/null || { echo "No access to $PROJECT. Sign in with: gcloud auth login"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo 'Commit the changes first, so the version online can be found again.'; exit 1; }
VERSION=$(git rev-parse --short HEAD)

gcloud services enable run.googleapis.com artifactregistry.googleapis.com iam.googleapis.com --project "$PROJECT"
gcloud artifacts repositories describe "$SERVICE" --project "$PROJECT" --location "$REGION" >/dev/null 2>&1 ||
  gcloud artifacts repositories create "$SERVICE" --project "$PROJECT" --location "$REGION" --repository-format docker --description 'Seven Circuits'
# The server's own identity. It gets no roles, so it can do nothing in the project.
gcloud iam service-accounts describe "$ACCOUNT" --project "$PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "$SERVICE-web" --project "$PROJECT" --display-name 'Seven Circuits (no roles)'
for _ in 1 2 3 4 5 6; do gcloud iam service-accounts describe "$ACCOUNT" --project "$PROJECT" >/dev/null 2>&1 && break; sleep 5; done   # a new one takes a moment

# Docker asks gcloud for access each time, through a settings folder that is thrown away. No token is written down.
DOCKER_HOST=$(docker context inspect --format '{{.Endpoints.docker.Host}}'); export DOCKER_HOST
DOCKER_CONFIG=$(mktemp -d); export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
echo "{\"credHelpers\":{\"$REGION-docker.pkg.dev\":\"gcloud\"},\"cliPluginsExtraDirs\":[\"$HOME/.docker/cli-plugins\"]}" > "$DOCKER_CONFIG/config.json"
docker build --platform linux/amd64 --provenance=false -t "$REPO/web:$VERSION" .
docker push "$REPO/web:$VERSION"

gcloud run deploy "$SERVICE" --image "$REPO/web:$VERSION" --project "$PROJECT" --region "$REGION" --service-account "$ACCOUNT" \
  --allow-unauthenticated --execution-environment gen1 --cpu 1 --memory 256Mi --cpu-throttling \
  --min 0 --max 2 --max-instances 2 --concurrency 80 --timeout 15 \
  --set-env-vars "CLOSES_AT=$CLOSES_AT"

URL=$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format='value(status.url)')
STATUS=$(curl -s -o /dev/null -w '%{http_code}' --retry 5 --retry-all-errors "$URL/")
if [ "$STATUS" != 200 ]; then
  echo "$URL answered $STATUS. If it is 403, your organisation may not allow public links."
  exit 1
fi
echo "Version $VERSION is online until $CLOSES_AT: $URL"
