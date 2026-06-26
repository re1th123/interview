import { useCallback } from 'react';
import { useCodingStore } from '../stores/codingStore';
import type { CodingLanguage, CodingProblem } from '../types';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY as string;
const MODEL = 'llama-3.3-70b-versatile';

interface GroqAnalysisResponse {
  correctness: number;
  timeComplexity: string;
  spaceComplexity: string;
  approach: string;
  codeQuality: number;
  suggestions: string[];
  overallScore: number;
  analysisText: string;
}

function buildPrompt(problem: CodingProblem, code: string, language: CodingLanguage): string {
  return `You are a senior software engineer conducting a technical interview. Analyze the following candidate's code submission and return a structured JSON assessment.

PROBLEM:
Title: ${problem.title}
Description: ${problem.description}
${problem.exampleInput ? `Example Input: ${problem.exampleInput}` : ''}
${problem.exampleOutput ? `Example Output: ${problem.exampleOutput}` : ''}
${problem.constraints ? `Constraints: ${problem.constraints}` : ''}

CANDIDATE'S CODE (${language}):
\`\`\`${language}
${code}
\`\`\`

Respond ONLY with valid JSON matching this exact schema:
{
  "correctness": <integer 0-100, estimate of how correct the solution is>,
  "timeComplexity": <string, e.g. "O(n)" or "O(n log n)" — best estimate>,
  "spaceComplexity": <string, e.g. "O(1)" or "O(n)">,
  "approach": <string, 1-2 sentences describing the algorithmic approach used>,
  "codeQuality": <integer 0-100, code readability, naming, structure>,
  "suggestions": <array of 2-4 strings — specific, actionable improvement suggestions>,
  "overallScore": <integer 0-100, weighted overall assessment>,
  "analysisText": <string, 2-3 sentences overall narrative summary>
}

Scoring guidance:
- correctness: 0=completely wrong, 50=partially correct, 80=correct with edge cases missed, 100=fully correct
- codeQuality: assess variable naming, code clarity, comments, structure
- overallScore: weight correctness 60%, code quality 20%, efficiency 20%
- If the code is empty or just a stub, set correctness=0 and note that in analysisText`;
}

async function callGroq(prompt: string): Promise<GroqAnalysisResponse | null> {
  if (!GROQ_API_KEY) {
    console.warn('[useCodeAnalysis] VITE_GROQ_API_KEY not set — skipping analysis');
    return null;
  }

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      max_tokens: 800,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty Groq response');

  return JSON.parse(content) as GroqAnalysisResponse;
}

export function useCodeAnalysis() {
  const { problem, code, language, setAnalysis } = useCodingStore();

  const analyzeCode = useCallback(async () => {
    if (!problem || !code.trim()) return;

    setAnalysis({ isAnalyzing: true });

    const MAX_RETRIES = 2;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const prompt = buildPrompt(problem, code, language);
        const result = await callGroq(prompt);

        if (!result) {
          // API key missing — use graceful degradation
          setAnalysis({
            isAnalyzing: false,
            correctness: null,
            timeComplexity: null,
            spaceComplexity: null,
            approach: 'Groq API key not configured — analysis unavailable.',
            codeQuality: null,
            suggestions: ['Configure VITE_GROQ_API_KEY in your .env file to enable AI analysis.'],
            overallScore: null,
            analysisText: 'AI analysis requires a Groq API key.',
          });
          return;
        }

        setAnalysis({
          isAnalyzing: false,
          correctness: result.correctness ?? null,
          timeComplexity: result.timeComplexity ?? null,
          spaceComplexity: result.spaceComplexity ?? null,
          approach: result.approach ?? null,
          codeQuality: result.codeQuality ?? null,
          suggestions: Array.isArray(result.suggestions) ? result.suggestions : [],
          overallScore: result.overallScore ?? null,
          analysisText: result.analysisText ?? null,
        });
        return;

      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        console.warn(`[useCodeAnalysis] Attempt ${attempt + 1} failed:`, lastError.message);
        if (attempt < MAX_RETRIES - 1) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }

    // All retries exhausted
    setAnalysis({
      isAnalyzing: false,
      analysisText: `Analysis failed: ${lastError?.message ?? 'Unknown error'}`,
      suggestions: ['Please try analyzing again.'],
    });
  }, [problem, code, language, setAnalysis]);

  return { analyzeCode };
}
