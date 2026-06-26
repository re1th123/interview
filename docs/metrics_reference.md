# Interview Assistant Metrics Reference

## Purpose and Scope

This document describes the heuristic metrics used in this system. These are **engineering-calibrated scores meant to assist human interviewer judgment**, NOT validated psychometric assessment instruments.

**DO NOT claim or imply:**
- Clinical or psychological validity
- Standardized assessment certification
- Replacement for human judgment
- Equivalence to validated hiring assessments

## Metric Categories

### Linguistic Metrics

| Metric | Description | Range | Source |
|--------|-------------|-------|--------|
| Lexical Diversity | Ratio of unique words to total words | 0-1 | Groq transcript analysis |
| Logical Coherence | Sentence-to-sentence flow score | 0-100 | Groq coherence estimation |
| Specificity Index | Detail level vs. vagueness | 0-100 | Groq analysis + word count |
| Hedging/Assertive Ratio | "I think" vs. "I know" language | hedging%, assertive% | Linguistic pattern matching |
| STAR Completion | Situation-Task-Action-Result structure | per component | Groq structure analysis |

**Edge Cases:**
- Short answers (< 20 words) have unreliable linguistic scores
- Technical jargon may artificially lower lexical diversity
- Non-native speakers may show different patterns without indicating competence

### Vocal Metrics

| Metric | Description | Range | Source |
|--------|-------------|-------|--------|
| Speech Rate (WPM) | Words per minute | 80-200 typical | Local Web Audio API processing |
| Filler Word Rate | "um", "uh", "like" per minute | 0-15 typical | Local pattern matching |
| Vocal Stress | Pitch variability indicator | low/medium/high | Local pitch analysis + baseline |
| Response Latency | Time from question to answer start | 0.5s-5s typical | Timestamp comparison |

**Notes:**
- Vocal stress requires session baseline establishment (Phase 4)
- External noise impacts reliability
- Baseline stress varies by individual - "high" is relative to candidate's own baseline

### Visual Metrics (Consent-Gated)

| Metric | Description | Range | Source |
|--------|-------------|-------|--------|
| Eye Contact Percentage | Face center-screen time | 0-100% | MediaPipe face detection |
| Blink Rate | Blinks per minute | 10-30 typical | MediaPipe landmark tracking |
| Engagement Score | Combined attention metric | 0-100 | MediaPipe face mesh |

**Critical Safeguards:**
- ALL visual processing requires explicit consent (`visualAnalysis: true`)
- Processing runs entirely client-side (video never leaves browser)
- Low confidence readings are excluded, not estimated

### JD-Fit Metrics

| Metric | Description | Threshold |
|--------|-------------|-----------|
| Skill Match Percentage | Skills mentioned in transcript | 0-100% |
| Similarity Score | Semantic match to JD requirements | 0.75 covered, 0.5 partial, 0.5- uncovered |
| Experience Alignment | Years vs. JD requirements | under/matched/over |

**Scoring Paths:**
1. **Embedding mode**: OpenRouter free embedding model (text-embedding-3-small, ~1B parameters)
2. **Chat fallback**: Groq chat-based similarity when embedding fails or rate-limits exhausted

**Calibration Notes:**
- The 0.75/0.5 thresholds were calibrated for a smaller (1B parameter) embedding model
- Larger models would require higher thresholds
- Chat fallback may produce different scores for same input

### Composite Indices

| Index | Component Weights | Purpose |
|-------|-------------------|---------|
| Communication Quotient | Lexical diversity (30%), Logical coherence (30%), Specificity (20%), Inverse filler rate (20%) | Overall communication quality |
| EQ Index | Sentiment stability (25%), Assertive ratio (25%), Smile freq (25%), Inverse stress (25%) | Emotional intelligence signals |
| AQ/Composure | Inverse stress (40%), Response latency (30%), Inverse rate variability (30%) | Stress resilience |
| CQ Index | Question frequency (30%), Elaboration depth (40%), Specificity (30%) | Curiosity/intellectual engagement |
| Confidence | Assertive ratio (35%), Speech energy (25%), Eye contact (25%), Inverse stress (15%) | Self-assurance signals |
| Overall Fit | Skill match (50%), Communication (12%), EQ (10%), AQ (10%), CQ (8%), Confidence (10%) | Holistic fit indicator |

**Weight Re-normalization:**
When inputs are unavailable (especially visual without consent), weights are re-normalized to sum to 1.0 among available inputs. This preserves score range but changes contributing signals.

## Score Interpretation

### Band Ranges

| Score Range | Band | Interpretation |
|-------------|------|----------------|
| 0-25 | Very Low | Significant gaps or concerns |
| 25-45 | Low | Below-average performance on this dimension |
| 45-60 | Moderate | Adequate, with clear improvement areas |
| 60-75 | Moderate-High | Solid performance, minor refinements needed |
| 75-90 | High | Strong performance on this dimension |
| 90-100 | Very High | Exceptional performance |

**DO NOT interpret as:**
- Percentiles (not norm-referenced)
- Validated assessment results
- Fixed hiring thresholds

## Calibration Methodology

### Engineering Calibration (Not Psychometric Validation)

Scoring thresholds and weights were calibrated through:

1. **Face validity testing**: Scripted "good" answers score higher than scripted "poor" answers
2. **Component alignment**: Individual metric changes move composites in expected directions
3. **Degradation testing**: Removing inputs produces "insufficient data" or re-weighted scores appropriately
4. **Edge case review**: Self-corrections, short answers, and consent-denied scenarios handled gracefully

### Known Limitations

1. **Model variance**: Free-tier Groq/OpenRouter models may produce slightly different outputs for identical inputs across sessions
2. **Cultural bias**: Metrics designed primarily for English-language, Western business contexts
3. **Non-verbal differences**: Neurodivergent candidates may show different eye contact/engagement patterns without indicating competence
4. **ASR accuracy**: Heavy accents, background noise, or technical jargon may reduce transcript quality

## Audit Trail

Every composite/Overall Fit Score is logged with:
- Full input breakdown
- Which inputs were available vs. degraded/excluded
- Scoring path used (embedding vs. chat fallback)
- Model versions and weights version at time of computation

This enables:
- Retrospective analysis if models change
- Reproducibility verification
- Bias audit infrastructure (for future regulatory requirements)

## Recommended Use

1. **Use scores to prompt investigation, not conclusions**
   - Low score → "Explore this area more in follow-up"
   - Not → "Candidate is weak in this area"

2. **Consider context before interpreting scores**
   - Was visual consent granted?
   - Was the session long enough for baselines?
   - Were there technical issues?

3. **Document scoring along with human judgment**
   - Scores support, not replace, interviewer notes
   - Different weights or interpretations may be appropriate for different roles

4. **Keep calibration notes updated**
   - Log any threshold adjustments with rationale
   - Track model version changes
   - Review aggregate patterns periodically

---

**This system is a tool for interviewers, not an automated hiring decision system.**
