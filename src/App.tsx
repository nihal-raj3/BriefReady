import { useEffect, useState } from 'react';
import { AnalysisReviewerView } from './components/AnalysisReviewerView';
import { DashboardView } from './components/DashboardView';
import { DigitalTwinView } from './components/DigitalTwinView';
import {
  AcceptanceTestsView,
  AmbiguityRadarView,
  SavedProjectsView,
  ScopeImpactView,
  SettingsView,
  StakeholderSimulatorView,
} from './components/IntelligenceViews';
import { DEFAULT_PROFILE, ProfileView } from './components/ProfileView';
import { QuestionsGeneratorView } from './components/QuestionsGeneratorView';
import { ScopeAssistantView } from './components/ScopeAssistantView';
import { Sidebar } from './components/Sidebar';
import { INITIAL_CHAT_MESSAGES, SAMPLE_ANALYSES } from './data/samples';
import type {
  ChatMessage,
  ClarificationQuestion,
  ProjectAnalysis,
  UserProfile,
  ViewId,
} from './types';
import { analyzeRequestApi } from './utils/api';

const VIEW_TITLES: Record<ViewId, string> = {
  dashboard: 'Project Intelligence Dashboard',
  analysis: 'AI Project Reviewer & Brief Engine',
  assistant: 'Scope Clarification Assistant',
  questions: 'Client Clarification Questions Generator',
  twin: 'Project Digital Twin',
  radar: 'Ambiguity & Risk Radar',
  simulator: 'AI Stakeholder Simulator',
  impact: 'Scope Change Impact Predictor',
  tests: 'Requirement-to-Test Generator',
  saved: 'Saved Local Projects',
  profile: 'Reviewer Profile',
  settings: 'Privacy & Workspace Settings',
};

const ACTIVE_STORAGE_KEY = 'briefready_active_v2';
const SAVED_STORAGE_KEY = 'briefready_saved_v2';
const THEME_STORAGE_KEY = 'briefready2100_theme_v1';
const PROFILE_STORAGE_KEY = 'briefready_profile_v1';

function normalizeAnalysis(raw: Partial<ProjectAnalysis> | null | undefined): ProjectAnalysis {
  const fallback = structuredClone(SAMPLE_ANALYSES.ecommerce);
  if (!raw || typeof raw.text !== 'string' || !Array.isArray(raw.confirmed)) {
    return fallback;
  }

  const confirmed = raw.confirmed.map((c, idx) => ({
    id: c.id || `REQ-${String(idx + 1).padStart(3, '0')}`,
    category: c.category || 'Feature',
    conf: c.conf || 'High',
    title: c.title || 'Confirmed requirement',
    quote: c.quote || '',
    note: c.note || '',
    explanation: c.explanation,
    reviewStatus: c.reviewStatus || 'verified',
  }));

  const unclear = (Array.isArray(raw.unclear) ? raw.unclear : []).map((u, idx) => ({
    id: u.id || `UNC-${String(idx + 1).padStart(3, '0')}`,
    category: u.category || 'Constraint',
    tag: u.tag || 'Needs clarification',
    title: u.title || 'Unclear phrase',
    quote: u.quote || '',
    note: u.note || '',
    explanation: u.explanation,
    conf: u.conf,
    reviewStatus: u.reviewStatus || 'verified',
  }));

  const missing = (Array.isArray(raw.missing) ? raw.missing : []).map((m, idx) => ({
    id: m.id || `MIS-${String(idx + 1).padStart(3, '0')}`,
    category: m.category || 'Dependency',
    title: m.title || 'Missing decision',
    note: m.note || '',
    explanation: m.explanation,
    reviewStatus: m.reviewStatus || 'needs_review',
  }));

  const risks = Array.isArray(raw.risks) ? raw.risks : fallback.risks;
  const riskReport = raw.riskReport ?? {
    overallScore: Math.min(100, risks.length * 16),
    overallLevel: risks.length >= 4 ? 'Critical' : risks.length >= 2 ? 'High' : 'Medium',
    scoringMethod: 'Rule-based heuristic scoring (capped 0-100)',
    vagueTerms: Array.isArray(raw.vagueTerms) ? raw.vagueTerms : [],
    risks,
  };

  const evidenceAudit = raw.evidenceAudit ?? {
    totalChecked: confirmed.length + unclear.length,
    verifiedCount: confirmed.length + unclear.length,
    flaggedCount: 0,
    unverifiedItems: [],
  };

  return {
    id: raw.id || `proj-${Date.now()}`,
    title: raw.title || 'Untitled Project Brief',
    isDemo: typeof raw.isDemo === 'boolean' ? raw.isDemo : raw.sampleKey !== 'custom',
    sampleKey: raw.sampleKey,
    text: raw.text,
    confirmed,
    unclear,
    missing,
    vagueTerms: Array.isArray(raw.vagueTerms) ? raw.vagueTerms : riskReport.vagueTerms ?? [],
    brief: Array.isArray(raw.brief) ? raw.brief : fallback.brief,
    checklist: Array.isArray(raw.checklist) ? raw.checklist : fallback.checklist,
    questions: Array.isArray(raw.questions) ? raw.questions : fallback.questions,
    riskReport,
    risks,
    twinNodes: Array.isArray(raw.twinNodes)
      ? raw.twinNodes.map((n, i) => ({
          ...n,
          nodeType: n.nodeType || (i === 0 ? 'Objective' : 'Module'),
          dependencies: Array.isArray(n.dependencies) ? n.dependencies : i === 0 ? [] : ['core'],
        }))
      : fallback.twinNodes,
    stakeholders: Array.isArray(raw.stakeholders)
      ? raw.stakeholders.map((s) => ({
          ...s,
          expectations: Array.isArray(s.expectations) ? s.expectations : [],
          unansweredQuestions: Array.isArray(s.unansweredQuestions) ? s.unansweredQuestions : [],
        }))
      : fallback.stakeholders,
    disagreements: Array.isArray(raw.disagreements) ? raw.disagreements : [],
    acceptanceTests: Array.isArray(raw.acceptanceTests)
      ? raw.acceptanceTests.map((t) => ({
          ...t,
          requirementStatus: t.requirementStatus || 'Confirmed',
          acceptanceCriteria: Array.isArray(t.acceptanceCriteria) ? t.acceptanceCriteria : [],
          functionalTests: Array.isArray(t.functionalTests) ? t.functionalTests : [],
        }))
      : fallback.acceptanceTests,
    evidenceAudit,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function readStoredActive(): ProjectAnalysis {
  try {
    const raw = localStorage.getItem(ACTIVE_STORAGE_KEY);
    if (raw) {
      return normalizeAnalysis(JSON.parse(raw) as Partial<ProjectAnalysis>);
    }
  } catch {
    // fallback to default demo sample
  }
  return structuredClone(SAMPLE_ANALYSES.ecommerce);
}

function readStoredSaved(): ProjectAnalysis[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((p) => normalizeAnalysis(p as Partial<ProjectAnalysis>));
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function readStoredTheme(): 'dark' | 'light' {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    if (t === 'light' || t === 'dark') return t;
  } catch {
    // ignore
  }
  return 'dark';
}

function readStoredProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && typeof parsed.fullName === 'string') {
        return {
          ...DEFAULT_PROFILE,
          ...parsed,
          guardrails: {
            ...DEFAULT_PROFILE.guardrails,
            ...(parsed.guardrails ?? {}),
          },
        };
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_PROFILE;
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(readStoredTheme);
  const [analysis, setAnalysis] = useState<ProjectAnalysis>(readStoredActive);
  const [requestText, setRequestText] = useState<string>(() => readStoredActive().text);
  const [savedProjects, setSavedProjects] = useState<ProjectAnalysis[]>(readStoredSaved);
  const [profile, setProfile] = useState<UserProfile>(readStoredProfile);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    structuredClone(INITIAL_CHAT_MESSAGES)
  );
  const [impactedNodeLabels, setImpactedNodeLabels] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(analysis));
    } catch {
      // ignore
    }
  }, [analysis]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedProjects));
    } catch {
      // ignore
    }
  }, [savedProjects]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  const handleLoadSample = (key: 'ecommerce' | 'portfolio' | 'booking') => {
    const next = structuredClone(SAMPLE_ANALYSES[key]);
    setAnalysis(next);
    setRequestText(next.text);
    setImpactedNodeLabels([]);
    setAnalyzeError(null);
  };

  const handleAnalyze = async () => {
    const clean = requestText.trim();
    if (!clean) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const next = normalizeAnalysis(await analyzeRequestApi(clean));
      setAnalysis(next);
      setImpactedNodeLabels([]);
      setChatMessages([
        {
          role: 'assistant',
          text: `I have analyzed your "${next.title}" request (${next.evidenceAudit.verifiedCount}/${next.evidenceAudit.totalChecked} source quotes verified). Ask me about any Confirmed, Unclear, or Missing item, simulate a client reply, or switch to Client message mode to draft a follow-up.`,
          evidence: `${next.confirmed.length} Confirmed · ${next.unclear.length} Unclear · ${next.missing.length} Missing`,
        },
      ]);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze project request.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddQuestion = (q: Omit<ClarificationQuestion, 'id' | 'selected'>) => {
    setAnalysis((prev) => {
      const exists = prev.questions.some(
        (existing) => existing.question.trim().toLowerCase() === q.question.trim().toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        questions: [
          ...prev.questions,
          {
            ...q,
            id: Date.now() + Math.floor(Math.random() * 1000),
            selected: true,
          },
        ],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleInspectImpactedNodes = (nodeLabels: string[]) => {
    setImpactedNodeLabels(nodeLabels);
    setActiveView('twin');
  };

  const handleSaveLocal = () => {
    const snapshot: ProjectAnalysis = {
      ...structuredClone(analysis),
      id: `saved-${Date.now()}`,
      text: requestText.trim() || analysis.text,
      updatedAt: new Date().toISOString(),
    };
    setSavedProjects((prev) => [snapshot, ...prev.slice(0, 14)]);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleLoadSavedProject = (project: ProjectAnalysis) => {
    const clone = normalizeAnalysis(structuredClone(project));
    setAnalysis(clone);
    setRequestText(clone.text);
    setImpactedNodeLabels([]);
    setActiveView('analysis');
  };

  const handleDeleteSavedProject = (id: string) => {
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleClearSaved = () => {
    setSavedProjects([]);
  };

  const handleResetWorkspace = () => {
    const def = structuredClone(SAMPLE_ANALYSES.ecommerce);
    setAnalysis(def);
    setRequestText(def.text);
    setImpactedNodeLabels([]);
    setChatMessages(structuredClone(INITIAL_CHAT_MESSAGES));
    setAnalyzeError(null);
    setActiveView('dashboard');
  };

  const unresolvedCount = analysis.unclear.length + analysis.missing.length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        mobileOpen={mobileOpen}
        onToggleMobile={() => setMobileOpen((prev) => !prev)}
        unresolvedCount={unresolvedCount}
        savedCount={savedProjects.length}
        profile={profile}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md px-4 lg:px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {VIEW_TITLES[activeView]}
            </h1>
            <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary whitespace-nowrap">
              {analysis.isDemo ? 'Demo Example · No-Assumption Policy' : 'AI-Analyzed · Evidence-First'}
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('analysis')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle
              </span>
              <span>Analyse New Project</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-page-margin flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              analysis={analysis}
              savedProjects={savedProjects}
              onNavigate={setActiveView}
              onLoadSample={handleLoadSample}
              onLoadProject={handleLoadSavedProject}
            />
          )}

          {activeView === 'analysis' && (
            <AnalysisReviewerView
              analysis={analysis}
              requestText={requestText}
              onRequestTextChange={setRequestText}
              onAnalyze={handleAnalyze}
              analyzing={analyzing}
              analyzeError={analyzeError}
              onLoadSample={handleLoadSample}
              onUpdateAnalysis={setAnalysis}
              onSaveLocal={handleSaveLocal}
              savedNotice={savedNotice}
              onNavigate={setActiveView}
              profile={profile}
            />
          )}

          {activeView === 'assistant' && (
            <ScopeAssistantView
              analysis={analysis}
              onUpdateAnalysis={setAnalysis}
              onLoadSample={handleLoadSample}
              messages={chatMessages}
              onMessagesChange={setChatMessages}
              onResetChat={() => setChatMessages(structuredClone(INITIAL_CHAT_MESSAGES))}
            />
          )}

          {activeView === 'questions' && (
            <QuestionsGeneratorView
              analysis={analysis}
              onUpdateAnalysis={setAnalysis}
              profile={profile}
            />
          )}

          {activeView === 'twin' && (
            <DigitalTwinView
              analysis={analysis}
              impactedNodeLabels={impactedNodeLabels}
              onClearImpactHighlight={() => setImpactedNodeLabels([])}
            />
          )}

          {activeView === 'radar' && (
            <AmbiguityRadarView
              analysis={analysis}
              onUpdateAnalysis={setAnalysis}
              onAddQuestion={handleAddQuestion}
            />
          )}

          {activeView === 'simulator' && (
            <StakeholderSimulatorView
              analysis={analysis}
              onUpdateAnalysis={setAnalysis}
              onAddQuestion={handleAddQuestion}
            />
          )}

          {activeView === 'impact' && (
            <ScopeImpactView
              analysis={analysis}
              onInspectImpactedNodes={handleInspectImpactedNodes}
            />
          )}

          {activeView === 'tests' && (
            <AcceptanceTestsView
              analysis={analysis}
              onUpdateAnalysis={setAnalysis}
            />
          )}

          {activeView === 'saved' && (
            <SavedProjectsView
              savedProjects={savedProjects}
              onLoadProject={handleLoadSavedProject}
              onDeleteProject={handleDeleteSavedProject}
              onClearAll={handleClearSaved}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              profile={profile}
              onSaveProfile={setProfile}
              analysis={analysis}
              savedCount={savedProjects.length}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              theme={theme}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              onResetWorkspace={handleResetWorkspace}
              onClearAllSaved={handleClearSaved}
            />
          )}
        </main>
      </div>
    </div>
  );
}
