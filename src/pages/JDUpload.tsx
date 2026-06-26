import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  FileText,
  Edit3,
  Check,
  X,
  Loader2,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import { useSessionStore } from '../stores/sessionStore';
import type { ParsedJD } from '../types';
import AlertBanner from '../components/AlertBanner';
import Chip from '../components/Chip';
import Button from '../components/Button';
import Input from '../components/Input';

// ── Constants ────────────────────────────────────────────────────────────────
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

type JDInputMode = 'upload' | 'paste';

interface ParseResult extends Partial<ParsedJD> {
  success?: boolean;
  error?: string;
  parseWarnings?: string[];
  needsManualEntry?: boolean;
  sparseWarning?: boolean;
}

// ── Parse function (unchanged) ───────────────────────────────────────────────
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
    if (!mergedResult.jobTitle && chunkResult.jobTitle) mergedResult.jobTitle = chunkResult.jobTitle;
    if (!mergedResult.department && chunkResult.department) mergedResult.department = chunkResult.department;
    if (!mergedResult.seniorityLevel && chunkResult.seniorityLevel) mergedResult.seniorityLevel = chunkResult.seniorityLevel;
    if (!mergedResult.requiredExperienceYears && chunkResult.requiredExperienceYears) mergedResult.requiredExperienceYears = chunkResult.requiredExperienceYears;
    if (chunkResult.parseWarnings?.length) {
      mergedResult.parseWarnings = [...(mergedResult.parseWarnings || []), ...chunkResult.parseWarnings];
    }
    if (chunkResult.needsManualEntry) mergedResult.needsManualEntry = true;
  }

  mergedResult.success = true;
  return mergedResult;
}

// ── Step progress indicator ──────────────────────────────────────────────────
function StepProgress() {
  const steps = [
    { label: 'Job Details' },
    { label: 'Interview Setup' },
    { label: 'Live Interview' },
  ];
  const current = 1;

  return (
    <div className="mb-8 text-center">
      <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-cockpit-label">
        Step {current} of {steps.length} — Upload Job Description
      </p>
      <div className="flex items-center justify-center gap-0">
        {steps.map((step, idx) => {
          const num = idx + 1;
          const active = num === current;
          const done = num < current;
          return (
            <div key={num} className="flex items-center">
              {/* Connecting line before (except first) */}
              {idx > 0 && (
                <div
                  className={`h-px w-12 transition-colors ${done ? 'bg-primary-600' : 'bg-cockpit-border-subtle'}`}
                />
              )}
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
                    active
                      ? 'border-primary-600 bg-primary-600 text-white'
                      : done
                      ? 'border-primary-600 bg-primary-600/20 text-primary-400'
                      : 'border-cockpit-border bg-cockpit-surface-raised text-cockpit-dim'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : num}
                </div>
                <span
                  className={`text-[11px] font-medium ${active ? 'text-cockpit-text' : 'text-cockpit-dim'}`}
                >
                  {step.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Section card wrapper ─────────────────────────────────────────────────────
function SectionCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-cockpit-border-subtle bg-cockpit-surface p-6 ${className}`}
    >
      {children}
    </section>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function JDUpload() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    parsedJD,
    jdParsing,
    jdParsed,
    unsavedJDChanges,
    setParsedJD,
    setJDParsing,
    setJDParsed,
    setCandidateInfo,
    setUnsavedJDChanges,
  } = useSessionStore();

  const [inputMode, setInputMode] = useState<JDInputMode>('upload');
  const [dragOver, setDragOver] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [editingJD, setEditingJD] = useState(false);
  const [editDraft, setEditDraft] = useState<ParsedJD | null>(null);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [parsingStage, setParsingStage] = useState<'extracting' | 'parsing' | null>(null);

  // Unsaved changes modal
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [pendingNav, setPendingNav] = useState<string | null>(null);

  // JD form fields (before parse)
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [seniorityLevel, setSeniorityLevel] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [editSkillInput, setEditSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [experience, setExperience] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const canParse = jobTitle.trim().length > 0;

  // ── Handlers (preserved from original) ────────────────────────────────────
  const handleJDText = useCallback(
    async (text: string) => {
      setJDParsing(true);
      setJDParsed(false);
      setFileError(null);
      setParseWarnings([]);
      setParsingStage('extracting');

      // Simulate 2-stage parsing UI
      const stageTimer = setTimeout(() => setParsingStage('parsing'), 1200);

      try {
        const result = await parseJDText(text);
        clearTimeout(stageTimer);
        setParsingStage(null);

        const parsed: ParsedJD = {
          jobTitle: jobTitle || result.jobTitle || '',
          department: department || result.department || '',
          seniorityLevel: seniorityLevel || result.seniorityLevel || 'mid',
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
        setJDParsing(false);
        setJDParsed(true);
        setCandidateInfo({ roleApplyingFor: parsed.jobTitle });

        if (result.parseWarnings?.length) setParseWarnings(result.parseWarnings);
      } catch (err) {
        clearTimeout(stageTimer);
        setParsingStage(null);
        const message = err instanceof Error ? err.message : 'Failed to parse JD';
        setFileError(message);
        setJDParsing(false);

        if (jobTitle.trim()) {
          const manualParsed: ParsedJD = {
            jobTitle,
            department,
            seniorityLevel: seniorityLevel || 'mid',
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
          setJDParsed(true);
          setParseWarnings(['Parsing failed. Please enter skills and responsibilities manually.']);
        }
      }
    },
    [jobTitle, department, seniorityLevel, skills, experience, setParsedJD, setJDParsing, setJDParsed, setCandidateInfo]
  );

  const handleFile = useCallback(
    (file: File) => {
      setFileError(null);
      if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx|txt)$/i)) {
        setFileError('Unsupported file type. Please upload a .pdf, .docx, or .txt file.');
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setFileError('File exceeds 10MB limit. Please upload a smaller file.');
        return;
      }
      if (file.size === 0) {
        setFileError('File appears to be empty. Please upload a valid job description file.');
        return;
      }
      setFileName(file.name);
      setUnsavedJDChanges(true);

      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        handleJDText(text);
      };
      reader.onerror = () => {
        setFileError('Failed to read file. Please try again or paste the text directly.');
        setJDParsing(false);
      };
      reader.readAsText(file);
    },
    [handleJDText, setUnsavedJDChanges, setJDParsing]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handlePasteSubmit = () => {
    if (!canParse) return;
    if (!pasteText.trim() && !jobTitle.trim()) {
      setFormErrors(['Job Title is required']);
      return;
    }
    setFormErrors([]);
    setUnsavedJDChanges(true);
    handleJDText(pasteText);
  };

  const handleFormSubmit = () => {
    if (!jobTitle.trim()) {
      setFormErrors(['Job Title is required']);
      return;
    }
    setFormErrors([]);
    setUnsavedJDChanges(true);

    const manualParsed: ParsedJD = {
      jobTitle,
      department,
      seniorityLevel: seniorityLevel || 'mid',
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
    setJDParsed(true);
    setCandidateInfo({ roleApplyingFor: jobTitle });
  };

  const handleAddSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
      setUnsavedJDChanges(true);
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setSkills(skills.filter((s) => s !== skill));
    setUnsavedJDChanges(true);
  };

  const handleProceed = () => {
    if (unsavedJDChanges) {
      setShowUnsavedModal(true);
      setPendingNav('/setup');
      return;
    }
    navigate('/setup');
  };

  const confirmNav = () => {
    setUnsavedJDChanges(false);
    setShowUnsavedModal(false);
    if (pendingNav) navigate(pendingNav);
    setPendingNav(null);
  };

  const startEditing = () => {
    if (parsedJD) {
      setEditDraft({ ...parsedJD });
      setEditingJD(true);
    }
  };

  const saveEdits = () => {
    if (editDraft) {
      setParsedJD(editDraft);
      setCandidateInfo({ roleApplyingFor: editDraft.jobTitle });
    }
    setEditingJD(false);
  };

  const cancelEdits = () => {
    setEditingJD(false);
    setEditDraft(null);
  };

  const addEditSkill = (skill: string) => {
    if (editDraft && skill.trim() && !editDraft.requiredSkills.includes(skill.trim())) {
      setEditDraft({ ...editDraft, requiredSkills: [...editDraft.requiredSkills, skill.trim()] });
      setEditSkillInput('');
    }
  };

  const removeEditSkill = (skill: string) => {
    if (editDraft) {
      setEditDraft({ ...editDraft, requiredSkills: editDraft.requiredSkills.filter((s) => s !== skill) });
    }
  };

  // Shared select style
  const selectCls =
    'w-full rounded-lg border border-cockpit-border-subtle bg-cockpit-bg px-3 py-2.5 text-sm text-cockpit-text transition-all focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer';

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* ── Unsaved Changes Modal ────────────────────────────────────────────── */}
      {showUnsavedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cockpit-border bg-cockpit-surface p-6 shadow-2xl">
            <h3 className="text-base font-bold text-cockpit-text">Unsaved Changes</h3>
            <p className="mt-2 text-sm text-cockpit-text-muted leading-relaxed">
              You have unsaved changes to the job description. Discard them and proceed?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <Button
                variant="ghost"
                onClick={() => { setShowUnsavedModal(false); setPendingNav(null); }}
              >
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmNav}>
                Discard &amp; Proceed
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step progress ──────────────────────────────────────────────────── */}
      <StepProgress />

      {/* ── Job Details section ────────────────────────────────────────────── */}
      <SectionCard>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-cockpit-text">Job Details</h2>
            <p className="mt-0.5 text-xs text-cockpit-dim">
              Fill in manually or upload a JD file below to auto-extract.
            </p>
          </div>
        </div>

        {formErrors.length > 0 && (
          <div className="mb-4 space-y-2">
            {formErrors.map((err, i) => (
              <AlertBanner key={i} message={err} severity="danger" onDismiss={() => setFormErrors([])} />
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="job-title"
            label="Job Title *"
            placeholder="e.g. Senior Frontend Engineer"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
          />
          <Input
            id="department"
            label="Department"
            placeholder="e.g. Engineering"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
          <div className="w-full space-y-1.5 text-left">
            <label htmlFor="seniority" className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label select-none">
              Seniority Level
            </label>
            <select
              id="seniority"
              value={seniorityLevel}
              onChange={(e) => setSeniorityLevel(e.target.value)}
              className={selectCls}
            >
              <option value="">Select level</option>
              <option value="junior">Junior</option>
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
              <option value="lead">Lead</option>
              <option value="principal">Principal</option>
            </select>
          </div>
          <Input
            id="experience"
            label="Required Experience"
            placeholder="e.g. 5+ or 3–5 years"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
          />
        </div>

        {/* Skills */}
        <div className="mt-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label select-none mb-2">
            Required Skills (manual entry)
          </label>
          {skills.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {skills.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  variant="primary"
                  onRemove={() => handleRemoveSkill(s)}
                />
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                id="skill-input"
                placeholder="Add a skill and press Enter…"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddSkill()}
              />
            </div>
            <button
              type="button"
              onClick={handleAddSkill}
              className="shrink-0 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-4 text-sm font-medium text-cockpit-text-muted hover:bg-cockpit-surface-hover hover:text-cockpit-text transition-colors cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>

        {/* Manual entry CTA */}
        <div className="mt-5 pt-4 border-t border-cockpit-border-subtle">
          <Button
            variant="ghost"
            onClick={handleFormSubmit}
            disabled={!jobTitle.trim() || jdParsing}
          >
            Use Manual Entry (skip upload)
          </Button>
        </div>
      </SectionCard>

      {/* ── Upload / Paste section ─────────────────────────────────────────── */}
      <SectionCard className="mt-5">
        <h2 className="text-base font-bold text-cockpit-text mb-1">Auto-Extract from JD File</h2>
        <p className="text-xs text-cockpit-dim mb-4">
          Upload a file or paste text to automatically extract skills, responsibilities, and metadata.
        </p>

        {/* Mode tabs */}
        <div className="mb-5 flex gap-1 rounded-xl bg-cockpit-surface-raised p-1">
          {(['upload', 'paste'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setInputMode(mode)}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-500 ${
                inputMode === mode
                  ? 'bg-cockpit-surface text-cockpit-text shadow-sm border border-cockpit-border-subtle'
                  : 'text-cockpit-dim hover:text-cockpit-text-muted'
              }`}
            >
              {mode === 'upload' ? 'Upload File' : 'Paste Text'}
            </button>
          ))}
        </div>

        {inputMode === 'upload' ? (
          <div>
            {/* Drop zone */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload job description file"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-all focus-visible:outline-2 focus-visible:outline-primary-500 ${
                dragOver
                  ? 'border-primary-500 bg-primary-500/5'
                  : 'border-cockpit-border-subtle bg-cockpit-surface-raised hover:border-primary-400 hover:bg-cockpit-surface-hover'
              }`}
            >
              {jdParsing ? (
                <>
                  <Loader2 className="h-10 w-10 animate-spin text-primary-400 mb-3" />
                  <p className="text-sm font-semibold text-cockpit-text">
                    {parsingStage === 'parsing' ? 'Parsing skills…' : 'Extracting JD…'}
                  </p>
                  <p className="mt-1 text-xs text-cockpit-dim">This usually takes a few seconds</p>
                </>
              ) : fileName && jdParsed ? (
                <>
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-success/10">
                    <FileText className="h-6 w-6 text-success" />
                  </div>
                  <p className="text-sm font-semibold text-cockpit-text flex items-center gap-2">
                    {fileName}
                    <Check className="h-4 w-4 text-success shrink-0" />
                  </p>
                  <p className="mt-1 text-xs text-cockpit-dim">Successfully parsed · click to replace</p>
                </>
              ) : (
                <>
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-cockpit-border-subtle bg-cockpit-surface">
                    <Upload className="h-6 w-6 text-cockpit-dim" />
                  </div>
                  <p className="text-sm font-semibold text-cockpit-text">Drag &amp; drop or click to upload</p>
                  <p className="mt-1 text-xs text-cockpit-dim">PDF, DOCX or TXT · Max 10 MB</p>
                </>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              className="hidden"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFile(file); }}
            />
          </div>
        ) : (
          /* Paste mode */
          <div className="space-y-3">
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste the job description text here…"
              rows={7}
              className="w-full rounded-xl border border-cockpit-border-subtle bg-cockpit-bg p-4 text-sm text-cockpit-text placeholder-cockpit-dim resize-none transition-all focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
            <Button
              onClick={handlePasteSubmit}
              disabled={!canParse || jdParsing}
              loading={jdParsing}
            >
              {jdParsing ? 'Parsing…' : 'Parse JD Text'}
            </Button>
          </div>
        )}

        {/* File error (parse failure → danger) */}
        {fileError && (
          <div className="mt-4">
            <AlertBanner
              message={fileError}
              severity="danger"
              onDismiss={() => setFileError(null)}
            />
          </div>
        )}
      </SectionCard>

      {/* ── Parse warnings ────────────────────────────────────────────────── */}
      {parseWarnings.length > 0 && (
        <div className="mt-4 space-y-2">
          {parseWarnings.map((w, i) => (
            <AlertBanner
              key={i}
              message={w}
              severity={w.toLowerCase().includes('scanned') ? 'warning' : w.toLowerCase().includes('fail') ? 'danger' : 'info'}
            />
          ))}
        </div>
      )}

      {/* ── Parsing in progress skeleton ──────────────────────────────────── */}
      {jdParsing && (
        <SectionCard className="mt-5">
          <div className="flex items-center gap-3 mb-4">
            <Loader2 className="h-5 w-5 animate-spin text-primary-400 shrink-0" />
            <span className="text-sm font-medium text-cockpit-text-muted">
              {parsingStage === 'parsing' ? 'Parsing skills…' : 'Extracting JD…'}
            </span>
          </div>
          <div className="space-y-3">
            <div className="h-5 w-52 animate-pulse rounded-lg bg-cockpit-surface-raised" />
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-4 w-full animate-pulse rounded-lg bg-cockpit-surface-raised" style={{ width: `${85 - i * 10}%` }} />
            ))}
          </div>
        </SectionCard>
      )}

      {/* ── Parsed JD Preview ─────────────────────────────────────────────── */}
      {jdParsed && parsedJD && !jdParsing && (
        <SectionCard className="mt-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-cockpit-text">Parsed JD Summary</h2>
              <p className="mt-0.5 text-xs text-cockpit-dim">Review and edit the extracted data before proceeding.</p>
            </div>
            <div className="flex items-center gap-2">
              {editingJD ? (
                <>
                  <Button variant="ghost" onClick={cancelEdits} className="!px-3 !py-1.5 !text-xs">
                    <X className="h-3.5 w-3.5" /> Cancel
                  </Button>
                  <Button onClick={saveEdits} className="!px-3 !py-1.5 !text-xs">
                    <Check className="h-3.5 w-3.5" /> Save
                  </Button>
                </>
              ) : (
                <Button variant="ghost" onClick={startEditing} className="!px-3 !py-1.5 !text-xs">
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </Button>
              )}
            </div>
          </div>

          {/* Metadata grid */}
          <div className="grid gap-4 sm:grid-cols-2 mb-5">
            {/* Job Title */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-1.5">
                Job Title
              </label>
              {editingJD ? (
                <Input
                  id="edit-job-title"
                  value={editDraft?.jobTitle ?? ''}
                  onChange={(e) => editDraft && setEditDraft({ ...editDraft, jobTitle: e.target.value })}
                />
              ) : (
                <p className="text-sm font-semibold text-cockpit-text">{parsedJD.jobTitle}</p>
              )}
            </div>
            {/* Department */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-1.5">
                Department
              </label>
              {editingJD ? (
                <Input
                  id="edit-department"
                  value={editDraft?.department ?? ''}
                  onChange={(e) => editDraft && setEditDraft({ ...editDraft, department: e.target.value })}
                />
              ) : (
                <p className="text-sm text-cockpit-text">{parsedJD.department || '—'}</p>
              )}
            </div>
            {/* Seniority */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-1.5">
                Seniority
              </label>
              {editingJD ? (
                <Input
                  id="edit-seniority"
                  value={editDraft?.seniorityLevel ?? ''}
                  onChange={(e) => editDraft && setEditDraft({ ...editDraft, seniorityLevel: e.target.value })}
                />
              ) : (
                <p className="text-sm text-cockpit-text capitalize">{parsedJD.seniorityLevel}</p>
              )}
            </div>
            {/* Experience */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-1.5">
                Required Experience
              </label>
              {editingJD ? (
                <Input
                  id="edit-experience"
                  value={editDraft?.requiredExperienceYears ?? ''}
                  onChange={(e) =>
                    editDraft && setEditDraft({ ...editDraft, requiredExperienceYears: e.target.value })
                  }
                />
              ) : (
                <p className="text-sm text-cockpit-text">{parsedJD.requiredExperienceYears ?? '—'}</p>
              )}
            </div>
          </div>

          {/* Required Skills */}
          <div className="mb-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-2">
              Required Skills
            </label>
            <div className="flex flex-wrap gap-2">
              {(editingJD ? editDraft?.requiredSkills ?? [] : parsedJD.requiredSkills).map((skill, i) => (
                <Chip
                  key={`${skill}-${i}`}
                  label={skill}
                  variant="primary"
                  onRemove={editingJD ? () => removeEditSkill(skill) : undefined}
                />
              ))}
            </div>
            {editingJD && (
              <div className="mt-3 flex gap-2">
                <div className="flex-1">
                  <Input
                    id="edit-skill-input"
                    placeholder="Add skill and press Enter…"
                    value={editSkillInput}
                    onChange={(e) => setEditSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addEditSkill(editSkillInput);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => addEditSkill(editSkillInput)}
                  className="shrink-0 rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised px-4 text-sm font-medium text-cockpit-text-muted hover:bg-cockpit-surface-hover hover:text-cockpit-text transition-colors cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {/* Key Responsibilities */}
          {parsedJD.keyResponsibilities.length > 0 && (
            <div className="mb-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-2">
                Key Responsibilities
              </label>
              <ul className="space-y-1.5">
                {parsedJD.keyResponsibilities.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-cockpit-text-muted">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Culture & Values */}
          {parsedJD.cultureValues && parsedJD.cultureValues.length > 0 && (
            <div className="mb-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-2">
                Culture &amp; Values
              </label>
              <div className="flex flex-wrap gap-2">
                {parsedJD.cultureValues.map((val, i) => (
                  <Chip key={i} label={val} variant="secondary" />
                ))}
              </div>
            </div>
          )}

          {/* Competency Categories — collapsible */}
          {parsedJD.competencyCategories && Object.keys(parsedJD.competencyCategories).length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label mb-2">
                Competency Categories
              </label>
              <div className="space-y-2">
                {Object.entries(parsedJD.competencyCategories).map(([cat, catSkills]) => (
                  <details
                    key={cat}
                    className="group rounded-lg border border-cockpit-border-subtle bg-cockpit-surface-raised overflow-hidden"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-cockpit-text-muted hover:text-cockpit-text transition-colors select-none">
                      <span>{cat}</span>
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-cockpit-border-subtle px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(catSkills as string[]).map((s, si) => (
                          <Chip key={si} label={s} variant="neutral" />
                        ))}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}
        </SectionCard>
      )}

      {/* ── Bottom sticky action ──────────────────────────────────────────── */}
      <div className="sticky bottom-0 mt-6 -mx-4 bg-cockpit-bg/95 backdrop-blur-md px-4 py-4 border-t border-cockpit-border-subtle">
        <Button
          onClick={handleProceed}
          disabled={!jdParsed}
          className="w-full justify-center"
        >
          Continue to Interview Setup
          <ArrowRight className="h-4 w-4" />
        </Button>
        {!jdParsed && (
          <p className="mt-2 text-center text-xs text-cockpit-dim">
            {!jobTitle.trim()
              ? 'Enter a Job Title to enable manual entry, or upload/paste a JD file to parse.'
              : 'Waiting for JD to be parsed or manually submitted…'}
          </p>
        )}
      </div>
    </div>
  );
}
