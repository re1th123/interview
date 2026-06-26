import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  FileText,
  Edit3,
  Check,
  X,
  Loader2,
  AlertCircle,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { usePracticeStore } from '../stores/practiceStore';
import type { ParsedJD, PracticeQuestion } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const ACCEPTED_EXTENSIONS = '.pdf,.docx,.txt';
const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_JD_CHARS = 16000;

interface ParseResult extends Partial<ParsedJD> {
  success?: boolean;
  error?: string;
  parseWarnings?: string[];
  needsManualEntry?: boolean;
}

// Fallback dynamic generator to ensure we have a robust backup if edge functions are offline/mocked
function generateFallbackQuestions(jd: ParsedJD): PracticeQuestion[] {
  const questions: PracticeQuestion[] = [];
  let qId = 1;

  // 1. Behavioral Questions (mapped to key responsibilities)
  const responsibilities = jd.keyResponsibilities && jd.keyResponsibilities.length > 0
    ? jd.keyResponsibilities
    : ['collaborate on technical challenges', 'own critical product features', 'mentor team members'];
  
  responsibilities.slice(0, 4).forEach((resp, index) => {
    const difficulties: Array<'warm-up' | 'moderate' | 'challenging'> = ['warm-up', 'moderate', 'moderate', 'challenging'];
    questions.push({
      id: `q-${qId++}`,
      text: `Tell me about a time you had to take ownership of: "${resp}". What was the situation, what action did you take, and what was the final outcome?`,
      type: 'behavioral',
      mappedSkillOrResponsibility: resp,
      difficulty: difficulties[index % difficulties.length] ?? 'moderate',
    });
  });

  // 2. Technical / Domain Questions (mapped to required skills)
  const skills = jd.requiredSkills && jd.requiredSkills.length > 0
    ? jd.requiredSkills
    : ['System Design', 'Problem Solving', 'Communication'];
  
  skills.slice(0, 4).forEach((skill, index) => {
    const difficulties: Array<'warm-up' | 'moderate' | 'challenging'> = ['warm-up', 'moderate', 'challenging', 'moderate'];
    questions.push({
      id: `q-${qId++}`,
      text: `How do you approach utilizing "${skill}" in your day-to-day work? Walk me through a challenging technical problem you solved using this skill and the architectural trade-offs you made.`,
      type: 'technical',
      mappedSkillOrResponsibility: skill,
      difficulty: difficulties[index % difficulties.length] ?? 'moderate',
    });
  });

  // 3. Situational / Hypothetical Questions (seniority expectation)
  const seniority = jd.seniorityLevel || 'Senior';
  questions.push({
    id: `q-${qId++}`,
    text: `Imagine you are working as a ${seniority} team member and your team is facing a tight deadline, but the product manager wants to add a high-priority feature that might compromise code quality or accessibility. How would you handle this scenario?`,
    type: 'situational',
    mappedSkillOrResponsibility: `Seniority Expectations (${seniority})`,
    difficulty: 'challenging',
  });

  // 4. Culture / Values Questions
  const values = jd.cultureValues && jd.cultureValues.length > 0
    ? jd.cultureValues
    : ['ownership mindset', 'collaborative culture'];
  
  const selectedValue = values[0];
  questions.push({
    id: `q-${qId++}`,
    text: `How do you foster a "${selectedValue}" in your day-to-day interactions? Give me a concrete example of how you modeled this value in your previous team.`,
    type: 'culture',
    mappedSkillOrResponsibility: selectedValue ?? 'culture',
    difficulty: 'warm-up',
  });

  return questions;
}

async function parseJDText(text: string): Promise<ParseResult> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase not configured');
  }

  const chunks: string[] = [];
  if (text.length > MAX_JD_CHARS) {
    for (let i = 0; i < text.length; i += MAX_JD_CHARS) {
      chunks.push(text.slice(i, i + MAX_JD_CHARS));
    }
  } else {
    chunks.push(text);
  }

  let mergedResult: ParseResult = {};

  for (let i = 0; i < chunks.length; i++) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/parse-jd`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        text: chunks[i],
        chunkIndex: i,
        totalChunks: chunks.length,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Parsing failed');
    }

    const chunkResult: ParseResult = await res.json();

    if (chunkResult.requiredSkills?.length) {
      mergedResult.requiredSkills = [
        ...new Set([...(mergedResult.requiredSkills || []), ...chunkResult.requiredSkills]),
      ];
    }
    if (chunkResult.niceToHaveSkills?.length) {
      mergedResult.niceToHaveSkills = [
        ...new Set([...(mergedResult.niceToHaveSkills || []), ...chunkResult.niceToHaveSkills]),
      ];
    }
    if (chunkResult.keyResponsibilities?.length) {
      mergedResult.keyResponsibilities = [
        ...new Set([...(mergedResult.keyResponsibilities || []), ...chunkResult.keyResponsibilities]),
      ];
    }
    if (chunkResult.cultureValues?.length) {
      mergedResult.cultureValues = [
        ...new Set([...(mergedResult.cultureValues || []), ...chunkResult.cultureValues]),
      ];
    }
    if (chunkResult.competencyCategories && Object.keys(chunkResult.competencyCategories).length > 0) {
      mergedResult.competencyCategories = {
        ...(chunkResult.competencyCategories as Record<string, string[]>),
        ...(mergedResult.competencyCategories || {}),
      };
    }

    if (!mergedResult.jobTitle && chunkResult.jobTitle) {
      mergedResult.jobTitle = chunkResult.jobTitle;
    }
    if (!mergedResult.department && chunkResult.department) {
      mergedResult.department = chunkResult.department;
    }
    if (!mergedResult.seniorityLevel && chunkResult.seniorityLevel) {
      mergedResult.seniorityLevel = chunkResult.seniorityLevel;
    }
    if (!mergedResult.requiredExperienceYears && chunkResult.requiredExperienceYears) {
      mergedResult.requiredExperienceYears = chunkResult.requiredExperienceYears;
    }

    if (chunkResult.parseWarnings?.length) {
      mergedResult.parseWarnings = [
        ...(mergedResult.parseWarnings || []),
        ...chunkResult.parseWarnings,
      ];
    }
    if (chunkResult.needsManualEntry) {
      mergedResult.needsManualEntry = true;
    }
  }

  mergedResult.success = true;
  return mergedResult;
}

export default function PracticeJDUpload() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    activePractice,
    setParsedJD,
    setQuestions,
    resetActivePractice,
  } = usePracticeStore();

  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [pasteText, setPasteText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDoneParsing, setIsDoneParsing] = useState(false);
  const [editingJD, setEditingJD] = useState(false);
  const [editDraft, setEditDraft] = useState<ParsedJD | null>(null);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);

  // Form states for manual fallback setup
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [seniorityLevel, setSeniorityLevel] = useState('Senior');
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [experience, setExperience] = useState('');

  const canParse = jobTitle.trim().length > 0;

  const handleJDText = useCallback(async (text: string) => {
    setIsParsing(true);
    setIsDoneParsing(false);
    setFileError(null);
    setParseWarnings([]);

    try {
      const result = await parseJDText(text);

      const parsed: ParsedJD = {
        jobTitle: jobTitle || result.jobTitle || '',
        department: department || result.department || '',
        seniorityLevel: seniorityLevel || result.seniorityLevel || 'Senior',
        requiredSkills: skills.length > 0 ? skills : result.requiredSkills || [],
        niceToHaveSkills: result.niceToHaveSkills || [],
        requiredExperienceYears: experience || result.requiredExperienceYears || null,
        keyResponsibilities: result.keyResponsibilities || [],
        cultureValues: result.cultureValues || [],
        competencyCategories: (result.competencyCategories as Record<string, string[]>) || {},
        parseWarnings: result.parseWarnings,
        needsManualEntry: result.needsManualEntry,
      };

      setParsedJD(parsed);
      setEditDraft(parsed);
      setIsParsing(false);
      setIsDoneParsing(true);

      if (result.parseWarnings?.length) {
        setParseWarnings(result.parseWarnings);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse JD';
      setFileError(message);
      setIsParsing(false);

      if (jobTitle.trim()) {
        const manualParsed: ParsedJD = {
          jobTitle,
          department,
          seniorityLevel: seniorityLevel || 'Senior',
          requiredSkills: skills,
          niceToHaveSkills: [],
          requiredExperienceYears: experience || null,
          keyResponsibilities: [],
          cultureValues: [],
          competencyCategories: skills.length > 0 ? { Technical: skills } : {},
          needsManualEntry: true,
        };
        setParsedJD(manualParsed);
        setEditDraft(manualParsed);
        setIsDoneParsing(true);
        setParseWarnings(['Parsing fell back to manual data entry.']);
      }
    }
  }, [jobTitle, department, seniorityLevel, skills, experience, setParsedJD]);

  const handleFile = useCallback((file: File) => {
    setFileError(null);
    if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx|txt)$/i)) {
      setFileError('Unsupported file type. Please upload a .pdf, .docx, or .txt file.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError('File exceeds 10MB limit.');
      return;
    }
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      handleJDText(reader.result as string);
    };
    reader.onerror = () => {
      setFileError('Failed to read file. Try pasting text.');
    };
    reader.readAsText(file);
  }, [handleJDText]);

  const handlePasteSubmit = () => {
    if (!jobTitle.trim()) {
      setFileError('Job Title is required to start.');
      return;
    }
    setFileError(null);
    handleJDText(pasteText);
  };

  const handleManualSetup = () => {
    if (!jobTitle.trim()) {
      setFileError('Job Title is required.');
      return;
    }
    const manualParsed: ParsedJD = {
      jobTitle,
      department,
      seniorityLevel,
      requiredSkills: skills,
      niceToHaveSkills: [],
      requiredExperienceYears: experience || null,
      keyResponsibilities: [
        'Manage and deploy core platform code',
        'Ensure accessibility and user responsiveness',
        'Collaborate with multi-disciplinary engineering teams'
      ],
      cultureValues: ['collaborative culture', 'ownership mindset'],
      competencyCategories: { Core: skills },
      needsManualEntry: true,
    };
    setParsedJD(manualParsed);
    setEditDraft(manualParsed);
    setIsDoneParsing(true);
  };

  const handleAddSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setSkills(skills.filter((s) => s !== skill));
  };

  const handleGenerateQuestions = async () => {
    const jd = activePractice.parsedJD;
    if (!jd) return;

    setIsGeneratingQuestions(true);
    try {
      let questions: PracticeQuestion[] = [];
      
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-practice-questions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({ jd }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.questions)) {
            questions = data.questions;
          }
        }
      }

      // Safeguard / Fallback check
      if (questions.length === 0) {
        questions = generateFallbackQuestions(jd);
      }

      // Simple deduplication check
      const uniqueQuestions: PracticeQuestion[] = [];
      const texts = new Set<string>();
      questions.forEach((q) => {
        const normalized = q.text.toLowerCase().trim();
        if (!texts.has(normalized)) {
          texts.add(normalized);
          uniqueQuestions.push(q);
        }
      });

      setQuestions(uniqueQuestions);
      navigate('/practice/review-questions');
    } catch (e) {
      console.error('Failed question generation:', e);
      // Fallback to static generators
      setQuestions(generateFallbackQuestions(jd));
      navigate('/practice/review-questions');
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-cockpit-text">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Practice Setup: Upload Job Description</h1>
          <p className="mt-1 text-sm text-cockpit-text-muted">
            Upload the target Job Description (JD) you want to practice for. We will use this to generate relevant practice questions.
          </p>
        </div>
        <button
          onClick={() => {
            resetActivePractice();
            navigate('/');
          }}
          className="rounded-lg border border-cockpit-border-subtle bg-cockpit-surface px-4 py-2 text-sm font-medium hover:bg-cockpit-surface-raised cursor-pointer"
        >
          Cancel
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          {/* Main Info Card */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Role details</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label">
                  Job Title <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer"
                  className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none focus:ring-1 focus:ring-secondary-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Engineering"
                    className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label">Seniority Level</label>
                  <select
                    value={seniorityLevel}
                    onChange={(e) => setSeniorityLevel(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none"
                  >
                    <option value="Junior">Junior</option>
                    <option value="Mid-Level">Mid-Level</option>
                    <option value="Senior">Senior</option>
                    <option value="Lead/Staff">Lead/Staff</option>
                    <option value="Manager/Director">Manager/Director</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label">Required Skills</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                    placeholder="Press enter to add skill"
                    className="flex-1 rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2 text-sm focus:border-secondary-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="rounded-lg bg-secondary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-secondary-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary-500"
                  >
                    Add
                  </button>
                </div>
                {skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {skills.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-full bg-secondary-500/10 border border-secondary-500/20 px-2 py-0.5 text-xs text-secondary-300"
                      >
                        {s}
                        <button type="button" onClick={() => handleRemoveSkill(s)} className="text-secondary-400 hover:text-secondary-200">
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* JD Import Panel */}
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm">
            <div className="mb-4 flex border-b border-cockpit-border-subtle">
              <button
                onClick={() => setInputMode('upload')}
                className={`pb-2.5 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer ${
                  inputMode === 'upload' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
                }`}
              >
                Upload File (.pdf, .docx, .txt)
              </button>
              <button
                onClick={() => setInputMode('paste')}
                className={`pb-2.5 text-sm font-semibold border-b-2 px-4 transition-all cursor-pointer ${
                  inputMode === 'paste' ? 'border-secondary-500 text-secondary-400' : 'border-transparent text-cockpit-dim hover:text-cockpit-text-muted'
                }`}
              >
                Paste Job Description Text
              </button>
            </div>

            {inputMode === 'upload' ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center border-2 border-dashed border-cockpit-border-subtle hover:border-secondary-500/50 rounded-xl p-8 cursor-pointer bg-cockpit-bg/50 transition-colors"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  accept={ACCEPTED_EXTENSIONS}
                  className="hidden"
                />
                <Upload className="h-10 w-10 text-cockpit-dim mb-3" />
                <p className="text-sm font-medium">Click to upload your JD file</p>
                <p className="text-xs text-cockpit-dim mt-1">Supports PDF, DOCX, TXT up to 10MB</p>
              </div>
            ) : (
              <div className="space-y-4">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste the full job description text here..."
                  rows={8}
                  className="w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg p-3 text-sm focus:border-secondary-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    onClick={handlePasteSubmit}
                    disabled={!jobTitle.trim() || isParsing}
                    className="inline-flex items-center gap-2 rounded-xl bg-secondary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-secondary-700 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
                  >
                    {isParsing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Parse JD Text
                  </button>
                </div>
              </div>
            )}

            {fileName && <div className="mt-3 flex items-center gap-2 text-xs text-cockpit-dim"><FileText className="h-4 w-4 text-secondary-400" /> Loaded: {fileName}</div>}
            {fileError && <div className="mt-3 flex items-center gap-2 text-xs text-error"><AlertCircle className="h-4 w-4" /> {fileError}</div>}
            {isParsing && <div className="mt-3 flex items-center gap-2 text-xs text-secondary-400"><Loader2 className="h-4 w-4 animate-spin" /> Extracting details using Groq AI...</div>}
          </div>
        </div>

        {/* Preview Card */}
        <div className="space-y-6">
          <div className="rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 shadow-sm sticky top-6">
            <h3 className="text-md font-semibold text-cockpit-text flex items-center gap-2 mb-4">
              <Check className="h-5 w-5 text-secondary-400" />
              JD Preview & Confirm
            </h3>

            {activePractice.parsedJD ? (
              <div className="space-y-4 text-xs">
                <div>
                  <span className="block text-cockpit-dim">Job Title</span>
                  <span className="font-semibold">{activePractice.parsedJD.jobTitle}</span>
                </div>
                <div>
                  <span className="block text-cockpit-dim">Seniority / Dept</span>
                  <span>{activePractice.parsedJD.seniorityLevel} — {activePractice.parsedJD.department || 'N/A'}</span>
                </div>
                {activePractice.parsedJD.requiredSkills?.length > 0 && (
                  <div>
                    <span className="block text-cockpit-dim mb-1">Required Skills</span>
                    <div className="flex flex-wrap gap-1">
                      {activePractice.parsedJD.requiredSkills.map(s => (
                        <span key={s} className="rounded bg-cockpit-bg px-1.5 py-0.5 border border-cockpit-border-subtle">{s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {activePractice.parsedJD.keyResponsibilities?.length > 0 && (
                  <div>
                    <span className="block text-cockpit-dim mb-1">Key Responsibilities</span>
                    <ul className="list-disc list-inside space-y-1 text-cockpit-text-muted">
                      {activePractice.parsedJD.keyResponsibilities.slice(0, 3).map((r, i) => (
                        <li key={i} className="truncate">{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  onClick={handleGenerateQuestions}
                  disabled={isGeneratingQuestions}
                  className="w-full mt-4 inline-flex justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-secondary-600 to-success py-3 text-sm font-semibold text-white hover:from-secondary-700 hover:to-success/90 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-600"
                >
                  {isGeneratingQuestions ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating practice questions...
                    </>
                  ) : (
                    <>
                      Generate Practice Questions
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-cockpit-dim">
                <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-cockpit-dim" />
                Fill in Job Title and parse text or configure manually to preview the setup.
                <button
                  onClick={handleManualSetup}
                  disabled={!jobTitle.trim()}
                  className="w-full mt-4 inline-flex justify-center rounded-xl border border-cockpit-border-subtle bg-cockpit-surface py-2 text-xs font-semibold hover:bg-cockpit-surface-raised cursor-pointer disabled:opacity-40"
                >
                  Confirm manually with current inputs
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
