import { z } from 'zod';

export const MAX_REQUEST_CHARS = 8000;
export const MIN_REQUEST_CHARS = 10;

export function sanitizeText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

export const AnalyzeInputSchema = z.object({
  requestText: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(MIN_REQUEST_CHARS, `Please enter at least ${MIN_REQUEST_CHARS} characters describing the project request.`)
        .max(MAX_REQUEST_CHARS, `Request text must be ${MAX_REQUEST_CHARS} characters or fewer.`)
    ),
});

export const RiskAnalysisInputSchema = AnalyzeInputSchema;

export const StakeholderInputSchema = AnalyzeInputSchema;

export const ScopeImpactInputSchema = z.object({
  requestText: z.string().transform(sanitizeText).pipe(z.string().min(1).max(MAX_REQUEST_CHARS)),
  requirementId: z.string().transform(sanitizeText).pipe(z.string().min(1).max(40)),
  requirementTitle: z.string().transform(sanitizeText).pipe(z.string().min(1).max(300)),
  originalStatement: z.string().transform(sanitizeText).pipe(z.string().min(1).max(600)).optional(),
  proposedChange: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(4, 'Please describe the proposed scope change.').max(1500)),
  twinNodeLabels: z.array(z.string().max(120)).max(20).optional(),
});

export const GenerateTestsInputSchema = z.object({
  requestText: z.string().transform(sanitizeText).pipe(z.string().min(1).max(MAX_REQUEST_CHARS)),
  confirmedRequirements: z
    .array(
      z.object({
        id: z.string().max(40),
        title: z.string().max(300),
        description: z.string().max(800).optional(),
        sourceQuote: z.string().max(400).optional(),
      })
    )
    .min(1, 'At least one confirmed requirement is required to generate acceptance tests.')
    .max(30),
  includeProposed: z.boolean().optional(),
  unclearRequirements: z
    .array(
      z.object({
        id: z.string().max(40),
        title: z.string().max(300),
        sourceQuote: z.string().max(400).optional(),
      })
    )
    .max(20)
    .optional(),
});

export const GenerateBriefInputSchema = z.object({
  requestText: z.string().transform(sanitizeText).pipe(z.string().min(1).max(MAX_REQUEST_CHARS)),
  title: z.string().max(160).optional(),
  confirmedRequirements: z.array(z.any()).max(40).default([]),
  unclearRequirements: z.array(z.any()).max(40).default([]),
  missingDecisions: z.array(z.any()).max(40).default([]),
});

export const ChatInputSchema = z.object({
  message: z.string().transform(sanitizeText).pipe(z.string().min(1).max(2000)),
  mode: z.enum(['review', 'client']).default('review'),
  requestText: z.string().transform(sanitizeText).pipe(z.string().max(MAX_REQUEST_CHARS)).default(''),
  analysisSummary: z
    .object({
      confirmed: z.array(z.any()).max(40).default([]),
      unclear: z.array(z.any()).max(40).default([]),
      missing: z.array(z.any()).max(40).default([]),
    })
    .default({ confirmed: [], unclear: [], missing: [] }),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(3000),
      })
    )
    .max(12)
    .default([]),
});

export const RequirementCategorySchema = z.enum([
  'Objective',
  'Deliverable',
  'Feature',
  'Constraint',
  'Deadline',
  'Responsibility',
  'Technology',
  'Dependency',
  'Acceptance Criteria',
]);

export const ReviewStatusSchema = z.enum([
  'verified',
  'needs_review',
  'flagged_unverified',
  'user_confirmed',
]);

export const ConfirmedRequirementOutputSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema.catch('Feature'),
  title: z.string().min(1),
  description: z.string().min(1),
  sourceQuote: z.string(),
  explanation: z.string().min(1),
  confidence: z.number().min(0).max(100).catch(90),
  reviewStatus: ReviewStatusSchema.catch('verified'),
});

export const UnclearRequirementOutputSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema.catch('Feature'),
  tag: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  sourceQuote: z.string(),
  explanation: z.string().min(1),
  confidence: z.number().min(0).max(100).catch(75),
  reviewStatus: ReviewStatusSchema.catch('needs_review'),
});

export const MissingDecisionOutputSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema.catch('Constraint'),
  title: z.string().min(1),
  description: z.string().min(1),
  explanation: z.string().min(1),
  sourceQuote: z.literal('').catch(''),
  reviewStatus: ReviewStatusSchema.catch('needs_review'),
});

export const BriefFieldOutputSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  status: z.enum(['Confirmed', 'Unclear', 'Missing']).catch('Unclear'),
  quote: z.string().default(''),
});

export const ChecklistItemOutputSchema = z.object({
  text: z.string().min(1),
  tag: z.string().min(1),
  checked: z.boolean().default(false),
});

export const ClarificationQuestionOutputSchema = z.object({
  priority: z.enum(['High', 'Medium']).catch('Medium'),
  source: z.string().min(1),
  question: z.string().min(1),
  reason: z.string().min(1),
});

export const TwinNodeOutputSchema = z.object({
  key: z.string().min(1),
  reqId: z.string().min(1),
  nodeType: z
    .enum(['Objective', 'Module', 'Feature', 'Deliverable', 'Responsibility', 'Dependency', 'Acceptance'])
    .catch('Module'),
  label: z.string().min(1),
  status: z.enum(['Confirmed', 'Unclear', 'Proposed / Missing']).catch('Proposed / Missing'),
  edgeLabel: z.string().min(1),
  quote: z.string().default(''),
  description: z.string().min(1),
  dependencies: z.array(z.string()).default([]),
});

export const StakeholderPerspectiveOutputSchema = z.object({
  role: z.enum(['Client', 'Developer', 'Designer', 'Tester']).catch('Client'),
  interpretation: z.string().min(1),
  expectations: z.array(z.string()).default([]),
  unansweredQuestions: z.array(z.string()).default([]),
  highlightLabel: z.string().min(1),
  highlightText: z.string().min(1),
});

export const StakeholderDisagreementOutputSchema = z.object({
  topic: z.string().min(1),
  perspectivesInvolved: z.string().min(1),
  conflictSummary: z.string().min(1),
  suggestedQuestion: z.string().min(1),
});

export const StakeholderSimulationOutputSchema = z.object({
  perspectives: z.array(StakeholderPerspectiveOutputSchema).min(4),
  disagreements: z.array(StakeholderDisagreementOutputSchema).default([]),
});

export const AcceptanceTestOutputSchema = z.object({
  reqId: z.string().min(1),
  title: z.string().min(1),
  requirementStatus: z.enum(['Confirmed', 'Proposed']).catch('Confirmed'),
  userStory: z.string().min(1),
  acceptanceCriteria: z.array(z.string()).min(1),
  functionalTests: z.array(z.string()).default([]),
  positive: z.string().min(1),
  negative: z.string().min(1),
  edgeCase: z.string().min(1),
});

export const ScopeImpactOutputSchema = z.object({
  headline: z.string().min(1),
  beforeSummary: z.string().min(1),
  afterSummary: z.string().min(1),
  affectedNodes: z.array(z.string()).default([]),
  impacts: z.object({
    features: z.string().min(1),
    architecture: z.string().min(1),
    dependencies: z.string().min(1),
    testing: z.string().min(1),
    deliverables: z.string().min(1),
    responsibilities: z.string().min(1),
    risks: z.string().min(1),
  }),
  effortNote: z.string().min(1),
});

export const FullAnalysisAiOutputSchema = z.object({
  title: z.string().min(1),
  confirmedRequirements: z.array(ConfirmedRequirementOutputSchema).default([]),
  unclearRequirements: z.array(UnclearRequirementOutputSchema).default([]),
  missingDecisions: z.array(MissingDecisionOutputSchema).default([]),
  brief: z.array(BriefFieldOutputSchema).default([]),
  deliverablesChecklist: z.array(ChecklistItemOutputSchema).default([]),
  clientQuestions: z.array(ClarificationQuestionOutputSchema).default([]),
  twinNodes: z.array(TwinNodeOutputSchema).default([]),
  stakeholders: z.array(StakeholderPerspectiveOutputSchema).default([]),
  disagreements: z.array(StakeholderDisagreementOutputSchema).default([]),
  acceptanceTests: z.array(AcceptanceTestOutputSchema).default([]),
});

export const ChatOutputSchema = z.object({
  reply: z.string().min(1),
  evidence: z.string().default('Evidence-first policy active'),
  confirmedUpdates: z
    .array(
      z.object({
        title: z.string().min(1),
        quote: z.string().min(1),
        note: z.string().min(1),
      })
    )
    .default([]),
});
