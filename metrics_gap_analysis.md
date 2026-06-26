# Comprehensive Metrics Mapping & Gap Analysis

This document provides a detailed mapping and gap analysis of the **38 target metrics** requested for the Interview Assistant platform. It details their implementation status, code paths, calculation logic, and identifies any gaps or actions needed to achieve full functionality.

---

## Executive Summary & System Architecture

The platform computes metrics across three distinct execution layers to optimize performance, cost, and privacy:

```mermaid
graph TD
    A[Client Microphone & Camera] --> B(Web Audio API / MediaPipe)
    A --> C(Supabase Real-time ASR Pipeline)
    B -->|Local Privacy-Safe Metrics| D[Zustand useMetricsStore]
    C -->|Transcript Segments| E[Supabase Edge Functions / DB Triggers]
    E -->|Linguistic & JD Fit Metrics| D
    A -.->|Optional Production Audio| F[Python Librosa Audio Service]
    F -->|Vocal Diagnostics| D
```

1. **Client-Side MediaPipe / Web Audio API**: Runs entirely in the browser (zero server costs, zero API limits). Used for lightweight vocal extraction (pitch/autocorrelation, RMS energy) and face landmark tracking (eye contact, blink rate, smile frequency).
2. **Supabase Edge Functions & DB Triggers**: Handles heavier language tasks (such as embeddings, LLM-based parsing, contradiction checks, and STAR structure alignment).
3. **Local Python Audio Service (Librosa)**: A CPU-only local microservice for advanced vocal signal processing (shimmer, jitter, spectral contrast).

---

## 1. Transcript / Language Metrics

Linguistic calculations are processed upon ASR segment completion. They are saved to the `linguistic_metrics` database table and polled by [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts).

| Metric | Status | Zustand Store Field | Code / Hook Source | Processor / Method | Gap / Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **JD-Fit Relevance Score** | **Fully Implemented** | `jdFit.jdRelevanceCurrent` / `Average` | [useJDFitMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useJDFitMetrics.ts) | Supabase Edge Function `score-jd-fit` (semantic embeddings) | None. Fully operational. |
| **Skill Keyword Coverage** | **Fully Implemented** | `jdFit.skillCoverage` / `skillMatchPercentage` | [useJDFitMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useJDFitMetrics.ts) | Supabase Edge Function `score-jd-fit` (matches skills to answer semantics) | None. Renders in JDFitTab as interactive tags. |
| **STAR Structure Completeness** | **Fully Implemented** | `linguistic.starCompleteness` / `starPercentage` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `star_situation` etc. (LLM parser) | None. Renders completeness checkmarks. |
| **Lexical Diversity / Sophistication** | **Fully Implemented** | `linguistic.lexicalDiversity` / `Label` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `lexical_diversity` (TTR: Type-Token Ratio) | None. |
| **Grammar and Clarity Score** | **Fully Implemented** | `linguistic.grammarScore` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `grammar_score` (Grammar parser) | None. |
| **Logical Coherence** | **Fully Implemented** | `linguistic.logicalCoherence` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `logical_coherence` (LLM-based reasoning check) | None. |
| **Specificity Index** | **Fully Implemented** | `linguistic.specificityIndex` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `specificity_index` (checks for concrete nouns/figures) | None. |
| **Hedging vs. Assertive Ratio** | **Fully Implemented** | `linguistic.hedgingAssertiveRatio` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload fields `hedging_count` / `assertive_count` ratio | None. Renders as a comparative slider bar. |
| **Sentiment/Tone of Responses** | **Fully Implemented** | `linguistic.sentimentTrend` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `sentiment_score` | None. Plotted as trendline chart in panel. |
| **On-Topic Ratio** | **Fully Implemented** | `linguistic.onTopicRatio` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `on_topic_ratio` (LLM question relevance) | None. |
| **Answer Length & Conciseness** | **Fully Implemented** | `linguistic.wordCount` / `durationMs` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Words count from ASR transcript segment vs. duration | None. |
| **Technical Accuracy** | **Missing** | *None* | *None* | *None* | **Gap:** No automatic verification of technical correctness for spoken answers. Recommend feeding candidate's answer + JD technical competencies to Groq parser for a `technicalAccuracy` score. |
| **Question-Asking Behavior** | **Fully Implemented** | `composite.indices` (CQ key) | [useCompositeScoring.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCompositeScoring.ts) | Counts candidate transcript segments containing questions | None. Integrated into CQ Quotient. |
| **Consistency Check (Contradictions)** | **Fully Implemented** | `alerts` (contradiction type) | [useAlertDetection.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useAlertDetection.ts) | Polled database trigger `/functions/v1/detect-contradiction` | None. Triggers a live dashboard red-flag alert. |
| **Jargon Appropriateness** | **Fully Implemented** | `linguistic.jargonScore` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `jargon_score` (industry term denseness) | None. |
| **Storytelling/Narrative Quality** | **Fully Implemented** | `linguistic.storytellingScore` / `isNarrative` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Database payload field `storytelling_score` (narrative flow score) | None. |

---

## 2. Vocal / Audio Metrics

Vocal metrics are processed in real-time. The client computes pitch and energy in-browser via the Web Audio API, while a standalone Python microservice ([main.py](file:///c:/Users/revan/Downloads/interview/audio-service/main.py)) handles detailed wavform acoustics (shimmer, jitter).

| Metric | Status | Zustand Store Field | Code / Hook Source | Processor / Method | Gap / Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Speech Rate (WPM)** | **Fully Implemented** | `vocal.speechRateWPM` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Computed from word count over duration per segment | None. |
| **Speech Rate Variability** | **Fully Implemented** | `composite.indices` (AQ key) | [useCompositeScoring.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCompositeScoring.ts) | Standard deviation of `speechRateHistory` over time | None. Integrated into AQ Quotient. |
| **Pause Frequency & Duration** | **Fully Implemented** | `vocal.pauseFrequency` / `pauseDuration` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Calculated via silent frame intervals on client/ASR | None. |
| **Filler Word Rate** | **Fully Implemented** | `vocal.fillerWordCount` / `Rate` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Words count of "um, uh, like" parsed in [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | None. |
| **Pitch & Tone Variability** | **Fully Implemented** | `vocal.rmsEnergyStd` / `enthusiasmScore` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Autocorrelation pitch variance + standard deviation | None. |
| **Vocal Energy / Volume Consistency** | **Fully Implemented** | `vocal.rmsEnergyMean` / `rmsEnergyStd` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Root-mean-square energy (amplitude tracking) on Web Audio | None. |
| **Response Latency** | **Fully Implemented** | `vocal.responseLatency` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Silence duration from interviewer stop to candidate speech | None. |
| **Articulation Clarity** | **Partially Implemented** | `vocal.articulationClarity` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Calculated locally via *Spectral Contrast* (FastAPI service) | **Gap:** While calculated on the Python backend, the client-side Web Audio hook [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) hardcodes it to `null`. Need to connect the client to stream/send bytes to `/analyze` or run a lightweight FFT filter in JS. |
| **Stress / Nervousness Indicators** | **Fully Implemented** | `vocal.vocalStress` | [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) | Detects shimmer + jitter anomalies relative to personal baseline | None. |

---

## 3. Visual / Engagement Metrics

Visual metrics use MediaPipe client-side Face Landmarkers. If the candidate refuses consent, the hook immediately yields early and suppresses all visual processing to protect privacy.

| Metric | Status | Zustand Store Field | Code / Hook Source | Processor / Method | Gap / Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Eye Contact Percentage** | **Fully Implemented** | `visual.eyeContactPercentage` | [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts) | Iris landmark deviation relative to eye corners (<15° angle) | None. |
| **Blink Rate & Context** | **Partially Implemented** | `visual.blinkRate` / `blinkRateContext` | [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts) | Computed from Eye Aspect Ratio (EAR) fluctuations | **Gap:** Blink metrics are calculated by the hook, but the `setVisual` Zustand trigger *does not* commit `blinkRate` or `blinkRateContext` to state (they remain `null`). Action: update `setVisual` call in [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts) to push these fields. |
| **Smile Frequency / Count** | **Partially Implemented** | `visual.smileFrequency` | [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts) | Computed from mouth width vs height (Mouth Aspect Ratio) | **Gap:** Similar to blink rate, `smileFrequency` is computed but omitted from the Zustand store updater in [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts). Action: add `smileFrequency` to the store update payload. |
| **Engagement Score** | **Fully Implemented** | `visual.engagementScore` | [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts) | Combined heuristic: eye contact + normal blink rate + smiling | None. |
| **Head Nod / Shake** | **Missing** | *None* | *None* | *None* | **Gap:** Not tracked. Recommend monitoring yaw/pitch/roll variations of the head translation matrix over a sliding window. |
| **Posture & Alignment** | **Missing** | *None* | *None* | *None* | **Gap:** Not tracked. Requires MediaPipe Pose Landmarker or Face Mesh bounding box displacement monitoring. |
| **Fidgeting Detection** | **Missing** | *None* | *None* | *None* | **Gap:** Not tracked. |
| **Environment Professionalism** | **Missing** | *None* | *None* | *None* | **Gap:** Not tracked. |

---

## 4. Interview Flow & Structural Metrics

Flow and macro-session statistics are compiled in [useCompositeScoring.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCompositeScoring.ts) and [useAlertDetection.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useAlertDetection.ts).

| Metric | Status | Zustand Store Field | Code / Hook Source | Processor / Method | Gap / Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Structured Question Timing** | **Fully Implemented** | `linguistic.durationMs` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Calculated via duration of candidate answer segment | None. |
| **Performance Trend Analysis** | **Fully Implemented** | `linguistic.sentimentTrend` / `starScores` | [useLinguisticMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useLinguisticMetrics.ts) | Array tracking of question indices and scores | None. Rendered as line charts. |
| **Difficulty-Response Correlation**| **Missing** | *None* | *None* | *None* | **Gap:** Question difficulty is defined on questions (`easy`/`hard`), but metrics are not cross-correlated to evaluate drop-off on challenging questions. Recommend computing score differentials for hard questions. |
| **Red-Flag Alerts** | **Fully Implemented** | `alerts` / `overview.alerts` | [useAlertDetection.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useAlertDetection.ts) | Multi-vector monitoring (consecutive stress, silence, contradictions) | None. |
| **Question Completion Rate** | **Fully Implemented** | `overview.questionProgress` | [useMetricsStore.ts](file:///c:/Users/revan/Downloads/interview/src/stores/metricsStore.ts) | Count of answered questions vs. total session questions | None. |
| **Live Pool Benchmarking** | **Missing** | *None* | *None* | *None* | **Gap:** No comparative database querying or benchmarking pool comparisons are active during live sessions. |

---

## 5. Technical / Coding Round Specifics

Coding metrics are handled independently in the coding round panel via the [useCodeAnalysis.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCodeAnalysis.ts) hooks and [codingStore.ts](file:///c:/Users/revan/Downloads/interview/src/stores/codingStore.ts).

| Metric | Status | Zustand Store Field | Code / Hook Source | Processor / Method | Gap / Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Code Correctness** | **Fully Implemented** | `analysis.correctness` | [useCodeAnalysis.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCodeAnalysis.ts) | Evaluated by Llama-3.3 on Groq API against test stubs | None. |
| **Complexity (Time/Space)** | **Fully Implemented** | `analysis.timeComplexity` / `spaceComplexity` | [useCodeAnalysis.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCodeAnalysis.ts) | Algorithmic analysis returned via JSON schema from Groq | None. |
| **Problem-Solving Approach** | **Fully Implemented** | `analysis.approach` | [useCodeAnalysis.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCodeAnalysis.ts) | Qualitative categorization (systematic vs trial-and-error) via Groq | None. |
| **Debugging Behavior** | **Missing** | *None* | *None* | *None* | **Gap:** No metric tracking code revisions, compiler run count, or error recovery frequency. Recommend logging code submission histories and measuring error resolutions. |
| **Time-to-Solution** | **Fully Implemented** | `sessionStartTime` / Submission `timestamp` | [codingStore.ts](file:///c:/Users/revan/Downloads/interview/src/stores/codingStore.ts) | Duration calculated from session start to successful submit | None. |
| **Code Readability / Quality** | **Fully Implemented** | `analysis.codeQuality` | [useCodeAnalysis.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useCodeAnalysis.ts) | Evaluated (naming conventions, comments) via Groq | None. |

---

## Recommended Action Plan

To address the gaps identified in this audit, we recommend implementing the following actions:

1. **Resolve Visual Metrics Pipeline Leak** (High Priority)
   Update the subscription hook in [useVisualMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVisualMetrics.ts#L576-L591) to push the computed `blinkRate`, `blinkRateContext`, and `smileFrequency` directly into the Zustand store state so the visual gauges on the dashboard display live data instead of mock placeholders.
   
2. **Resolve Client Articulation Clarity** (Medium Priority)
   Expose an FFT filter in the client Audio Context to approximate spectral contrast locally, or update [useVocalMetrics.ts](file:///c:/Users/revan/Downloads/interview/src/hooks/useVocalMetrics.ts) to push audio chunks asynchronously to the FastAPI `/analyze` endpoint to receive articulation and enthusiasm telemetry.

3. **Incorporate Verbal Technical Accuracy** (Medium Priority)
   Extend the LLM parser edge function to score candidate transcript answers against the parsed JD's required competencies, outputting a verbal accuracy score.
   
4. **Implement Coding Round Debugging Metrics** (Low Priority)
   Extend [codingStore.ts](file:///c:/Users/revan/Downloads/interview/src/stores/codingStore.ts) to record compiler run occurrences, tracking error resolution efficiency to assess structured debugging styles.
