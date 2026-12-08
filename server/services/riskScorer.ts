export type RiskSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type RiskCategory =
  | 'Timeline'
  | 'Scope'
  | 'Design'
  | 'Integration'
  | 'Ownership'
  | 'Budget'
  | 'Technology'
  | 'Acceptance Criteria';

export interface DeterministicRisk {
  id: string;
  title: string;
  severity: RiskSeverity;
  score: number;
  ruleId: string;
  category: RiskCategory;
  evidence: string;
  explanation: string;
  question: string;
  impact: string;
}

export interface VagueTermMatch {
  term: string;
  category: RiskCategory;
  reason: string;
}

export interface RuleBasedRiskReport {
  overallScore: number;
  overallLevel: RiskSeverity;
  scoringMethod: string;
  vagueTerms: VagueTermMatch[];
  risks: DeterministicRisk[];
}

const VAGUE_WORD_RULES: Array<{
  regex: RegExp;
  category: RiskCategory;
  reason: string;
  question: string;
  impact: string;
  score: number;
}> = [
  {
    regex: /\b(quickly|asap|urgent|urgently|soon|fast|immediately|rush)\b/gi,
    category: 'Timeline',
    reason: 'Urgency wording used without a concrete calendar deadline or milestone.',
    question: 'What is your exact target launch date or required delivery milestone?',
    impact: 'High risk of schedule mismatch and misaligned sprint expectations.',
    score: 25,
  },
  {
    regex: /\b(modern|clean|sleek|beautiful|nice|cool|premium|futuristic|attractive)\b/gi,
    category: 'Design',
    reason: 'Subjective visual style term without reference links or brand guidelines.',
    question: 'Could you share 2–3 reference websites that capture the visual direction you want?',
    impact: 'Increased design revision cycles without shared visual references.',
    score: 14,
  },
  {
    regex: /\b(simple|easy|basic|minimal|user-friendly|intuitive|seamless)\b/gi,
    category: 'Scope',
    reason: 'Subjective complexity wording that hides functional workflow edge cases.',
    question: 'Which exact user flows and edge cases should be in scope for version 1?',
    impact: 'Scope creep if client assumes extra capabilities are part of a "simple" build.',
    score: 16,
  },
  {
    regex: /\b(advanced|smart|ai-powered|scalable|robust|enterprise|full-featured)\b/gi,
    category: 'Technology',
    reason: 'Broad capability label without measurable performance or feature boundaries.',
    question: 'What specific capabilities, load targets, or integrations define this requirement?',
    impact: 'Significant architecture and cost variance depending on interpretation.',
    score: 20,
  },
  {
    regex: /\b(arrange the rest|handle everything|take care of the rest|you decide|up to you|figure out the rest)\b/gi,
    category: 'Ownership',
    reason: 'Open-ended delegation blurs responsibility for copywriting, assets, hosting, and approvals.',
    question: 'Which assets (copy, imagery, domain, hosting) will you supply versus expect us to create?',
    impact: 'Major hidden labor and potential billing disputes over content and infrastructure.',
    score: 22,
  },
];

function scoreToSeverity(score: number): RiskSeverity {
  if (score >= 24) return 'Critical';
  if (score >= 18) return 'High';
  if (score >= 12) return 'Medium';
  return 'Low';
}

export function evaluateDeterministicRisks(requestText: string): RuleBasedRiskReport {
  const risks: DeterministicRisk[] = [];
  const vagueTerms: VagueTermMatch[] = [];
  const seenTerms = new Set<string>();
  let idx = 1;

  for (const rule of VAGUE_WORD_RULES) {
    const matches = requestText.match(rule.regex);
    if (matches && matches.length > 0) {
      const uniqueMatches = Array.from(new Set(matches.map((m) => m.trim())));
      for (const term of uniqueMatches) {
        if (!seenTerms.has(term.toLowerCase())) {
          seenTerms.add(term.toLowerCase());
          vagueTerms.push({
            term,
            category: rule.category,
            reason: rule.reason,
          });
        }
      }

      const quotedEvidence = uniqueMatches.map((m) => `"${m}"`).join(', ');
      risks.push({
        id: `RSK-00${idx++}`,
        title:
          rule.category === 'Timeline'
            ? 'Undefined Delivery Deadline'
            : rule.category === 'Ownership'
              ? 'Unclear Content & Asset Ownership'
              : rule.category === 'Design'
                ? 'Subjective Design Direction'
                : rule.category === 'Technology'
                  ? 'Unbounded Technical Scope Term'
                  : 'Ambiguous Complexity Wording',
        severity: scoreToSeverity(rule.score),
        score: rule.score,
        ruleId: `RULE-VAGUE-${rule.category.toUpperCase()}`,
        category: rule.category,
        evidence: quotedEvidence,
        explanation: rule.reason,
        question: rule.question,
        impact: rule.impact,
      });
    }
  }

  // Missing concrete deadline rule
  const hasConcreteDate =
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d+\s+(days?|weeks?|months?))\b/i.test(
      requestText
    );
  const alreadyHasTimelineRisk = risks.some((r) => r.category === 'Timeline');
  if (!hasConcreteDate && !alreadyHasTimelineRisk) {
    risks.push({
      id: `RSK-00${idx++}`,
      title: 'Missing Target Deadline',
      severity: 'High',
      score: 20,
      ruleId: 'RULE-MISSING-DEADLINE',
      category: 'Timeline',
      evidence: 'Not mentioned in request',
      explanation: 'No target launch date, milestone, or timeframe is stated in the client request.',
      question: 'What is your target launch date or desired project timeframe?',
      impact: 'Prevents realistic scheduling and capacity planning.',
    });
  }

  // Unspecified payment gateway rule
  const mentionsPayment = /\b(payment|checkout|billing|subscription|pay online|stripe|paypal|razorpay|square)\b/i.test(
    requestText
  );
  const namesGateway = /\b(stripe|paypal|razorpay|square|adyen|braintree|shopify payments|apple pay)\b/i.test(
    requestText
  );
  if (mentionsPayment && !namesGateway) {
    risks.push({
      id: `RSK-00${idx++}`,
      title: 'Unspecified Payment Provider',
      severity: 'High',
      score: 20,
      ruleId: 'RULE-UNSPECIFIED-GATEWAY',
      category: 'Integration',
      evidence: '"payment"',
      explanation: 'Payment capability is requested, but gateway provider, currencies, and fee rules are omitted.',
      question: 'Which payment provider (e.g., Stripe, PayPal, Razorpay) and currencies should be supported?',
      impact: 'Blocks checkout architecture, compliance checks, and QA test setup.',
    });
  }

  // Missing budget rule
  const mentionsBudget = /(\$|€|£|₹|\bbudget\b|\bprice\b|\bcost\b|\busd\b|\beur\b|\binr\b)/i.test(
    requestText
  );
  if (!mentionsBudget) {
    risks.push({
      id: `RSK-00${idx++}`,
      title: 'Undefined Budget Range',
      severity: 'Medium',
      score: 14,
      ruleId: 'RULE-MISSING-BUDGET',
      category: 'Budget',
      evidence: 'Not mentioned in request',
      explanation: 'No budget envelope or commercial constraint is provided in the request.',
      question: 'Do you have a target budget range so we can align scope and phase priorities?',
      impact: 'Proposal effort may overshoot or undershoot client expectations.',
    });
  }

  // Missing page / deliverable count rule
  const mentionsQuantifiedScope = /\b(\d+\s+(pages?|screens?|products?|skus?|features?|modules?|users?))\b/i.test(
    requestText
  );
  if (!mentionsQuantifiedScope) {
    risks.push({
      id: `RSK-00${idx++}`,
      title: 'Unquantified Deliverable Size',
      severity: 'High',
      score: 18,
      ruleId: 'RULE-MISSING-SCOPE-SIZE',
      category: 'Scope',
      evidence: 'Not mentioned in request',
      explanation: 'Number of pages, screens, or catalog items is not specified.',
      question: 'Approximately how many pages, core screens, or items should the initial release include?',
      impact: 'Directly drives engineering effort and QA scope.',
    });
  }

  // Missing acceptance criteria rule
  const mentionsAcceptance = /\b(acceptance criteria|definition of done|must pass|kpi|success metric|sla)\b/i.test(
    requestText
  );
  if (!mentionsAcceptance) {
    risks.push({
      id: `RSK-00${idx++}`,
      title: 'Missing Acceptance Criteria',
      severity: 'Low',
      score: 10,
      ruleId: 'RULE-MISSING-ACCEPTANCE',
      category: 'Acceptance Criteria',
      evidence: 'Not mentioned in request',
      explanation: 'No objective sign-off or "definition of done" criteria are stated.',
      question: 'What specific checks or outcomes must pass for you to sign off on launch?',
      impact: 'Increases ambiguity during final handoff and UAT sign-off.',
    });
  }

  // Sort highest score first
  risks.sort((a, b) => b.score - a.score);

  const overallScore = Math.min(
    100,
    risks.reduce((sum, r) => sum + r.score, 0)
  );
  const overallLevel: RiskSeverity =
    overallScore >= 70
      ? 'Critical'
      : overallScore >= 45
        ? 'High'
        : overallScore >= 25
          ? 'Medium'
          : 'Low';

  return {
    overallScore,
    overallLevel,
    scoringMethod:
      'Transparent deterministic rule-based score (sum of matched ambiguity & missing-decision weights, capped at 100). Not an AI probability or delivery guarantee.',
    vagueTerms,
    risks,
  };
}
