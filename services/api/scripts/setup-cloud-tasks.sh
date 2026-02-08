#!/bin/bash
# Setup Cloud Tasks queue for job processing

set -e

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project)}"
LOCATION="${GCP_LOCATION:-us-central1}"
QUEUE_NAME="${CLOUD_TASKS_QUEUE:-job-processing}"
SERVICE_ACCOUNT="${CLOUD_TASKS_SA:-cloudtasks-invoker@${PROJECT_ID}.iam.gserviceaccount.com}"

echo "Setting up Cloud Tasks for project: $PROJECT_ID"
echo "Location: $LOCATION"
echo "Queue: $QUEUE_NAME"

# Create service account for Cloud Tasks (if it doesn't exist)
echo "Creating service account..."
gcloud iam service-accounts create cloudtasks-invoker \
  --display-name="Cloud Tasks Invoker" \
  --project="$PROJECT_ID" \
  2>/dev/null || echo "Service account already exists"

# Create the Cloud Tasks queue
echo "Creating Cloud Tasks queue..."
gcloud tasks queues create "$QUEUE_NAME" \
  --location="$LOCATION" \
  --project="$PROJECT_ID" \
  2>/dev/null || echo "Queue already exists"

# Configure queue settings (optional)
gcloud tasks queues update "$QUEUE_NAME" \
  --location="$LOCATION" \
  --project="$PROJECT_ID" \
  --max-dispatches-per-second=10 \
  --max-concurrent-dispatches=100 \
  --max-attempts=3 \
  --min-backoff=60s \
  --max-backoff=3600s

echo ""
echo "✅ Cloud Tasks queue setup complete!"
echo ""
echo "Next steps:"
echo "1. Deploy your Cloud Run service"
echo "2. Run ./scripts/configure-queue-target.sh with your Cloud Run URL"
