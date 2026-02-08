# Floapp Backend API

Node.js TypeScript Cloud Run service for Floapp job processing.

## Architecture

- **Framework**: Hono (lightweight, TypeScript-first)
- **Database**: Firestore via firebase-admin
- **Queue**: Cloud Tasks for async job processing
- **Security**: Client ID hashing with SERVER_SALT

## API Endpoints

### `GET /healthz`
Health check endpoint.

**Response:**
```json
{ "status": "ok" }
```

### `POST /ask`
Create a new job for site analysis.

**Headers:**
- `X-Client-Id` (required) - Client identifier for ownership

**Body:**
```json
{
  "prompt": "Find camping sites near water",
  "polygonGeoJSON": {
    "type": "Polygon",
    "coordinates": [[[lng, lat], [lng, lat], ...]]
  },
  "preferences": {
    "prioritize": "balanced" | "access" | "water"
  }
}
```

**Response:** `201 Created`
```json
{
  "jobId": "abc123xyz"
}
```

### `GET /job/:jobId`
Get job status and results.

**Headers:**
- `X-Client-Id` (required) - Must match job creator

**Response:**
```json
{
  "jobId": "abc123xyz",
  "status": "queued" | "processing" | "completed" | "failed",
  "progress": {
    "pass": 2,
    "message": "Analyzing candidates..."
  },
  "createdAt": "2026-02-08T03:00:00.000Z",
  "sites": [
    {
      "lat": 37.7749,
      "lng": -122.4194,
      "score": 0.92,
      "confidence": "high",
      "why": "Near water with good access",
      "features": {
        "waterDistance": 50,
        "accessRating": 4.5
      },
      "pass": 2,
      "updatedAt": "2026-02-08T03:05:00.000Z"
    }
  ]
}
```

### `POST /tasks/processJob` (Internal)
Cloud Tasks endpoint for job processing. Not meant for direct client access.

**Authentication:**
- OIDC token (preferred): Cloud Tasks automatically adds `Authorization: Bearer <token>`
- Shared secret (dev fallback): `X-CloudTasks-Secret` header

**Body:**
```json
{
  "jobId": "abc123xyz"
}
```

**Pipeline:**
1. Verify job exists and not already completed (idempotent)
2. Set status=`processing`, pass=1
3. Run Pass 1: Initial site discovery
4. Write sites to `jobs/{jobId}/sites` subcollection
5. Set pass=2
6. Run Pass 2: Site refinement and scoring
7. Upsert sites (delete old, write new)
8. Set status=`completed`

## Firestore Schema

### `jobs/{jobId}`
```typescript
{
  status: "queued" | "processing" | "completed" | "failed",
  prompt: string,
  polygonGeoJSON: GeoJSONPolygon,
  preferences: { prioritize?: "balanced" | "access" | "water" },
  createdAt: Timestamp,
  regionHash: string,      // sha256 hash of polygon coords (16 chars)
  clientIdHash: string,    // sha256(clientId + SERVER_SALT)
  progress: {
    pass: number,
    message: string
  },
  expiresAt: Timestamp,   // 24 hours after creation
  error?: string
}
```

### `jobs/{jobId}/sites/{siteId}`
```typescript
{
  lat: number,
  lng: number,
  score: number,           // 0-1
  confidence: "low" | "medium" | "high",
  why: string,
  features: {
    waterDistance?: number,
    accessRating?: number,
    // ... other features
  },
  pass: number,
  updatedAt: Timestamp
}
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `PORT` - Server port (default: 8080)
- `NODE_ENV` - Environment (development/production)
- `GCP_PROJECT_ID` - Google Cloud project ID
- `GCP_LOCATION` - Cloud Run region (default: us-central1)
- `CLOUD_TASKS_QUEUE` - Cloud Tasks queue name (default: job-processing)
- `SERVER_SALT` - Random salt for client ID hashing (required)
- `GOOGLE_APPLICATION_CREDENTIALS` - Path to service account JSON (local dev only)
- `LOG_LEVEL` - Logging level (default: info)

## Local Development

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env and set SERVER_SALT and other vars

# Start dev server (with hot reload)
npm run dev

# Build
npm run build

# Run production build
npm start
```

## Deployment

### Prerequisites

1. Set required environment variables:
```bash
export GCP_PROJECT_ID=your-project-id
export GCP_LOCATION=us-central1  # optional, defaults to us-central1
export SERVER_SALT=$(openssl rand -hex 32)  # Generate random salt
```

### Step 1: Setup Cloud Tasks

Create the Cloud Tasks queue for job processing:

```bash
cd scripts
./setup-cloud-tasks.sh
```

This creates:
- Service account: `cloudtasks-invoker@PROJECT_ID.iam.gserviceaccount.com`
- Cloud Tasks queue: `job-processing` (configurable via `CLOUD_TASKS_QUEUE`)

### Step 2: Deploy to Cloud Run

Deploy the API service:

```bash
./deploy.sh
```

This will:
1. Build Docker image
2. Push to Google Container Registry
3. Deploy to Cloud Run
4. Output the service URL

### Step 3: Configure Queue Target

Configure Cloud Tasks to invoke your Cloud Run service with OIDC authentication:

```bash
./configure-queue-target.sh https://your-service-url.run.app
```

This grants the `cloudtasks-invoker` service account permission to invoke your Cloud Run service.

### Manual Deployment (Alternative)

```bash
# Build Docker image
docker build -t gcr.io/PROJECT_ID/floapp-api .

# Push to Container Registry
docker push gcr.io/PROJECT_ID/floapp-api

# Deploy to Cloud Run
gcloud run deploy floapp-api \
  --image gcr.io/PROJECT_ID/floapp-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,GCP_PROJECT_ID=PROJECT_ID,SERVER_SALT=your-salt \
  --memory 1Gi \
  --cpu 1 \
  --timeout 300 \
  --max-instances 10
```

## Security

### Client Ownership
- Clients provide `X-Client-Id` header (e.g., device UUID)
- Server hashes with `SERVER_SALT` before storing
- Only hashed value stored in Firestore
- Job ownership verified on retrieval

### Firestore Rules
All client access is denied. See `firestore.rules`:
```
match /{document=**} {
  allow read, write: if false;
}
```

All database operations go through backend API with firebase-admin.

## Testing

```bash
# Create a job
curl -X POST http://localhost:8080/ask \
  -H "Content-Type: application/json" \
  -H "X-Client-Id: test-client-123" \
  -d '{
    "prompt": "Find camping sites",
    "polygonGeoJSON": {
      "type": "Polygon",
      "coordinates": [[[-122.5, 37.7], [-122.4, 37.7], [-122.4, 37.8], [-122.5, 37.8], [-122.5, 37.7]]]
    }
  }'

# Check job status
curl http://localhost:8080/job/JOB_ID \
  -H "X-Client-Id: test-client-123"
```
