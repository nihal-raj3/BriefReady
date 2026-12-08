import type {
  AcceptanceTest,
  BriefField,
  ChatMessage,
  ConfirmedItem,
  ImpactPrediction,
  MissingItem,
  ProjectAnalysis,
  RiskReport,
  StakeholderDisagreement,
  StakeholderPerspective,
  UnclearItem,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export async function analyzeRequestApi(requestText: string): Promise<ProjectAnalysis> {
  const data = await postJson<any>('/api/analyze', { requestText });

  const confirmed: ConfirmedItem[] = Array.isArray(data.confirmedRequirements)
    ? data.confirmedRequirements.map((c: any) => ({
        id: c.id,
        category: c.category || 'Feature',
        conf: `${Math.round(Number(c.confidence ?? 95))}%`,
        title: c.title,
        quote: c.sourceQuote || '',
        note: c.description || c.explanation || '',
        explanation: c.explanation || '',
        reviewStatus: c.reviewStatus || 'verified',
      }))
    : [];

  const unclear: UnclearItem[] = Array.isArray(data.unclearRequirements)
    ? data.unclearRequirements.map((u: any) => ({
        id: u.id,
        category: u.category || 'Feature',
        tag: u.tag || 'Needs clarification',
        title: u.title,
        quote: u.sourceQuote || '',
        note: u.description || u.explanation || '',
        explanation: u.explanation || '',
        conf: `${Math.round(Number(u.confidence ?? 75))}%`,
        reviewStatus: u.reviewStatus || 'needs_review',
      }))
    : [];

  const missing: MissingItem[] = Array.isArray(data.missingDecisions)
    ? data.missingDecisions.map((m: any) => ({
        id: m.id,
        category: m.category || 'Constraint',
        title: m.title,
        note: m.description || m.explanation || '',
        explanation: m.explanation || '',
        reviewStatus: m.reviewStatus || 'needs_review',
      }))
    : [];

  const riskReport: RiskReport = data.riskReport || {
    overallScore: 0,
    overallLevel: 'Low',
    scoringMethod: 'Transparent deterministic rule-based score.',
    vagueTerms: [],
    risks: [],
  };

  return {
    id: `proj-${Date.now()}`,
    title: data.title || 'AI-Analyzed Project Brief',
    isDemo: false,
    sampleKey: 'custom',
    text: data.originalRequest || requestText,
    confirmed,
    unclear,
    missing,
    vagueTerms: Array.isArray(data.vagueTerms) ? data.vagueTerms : riskReport.vagueTerms || [],
    brief: Array.isArray(data.brief) ? data.brief : [],
    checklist: Array.isArray(data.deliverablesChecklist)
      ? data.deliverablesChecklist.map((item: any) => ({
          text: item.text,
          tag: item.tag,
          checked: false,
        }))
      : [],
    questions: Array.isArray(data.clientQuestions)
      ? data.clientQuestions.map((q: any, idx: number) => ({
          id: Date.now() + idx,
          priority: q.priority === 'High' ? 'High' : 'Medium',
          source: q.source || 'AI Review',
          question: q.question,
          reason: q.reason || '',
          selected: true,
        }))
      : [],
    riskReport,
    risks: riskReport.risks || [],
    twinNodes: Array.isArray(data.twinNodes) ? data.twinNodes : [],
    stakeholders: Array.isArray(data.stakeholders)
      ? data.stakeholders.map((s: any) => ({
          role: s.role,
          summary: s.interpretation || s.summary || '',
          expectations: Array.isArray(s.expectations) ? s.expectations : [],
          unansweredQuestions: Array.isArray(s.unansweredQuestions) ? s.unansweredQuestions : [],
          highlightLabel: s.highlightLabel || 'Key Question',
          highlightText: s.highlightText || '',
        }))
      : [],
    disagreements: Array.isArray(data.disagreements) ? data.disagreements : [],
    acceptanceTests: Array.isArray(data.acceptanceTests) ? data.acceptanceTests : [],
    evidenceAudit: data.evidenceAudit || {
      totalChecked: confirmed.length + unclear.length,
      verifiedCount: confirmed.length + unclear.length,
      flaggedCount: 0,
      unverifiedItems: [],
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function runRiskAnalysisApi(requestText: string): Promise<RiskReport> {
  return postJson<RiskReport>('/api/risk-analysis', { requestText });
}

export async function simulateStakeholdersApi(payload: {
  requestText: string;
}): Promise<{
  stakeholders: StakeholderPerspective[];
  disagreements: StakeholderDisagreement[];
}> {
  const data = await postJson<any>('/api/stakeholder-simulation', payload);
  return {
    stakeholders: Array.isArray(data.perspectives)
      ? data.perspectives.map((s: any) => ({
          role: s.role,
          summary: s.interpretation || '',
          expectations: Array.isArray(s.expectations) ? s.expectations : [],
          unansweredQuestions: Array.isArray(s.unansweredQuestions) ? s.unansweredQuestions : [],
          highlightLabel: s.highlightLabel || 'Key Question',
          highlightText: s.highlightText || '',
        }))
      : [],
    disagreements: Array.isArray(data.disagreements) ? data.disagreements : [],
  };
}

export async function predictImpactApi(payload: {
  requirementId: string;
  requirementTitle: string;
  originalStatement?: string;
  proposedChange: string;
  requestText: string;
  twinNodeLabels?: string[];
}): Promise<ImpactPrediction> {
  return postJson<ImpactPrediction>('/api/scope-impact', payload);
}

export async function generateTestsApi(payload: {
  requestText: string;
  confirmedRequirements: Array<{ id: string; title: string; description?: string; sourceQuote?: string }>;
  includeProposed?: boolean;
  unclearRequirements?: Array<{ id: string; title: string; sourceQuote?: string }>;
}): Promise<{ acceptanceTests: AcceptanceTest[] }> {
  return postJson<{ acceptanceTests: AcceptanceTest[] }>('/api/generate-tests', payload);
}

export async function generateBriefApi(payload: {
  requestText: string;
  title: string;
  confirmedRequirements: ConfirmedItem[];
  unclearRequirements: UnclearItem[];
  missingDecisions: MissingItem[];
}): Promise<{ brief: BriefField[] }> {
  return postJson<{ brief: BriefField[] }>('/api/generate-brief', payload);
}

export async function sendChatApi(payload: {
  message: string;
  mode: 'review' | 'client';
  requestText: string;
  analysisSummary: {
    confirmed: ConfirmedItem[];
    unclear: UnclearItem[];
    missing: MissingItem[];
  };
  history: ChatMessage[];
}): Promise<{
  reply: string;
  evidence: string;
  confirmedUpdates: Array<{ title: string; quote: string; note: string }>;
}> {
  return postJson('/api/chat', payload);
}
