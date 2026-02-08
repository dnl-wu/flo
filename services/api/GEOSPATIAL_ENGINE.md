# Geospatial Engine Documentation

## Overview

The geospatial engine discovers and scores candidate sites within a polygon using real-world geographic data. It prioritizes **Google Maps Platform APIs** for feature extraction with deterministic mock fallbacks.

## Architecture

```
Polygon + Preferences
    ↓
Point Sampling (deterministic, seeded RNG)
    ↓
Feature Extraction (Google APIs preferred, mock fallback)
    ├── Slope (Elevation API)
    ├── Water Distance (Places API)
    ├── Road Distance (Roads API)
    └── Settlement Distance (Places API)
    ↓
Hard Filtering (max slope constraint)
    ↓
Scoring (weighted sum of normalized features)
    ↓
Spacing Enforcement (greedy selection, min spacing)
    ↓
Top K Sites
```

## Two-Pass Execution

### Pass 1: Broad Discovery
- **Sample Size**: 500 candidates (base)
- **Purpose**: Initial discovery with coarse sampling
- **Output**: 5 candidate sites

### Pass 2: Refined Analysis
- **Sample Size**: 5000 candidates (base)
- **Purpose**: Fine-grained search with denser sampling
- **Output**: 5 refined sites (may overlap with Pass 1)

**Area Capping**: Sample size automatically capped to `area_km² × 100` to prevent cost explosion on large polygons.

## Feature Extraction

### 1. Slope (slope_deg)

**Primary: Google Elevation API**
- Fetches elevation at 5 points (center + N/S/E/W cross pattern)
- Calculates maximum gradient over ~50m horizontal distance
- Converts to degrees: `atan(gradient) × 180/π`
- **Batch Size**: 512 points per request (API limit)
- **Budget**: 1000 requests per pass

**Fallback: Mock**
- Generates 0-30° using deterministic RNG with bias toward low slopes

### 2. Water Distance (dist_water_m)

**Primary: Google Places API (Nearby Search)**
- Keywords: `"water river lake reservoir stream"`
- Search Radius: 20km
- Returns haversine distance to nearest water feature
- **Budget**: 500 requests per pass

**Fallback: Mock**
- Generates 50m-20km using log-normal distribution

### 3. Road Distance (dist_road_m)

**Primary: Google Roads API (Nearest Roads)**
- Snaps point to nearest road
- Returns haversine distance to snapped location
- If no road found: returns 10km as "missing" indicator
- **Budget**: 500 requests per pass

**Fallback: Mock**
- Generates 10m-10km using log-normal distribution

### 4. Settlement Distance (dist_settlement_m)

**Primary: Google Places API (Nearby Search)**
- Keywords: `"city town village locality neighborhood"`
- Search Radius: 20km
- Returns haversine distance to nearest populated place
- **Budget**: 500 requests per pass

**Fallback: Mock**
- Generates 100m-30km using log-normal distribution

## Scoring Algorithm

### 1. Hard Constraints
- **Max Slope**: Discard sites with `slope_deg > max_slope_deg` (default: 25°)

### 2. Feature Normalization

Each feature is normalized to 0-1 "goodness" score:

```
goodness_slope = 1 - min(slope_deg / 45°, 1)
goodness_water = 1 - min(dist_water_m / 20km, 1)
goodness_roads = 1 - min(dist_road_m / 20km, 1)
goodness_settlement = min(dist_settlement_m / 20km, 1)  # farther is better for camping
```

Missing features default to 0.5 (neutral).

### 3. Weighted Sum

```
score = w_slope × g_slope +
        w_water × g_water +
        w_roads × g_roads +
        w_settlement × g_settlement
```

**Weight Profiles:**
- **Balanced**: `{ slope: 0.25, water: 0.25, roads: 0.25, settlement: 0.25 }`
- **Access**: `{ slope: 0.3, water: 0.2, roads: 0.4, settlement: 0.1 }`
- **Water**: `{ slope: 0.2, water: 0.5, roads: 0.2, settlement: 0.1 }`

### 4. Spacing Enforcement

- Sort candidates by score (descending)
- Greedily select sites maintaining `min_spacing_m` (default: 500m)
- Return top `num_sites` (default: 5)

## Confidence Calculation

**High Confidence:**
- All 4 layers available
- Slope well below threshold (`< 0.8 × max_slope`)
- No distance features near caps

**Medium Confidence:**
- 1 layer missing OR
- Slope near threshold OR
- 2+ distances near caps

**Low Confidence:**
- 2+ layers missing OR
- 3+ features near caps

## Performance & Cost Controls

### Request Budgets (Per Pass)
- Elevation: 1000 requests
- Places (Water): 500 requests
- Roads: 500 requests
- Places (Settlement): 500 requests

**Total Budget**: ~2500 API requests per pass

### Caching
- In-memory cache keyed by `regionHash:passIndex:layer:coordinates`
- TTL: 24 hours
- Prevents duplicate requests for same polygon/pass combination

### Batching
- Elevation API: Batch up to 512 points per request
- Other APIs: Process sequentially with budget checks

### Timeouts & Retries
- Request timeout: 5 seconds
- Failed requests: Continue with remaining layers, mark as unavailable
- Partial failure: Lower confidence but still return results

## Reproducibility

**Deterministic Sampling:**
- Uses seeded RNG: `seedrandom(regionHash + passIndex)`
- Same polygon + pass always generates same candidates

**Deterministic Features:**
- Real API: Results cached by coordinates
- Mock: Seeded RNG ensures reproducibility

**Consistent Scoring:**
- Pure functions with no randomness
- Same features → same score

## Google Maps API Key Setup

1. Create project in [Google Cloud Console](https://console.cloud.google.com/)
2. Enable APIs:
   - Elevation API
   - Places API
   - Roads API
3. Create API key in **Credentials**
4. Set environment variable: `GOOGLE_MAPS_API_KEY=your-key`

**API Pricing (as of 2026):**
- Elevation: $5 per 1000 requests
- Places Nearby: $32 per 1000 requests
- Roads Nearest: $10 per 1000 requests

**Estimated Cost Per Job:**
- Pass 1: ~$25 (if full budget used)
- Pass 2: ~$25 (if full budget used)
- With caching: Cost drops significantly for repeated regions

## Mock Mode

If `GOOGLE_MAPS_API_KEY` is not set, engine automatically falls back to mock extractors:

✅ **Advantages:**
- Zero cost
- No API setup required
- Fully deterministic
- Fast execution

❌ **Limitations:**
- Not based on real geography
- All features synthetic
- Lower confidence in results

**Use Cases:**
- Development and testing
- Demo environments
- CI/CD pipelines

## Output Format

```typescript
{
  id: "site-1",
  lat: 37.7749,
  lng: -122.4194,
  score: 0.85,
  confidence: "high",
  features: {
    slope_deg: 8.5,
    dist_water_m: 250,
    dist_road_m: 1200,
    dist_settlement_m: 5000
  },
  layerAvailability: {
    slope: true,
    water: true,
    roads: true,
    settlement: true
  }
}
```

## Future Enhancements

- [ ] Earth Engine integration for advanced terrain analysis
- [ ] Batch geocoding for better Places API efficiency
- [ ] Persistent cache (Redis/Firestore) for cross-instance sharing
- [ ] Dynamic budget allocation based on polygon complexity
- [ ] ML-based site ranking (train on user preferences)
- [ ] Terrain roughness, vegetation cover, flood risk layers
