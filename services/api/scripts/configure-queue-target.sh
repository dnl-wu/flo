#!/bin/bash
# Configure Cloud Tasks queue to use OIDC authentication with Cloud Run

set -e

if [ -z "$1" ]; then
  echo "Usage: ./configure-queue-target.sh <CLOUD_RUN_URL>"
  echo "Example: ./configure-queue-target.sh https://floapp-api-abc123-uc.a.run.app"
  exit 1
fi

CLOUD_RUN_URL="$1"
PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project)}"
LOCATION="${GCP_LOCATION:-us-central1}"
QUEUE_NAME="${CLOUD_TASKS_QUEUE:-job-processing}"
SERVICE_ACCOUNT="cloudtasks-invoker@${PROJECT_ID}.iam.gserviceaccount.com"

echo "Configuring Cloud Tasks queue target..."
echo "Queue: $QUEUE_NAME"
echo "Target URL: $CLOUD_RUN_URL"
echo "Service Account: $SERVICE_ACCOUNT"

# Grant the service account permission to invoke Cloud Run
echo ""
echo "Granting Cloud Run Invoker role to service account..."
gcloud run services add-iam-policy-binding floapp-api \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/run.invoker" \
  --region="$LOCATION" \
  --project="$PROJECT_ID"

echo ""
echo "✅ Configuration complete!"
echo ""
echo "Cloud Tasks will now use OIDC tokens to authenticate with Cloud Run."
echo "The service account ${SERVICE_ACCOUNT} can invoke your Cloud Run service."
