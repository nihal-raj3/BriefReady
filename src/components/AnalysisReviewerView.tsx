import { Fragment, useState, type FormEvent } from 'react';
import type {
  ConfirmedItem,
  MissingItem,
  ProjectAnalysis,
  RequirementCategory,
  ReviewStatus,
  TwinNode,
  UnclearItem,
  UserProfile,
  ViewId,
} from '../types';
import { generateBriefApi } from '../utils/api';
import { exportProjectBriefPdf } from '../utils/pdfExport';

interface AnalysisReviewerViewProps {
  analysis: ProjectAnalysis;
  requestText: string;
  onRequestTextChange: (val: string) => void;
  onAnalyze: () => Promise<void>;
  analyzing: boolean;
  analyzeError: string | null;
  onLoadSample: (key: 'ecommerce' | 'portfolio' | 'booking') => void;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
  onSaveLocal: () => void;
  savedNotice: boolean;
  onNavigate: (view: ViewId) => void;
  profile: UserProfile;
}

const CATEGORIES: RequirementCategory[] = [
  'Objective',
  'Deliverable',
  'Feature',
  'Constraint',
  'Deadline',
  'Responsibility',
  'Technology',
  'Dependency',
  'Acceptance Criteria',
];

type HighlightSegment = { text: string; type: 'plain' | 'focused' | 'confirmed' | 'unclear' };

function buildHighlightedSegments(
  raw: string,
  activeQuote: string,
  confirmedQuotes: string[],
  unclearQuotes: string[]
): HighlightSegment[] {
  if (!raw.trim()) return [];
  const matches: Array<{ start: number; end: number; type: 'focused' | 'confirmed' | 'unclear' }> = [];

  const collect = (phrase: string, type: 'focused' | 'confirmed' | 'unclear') => {
    const clean = phrase.trim();
    if (!clean) return;
    const lowerRaw = raw.toLowerCase();
    const lowerClean = clean.toLowerCase();
    let idx = lowerRaw.indexOf(lowerClean);
    while (idx !== -1) {
      matches.push({ start: idx, end: idx + clean.length, type });
      idx = lowerRaw.indexOf(lowerClean, idx + clean.length);
    }
  };

  if (activeQuote) {
    collect(activeQuote, 'focused');
  } else {
    confirmedQuotes.forEach((q) => collect(q, 'confirmed'));
    unclearQuotes.forEach((q) => collect(q, 'unclear'));
  }

  if (matches.length === 0) {
    return [{ text: raw, type: 'plain' }];
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping: typeof matches = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start >= cursor) {
      nonOverlapping.push(m);
      cursor = m.end;
    }
  }

  const segments: HighlightSegment[] = [];
  let pos = 0;
  for (const m of nonOverlapping) {
    if (m.start > pos) {
      segments.push({ text: raw.slice(pos, m.start), type: 'plain' });
    }
    segments.push({ text: raw.slice(m.start, m.end), type: m.type });
    pos = m.end;
  }
  if (pos < raw.length) {
    segments.push({ text: raw.slice(pos), type: 'plain' });
  }
  return segments;
}

function reviewBadgeMeta(status: ReviewStatus): { label: string; className: string } {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified in source',
        className: 'text-light-secondary dark:text-dark-secondary',
      };
    case 'user_confirmed':
      return {
        label: 'User confirmed',
        className: 'text-light-secondary dark:text-dark-secondary',
      };
    case 'flagged_unverified':
      return {
        label: 'Flagged — verify quote',
        className: 'text-light-error dark:text-dark-error',
      };
    default:
      return {
        label: 'Needs review',
        className: 'text-warning dark:text-dark-primary',
      };
  }
}

function recomputeEvidenceAudit(
  confirmed: ConfirmedItem[],
  unclear: UnclearItem[]
): ProjectAnalysis['evidenceAudit'] {
  const all = [...confirmed, ...unclear];
  const unverifiedItems: string[] = [];
  let verifiedCount = 0;
  for (const item of all) {
    if (item.reviewStatus === 'flagged_unverified') {
      unverifiedItems.push(`${item.id}: ${item.title}`);
    } else {
      verifiedCount += 1;
    }
  }
  return {
    totalChecked: all.length,
    verifiedCount,
    flaggedCount: unverifiedItems.length,
    unverifiedItems,
  };
}

function syncTwinStatus(
  nodes: TwinNode[],
  reqId: string,
  title: string,
  newStatus: TwinNode['status']
): TwinNode[] {
  let matched = false;
  const updated = nodes.map((n) => {
    if (n.reqId === reqId || n.label.toLowerCase() === title.toLowerCase()) {
      matched = true;
      return { ...n, status: newStatus };
    }
    return n;
  });
  if (!matched) {
    updated.push({
      key: `node-${Date.now()}`,
      reqId,
      nodeType: newStatus === 'Confirmed' ? 'Feature' : 'Dependency',
      label: title,
      status: newStatus,
      edgeLabel: newStatus === 'Confirmed' ? 'confirmed scope' : 'requires decision',
      quote: '',
      description: `Synced from requirement ${reqId}.`,
      dependencies: [nodes[0]?.key || 'core'],
    });
  }
  return updated;
}

export function AnalysisReviewerView({
  analysis,
  requestText,
  onRequestTextChange,
  onAnalyze,
  analyzing,
  analyzeError,
  onLoadSample,
  onUpdateAnalysis,
  onSaveLocal,
  savedNotice,
  onNavigate,
  profile,
}: AnalysisReviewerViewProps) {
  const [activeQuote, setActiveQuote] = useState<string>('');
  const [isEditingBrief, setIsEditingBrief] = useState(false);
  const [activeTab, setActiveTab] = useState<'brief' | 'checklist' | 'questions'>('brief');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [draftStatus, setDraftStatus] = useState('Draft ready');
  const [regeneratingBrief, setRegeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // Inline requirement editing state
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');

  // Add manual requirement state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newBucket, setNewBucket] = useState<'confirmed' | 'unclear' | 'missing'>('confirmed');
  const [newCategory, setNewCategory] = useState<RequirementCategory>('Feature');
  const [newTitle, setNewTitle] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [newNote, setNewNote] = useState('');

  const cCount = analysis.confirmed.length;
  const uCount = analysis.unclear.length;
  const mCount = analysis.missing.length;
  const total = Math.max(1, cCount + uCount + mCount);
  const unresolved = uCount + mCount;

  const segments = buildHighlightedSegments(
    requestText,
    activeQuote,
    analysis.confirmed.map((c) => c.quote),
    analysis.unclear.map((u) => u.quote)
  );

  const startEdit = (key: string, title: string, note: string) => {
    setEditingKey(key);
    setEditTitle(title);
    setEditNote(note);
  };

  const saveEdit = (bucket: 'confirmed' | 'unclear' | 'missing', idx: number) => {
    const cleanTitle = editTitle.trim();
    const cleanNote = editNote.trim();
    if (!cleanTitle) return;

    if (bucket === 'confirmed') {
      const nextConfirmed = analysis.confirmed.map((item, i) =>
        i === idx ? { ...item, title: cleanTitle, note: cleanNote || item.note } : item
      );
      onUpdateAnalysis({
        ...analysis,
        confirmed: nextConfirmed,
        updatedAt: new Date().toISOString(),
      });
    } else if (bucket === 'unclear') {
      const nextUnclear = analysis.unclear.map((item, i) =>
        i === idx ? { ...item, title: cleanTitle, note: cleanNote || item.note } : item
      );
      onUpdateAnalysis({
        ...analysis,
        unclear: nextUnclear,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const nextMissing = analysis.missing.map((item, i) =>
        i === idx ? { ...item, title: cleanTitle, note: cleanNote || item.note } : item
      );
      onUpdateAnalysis({
        ...analysis,
        missing: nextMissing,
        updatedAt: new Date().toISOString(),
      });
    }
    setEditingKey(null);
    setDraftStatus('Requirement updated');
  };

  const handleConfirmUnclear = (idx: number) => {
    const item = analysis.unclear[idx];
    if (!item) return;
    const nextUnclear = analysis.unclear.filter((_, i) => i !== idx);
    const newId = `REQ-${String(analysis.confirmed.length + 1).padStart(3, '0')}`;
    const nextConfirmed: ConfirmedItem[] = [
      ...analysis.confirmed,
      {
        id: newId,
        category: item.category,
        conf: 'User',
        title: item.title,
        quote: item.quote,
        note: item.note || 'Confirmed manually by reviewer.',
        reviewStatus: 'user_confirmed',
      },
    ];
    onUpdateAnalysis({
      ...analysis,
      confirmed: nextConfirmed,
      unclear: nextUnclear,
      twinNodes: syncTwinStatus(analysis.twinNodes, item.id, item.title, 'Confirmed'),
      evidenceAudit: recomputeEvidenceAudit(nextConfirmed, nextUnclear),
      updatedAt: new Date().toISOString(),
    });
    setDraftStatus('Reclassified to Confirmed');
  };

  const handleDemoteConfirmedToUnclear = (idx: number) => {
    const item = analysis.confirmed[idx];
    if (!item) return;
    const nextConfirmed = analysis.confirmed.filter((_, i) => i !== idx);
    const newId = `UNC-${String(analysis.unclear.length + 1).padStart(3, '0')}`;
    const nextUnclear: UnclearItem[] = [
      ...analysis.unclear,
      {
        id: newId,
        category: item.category,
        tag: 'Needs clarification',
        title: item.title,
        quote: item.quote,
        note: item.note || 'Marked unclear by reviewer for client follow-up.',
        reviewStatus: item.reviewStatus === 'flagged_unverified' ? 'flagged_unverified' : 'needs_review',
      },
    ];
    onUpdateAnalysis({
      ...analysis,
      confirmed: nextConfirmed,
      unclear: nextUnclear,
      twinNodes: syncTwinStatus(analysis.twinNodes, item.id, item.title, 'Unclear'),
      evidenceAudit: recomputeEvidenceAudit(nextConfirmed, nextUnclear),
      updatedAt: new Date().toISOString(),
    });
    setDraftStatus('Moved to Unclear');
  };

  const handleMoveUnclearToMissing = (idx: number) => {
    const item = analysis.unclear[idx];
    if (!item) return;
    const nextUnclear = analysis.unclear.filter((_, i) => i !== idx);
    const newId = `MIS-${String(analysis.missing.length + 1).padStart(3, '0')}`;
    const nextMissing: MissingItem[] = [
      ...analysis.missing,
      {
        id: newId,
        category: item.category,
        title: item.title,
        note: item.note || 'Marked missing decision by reviewer — confirm with client.',
        reviewStatus: 'needs_review',
      },
    ];
    onUpdateAnalysis({
      ...analysis,
      unclear: nextUnclear,
      missing: nextMissing,
      twinNodes: syncTwinStatus(analysis.twinNodes, item.id, item.title, 'Proposed / Missing'),
      evidenceAudit: recomputeEvidenceAudit(analysis.confirmed, nextUnclear),
      updatedAt: new Date().toISOString(),
    });
    setDraftStatus('Moved to Missing');
  };

  const handleConfirmMissing = (idx: number) => {
    const item = analysis.missing[idx];
    if (!item) return;
    const nextMissing = analysis.missing.filter((_, i) => i !== idx);
    const newId = `REQ-${String(analysis.confirmed.length + 1).padStart(3, '0')}`;
    const nextConfirmed: ConfirmedItem[] = [
      ...analysis.confirmed,
      {
        id: newId,
        category: item.category,
        conf: 'User',
        title: item.title,
        quote: '',
        note: item.note || 'Resolved and confirmed manually by reviewer.',
        reviewStatus: 'user_confirmed',
      },
    ];
    onUpdateAnalysis({
      ...analysis,
      confirmed: nextConfirmed,
      missing: nextMissing,
      twinNodes: syncTwinStatus(analysis.twinNodes, item.id, item.title, 'Confirmed'),
      evidenceAudit: recomputeEvidenceAudit(nextConfirmed, analysis.unclear),
      updatedAt: new Date().toISOString(),
    });
    setDraftStatus('Missing decision resolved');
  };

  const handleAddRequirement = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const note = newNote.trim() || 'Added manually during human review.';
    const quote = newQuote.trim();
    const quoteMatchesSource =
      quote.length > 0 && requestText.toLowerCase().includes(quote.toLowerCase());

    if (newBucket === 'confirmed') {
      const id = `REQ-${String(analysis.confirmed.length + 1).padStart(3, '0')}`;
      const nextConfirmed: ConfirmedItem[] = [
        ...analysis.confirmed,
        {
          id,
          category: newCategory,
          conf: 'User',
          title,
          quote,
          note,
          reviewStatus: quote ? (quoteMatchesSource ? 'verified' : 'flagged_unverified') : 'user_confirmed',
        },
      ];
      onUpdateAnalysis({
        ...analysis,
        confirmed: nextConfirmed,
        twinNodes: syncTwinStatus(analysis.twinNodes, id, title, 'Confirmed'),
        evidenceAudit: recomputeEvidenceAudit(nextConfirmed, analysis.unclear),
        updatedAt: new Date().toISOString(),
      });
    } else if (newBucket === 'unclear') {
      const id = `UNC-${String(analysis.unclear.length + 1).padStart(3, '0')}`;
      const nextUnclear: UnclearItem[] = [
        ...analysis.unclear,
        {
          id,
          category: newCategory,
          tag: 'Needs clarification',
          title,
          quote,
          note,
          reviewStatus: quote ? (quoteMatchesSource ? 'verified' : 'flagged_unverified') : 'needs_review',
        },
      ];
      onUpdateAnalysis({
        ...analysis,
        unclear: nextUnclear,
        twinNodes: syncTwinStatus(analysis.twinNodes, id, title, 'Unclear'),
        evidenceAudit: recomputeEvidenceAudit(analysis.confirmed, nextUnclear),
        updatedAt: new Date().toISOString(),
      });
    } else {
      const id = `MIS-${String(analysis.missing.length + 1).padStart(3, '0')}`;
      const nextMissing: MissingItem[] = [
        ...analysis.missing,
        {
          id,
          category: newCategory,
          title,
          note,
          reviewStatus: 'needs_review',
        },
      ];
      onUpdateAnalysis({
        ...analysis,
        missing: nextMissing,
        twinNodes: syncTwinStatus(analysis.twinNodes, id, title, 'Proposed / Missing'),
        updatedAt: new Date().toISOString(),
      });
    }

    setNewTitle('');
    setNewQuote('');
    setNewNote('');
    setShowAddForm(false);
    setDraftStatus('Requirement added');
  };

  const handleBriefFieldChange = (idx: number, value: string) => {
    const nextBrief = analysis.brief.map((f, i) => (i === idx ? { ...f, value } : f));
    onUpdateAnalysis({ ...analysis, brief: nextBrief, updatedAt: new Date().toISOString() });
    setDraftStatus('Edited locally');
  };

  const handleBriefStatusChange = (idx: number, status: 'Confirmed' | 'Unclear' | 'Missing') => {
    const nextBrief = analysis.brief.map((f, i) => (i === idx ? { ...f, status } : f));
    onUpdateAnalysis({ ...analysis, brief: nextBrief, updatedAt: new Date().toISOString() });
    setDraftStatus('Brief status updated');
  };

  const handleRegenerateBrief = async () => {
    setRegeneratingBrief(true);
    setBriefError(null);
    try {
      const res = await generateBriefApi({
        requestText: requestText.trim() || analysis.text,
        title: analysis.title,
        confirmedRequirements: analysis.confirmed,
        unclearRequirements: analysis.unclear,
        missingDecisions: analysis.missing,
      });
      onUpdateAnalysis({
        ...analysis,
        brief: res.brief,
        updatedAt: new Date().toISOString(),
      });
      setDraftStatus('Brief regenerated from current scope');
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Could not regenerate brief.');
    } finally {
      setRegeneratingBrief(false);
    }
  };

  const handleChecklistToggle = (idx: number) => {
    const nextChecklist = analysis.checklist.map((item, i) =>
      i === idx ? { ...item, checked: !item.checked } : item
    );
    onUpdateAnalysis({ ...analysis, checklist: nextChecklist, updatedAt: new Date().toISOString() });
  };

  const handleCopyActive = () => {
    let output = '';
    if (activeTab === 'brief') {
      output =
        `PROJECT BRIEF (${analysis.title})\n` +
        analysis.brief.map((b) => `${b.label} [${b.status}]: ${b.value}`).join('\n');
    } else if (activeTab === 'checklist') {
      output =
        'DELIVERABLES CHECKLIST\n' +
        analysis.checklist.map((c) => `[${c.checked ? 'x' : ' '}] ${c.text} (${c.tag})`).join('\n');
    } else {
      output =
        'CLIENT CLARIFICATION QUESTIONS\n' +
        analysis.questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`).join('\n');
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(output).catch(() => {});
    }
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 1500);
  };

  const copyLabel =
    copyFeedback
      ? 'Copied!'
      : activeTab === 'brief'
        ? 'Copy brief'
        : activeTab === 'checklist'
          ? 'Copy checklist'
          : 'Copy questions';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Request Input & Overview Section */}
      <section
        aria-labelledby="request-input-heading"
        className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="client-request-input"
                id="request-input-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                AI Requirement Intelligence Engine
              </label>
              <span
                className={`font-label text-label-sm px-2 py-0.5 rounded border ${
                  analysis.isDemo
                    ? 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    : 'bg-light-secondary-container/30 dark:bg-dark-secondary-container/30 border-light-secondary/40 dark:border-dark-secondary/40 text-light-secondary dark:text-dark-secondary'
                }`}
              >
                {analysis.isDemo ? 'Demo Example' : 'AI-Analyzed · Human Review Required'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Paste a client request. Click any requirement below to highlight its exact source phrase.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Samples:
            </span>
            {(
              [
                { key: 'ecommerce', label: 'E-commerce (Demo)' },
                { key: 'portfolio', label: 'Agency Portfolio' },
                { key: 'booking', label: 'Booking App' },
              ] as const
            ).map((s) => {
              const active = analysis.sampleKey === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setActiveQuote('');
                    onLoadSample(s.key);
                    setDraftStatus('Demo sample loaded');
                  }}
                  className={`px-3 py-1 rounded-md font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
          <div className="lg:col-span-8 flex flex-col gap-gutter-sm">
            <textarea
              id="client-request-input"
              rows={4}
              maxLength={8000}
              value={requestText}
              onChange={(e) => onRequestTextChange(e.target.value)}
              placeholder="Paste the original client request here (from email, WhatsApp, or freelance brief)..."
              className="w-full rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
            />

            {/* Live Evidence Highlighter Strip */}
            <div className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary shrink-0 pt-0.5">
                Source text:
              </span>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty flex-1">
                {segments.length === 0 ? (
                  'Paste a client request above to inspect phrase-level evidence.'
                ) : (
                  <>
                    &ldquo;
                    {segments.map((seg, i) => {
                      if (seg.type === 'focused') {
                        return (
                          <mark
                            key={i}
                            className="bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-1.5 py-0.5 rounded-sm font-semibold"
                          >
                            {seg.text}
                          </mark>
                        );
                      }
                      if (seg.type === 'confirmed') {
                        return (
                          <mark
                            key={i}
                            className="bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container px-1 rounded-sm"
                          >
                            {seg.text}
                          </mark>
                        );
                      }
                      if (seg.type === 'unclear') {
                        return (
                          <mark
                            key={i}
                            className="bg-warning-container text-on-warning-container px-1 rounded-sm"
                          >
                            {seg.text}
                          </mark>
                        );
                      }
                      return <Fragment key={i}>{seg.text}</Fragment>;
                    })}
                    &rdquo;
                  </>
                )}
              </p>
              {activeQuote && (
                <button
                  type="button"
                  onClick={() => setActiveQuote('')}
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant underline shrink-0 cursor-pointer"
                >
                  Clear focus
                </button>
              )}
            </div>

            {/* Privacy & Human Oversight Notice */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-body text-body-sm inline-flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  shield
                </span>
                <span>
                  Avoid pasting personal data. Text is sent to Gemini API only when you click Analyze and is not saved on the server.
                </span>
              </span>
              <span className="font-label text-label-sm tabular-nums shrink-0">
                {requestText.length} / 8,000 chars
              </span>
            </div>
          </div>

          {/* Right Analysis Overview Box */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Analysis overview
                </span>
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary tabular-nums">
                  {unresolved} unresolved
                </span>
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm">
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm flex flex-col items-center">
                  <span className="font-headline text-headline-md text-light-secondary dark:text-dark-secondary tabular-nums">
                    {cCount}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Confirmed
                  </span>
                </div>
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm flex flex-col items-center">
                  <span className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                    {uCount}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Unclear
                  </span>
                </div>
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-sm flex flex-col items-center">
                  <span className="font-headline text-headline-md text-light-error dark:text-dark-error tabular-nums">
                    {mCount}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Missing
                  </span>
                </div>
              </div>

              {/* Scope Completeness Indicator */}
              <div className="flex flex-col gap-gutter-xs pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Scope completeness
                  </span>
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {cCount} / {total} decided · Risk {analysis.riskReport.overallScore}/100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden flex">
                  <div
                    className="bg-light-secondary dark:bg-dark-secondary h-full transition-all duration-300"
                    style={{ width: `${(cCount / total) * 100}%` }}
                  />
                  <div
                    className="bg-warning h-full transition-all duration-300"
                    style={{ width: `${(uCount / total) * 100}%` }}
                  />
                  <div
                    className="bg-light-error dark:bg-dark-error h-full transition-all duration-300"
                    style={{ width: `${(mCount / total) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {analyzeError && (
                <p className="font-body text-body-sm text-light-error dark:text-dark-error bg-light-error-container/30 dark:bg-dark-error-container/40 px-3 py-2 rounded">
                  {analyzeError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSaveLocal}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0 hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {savedNotice ? 'check' : 'bookmark_add'}
                  </span>
                  <span>{savedNotice ? 'Saved' : 'Save local'}</span>
                </button>

                <button
                  type="button"
                  disabled={analyzing || !requestText.trim()}
                  onClick={() => {
                    setActiveQuote('');
                    onAnalyze();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {analyzing ? 'hourglass_top' : 'auto_awesome'}
                  </span>
                  <span>{analyzing ? 'Analyzing...' : 'Analyze Request'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three-Column Evidence Triage Board */}
      <section aria-labelledby="triage-heading" className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2
              id="triage-heading"
              className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Evidence-based requirement triage
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Backend evidence check:{' '}
              <span className="font-label text-light-secondary dark:text-dark-secondary tabular-nums">
                {analysis.evidenceAudit.verifiedCount} / {analysis.evidenceAudit.totalChecked} quotes verified
              </span>
              {analysis.evidenceAudit.flaggedCount > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="font-label text-light-error dark:text-dark-error tabular-nums">
                    {analysis.evidenceAudit.flaggedCount} flagged for manual review
                  </span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-label-lg hover:border-light-primary dark:hover:border-dark-primary cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {showAddForm ? 'close' : 'add'}
            </span>
            <span>{showAddForm ? 'Cancel' : 'Add requirement'}</span>
          </button>
        </div>

        {/* Manual Requirement Addition Drawer */}
        {showAddForm && (
          <form
            onSubmit={handleAddRequirement}
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary/50 dark:border-dark-primary/50 p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-sm"
          >
            <div className="md:col-span-3 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Classification
              </label>
              <select
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as 'confirmed' | 'unclear' | 'missing')}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="confirmed">Confirmed</option>
                <option value="unclear">Unclear</option>
                <option value="missing">Missing decision</option>
              </select>
            </div>
            <div className="md:col-span-3 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as RequirementCategory)}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-6 flex flex-col gap-1">
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Requirement title
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Stripe checkout integration"
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
            {newBucket !== 'missing' && (
              <div className="md:col-span-5 flex flex-col gap-1">
                <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Exact source quote (optional)
                </label>
                <input
                  type="text"
                  value={newQuote}
                  onChange={(e) => setNewQuote(e.target.value)}
                  placeholder="Verbatim phrase from client text"
                  className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            )}
            <div className={`${newBucket !== 'missing' ? 'md:col-span-5' : 'md:col-span-10'} flex flex-col gap-1`}>
              <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Explanation / review note
              </label>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Why this item is confirmed, unclear, or missing"
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer hover:opacity-90"
              >
                Save item
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {/* Column 1: Confirmed */}
          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md h-full">
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-secondary dark:text-dark-secondary">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
                <span>CONFIRMED ({cCount})</span>
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Verified quote
              </span>
            </header>
            <div className="flex flex-col gap-gutter-sm">
              {analysis.confirmed.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">
                  No confirmed requirements yet.
                </p>
              ) : (
                analysis.confirmed.map((item, idx) => {
                  const selected = activeQuote === item.quote && Boolean(item.quote);
                  const cardKey = `c-${item.id}-${idx}`;
                  const isEditing = editingKey === cardKey;
                  const badge = reviewBadgeMeta(item.reviewStatus);
                  return (
                    <div
                      key={cardKey}
                      onClick={() => {
                        if (!isEditing && item.quote) {
                          setActiveQuote(selected ? '' : item.quote);
                        }
                      }}
                      className={`rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border p-gutter-sm flex flex-col gap-1.5 transition-colors duration-state-change ${
                        !isEditing && item.quote ? 'cursor-pointer' : ''
                      } ${
                        selected
                          ? 'border-light-secondary dark:border-dark-secondary'
                          : item.reviewStatus === 'flagged_unverified'
                            ? 'border-light-error/60 dark:border-dark-error/60'
                            : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-light-secondary dark:hover:border-dark-secondary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                          {item.id} · {item.category}
                        </span>
                        <span className={`font-label text-label-sm ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="flex flex-col gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary dark:border-dark-primary px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <textarea
                            rows={2}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="px-2 py-0.5 rounded font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit('confirmed', idx)}
                              className="px-2.5 py-0.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {item.title}
                          </h3>
                          {item.quote && (
                            <p className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
                              Quote: &ldquo;{item.quote}&rdquo;
                            </p>
                          )}
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.note}
                          </p>
                          <div
                            className="flex items-center justify-end gap-2 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => startEdit(cardKey, item.title, item.note)}
                              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDemoteConfirmedToUnclear(idx)}
                              className="font-label text-label-sm text-warning dark:text-dark-primary hover:underline cursor-pointer"
                            >
                              Mark unclear
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Unclear */}
          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md h-full">
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-warning dark:text-dark-primary">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">help</span>
                <span>UNCLEAR ({uCount})</span>
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Needs clarification
              </span>
            </header>
            <div className="flex flex-col gap-gutter-sm">
              {analysis.unclear.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">
                  All unclear phrases resolved.
                </p>
              ) : (
                analysis.unclear.map((item, idx) => {
                  const selected = activeQuote === item.quote && Boolean(item.quote);
                  const cardKey = `u-${item.id}-${idx}`;
                  const isEditing = editingKey === cardKey;
                  const badge = reviewBadgeMeta(item.reviewStatus);
                  return (
                    <div
                      key={cardKey}
                      onClick={() => {
                        if (!isEditing && item.quote) {
                          setActiveQuote(selected ? '' : item.quote);
                        }
                      }}
                      className={`rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border p-gutter-sm flex flex-col gap-1.5 transition-colors duration-state-change ${
                        !isEditing && item.quote ? 'cursor-pointer' : ''
                      } ${
                        selected
                          ? 'border-warning dark:border-dark-primary'
                          : item.reviewStatus === 'flagged_unverified'
                            ? 'border-light-error/60 dark:border-dark-error/60'
                            : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-warning dark:hover:border-dark-primary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-tertiary dark:text-dark-tertiary">
                          {item.id} · {item.category}
                        </span>
                        <span className={`font-label text-label-sm ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="flex flex-col gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary dark:border-dark-primary px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <textarea
                            rows={2}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="px-2 py-0.5 rounded font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit('unclear', idx)}
                              className="px-2.5 py-0.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {item.title}
                          </h3>
                          {item.quote && (
                            <p className="font-label text-label-md text-light-primary dark:text-dark-primary">
                              Quote: &ldquo;{item.quote}&rdquo;
                            </p>
                          )}
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.note}
                          </p>
                          <div
                            className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => startEdit(cardKey, item.title, item.note)}
                              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveUnclearToMissing(idx)}
                              className="font-label text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer"
                            >
                              Mark missing
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmUnclear(idx)}
                              className="px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-secondary dark:text-dark-secondary font-label text-label-sm cursor-pointer hover:opacity-85 whitespace-nowrap"
                            >
                              Confirm
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 3: Missing */}
          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md h-full">
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-error dark:text-dark-error">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">warning</span>
                <span>MISSING ({mCount})</span>
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No fabricated quotes
              </span>
            </header>
            <div className="flex flex-col gap-gutter-sm">
              {analysis.missing.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">
                  No missing decisions flagged.
                </p>
              ) : (
                analysis.missing.map((item, idx) => {
                  const cardKey = `m-${item.id}-${idx}`;
                  const isEditing = editingKey === cardKey;
                  return (
                    <div
                      key={cardKey}
                      className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-error dark:text-dark-error">
                          {item.id} · {item.category}
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          To be confirmed
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="flex flex-col gap-2 pt-1">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary dark:border-dark-primary px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <textarea
                            rows={2}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="px-2 py-0.5 rounded font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit('missing', idx)}
                              className="px-2.5 py-0.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {item.title}
                          </h3>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.note}
                          </p>
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                            <button
                              type="button"
                              onClick={() => startEdit(cardKey, item.title, item.note)}
                              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmMissing(idx)}
                              className="px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-secondary dark:text-dark-secondary font-label text-label-sm cursor-pointer hover:opacity-85 whitespace-nowrap"
                            >
                              Mark decided
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Tabbed Inspector */}
      <section
        aria-label="Generated deliverables and client questions"
        className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
          <div
            role="tablist"
            aria-label="Output views"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {(
              [
                { id: 'brief', label: 'Editable project brief', icon: 'description' },
                { id: 'checklist', label: 'Deliverables checklist', icon: 'checklist' },
                { id: 'questions', label: 'Client questions', icon: 'forum' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            {activeTab === 'brief' && (
              <>
                <button
                  type="button"
                  disabled={regeneratingBrief}
                  onClick={() => void handleRegenerateBrief()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {regeneratingBrief ? 'hourglass_top' : 'refresh'}
                  </span>
                  <span>{regeneratingBrief ? 'Updating...' : 'Regenerate'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditingBrief((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {isEditingBrief ? 'check' : 'edit'}
                  </span>
                  <span>{isEditingBrief ? 'Done editing' : 'Edit brief'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportProjectBriefPdf(analysis, profile)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    picture_as_pdf
                  </span>
                  <span>Export PDF</span>
                </button>
              </>
            )}
            {activeTab === 'questions' && (
              <button
                type="button"
                onClick={() => onNavigate('questions')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  open_in_new
                </span>
                <span>Open Message Builder</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyActive}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                content_copy
              </span>
              <span>{copyLabel}</span>
            </button>
          </div>
        </div>

        {activeTab === 'brief' && (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                10-section structured brief. Unresolved items stay marked &ldquo;To be confirmed&rdquo; until you edit them or the client approves.
              </p>
              <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
                {draftStatus}
              </span>
            </div>
            {briefError && (
              <p className="font-body text-body-sm text-light-error dark:text-dark-error bg-light-error-container/30 dark:bg-dark-error-container/40 px-3 py-2 rounded">
                {briefError}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {analysis.brief.map((field, idx) => (
                <div
                  key={field.label + idx}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {field.label}
                    </span>
                    {isEditingBrief ? (
                      <select
                        aria-label={`${field.label} status`}
                        value={field.status}
                        onChange={(e) =>
                          handleBriefStatusChange(
                            idx,
                            e.target.value as 'Confirmed' | 'Unclear' | 'Missing'
                          )
                        }
                        className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2 py-0.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Unclear">Unclear</option>
                        <option value="Missing">Missing</option>
                      </select>
                    ) : (
                      <span
                        className={`font-label text-label-md ${
                          field.status === 'Confirmed'
                            ? 'text-light-secondary dark:text-dark-secondary'
                            : field.status === 'Unclear'
                              ? 'text-warning dark:text-dark-primary'
                              : 'text-light-error dark:text-dark-error'
                        }`}
                      >
                        {field.status}
                      </span>
                    )}
                  </div>
                  {isEditingBrief ? (
                    <textarea
                      rows={2}
                      value={field.value}
                      onChange={(e) => handleBriefFieldChange(idx, e.target.value)}
                      className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary dark:border-dark-primary px-3 py-1.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                    />
                  ) : (
                    <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                      {field.value}
                    </p>
                  )}
                  {field.quote && (
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Source: &ldquo;{field.quote}&rdquo;
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Actionable tasks separated into confirmed build items and pre-development clarification gates.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
              {analysis.checklist.map((item, idx) => (
                <label
                  key={item.text + idx}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex items-start gap-gutter-sm cursor-pointer hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-lowest transition-colors duration-state-change"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => handleChecklistToggle(idx)}
                    className="mt-0.5 rounded border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                  <div className="flex-1 flex items-center justify-between gap-gutter-sm">
                    <span
                      className={`font-body text-body-md text-light-on-surface dark:text-dark-on-surface ${
                        item.checked ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {item.text}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {item.tag}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'questions' && (
          <div className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Prioritised questions to copy and send to your client before quoting or starting work.
            </p>
            <ol className="flex flex-col gap-gutter-sm">
              {analysis.questions.map((q, idx) => (
                <li
                  key={q.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-start justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-1">
                    <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {idx + 1}. {q.question}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {q.reason}
                    </p>
                  </div>
                  <span
                    className={`font-label text-label-md shrink-0 whitespace-nowrap ${
                      q.priority === 'High'
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-warning dark:text-dark-primary'
                    }`}
                  >
                    {q.priority} priority
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}
