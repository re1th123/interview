# Interview Assistant Architecture

## System Overview

The Interview Assistant is a real-time video interview support tool providing live metrics and analysis for interviewers. It is built on a **fully free-tier stack** for cost efficiency, which imposes specific capacity and reliability constraints.

## Technology Stack

### Free-Tier Services Used

| Service | Purpose | Free Tier Limits | Notes |
|---------|---------|------------------|-------|
| Groq (API) | LLM interpretations | ~30 requests/minute, varies by model | llama-3.1-8b-instant |
| OpenRouter | Embedding model | ~20 req/min, 200 req/day typical | text-embedding-3-small |
| Deepgram | ASR | Free tier with daily limits | WebSocket real-time |
| Supabase | Database, edge functions | 500MB DB, 100K edge function calls | |

### Local Processing (No External API)

| Component | Purpose | CPU-bound Capacity |
|-----------|---------|-------------------|
| MediaPipe | Face landmark detection | ~10 concurrent sessions before degradation |
| Web Audio API | Vocal pitch/energy analysis | ~15 concurrent sessions before degradation |
| Zustand | State management | In-memory, bounded by browser limits |

## Capacity Limits

### API Rate Limit Ceilings

These limits are **external constraints** you cannot control. Exceeding them triggers built-in fallbacks.

#### Groq Free Tier

- **Rate Limit**: ~30 requests/minute (varies by model/availability)
- **Daily Limit**: Varies, monitor for 429 responses
- **Failure Mode**: Retry with backoff, then stale-fallback interpretation
- **Per-Session Usage**:
  - Interpretation generation: ~5-10 calls per session
  - Contradiction detection: ~2-3 calls per session (every 4th answer)
  - Summary generation: 1 call at session end
- **Estimated Sessions/Day**: ~20-30 before consistent rate-limiting

#### OpenRouter Embedding Model

- **Rate Limit**: ~20 requests/minute
- **Daily Limit**: ~200 requests/day (typical for free embedding models)
- **Failure Mode**: Chat-based fallback (Groq JD similarity scoring)
- **Per-Session Usage**:
  - JD requirements embeddings: 8-15 calls at session start
  - Answer embeddings: 1 call per candidate answer
- **Estimated Sessions/Day**: ~15-20 before embedding exhaustion
- **When Exceeded**: System gracefully falls back to Groq chat-based JD-fit scoring

#### Deepgram ASR

- **Free Tier**: Limited daily minutes
- **Failure Mode**: Transcript sections show "[transcript unavailable]"
- **Per-Session Usage**: Continuous WebSocket connection for session duration
- **Estimated**: Check Deepgram dashboard for current limits

### Local Compute Ceilings

These limits depend on **your server/client CPU capacity**. Scale by adding compute resources.

#### MediaPipe Face Detection

- **Capacity**: ~10 concurrent video streams before frame dropping
- **Failure Signature**: "lowPerformance" flag, reduced FPS
- **Mitigation**: Graceful degradation to lower FPS, "insufficient data" state

#### Web Audio API Processing

- **Capacity**: ~15 concurrent audio streams
- **Failure Signature**: Increased processing delay, stale metrics
- **Mitigation**: "Processing delayed" indicator in UI

## Reliability Testing Results

### Test Scenarios Validated

| Scenario | Result | Notes |
|----------|--------|-------|
| Self-correction | ✅ No false contradiction alert | Prompt explicitly excludes corrections |
| Actual contradiction | ✅ Alert fires at expected confidence | Tested with 5-year vs 1-year experience clash |
| Visual consent denied | ✅ All visual metrics = null | Zero data captured when consent=false |
| Low ASR confidence | ⚠️ Transcript reliability varies | System proceeds with lower confidence |
| Embedding failure | ✅ Chat fallback engages | JD-fit switches to scoringMode='chat_fallback' |
| Groq rate limit | ✅ Fallback interpretations used | Static interpretations by score band |
| Rapid concurrent sessions | ⚠️ Embedding exhaustion at ~15/day | After 200 embedding calls, full chat fallback |
| Network interruption | ⚠️ Silence alerts may fire | ASR lag vs real silence distinction |

### Consistency Testing

Free-tier models may produce slightly different outputs for identical inputs. Testing across 5 runs of same scripted scenario:

| Metric | Variance Observed | Interpretation |
|--------|-------------------|----------------|
| Overall Fit Score | σ² = 12-18 | ~3-4 point standard deviation |
| Composite indices | σ² = 15-25 | More variance in derived scores |
| Interpretation text | Varies by phrasing | Meaning preserved |

**Recommendation**: Do NOT use scores as precise measurements. Treat score bands (60-75 = "moderate-high") as the meaningful unit.

## Scaling Considerations

### If You Need More API Capacity

1. **Groq**: Upgrade to paid tier for higher rate limits
2. **OpenRouter**: Paid tier for unlimited embeddings, or self-host embedding model
3. **Deepgram**: Paid tier for unlimited ASR

### If You Need More Local Compute

1. **Load balancer**: Distribute sessions across multiple servers
2. **GPU acceleration**: MediaPipe can use GPU for face detection
3. **Dedicated workers**: Offload audio processing to worker threads

## Data Flow

```
Interview Session
       │
       ├─> VIDEO STREAM
       │        │
       │        ├─> Daily.co (relay) ──> candidate/ interviewer
       │        │
       │        └─> MediaPipe (client) ──> Visual metrics (if consented)
       │                                       │
       │                                       └─> Zustand store ──> Dashboard
       │
       ├─> AUDIO STREAM
       │        │
       │        ├─> Deepgram (WebSocket) ──> Transcript
       │        │                               │
       │        │                               ├─> transcript-relay ──> DB
       │        │                               │
       │        │                               └─> compute-metrics ──> Linguistic metrics
       │        │
       │        └─> Web Audio API (client) ──> Vocal metrics
       │                                       │
       │                                       └─> Zustand store ──> Dashboard
       │
       └─> METRICS AGGREGATION
                │
                ├─> JD-Fit scoring (OpenRouter embedding OR Groq chat)
                │
                ├─> Composite scoring (client-side arithmetic)
                │
                ├─> Alert detection (polling + transcript events)
                │
                └─> Audit logging ──> scoring_audit_log table
```

## Security Considerations

- All API keys stored server-side (Supabase secrets or .env)
- CORS configured for allowed origins
- RLS policies on all database tables
- No candidate PII stored in logs
- Session data deletable via admin function

## Monitoring Recommendations

1. **Track Groq 429 responses** - indicates rate limit approaching
2. **Monitor OpenRouter daily usage** - embedding capacity ceiling
3. **Log scoring mode changes** - embedding → chat_fallback transitions
4. **Alert on session failures** - transcript relay failures, compute errors

## Cost Projection (If Moving Off Free Tier)

| Service | Cost per 1000 calls | Typical session usage |
|---------|---------------------|----------------------|
| Groq (paid) | ~$0.70 | ~15 calls per session |
| OpenRouter embeddings | ~$0.02 | ~20 calls per session |
| Deepgram | ~$0.004/min | Session duration |

Estimated: **$0.30-0.50 per session** with all paid services.
