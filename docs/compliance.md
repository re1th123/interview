# Interview Assistant Compliance Documentation

**IMPORTANT: This document provides technical infrastructure information, NOT legal advice. Consult legal counsel before production use with real candidates.**

## Regulatory Context

This system involves algorithmic scoring of interview candidates, which falls under several regulatory frameworks:

### NYC Local Law 144 (Automated Employment Decision Tools)

If used for employment decisions in New York City, this system may be subject to:
- Bias auditing requirements before use
- Annual bias audits by an independent auditor
- Notification to candidates that an AEDT is being used
- Public posting of audit results

**Status**: This codebase provides technical infrastructure for audit logging, but has NOT undergone the required bias audits. Do NOT use for employment decisions in NYC without completing legal requirements.

### EU AI Act (High-Risk AI Systems)

Under the EU AI Act, AI systems used for recruitment may be classified as high-risk, requiring:
- Risk assessment and mitigation documentation
- Data governance and quality assurance
- Technical documentation for each high-risk system
- Human oversight measures
- Accuracy, robustness, and cybersecurity requirements

**Status**: This documentation supports compliance but does not constitute full regulatory compliance.

### GDPR and Data Protection

Personal data processing requires:
- Legal basis for processing (consent, legitimate interest)
- Data subject rights implementation (access, rectification, erasure)
- Data minimization and purpose limitation
- Data retention policies

## Data Collection

### Data Categories Collected

| Category | Purpose | Retention | Consent Required |
|----------|---------|-----------|------------------|
| Candidate name/email | Identification, contact | Session duration + retention policy | Yes (for interview) |
| Video stream | Communication, visual analysis | Raw: 7 days default | Explicit (visual checkbox) |
| Audio stream | Communication, vocal analysis | Raw: 30 days default | Explicit (audio checkbox) |
| Transcript text | Communication analysis, scoring | 365 days default | Implied (interview participation) |
| Computed metrics | Scoring, decision support | 365 days default | Yes (AI analysis checkbox) |
| Audit logs | Compliance, troubleshooting | 7 years default | No (internal compliance) |
| Session alerts | Decision support | 365 days default | Yes (AI analysis checkbox) |

### Third-Party Data Recipients

| Provider | Service | Data Shared | Purpose | Terms |
|----------|---------|-------------|---------|-------|
| Groq | LLM API | Transcript segments, metric inputs | Composite interpretation, contradiction detection | [Groq Terms](https://groq.com/terms/) |
| OpenRouter | Embedding API | Answer text | JD-Fit similarity scoring | [OpenRouter Terms](https://openrouter.ai/terms) |
| Deepgram | ASR API | Audio stream | Real-time transcription | [Deepgram Terms](https://deepgram.com/terms) |
| Supabase | Database/Hosting | All stored data | Persistence, compute | [Supabase Terms](https://supabase.com/terms) |

**IMPORTANT**: "Free" tier services do NOT mean "no data processing." All above providers receive candidate data as part of their service provision. Review each provider's terms before production use.

### Data Not Shared Externally

The following processing occurs entirely client-side/on-premise:
- **Visual metrics** (MediaPipe face analysis) - runs in browser, video never leaves client
- **Vocal audio analysis** (Web Audio API) - pitch, energy, jitter computed locally
- **Composite score arithmetic** - weighted averaging performed locally

## Consent Gate Requirements

### Phase 1 Consent Checkboxes

Each consent checkbox gates specific features:

| Consent Field | Gated Features |
|---------------|----------------|
| `videoRecording` | Video call recording, face detection |
| `aiAnalysis` | Linguistic metrics, vocal analysis, composite scoring, alert detection |
| `visualAnalysis` | Eye contact analysis, engagement scoring, blink rate detection |

### Automated Test: Visual Consent Gating

**CRITICAL SAFEGUARD**: Visual analysis is the highest-risk feature. The system MUST NOT capture or process visual data when consent is denied.

Test assertion (run in test harness):
```typescript
// Test: Verify no visual data captured when consent denied
function testVisualConsentGating() {
  const state = {
    consentSettings: {
      visualAnalysis: false, // Consent DENIED
      videoRecording: true,
      aiAnalysis: true
    }
  };
  
  // Assert: visual metrics MUST be null
  assert(metrics.visual.eyeContactPercentage === null);
  assert(metrics.visual.engagementScore === null);
  assert(metrics.visual.blinkRate === null);
  assert(visualMetrics.lastProcessedFrame === null);
  
  // Assert: no visual data persisted
  assert(db.visual_metrics.where({ session_id }).count() === 0);
}
```

## Data Retention Policy

Default retention periods (configurable via `data_retention_policy` table):

| Data Type | Default Retention | Legal Basis for Retention |
|-----------|-------------------|---------------------------|
| Raw video | 7 days | Technical necessity for replay; deleted promptly |
| Raw audio | 30 days | Quality assurance; minimal retention |
| Transcripts | 365 days | Interview record, dispute resolution |
| Computed metrics | 365 days | Scoring audit trail |
| Audit logs | 7 years (2555 days) | Regulatory compliance documentation |
| Session alerts | 365 days | Decision support record |

### Retention Job Structure

A scheduled cleanup job should run daily:

```sql
-- Example cleanup procedure (adjust durations per policy)
CREATE OR REPLACE FUNCTION cleanup_expired_data()
RETURNS void AS $$
DECLARE
  policy RECORD;
BEGIN
  SELECT * FROM data_retention_policy LIMIT 1 INTO policy;
  
  -- Delete expired raw video references (actual video cleanup depends on storage)
  -- Note: This codebase uses live video only, no storage
  
  -- Delete expired transcripts
  DELETE FROM transcript_segments 
  WHERE created_at < NOW() - (policy.transcripts_days || ' days')::interval;
  
  -- Delete expired metrics
  DELETE FROM linguistic_metrics 
  WHERE created_at < NOW() - (policy.computed_metrics_days || ' days')::interval;
  
  DELETE FROM vocal_metrics 
  WHERE created_at < NOW() - (policy.computed_metrics_days || ' days')::interval;
  
  DELETE FROM visual_metrics 
  WHERE created_at < NOW() - (policy.computed_metrics_days || ' days')::interval;
  
  DELETE FROM session_alerts 
  WHERE created_at < NOW() - (policy.alerts_days || ' days')::interval;
  
  -- Audit logs retained longer - only delete after max retention
  DELETE FROM scoring_audit_log 
  WHERE created_at < NOW() - (policy.audit_logs_days || ' days')::interval;
  
END;
$$ LANGUAGE plpgsql;
```

## Data Subject Rights

### Right to Erasure (GDPR Art. 17)

Admin-triggered deletion via `delete-session-data` edge function:
- Deletes all data across all tables for a given session ID
- Cascades to: transcripts, metrics, alerts, audit logs
- Does NOT delete the session record itself until all related data is purged

### Right to Access (GDPR Art. 15)

Candidate data can be exported via admin functions showing:
- All transcript segments
- All computed metrics
- All alerts triggered
- All audit log entries

## Model Versioning

Free-tier model availability can change without notice. The audit log captures:

| Field | Purpose |
|-------|---------|
| `groq_model` | Which Groq model produced interpretations |
| `embedding_model` | Which embedding model scored JD-fit |
| `embedding_provider` | OpenRouter model identifier |
| `weights_version` | Version of composite_scoring_config.json |
| `config_hash` | Hash of weight configuration for traceability |

**IMPORTANT**: Historical scores can be re-analyzed if models change, but original scoring context is preserved in audit logs.

## Jurisdictional Considerations

Before production use, consult legal counsel for:

1. **New York City**: Complete bias audit by independent auditor
2. **European Union**: Document per EU AI Act high-risk system requirements
3. **California**: CCPA notice requirements, data subject rights
4. **Other jurisdictions**: Verify local AI/employment law requirements

## Hiring Manager Review Mode & Notes Policy

Phase 14 introduces the read-only Hiring Manager Review Mode and the Reviewer Notes field.

### Role Boundaries
- **Interviewer Role**: Full read/write access. Can conduct live interviews, upload JDs, modify settings, and view full summary reports. Can toggle session access for Hiring Managers.
- **Hiring Manager Role**: Session-scoped, read-only access. Can view completed session reports that have been explicitly shared with them. Cannot start new interviews, modify metrics, or trigger re-scoring.

### Reviewer Notes Policy
- **Purpose**: A free-text input for Hiring Managers to record qualitative observations (e.g., "Good performance under pressure").
- **No AI Moderation or Processing**: The contents of the Reviewer Notes field are stored verbatim in local/database storage. They are NOT analyzed, processed, or utilized by any AI or LLM components.
- **Fairness & Discrimination Warning**: Free-text entries can represent a compliance risk if reviewers record sensitive personal characteristics (e.g., age, gender, race, disability) instead of job-relevant observations. Before entering notes, users are explicitly reminded in the UI to focus strictly on interview performance and competencies. Note contents are fully visible to all users with access to the session report.

## Disclaimer

This codebase:
- ✅ Provides technical audit infrastructure
- ✅ Logs model versions and weights
- ✅ Implements consent gating
- ✅ Supports data retention policies
- ✅ Enables data deletion

This codebase does NOT:
- ❌ Guarantee legal compliance in any jurisdiction
- ❌ Provide validated psychometric assessments
- ❌ Replace human interviewer judgment
- ❌ Account for all jurisdiction-specific requirements

**Consult legal counsel before use with real candidates.**

