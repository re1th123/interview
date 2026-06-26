/**
 * Configuration constants for JD-Fit scoring.
 *
 * NOTE: Similarity thresholds below are starting points for empirical tuning.
 * The NVIDIA Llama Nemotron Embed VL 1B V2 model is a smaller (1B parameter) model,
 * and its score distribution may differ from larger embedding models.
 * Tune these thresholds after observing actual similarity score ranges during testing.
 */

// Embedding model configuration
export const EMBEDDING_MODEL_ID = 'nvidia/llama-nemotron-embed-vl-1b-v2:free';

// OpenRouter free tier rate limits
// Free tier: 50 requests/day, 20 requests/minute
// After $10 credit: 1000 requests/day, 20 requests/minute
export const OPENROUTER_RATE_LIMITS = {
  requestsPerMinute: 20,
  requestsPerDay: 50, // Free tier - update to 1000 after credits
  minIntervalMs: 3100, // ~19 req/min to stay under 20/min limit with buffer
};

// Minimum interval between batch embedding requests (ms)
export const EMBEDDING_BATCH_INTERVAL = 3500;

// Similarity thresholds for coverage status
// TODO: Tune these empirically after testing with real data
export const SIMILARITY_THRESHOLDS = {
  // Above this = "covered" (green)
  covered: 0.75,
  // Between partial and covered = "partially covered" (yellow)
  partial: 0.50,
  // Below partial = "not yet covered" (gray)
};

// Minimum word count for an answer to be eligible for "covered" status
// Prevents short low-effort answers from getting full credit
export const MIN_WORDS_FOR_COVERAGE = 20;

// How often to trigger experience-level alignment scoring (in answers)
export const EXPERIENCE_SCORING_INTERVAL = 4; // Every 4 answers

// Groq models for fallback and JD parsing
export const GROQ_MODELS = {
  // Fast model for simple tasks
  fast: 'llama-3.1-8b-instant',
  // Capable model for complex reasoning
  reasoning: 'llama-3.3-70b-versatile',
};

// Maximum text length to send to embedding API (chars)
export const MAX_EMBEDDING_TEXT_LENGTH = 2000;

// JD parsing fields to extract
export const JD_FIELDS = {
  requiredSkills: 'array',
  niceToHaveSkills: 'array',
  requiredExperienceYears: 'number_or_range',
  seniorityLevel: 'string',
  keyResponsibilities: 'array',
  department: 'string',
};

// Scoring mode indicator
export type ScoringMode = 'embedding' | 'chat_fallback' | 'unavailable';
