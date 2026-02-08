# AI Explainer Service

## Overview

The explainer service uses **Gemini 1.5 Flash** to generate human-readable explanations for why each camping site was selected, based solely on the provided geographic features and scoring weights.

## Architecture

```
Sites + Features + Weights
    ↓
Build Explainer Prompt (strict instructions)
    ↓
Gemini 1.5 Flash API
    ↓
Parse JSON Response
    ↓
Extract per-site explanations
    ↓
Fallback to template if Gemini fails
    ↓
Store "why" in Firestore
```

## Prompt Design

### Input Data

For each site:
- Site ID
- Final score
- Slope (degrees)
- Water distance (km)
- Road distance (km)
- Settlement distance (km)

Plus constraints and weights:
- Max slope constraint
- Scoring weights (slope, water, roads, settlement)

### Instructions to Gemini

**Critical Rules:**
1. ✅ **ONLY use provided numbers** - no additional facts or locations
2. ✅ **Keep explanations brief** - 1-2 sentences per site
3. ✅ **Mention specific measurements** - e.g., "8° slope", "1.2km to water"
4. ✅ **Focus on highest-weighted features** - explain what drove the score
5. ✅ **Natural language** - conversational, not robotic

**Prohibited:**
- ❌ Adding new facts not in the data
- ❌ Inventing location names or landmarks
- ❌ Speculating about unmeasured features
- ❌ Long-winded explanations

### Example Prompt

```
CONSTRAINTS:
- Max slope: 25°

SCORING WEIGHTS:
- Slope: 0.25
- Water proximity: 0.25
- Road access: 0.25
- Settlement distance: 0.25

SITES DATA:
Site site-1:
- Score: 0.850
- Slope: 8.5°
- Water Distance: 0.25 km
- Road Distance: 1.20 km
- Settlement Distance: 5.00 km

INSTRUCTIONS:
For each site, write a brief 1-2 sentence explanation...
Return JSON format: {"explanations": {"site-1": "...", ...}}
```

## Output Format

Gemini returns JSON:

```json
{
  "explanations": {
    "site-1": "Excellent balance with gentle 8.5° slope, very close to water at 0.25km, and good isolation 5km from settlements.",
    "site-2": "Strong candidate featuring moderate terrain and 1.8km water access, though closer road proximity at 0.4km provides convenient access.",
    ...
  }
}
```

## Template Fallback

If Gemini API is unavailable or fails, the service generates template explanations:

### Template Logic

**Slope:**
- < 5°: "nearly flat terrain"
- 5-15°: "gentle slope"
- 15-25°: "moderate slope"
- > 25°: "steep terrain"

**Water:**
- < 0.5km: "very close to water"
- 0.5-2km: "near water"
- 2-5km: "moderate water access"
- > 5km: "distant from water"

**Roads:**
- < 0.5km: "excellent road access"
- 0.5-2km: "good road access"
- 2-5km: "moderate road access"
- > 5km: "limited road access"

**Settlement:**
- > 10km: "remote and isolated"
- 5-10km: "well-isolated"
- 2-5km: "moderate isolation"
- < 2km: "near populated areas"

### Example Template Output

```
"Gentle slope with very close to water, good road access, and well-isolated."
```

## Integration Flow

### Pass 1 Pipeline

```typescript
// 1. Run geospatial engine
const results = await runGeospatialEngine(...);

// 2. Run explainer
const explanations = await runExplainer(results, plannerOutput);

// 3. Attach explanations to sites
const sites = results.map(result => ({
  ...result,
  why: explanations.get(result.id) ?? fallback,
}));

// 4. Write to Firestore
// Each site doc includes the "why" field
```

### Pass 2 Pipeline

Same process, but with refined sites from higher-density sampling.

## Configuration

### Environment Variable

```bash
GEMINI_API_KEY=your-gemini-api-key
```

**Optional**: If not set, service automatically uses template fallback.

### API Key Setup

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create API key
3. Set `GEMINI_API_KEY` environment variable

## Cost & Performance

### Gemini 1.5 Flash Pricing

- **Free Tier**: 15 requests/minute, 1500 requests/day
- **Paid Tier**: $0.075 per 1M input tokens, $0.30 per 1M output tokens

### Per-Job Cost

**Input Tokens**: ~300 tokens (5 sites × ~60 tokens each)
**Output Tokens**: ~100 tokens (5 explanations × ~20 tokens each)

**Cost per job**: ~$0.00003 (essentially free)

### Performance

- **Latency**: ~1-2 seconds per request
- **Throughput**: Limited by API rate limits (15 RPM free tier)

## Error Handling

### Gemini API Failures

1. **Network errors**: Catch and fallback to template
2. **Rate limits**: Catch and fallback to template
3. **Invalid JSON**: Parse error → fallback to template
4. **Missing explanations**: Use template for missing sites

### Logging

```
[Explainer] GEMINI_API_KEY not configured, using template explanations
[Explainer] Calling Gemini API...
[Explainer] Generated 5 explanations via Gemini
[Explainer] Gemini API failed, using template fallback: Error...
```

## Quality Assurance

### Gemini Advantages

✅ Natural, conversational language
✅ Contextual emphasis on important features
✅ Variety in phrasing (not repetitive)
✅ Understands trade-offs (e.g., "though closer road...")

### Template Advantages

✅ Zero cost
✅ Instant response
✅ No API dependency
✅ Deterministic output
✅ Always available

### Comparison Example

**Gemini:**
> "Excellent balance with gentle 8.5° slope, very close to water at 0.25km, and good isolation 5km from settlements."

**Template:**
> "Gentle slope with very close to water, good road access, and well-isolated."

Both are valid; Gemini is more natural and specific.

## Testing

### With Gemini API

```bash
# .env
GEMINI_API_KEY=AIza...
SERVER_SALT=test-salt

npm run dev
```

### Without Gemini (Template Mode)

```bash
# .env
# GEMINI_API_KEY not set
SERVER_SALT=test-salt

npm run dev
```

Both modes produce valid explanations stored in Firestore.

## Future Enhancements

- [ ] Batch multiple jobs in single Gemini request (cost optimization)
- [ ] Cache explanations by feature fingerprint (reduce duplicate calls)
- [ ] A/B test Gemini vs template with user feedback
- [ ] Fine-tune prompt for different activity types (camping, hiking, photography)
- [ ] Multi-language support via Gemini
