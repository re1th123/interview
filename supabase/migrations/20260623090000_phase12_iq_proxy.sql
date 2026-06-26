-- Phase 12 Part 2: IQ Proxy sub-metric column
-- Adds problem_solving_structure score (from Groq rubric) to linguistic_metrics
-- NOTE: "IQ Proxy" is a heuristic label for observable reasoning patterns in
-- a specific interview context, NOT a claim about general intelligence or a
-- validated psychometric measure. This labeling matters both ethically and for
-- any future compliance/fairness audit.

ALTER TABLE linguistic_metrics
ADD COLUMN IF NOT EXISTS problem_solving_structure REAL;

COMMENT ON COLUMN linguistic_metrics.problem_solving_structure IS
  'Groq-scored rubric (1-100 scale) measuring observable reasoning patterns: '
  'argument structure, causal reasoning, systematic breakdown of problems. '
  'Used as one input to the IQ Proxy composite quotient. '
  'DISCLAIMER: This is a heuristic, NOT a psychometric IQ measure.';
