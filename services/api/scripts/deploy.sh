#!/bin/bash
# Deploy the backend API to Cloud Run

set -e

PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project)}"
LOCATION="${GCP_LOCATION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-floapp-api}"
IMAGE_NAME="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

if [ -z "$SERVER_SALT" ]; then
  echo "❌ Error: SERVER_SALT environment variable must be set"
  echo "Example: export SERVER_SALT=$(openssl rand -hex 32)"
  exit 1
fi

echo "Deploying ${SERVICE_NAME} to Cloud Run..."
echo "Project: $PROJECT_ID"
echo "Region: $LOCATION"
echo "Image: $IMAGE_NAME"

# Build and push Docker image
echo ""
echo "Building Docker image..."
docker build -t "$IMAGE_NAME" .

echo ""
echo "Pushing image to Container Registry..."
docker push "$IMAGE_NAME"

# Deploy to Cloud Run
echo ""
echo "Deploying to Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --image="$IMAGE_NAME" \
  --platform=managed \
  --region="$LOCATION" \
  --project="$PROJECT_ID" \
  --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,GCP_PROJECT_ID=${PROJECT_ID},GCP_LOCATION=${LOCATION},SERVER_SALT=${SERVER_SALT}" \
  --memory=1Gi \
  --cpu=1 \
  --timeout=300 \
  --concurrency=80 \
  --min-instances=0 \
  --max-instances=10

# Get the deployed URL
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
  --region="$LOCATION" \
  --project="$PROJECT_ID" \
  --format="value(status.url)")

echo ""
echo "✅ Deployment complete!"
echo ""
echo "Service URL: $SERVICE_URL"
echo ""
echo "Next steps:"
echo "1. Test health check: curl ${SERVICE_URL}/healthz"
echo "2. Configure Cloud Tasks queue: ./scripts/configure-queue-target.sh ${SERVICE_URL}"
