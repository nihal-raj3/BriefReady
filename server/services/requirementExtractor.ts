import { Type } from '@google/genai';
import { generateValidatedJson } from './aiClient.ts';
import { verifyEvidencePayload } from './evidenceVerifier.ts';
import { evaluateDeterministicRisks } from './riskScorer.ts';
import {
  AcceptanceTestOutputSchema,
  BriefFieldOutputSchema,
  ChatOutputSchema,
  FullAnalysisAiOutputSchema,
  ScopeImpactOutputSchema,
  StakeholderSimulationOutputSchema,
} from './schemas.ts';
import { z } from 'zod';

export async function runFullProjectAnalysis(requestText: string) {
  const aiOutput = await generateValidatedJson({
    contents: `Analyze the following client project request:\n\n"${requestText}"`,
    systemInstruction: [
      'You are BriefReady, an evidence-first AI project intelligence and requirement extraction engine.',
      'STRICT EVIDENCE RULES:',
      '1. Extract requirements covering Objective, Deliverables, Features, Constraints, Deadlines, Responsibilities, Technologies (only if explicitly mentioned), Dependencies, and Acceptance Criteria.',
      '2. Classify every extracted item into confirmedRequirements, unclearRequirements, or missingDecisions.',
      '3. Every confirmedRequirement and unclearRequirement MUST quote an EXACT verbatim substring from the original request in sourceQuote. Never paraphrase quotes.',
      '4. Every missingDecision MUST have sourceQuote set to "" (empty string). Never invent deadlines, budgets, payment providers, tech stacks, or client approvals.',
      '5. Generate all 10 structured brief fields: Project Overview, Confirmed Requirements, Unclear Requirements, Missing Decisions, Deliverables, Responsibilities, Constraints, Dependencies, Acceptance Criteria, and Open Questions. Use "To be confirmed" for any unresolved information.',
      '6. Generate Project Digital Twin nodes (1 root Objective node + 3-5 connected Module/Feature/Deliverable/Responsibility nodes). Do NOT mark unconfirmed nodes as Confirmed; mark them "Unclear" or "Proposed / Missing".',
      '7. Generate 4 hypothetical stakeholder perspectives (Client, Developer, Designer, Tester) and 2-3 specific disagreements with suggested clarification questions.',
      '8. Generate acceptanceTests linked strictly to confirmedRequirements (with userStory, acceptanceCriteria array, functionalTests array, positive, negative, edgeCase).',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        confirmedRequirements: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              category: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              sourceQuote: { type: Type.STRING },
              explanation: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              reviewStatus: { type: Type.STRING },
            },
            required: ['id', 'category', 'title', 'description', 'sourceQuote', 'explanation', 'confidence'],
          },
        },
        unclearRequirements: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              category: { type: Type.STRING },
              tag: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              sourceQuote: { type: Type.STRING },
              explanation: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              reviewStatus: { type: Type.STRING },
            },
            required: ['id', 'category', 'tag', 'title', 'description', 'sourceQuote', 'explanation', 'confidence'],
          },
        },
        missingDecisions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              category: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              explanation: { type: Type.STRING },
              sourceQuote: { type: Type.STRING },
              reviewStatus: { type: Type.STRING },
            },
            required: ['id', 'category', 'title', 'description', 'explanation'],
          },
        },
        brief: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              value: { type: Type.STRING },
              status: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
            required: ['label', 'value', 'status', 'quote'],
          },
        },
        deliverablesChecklist: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              tag: { type: Type.STRING },
            },
            required: ['text', 'tag'],
          },
        },
        clientQuestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              priority: { type: Type.STRING },
              source: { type: Type.STRING },
              question: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['priority', 'source', 'question', 'reason'],
          },
        },
        twinNodes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              key: { type: Type.STRING },
              reqId: { type: Type.STRING },
              nodeType: { type: Type.STRING },
              label: { type: Type.STRING },
              status: { type: Type.STRING },
              edgeLabel: { type: Type.STRING },
              quote: { type: Type.STRING },
              description: { type: Type.STRING },
              dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['key', 'reqId', 'nodeType', 'label', 'status', 'edgeLabel', 'quote', 'description'],
          },
        },
        stakeholders: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              role: { type: Type.STRING },
              interpretation: { type: Type.STRING },
              expectations: { type: Type.ARRAY, items: { type: Type.STRING } },
              unansweredQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              highlightLabel: { type: Type.STRING },
              highlightText: { type: Type.STRING },
            },
            required: ['role', 'interpretation', 'expectations', 'unansweredQuestions', 'highlightLabel', 'highlightText'],
          },
        },
        disagreements: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              perspectivesInvolved: { type: Type.STRING },
              conflictSummary: { type: Type.STRING },
              suggestedQuestion: { type: Type.STRING },
            },
            required: ['topic', 'perspectivesInvolved', 'conflictSummary', 'suggestedQuestion'],
          },
        },
        acceptanceTests: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              reqId: { type: Type.STRING },
              title: { type: Type.STRING },
              requirementStatus: { type: Type.STRING },
              userStory: { type: Type.STRING },
              acceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
              functionalTests: { type: Type.ARRAY, items: { type: Type.STRING } },
              positive: { type: Type.STRING },
              negative: { type: Type.STRING },
              edgeCase: { type: Type.STRING },
            },
            required: ['reqId', 'title', 'requirementStatus', 'userStory', 'acceptanceCriteria', 'positive', 'negative', 'edgeCase'],
          },
        },
      },
      required: [
        'title',
        'confirmedRequirements',
        'unclearRequirements',
        'missingDecisions',
        'brief',
        'deliverablesChecklist',
        'clientQuestions',
        'twinNodes',
        'stakeholders',
        'disagreements',
        'acceptanceTests',
      ],
    },
    zodSchema: FullAnalysisAiOutputSchema,
  });

  // Deterministic backend evidence verification
  const verified = verifyEvidencePayload(
    requestText,
    aiOutput.confirmedRequirements,
    aiOutput.unclearRequirements,
    aiOutput.missingDecisions
  );

  // Deterministic rule-based ambiguity & risk scoring
  const riskReport = evaluateDeterministicRisks(requestText);

  return {
    originalRequest: requestText,
    title: aiOutput.title,
    confirmedRequirements: verified.confirmed,
    unclearRequirements: verified.unclear,
    missingDecisions: verified.missing,
    vagueTerms: riskReport.vagueTerms,
    brief: aiOutput.brief,
    deliverablesChecklist: aiOutput.deliverablesChecklist.map((item) => ({
      ...item,
      checked: false,
    })),
    clientQuestions: aiOutput.clientQuestions,
    riskReport,
    twinNodes: aiOutput.twinNodes,
    stakeholders: aiOutput.stakeholders,
    disagreements: aiOutput.disagreements,
    acceptanceTests: aiOutput.acceptanceTests,
    evidenceAudit: verified.audit,
    isDemo: false,
  };
}

export async function runStakeholderSimulation(requestText: string) {
  return generateValidatedJson({
    contents: `Simulate 4 hypothetical stakeholder perspectives (Client, Developer, Designer, Tester) and highlight key disagreements for this request:\n\n"${requestText}"`,
    systemInstruction: [
      'Generate 4 distinct hypothetical perspectives: Client, Developer, Designer, and Tester.',
      'Clearly expose different interpretations, conflicting expectations, unanswered questions, and potential misunderstandings.',
      'Also generate 2-4 disagreements identifying which perspectives conflict and one crisp clarification question to resolve each disagreement.',
      'Never invent unstated client approvals or deadlines.',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        perspectives: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              role: { type: Type.STRING },
              interpretation: { type: Type.STRING },
              expectations: { type: Type.ARRAY, items: { type: Type.STRING } },
              unansweredQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              highlightLabel: { type: Type.STRING },
              highlightText: { type: Type.STRING },
            },
            required: ['role', 'interpretation', 'expectations', 'unansweredQuestions', 'highlightLabel', 'highlightText'],
          },
        },
        disagreements: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              perspectivesInvolved: { type: Type.STRING },
              conflictSummary: { type: Type.STRING },
              suggestedQuestion: { type: Type.STRING },
            },
            required: ['topic', 'perspectivesInvolved', 'conflictSummary', 'suggestedQuestion'],
          },
        },
      },
      required: ['perspectives', 'disagreements'],
    },
    zodSchema: StakeholderSimulationOutputSchema,
  });
}

export async function runScopeImpactAnalysis(params: {
  requestText: string;
  requirementId: string;
  requirementTitle: string;
  originalStatement?: string;
  proposedChange: string;
  twinNodeLabels?: string[];
}) {
  return generateValidatedJson({
    contents: [
      `Original Request: "${params.requestText}"`,
      `Target Requirement: ${params.requirementId} — ${params.requirementTitle}`,
      params.originalStatement ? `Original Statement: "${params.originalStatement}"` : '',
      `Proposed Change: "${params.proposedChange}"`,
      params.twinNodeLabels?.length
        ? `Available Digital Twin Nodes: ${params.twinNodeLabels.join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    systemInstruction: [
      'You are the BriefReady Scope Change Impact Predictor.',
      'Return a clear before-and-after summary, affected Digital Twin node labels, and concrete impact analysis across: features, architecture, dependencies, testing, deliverables, responsibilities, and risks.',
      'CRITICAL RULE: Never invent dollar costs, hours, or calendar days. Set effortNote to explicitly state that time and cost estimates require human engineering input.',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        headline: { type: Type.STRING },
        beforeSummary: { type: Type.STRING },
        afterSummary: { type: Type.STRING },
        affectedNodes: { type: Type.ARRAY, items: { type: Type.STRING } },
        impacts: {
          type: Type.OBJECT,
          properties: {
            features: { type: Type.STRING },
            architecture: { type: Type.STRING },
            dependencies: { type: Type.STRING },
            testing: { type: Type.STRING },
            deliverables: { type: Type.STRING },
            responsibilities: { type: Type.STRING },
            risks: { type: Type.STRING },
          },
          required: [
            'features',
            'architecture',
            'dependencies',
            'testing',
            'deliverables',
            'responsibilities',
            'risks',
          ],
        },
        effortNote: { type: Type.STRING },
      },
      required: ['headline', 'beforeSummary', 'afterSummary', 'affectedNodes', 'impacts', 'effortNote'],
    },
    zodSchema: ScopeImpactOutputSchema,
  });
}

export async function runGenerateTests(params: {
  requestText: string;
  confirmedRequirements: Array<{ id: string; title: string; description?: string; sourceQuote?: string }>;
  includeProposed?: boolean;
  unclearRequirements?: Array<{ id: string; title: string; sourceQuote?: string }>;
}) {
  const payload = {
    originalRequest: params.requestText,
    confirmedRequirements: params.confirmedRequirements,
    proposedUnconfirmed: params.includeProposed ? params.unclearRequirements ?? [] : [],
  };

  return generateValidatedJson({
    contents: `Generate acceptance tests from these requirements:\n${JSON.stringify(payload)}`,
    systemInstruction: [
      'Convert each Confirmed requirement into a user story, 3-4 concrete acceptance criteria, 2-3 functional test cases, plus Positive, Negative, and Edge Case scenarios.',
      'Link every test suite strictly via reqId.',
      'Set requirementStatus to "Confirmed" for confirmed requirements. Only include items from proposedUnconfirmed if provided, and MUST set their requirementStatus to "Proposed".',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        acceptanceTests: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              reqId: { type: Type.STRING },
              title: { type: Type.STRING },
              requirementStatus: { type: Type.STRING },
              userStory: { type: Type.STRING },
              acceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
              functionalTests: { type: Type.ARRAY, items: { type: Type.STRING } },
              positive: { type: Type.STRING },
              negative: { type: Type.STRING },
              edgeCase: { type: Type.STRING },
            },
            required: [
              'reqId',
              'title',
              'requirementStatus',
              'userStory',
              'acceptanceCriteria',
              'functionalTests',
              'positive',
              'negative',
              'edgeCase',
            ],
          },
        },
      },
      required: ['acceptanceTests'],
    },
    zodSchema: z.object({ acceptanceTests: z.array(AcceptanceTestOutputSchema) }),
  });
}

export async function runGenerateBrief(params: {
  requestText: string;
  title?: string;
  confirmedRequirements: unknown[];
  unclearRequirements: unknown[];
  missingDecisions: unknown[];
}) {
  return generateValidatedJson({
    contents: JSON.stringify(params),
    systemInstruction: [
      'Generate a clean 10-section structured Project Brief from the verified requirements:',
      '1. Project Overview, 2. Confirmed Requirements, 3. Unclear Requirements, 4. Missing Decisions, 5. Deliverables, 6. Responsibilities, 7. Constraints, 8. Dependencies, 9. Acceptance Criteria, 10. Open Questions.',
      'Use "To be confirmed" for every unresolved detail. Never invent deadlines, budgets, or unstated tech.',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        brief: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              value: { type: Type.STRING },
              status: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
            required: ['label', 'value', 'status', 'quote'],
          },
        },
      },
      required: ['brief'],
    },
    zodSchema: z.object({ brief: z.array(BriefFieldOutputSchema) }),
  });
}

export async function runScopeChat(params: {
  message: string;
  mode: 'review' | 'client';
  requestText: string;
  analysisSummary: { confirmed: unknown[]; unclear: unknown[]; missing: unknown[] };
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}) {
  return generateValidatedJson({
    contents: `Context:\n${JSON.stringify({
      activeRequest: params.requestText,
      confirmed: params.analysisSummary.confirmed,
      unclear: params.analysisSummary.unclear,
      missing: params.analysisSummary.missing,
      recentHistory: params.history.slice(-8),
    })}\n\nAssistant Mode: ${params.mode}\nUser Message: "${params.message}"`,
    systemInstruction: [
      'You are the BriefReady Scope Clarification Assistant.',
      'Follow the No-Assumption Rule: strictly quote stated phrases from activeRequest and the triage lists.',
      'Never invent deadlines, budgets, tech choices, or client approvals.',
      'If mode is "client", draft a concise, polite client-ready message.',
      'If mode is "review", give a direct scope risk explanation referencing exact quotes.',
      'If the user explicitly pastes a client reply confirming an open decision, return those newly confirmed items in confirmedUpdates.',
    ].join('\n'),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING },
        evidence: { type: Type.STRING },
        confirmedUpdates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              quote: { type: Type.STRING },
              note: { type: Type.STRING },
            },
            required: ['title', 'quote', 'note'],
          },
        },
      },
      required: ['reply', 'evidence', 'confirmedUpdates'],
    },
    zodSchema: ChatOutputSchema,
  });
}
