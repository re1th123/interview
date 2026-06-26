import { create } from 'zustand';
import type {
  CodingLanguage,
  CodingProblem,
  CodeExecutionResult,
  CodeAnalysis,
  CodingSubmission,
  CodingRoundState,
} from '../types';

interface CodingStore extends CodingRoundState {
  // Actions
  startCodingRound: (problem: CodingProblem, initialLanguage?: CodingLanguage) => void;
  endCodingRound: () => void;
  setCode: (code: string) => void;
  setLanguage: (language: CodingLanguage) => void;
  setExecutionResult: (result: CodeExecutionResult | null) => void;
  setIsExecuting: (executing: boolean) => void;
  setExecutionError: (error: string | null) => void;
  setAnalysis: (analysis: Partial<CodeAnalysis>) => void;
  addSubmission: (submission: CodingSubmission) => void;
  reset: () => void;
}

const initialAnalysis: CodeAnalysis = {
  correctness: null,
  timeComplexity: null,
  spaceComplexity: null,
  approach: null,
  codeQuality: null,
  suggestions: [],
  overallScore: null,
  analysisText: null,
  isAnalyzing: false,
};

const initialState: CodingRoundState = {
  isActive: false,
  problem: null,
  code: '',
  language: 'python',
  executionResult: null,
  isExecuting: false,
  executionError: null,
  analysis: { ...initialAnalysis },
  submissions: [],
  sessionStartTime: null,
};

export const useCodingStore = create<CodingStore>((set) => ({
  ...initialState,

  startCodingRound: (problem, initialLanguage = 'python') =>
    set({
      isActive: true,
      problem,
      language: initialLanguage,
      code: problem.starterCode?.[initialLanguage] ?? getDefaultStarterCode(initialLanguage, problem.title),
      executionResult: null,
      isExecuting: false,
      executionError: null,
      analysis: { ...initialAnalysis },
      submissions: [],
      sessionStartTime: Date.now(),
    }),

  endCodingRound: () =>
    set((s) => ({
      isActive: false,
      // Preserve submissions and final analysis for Summary/Report display
      sessionStartTime: s.sessionStartTime,
    })),

  setCode: (code) => set({ code }),

  setLanguage: (language) =>
    set((s) => ({
      language,
      // Inject starter code for the new language if editor is still at default
      code: s.problem
        ? s.problem.starterCode?.[language] ?? getDefaultStarterCode(language, s.problem.title)
        : getDefaultStarterCode(language, ''),
    })),

  setExecutionResult: (result) => set({ executionResult: result }),

  setIsExecuting: (executing) => set({ isExecuting: executing }),

  setExecutionError: (error) => set({ executionError: error }),

  setAnalysis: (analysis) =>
    set((s) => ({ analysis: { ...s.analysis, ...analysis } })),

  addSubmission: (submission) =>
    set((s) => ({ submissions: [...s.submissions, submission] })),

  reset: () => set({ ...initialState, analysis: { ...initialAnalysis } }),
}));

// ─── Helpers ────────────────────────────────────────────────────────────────

export function getDefaultStarterCode(language: CodingLanguage, problemTitle: string): string {
  const fnName = problemTitle
    ? problemTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'solution'
    : 'solution';

  switch (language) {
    case 'python':
      return `# ${problemTitle || 'Solution'}\ndef ${fnName}():\n    # Write your solution here\n    pass\n\n# Test your solution\nif __name__ == '__main__':\n    print(${fnName}())\n`;

    case 'javascript':
      return `// ${problemTitle || 'Solution'}\nfunction ${fnName}() {\n  // Write your solution here\n}\n\n// Test your solution\nconsole.log(${fnName}());\n`;

    case 'java':
      return `// ${problemTitle || 'Solution'}\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Solution sol = new Solution();\n        // Test your solution\n        System.out.println("Result: " + sol.solve());\n    }\n\n    public Object solve() {\n        // Write your solution here\n        return null;\n    }\n}\n`;

    case 'cpp':
      return `// ${problemTitle || 'Solution'}\n#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    void solve() {\n        // Write your solution here\n    }\n};\n\nint main() {\n    Solution sol;\n    sol.solve();\n    return 0;\n}\n`;

    default:
      return '';
  }
}
