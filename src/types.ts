export type ViewId =
  | 'dashboard'
  | 'analysis'
  | 'assistant'
  | 'questions'
  | 'twin'
  | 'radar'
  | 'simulator'
  | 'impact'
  | 'tests'
  | 'saved'
  | 'profile'
  | 'settings';

export type RequirementCategory =
  | 'Objective'
  | 'Deliverable'
  | 'Feature'
  | 'Constraint'
  | 'Deadline'
  | 'Responsibility'
  | 'Technology'
  | 'Dependency'
  | 'Acceptance Criteria';

export type ReviewStatus =
  | 'verified'
  | 'needs_review'
  | 'flagged_unverified'
  | 'user_confirmed';

export interface UserProfile {
  fullName: string;
  role: string;
  studioName: string;
  email: string;
  website: string;
  location: string;
  availability: 'Available for projects' | 'Limited availability' | 'Booked — waitlist';
  bio: string;
  defaultCurrency: string;
  outreachTone: 'Warm & consultative' | 'Concise & direct' | 'Formal agency';
  preferredGateways: string;
  emailSignOff: string;
  avatarDataUrl: string;
  guardrails: {
    flagSubjectiveDesign: boolean;
    requireDeadlineBeforeQuote: boolean;
    askHostingOwnership: boolean;
  };
}

export interface ConfirmedItem {
  id: string;
  category: RequirementCategory;
  conf: string;
  title: string;
  quote: string;
  note: string;
  explanation?: string;
  reviewStatus: ReviewStatus;
}

export interface UnclearItem {
  id: string;
  category: RequirementCategory;
  tag: string;
  title: string;
  quote: string;
  note: string;
  explanation?: string;
  conf?: string;
  reviewStatus: ReviewStatus;
}

export interface MissingItem {
  id: string;
  category: RequirementCategory;
  title: string;
  note: string;
  explanation?: string;
  reviewStatus: ReviewStatus;
}

export interface BriefField {
  label: string;
  value: string;
  status: 'Confirmed' | 'Unclear' | 'Missing';
  quote: string;
}

export interface ChecklistItem {
  text: string;
  tag: string;
  checked: boolean;
}

export interface ClarificationQuestion {
  id: number;
  priority: 'High' | 'Medium';
  source: string;
  question: string;
  reason: string;
  selected: boolean;
}

export type RiskSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export interface RiskItem {
  id: string;
  title: string;
  severity: RiskSeverity;
  score: number;
  ruleId: string;
  category: string;
  evidence: string;
  explanation: string;
  question: string;
  impact: string;
}

export interface VagueTermItem {
  term: string;
  category: string;
  reason: string;
}

export interface RiskReport {
  overallScore: number;
  overallLevel: RiskSeverity;
  scoringMethod: string;
  vagueTerms: VagueTermItem[];
  risks: RiskItem[];
}

export interface TwinNode {
  key: string;
  reqId: string;
  nodeType:
    | 'Objective'
    | 'Module'
    | 'Feature'
    | 'Deliverable'
    | 'Responsibility'
    | 'Dependency'
    | 'Acceptance';
  label: string;
  status: 'Confirmed' | 'Unclear' | 'Proposed / Missing';
  edgeLabel: string;
  quote: string;
  description: string;
  dependencies: string[];
}

export interface StakeholderPerspective {
  role: 'Client' | 'Developer' | 'Designer' | 'Tester' | string;
  summary: string;
  expectations: string[];
  unansweredQuestions: string[];
  highlightLabel: string;
  highlightText: string;
}

export interface StakeholderDisagreement {
  topic: string;
  perspectivesInvolved: string;
  conflictSummary: string;
  suggestedQuestion: string;
}

export interface AcceptanceTest {
  reqId: string;
  title: string;
  requirementStatus: 'Confirmed' | 'Proposed';
  userStory: string;
  acceptanceCriteria: string[];
  functionalTests: string[];
  positive: string;
  negative: string;
  edgeCase: string;
}

export interface ImpactPrediction {
  headline: string;
  beforeSummary: string;
  afterSummary: string;
  affectedNodes: string[];
  impacts: {
    features: string;
    architecture: string;
    dependencies: string;
    testing: string;
    deliverables: string;
    responsibilities: string;
    risks: string;
  };
  effortNote: string;
}

export interface EvidenceAudit {
  totalChecked: number;
  verifiedCount: number;
  flaggedCount: number;
  unverifiedItems: string[];
}

export interface ProjectAnalysis {
  id: string;
  title: string;
  isDemo: boolean;
  sampleKey?: 'ecommerce' | 'portfolio' | 'booking' | 'custom';
  text: string;
  confirmed: ConfirmedItem[];
  unclear: UnclearItem[];
  missing: MissingItem[];
  vagueTerms: VagueTermItem[];
  brief: BriefField[];
  checklist: ChecklistItem[];
  questions: ClarificationQuestion[];
  riskReport: RiskReport;
  risks: RiskItem[];
  twinNodes: TwinNode[];
  stakeholders: StakeholderPerspective[];
  disagreements: StakeholderDisagreement[];
  acceptanceTests: AcceptanceTest[];
  evidenceAudit: EvidenceAudit;
  updatedAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  evidence?: string;
}
