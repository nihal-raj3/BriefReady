import { useMemo, useState } from 'react';
import type {
  ClarificationQuestion,
  ImpactPrediction,
  ProjectAnalysis,
  RiskSeverity,
  ViewId,
} from '../types';
import {
  generateTestsApi,
  predictImpactApi,
  runRiskAnalysisApi,
  simulateStakeholdersApi,
} from '../utils/api';

/* ============================================================================
 * VIEW 4: AMBIGUITY & RISK RADAR (Rule-Based + Category/Severity Filters)
 * ========================================================================== */
export function AmbiguityRadarView({
  analysis,
  onUpdateAnalysis,
  onAddQuestion,
}: {
  analysis: ProjectAnalysis;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
  onAddQuestion: (q: Omit<ClarificationQuestion, 'id' | 'selected'>) => void;
}) {
  const [severityFilter, setSeverityFilter] = useState<'all' | RiskSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    analysis.risks.forEach((r) => set.add(r.category));
    return ['all', ...Array.from(set)];
  }, [analysis.risks]);

  const visibleRisks = useMemo(() => {
    return analysis.risks.filter((r) => {
      const sevOk = severityFilter === 'all' || r.severity === severityFilter;
      const catOk = categoryFilter === 'all' || r.category === categoryFilter;
      return sevOk && catOk;
    });
  }, [analysis.risks, severityFilter, categoryFilter]);

  const handleRunRuleScan = async () => {
    setLoading(true);
    setError(null);
    try {
      const report = await runRiskAnalysisApi(analysis.text);
      onUpdateAnalysis({
        ...analysis,
        riskReport: report,
        risks: report.risks,
        vagueTerms: report.vagueTerms,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run risk scan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Deterministic Rule-Based Score Summary */}
      <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Ambiguity &amp; Risk Radar (Rule-Based)
            </h2>
            <span className="font-label text-label-md text-light-error dark:text-dark-error tabular-nums">
              Rule Score: {analysis.riskReport.overallScore} / 100 ({analysis.riskReport.overallLevel})
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {analysis.riskReport.scoringMethod}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleRunRuleScan()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            radar
          </span>
          <span>{loading ? 'Scanning...' : 'Re-run Rule Scan'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      {/* Detected Vague Terms Strip */}
      {analysis.vagueTerms.length > 0 && (
        <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-2">
          <span className="font-label text-label-md text-warning dark:text-dark-primary">
            Detected vague wording ({analysis.vagueTerms.length})
          </span>
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            {analysis.vagueTerms.map((v) => (
              <span key={v.term}>
                <strong className="font-label text-light-primary dark:text-dark-primary">
                  &ldquo;{v.term}&rdquo;
                </strong>{' '}
                — {v.category}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Filters: Severity + Category */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter by severity">
          {(['all', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => {
            const active = severityFilter === sev;
            return (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1 rounded-md font-label text-label-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                }`}
              >
                {sev === 'all' ? 'All Severities' : sev}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Risk Cards */}
      {visibleRisks.length === 0 ? (
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No risks match the active severity and category filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {visibleRisks.map((r) => {
            const sevColor =
              r.severity === 'Critical'
                ? 'text-light-error dark:text-dark-error'
                : r.severity === 'High'
                  ? 'text-warning dark:text-dark-primary'
                  : r.severity === 'Medium'
                    ? 'text-light-tertiary dark:text-dark-tertiary'
                    : 'text-light-secondary dark:text-dark-secondary';

            return (
              <div
                key={r.id + r.title}
                className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {r.title}
                    </span>
                    <span className={`font-label text-label-md whitespace-nowrap tabular-nums ${sevColor}`}>
                      {r.severity} (+{r.score})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>{r.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{r.ruleId}</span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Evidence: {r.evidence} — {r.explanation}
                  </p>
                  <p className="font-body text-body-sm text-light-primary dark:text-dark-primary">
                    Clarification question: &ldquo;{r.question}&rdquo;
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Potential impact: {r.impact}
                  </p>
                </div>

                <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onAddQuestion({
                        priority: r.severity === 'Critical' || r.severity === 'High' ? 'High' : 'Medium',
                        source: `Risk (${r.category}): ${r.evidence}`,
                        question: r.question,
                        reason: r.explanation,
                      });
                      setAddedId(r.id);
                      setTimeout(() => setAddedId(null), 1500);
                    }}
                    className="font-label text-label-sm text-light-secondary dark:text-dark-secondary underline cursor-pointer"
                  >
                    {addedId === r.id ? 'Added to Client Questions' : '+ Add to Client Questions'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * VIEW 5: STAKEHOLDER SIMULATOR (4 Perspectives + Disagreement Matrix)
 * ========================================================================== */
export function StakeholderSimulatorView({
  analysis,
  onUpdateAnalysis,
  onAddQuestion,
}: {
  analysis: ProjectAnalysis;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
  onAddQuestion: (q: Omit<ClarificationQuestion, 'id' | 'selected'>) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedTopic, setAddedTopic] = useState<string | null>(null);

  const handleResimulate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await simulateStakeholdersApi({ requestText: analysis.text });
      onUpdateAnalysis({
        ...analysis,
        stakeholders: res.stakeholders,
        disagreements: res.disagreements,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            AI Stakeholder Simulator
          </h2>
          <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
            Hypothetical simulation — Not actual statements from real stakeholders
          </span>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleResimulate()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {loading ? 'hourglass_top' : 'groups'}
          </span>
          <span>{loading ? 'Simulating...' : 'Run 4-Perspective Simulation'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      {/* Side-by-side 4 Stakeholder Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {analysis.stakeholders.map((s, idx) => {
          const roleColor =
            idx === 0
              ? 'text-light-primary dark:text-dark-primary'
              : idx === 1
                ? 'text-light-secondary dark:text-dark-secondary'
                : idx === 2
                  ? 'text-light-tertiary dark:text-dark-tertiary'
                  : 'text-light-error dark:text-dark-error';

          return (
            <div
              key={s.role + idx}
              className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2.5">
                <span className={`font-label text-label-md ${roleColor}`}>
                  {s.role} (Hypothetical)
                </span>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {s.summary}
                </p>

                {s.expectations.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Assumed expectations
                    </span>
                    <ul className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {s.expectations.map((ex, i) => (
                        <li key={i}>• {ex}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {s.unansweredQuestions.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Open questions
                    </span>
                    <ul className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {s.unansweredQuestions.map((uq, i) => (
                        <li key={i}>? {uq}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <span className="font-body text-body-sm text-light-primary dark:text-dark-primary pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                {s.highlightLabel}: {s.highlightText}
              </span>
            </div>
          );
        })}
      </div>

      {/* Highlighted Disagreements & Shared Agreement Questions */}
      <section className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div>
          <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Detected Interpretation Conflicts &amp; Shared Agreement Needed
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Where simulated stakeholder assumptions diverge and the exact question to resolve each gap.
          </p>
        </div>

        {analysis.disagreements.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Run the simulation above to detect cross-role interpretation conflicts.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {analysis.disagreements.map((d) => (
              <div
                key={d.topic}
                className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-2.5"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {d.topic}
                    </span>
                    <span className="font-label text-label-sm text-light-error dark:text-dark-error">
                      {d.perspectivesInvolved}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {d.conflictSummary}
                  </p>
                  <p className="font-body text-body-sm text-light-primary dark:text-dark-primary">
                    Suggested question: &ldquo;{d.suggestedQuestion}&rdquo;
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onAddQuestion({
                        priority: 'High',
                        source: `Conflict: ${d.topic}`,
                        question: d.suggestedQuestion,
                        reason: d.conflictSummary,
                      });
                      setAddedTopic(d.topic);
                      setTimeout(() => setAddedTopic(null), 1500);
                    }}
                    className="font-label text-label-sm text-light-secondary dark:text-dark-secondary underline cursor-pointer"
                  >
                    {addedTopic === d.topic ? 'Added to Client Questions' : '+ Add to Client Questions'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * VIEW 6: SCOPE CHANGE IMPACT PREDICTOR (Before/After + 7 Dimensions + Twin Link)
 * ========================================================================== */
export function ScopeImpactView({
  analysis,
  onInspectImpactedNodes,
}: {
  analysis: ProjectAnalysis;
  onInspectImpactedNodes: (nodeLabels: string[]) => void;
}) {
  const selectableReqs =
    analysis.confirmed.length > 0
      ? analysis.confirmed
      : [{ id: 'REQ-001', title: analysis.title, note: analysis.text }];

  const [selectedReqId, setSelectedReqId] = useState(selectableReqs[0].id);
  const [proposedChange, setProposedChange] = useState(
    'The website must support multiple payment providers and international currencies.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImpactPrediction>({
    headline: 'Multi-provider & multi-currency checkout expansion',
    beforeSummary: 'Single online payment integration without specified currency or multi-provider routing.',
    afterSummary:
      'Multi-gateway payment abstraction supporting regional providers, FX currency conversion, and localized tax/checkout rules.',
    affectedNodes: ['Payment Integration', 'Pages, SKUs & Hosting'],
    impacts: {
      features: 'Adds currency switcher, provider selection/routing, and localized receipt formatting.',
      architecture: 'Requires a gateway-agnostic payment adapter layer, webhook normalization, and FX precision handling.',
      dependencies: 'Multiple merchant accounts, FX rate source, regional tax/VAT rules, and PCI/SCA compliance.',
      testing: 'Expands QA matrix across multiple gateway sandboxes, FX rounding edge cases, and currency mismatch failures.',
      deliverables: 'Updated checkout UI, provider configuration matrix, and reconciliation reporting.',
      responsibilities: 'Client must supply merchant credentials and legal entity details for each payment provider.',
      risks: 'Elevated integration complexity, payout settlement mismatches, and region-specific checkout rejections.',
    },
    effortNote: 'Cost and schedule estimates require human engineering input — never auto-estimated.',
  });

  const handlePredict = async () => {
    const clean = proposedChange.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    const req = selectableReqs.find((c) => c.id === selectedReqId) || selectableReqs[0];
    try {
      const pred = await predictImpactApi({
        requirementId: req.id,
        requirementTitle: req.title,
        originalStatement: req.note,
        proposedChange: clean,
        requestText: analysis.text,
        twinNodeLabels: analysis.twinNodes.map((n) => n.label),
      });
      setResult(pred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to predict scope impact.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Scope Change Impact Predictor
          </h2>
          <span className="font-label text-label-md text-light-tertiary dark:text-dark-tertiary">
            Cost &amp; time estimates strictly require human input
          </span>
        </div>
      </div>

      {/* Input Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-2">
          <label
            htmlFor="impact-req-select"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            Original Requirement
          </label>
          <select
            id="impact-req-select"
            value={selectedReqId}
            onChange={(e) => setSelectedReqId(e.target.value)}
            className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          >
            {selectableReqs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id}: &ldquo;{c.title}&rdquo;
              </option>
            ))}
          </select>
        </div>

        <div className="glass-panel rounded-md border border-light-primary dark:border-dark-primary p-gutter-md flex flex-col gap-2">
          <label
            htmlFor="impact-change-input"
            className="font-label text-label-md text-light-primary dark:text-dark-primary"
          >
            Proposed Scope Change
          </label>
          <div className="flex gap-gutter-sm">
            <input
              id="impact-change-input"
              type="text"
              value={proposedChange}
              onChange={(e) => setProposedChange(e.target.value)}
              className="flex-1 min-w-0 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="button"
              disabled={loading || !proposedChange.trim()}
              onClick={() => void handlePredict()}
              className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {loading ? 'Analyzing...' : 'Predict Impact'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      {/* Before vs After Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Before (Baseline Scope)
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {result.beforeSummary}
          </p>
        </div>
        <div className="glass-panel rounded-md border border-light-primary dark:border-dark-primary p-gutter-md flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
            After (Proposed Change)
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {result.afterSummary}
          </p>
        </div>
      </div>

      {/* 7-Dimension Ripple Matrix + Digital Twin Link */}
      <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              {result.headline}
            </h3>
            <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
              Affected Digital Twin nodes: {result.affectedNodes.join(', ') || 'None specified'}
            </span>
          </div>

          {result.affectedNodes.length > 0 && (
            <button
              type="button"
              onClick={() => onInspectImpactedNodes(result.affectedNodes)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                account_tree
              </span>
              <span>View in Digital Twin</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {[
            { label: 'Features', value: result.impacts.features },
            { label: 'Architecture', value: result.impacts.architecture },
            { label: 'Dependencies', value: result.impacts.dependencies },
            { label: 'Testing', value: result.impacts.testing },
            { label: 'Deliverables', value: result.impacts.deliverables },
            { label: 'Responsibilities', value: result.impacts.responsibilities },
            { label: 'Project Risks', value: result.impacts.risks },
          ].map((dim) => (
            <div
              key={dim.label}
              className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex flex-col gap-1"
            >
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                {dim.label}
              </span>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {dim.value}
              </p>
            </div>
          ))}

          <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-error dark:border-dark-error p-gutter-sm flex flex-col gap-1 md:col-span-2">
            <span className="font-label text-label-sm text-light-error dark:text-dark-error">
              Cost &amp; Effort Estimation Policy
            </span>
            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {result.effortNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * VIEW 7: REQUIREMENT-TO-TEST GENERATOR
 * ========================================================================== */
export function AcceptanceTestsView({
  analysis,
  onUpdateAnalysis,
}: {
  analysis: ProjectAnalysis;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
}) {
  const [includeProposed, setIncludeProposed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await generateTestsApi({
        requestText: analysis.text,
        confirmedRequirements: analysis.confirmed.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.note,
          sourceQuote: c.quote,
        })),
        includeProposed,
        unclearRequirements: includeProposed
          ? analysis.unclear.map((u) => ({
              id: u.id,
              title: u.title,
              sourceQuote: u.quote,
            }))
          : [],
      });
      onUpdateAnalysis({
        ...analysis,
        acceptanceTests: res.acceptanceTests,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate tests.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMarkdown = () => {
    const md = analysis.acceptanceTests
      .map((t) =>
        [
          `## ${t.reqId}: ${t.title} (${t.requirementStatus})`,
          `**User Story:** ${t.userStory}`,
          '**Acceptance Criteria:**',
          ...t.acceptanceCriteria.map((ac) => `- [ ] ${ac}`),
          ...(t.functionalTests.length
            ? ['**Functional Tests:**', ...t.functionalTests.map((ft) => `- ${ft}`)]
            : []),
          `- **Positive:** ${t.positive}`,
          `- **Negative:** ${t.negative}`,
          `- **Edge Case:** ${t.edgeCase}`,
        ].join('\n')
      )
      .join('\n\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(md).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Requirement-to-Test Generator
          </h2>
          <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
            Linked strictly to confirmed requirements · Unconfirmed items explicitly marked Proposed
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={includeProposed}
              onChange={(e) => setIncludeProposed(e.target.checked)}
              className="rounded border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary"
            />
            <span>Include proposed drafts for Unclear items</span>
          </label>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              content_copy
            </span>
            <span>{copied ? 'Copied!' : 'Copy Markdown'}</span>
          </button>

          <button
            type="button"
            disabled={loading || analysis.confirmed.length === 0}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {loading ? 'hourglass_top' : 'fact_check'}
            </span>
            <span>{loading ? 'Generating...' : 'Generate Tests'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-gutter-md">
        {analysis.acceptanceTests.map((t, idx) => (
          <div
            key={t.reqId + idx}
            className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                {t.reqId}: {t.title}
              </span>
              <span
                className={`font-label text-label-md ${
                  t.requirementStatus === 'Confirmed'
                    ? 'text-light-secondary dark:text-dark-secondary'
                    : 'text-warning dark:text-dark-primary'
                }`}
              >
                {t.requirementStatus === 'Confirmed'
                  ? 'Confirmed Requirement'
                  : 'Proposed (Unconfirmed)'}
              </span>
            </div>

            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              <strong className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                User Story:{' '}
              </strong>
              {t.userStory}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                  Acceptance Criteria
                </span>
                <ul className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {t.acceptanceCriteria.map((ac, i) => (
                    <li key={i}>• {ac}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                  Test Scenarios (Positive / Negative / Edge)
                </span>
                <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  <li>• Positive: {t.positive}</li>
                  <li>• Negative: {t.negative}</li>
                  <li>• Edge case: {t.edgeCase}</li>
                </ul>
              </div>
            </div>

            {t.functionalTests.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Functional Test Cases
                </span>
                <ul className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.functionalTests.map((ft, i) => (
                    <li key={i}>
                      {i + 1}. {ft}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * VIEW 8 & 9: SAVED PROJECTS + SETTINGS
 * ========================================================================== */
export function SavedProjectsView({
  savedProjects,
  onLoadProject,
  onDeleteProject,
  onClearAll,
  onNavigate,
}: {
  savedProjects: ProjectAnalysis[];
  onLoadProject: (project: ProjectAnalysis) => void;
  onDeleteProject: (id: string) => void;
  onClearAll: () => void;
  onNavigate: (view: ViewId) => void;
}) {
  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Saved Local Projects
        </h2>
        <button
          type="button"
          onClick={onClearAll}
          disabled={savedProjects.length === 0}
          className="px-3 py-1.5 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-label-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          Delete all local data
        </button>
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Stored exclusively in your browser&apos;s local storage. No server database or user account is required.
      </p>

      {savedProjects.length === 0 ? (
        <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-start gap-3">
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No custom projects saved yet. Analyze a client request and click &ldquo;Save local&rdquo; to store a snapshot in your browser.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer"
          >
            Go to Project Analysis
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {savedProjects.map((p) => (
            <div
              key={p.id}
              className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-1 min-w-0 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {p.title}
                  </span>
                  <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    {p.isDemo ? 'Demo Snapshot' : 'AI-Analyzed'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {p.text}
                </p>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {p.confirmed.length} Confirmed · {p.unclear.length} Unclear · {p.missing.length} Missing
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadProject(p)}
                  className="px-3 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer whitespace-nowrap"
                >
                  Open in Reviewer
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProject(p.id)}
                  className="px-3 py-1.5 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md cursor-pointer whitespace-nowrap"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsView({
  theme,
  onToggleTheme,
  onResetWorkspace,
  onClearAllSaved,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onResetWorkspace: () => void;
  onClearAllSaved: () => void;
}) {
  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
        Privacy, Data Handling &amp; Workspace Settings
      </h2>

      <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            AI Provider &amp; Data Minimization Disclosure
          </span>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Project requests are sent via our Express backend to the Google Gemini API only when you click an analysis or simulation action. API credentials remain strictly server-side in environment variables, request text is never stored or logged on the server, and drafts live only in your local browser storage. Please avoid pasting unnecessary personal data (emails, phone numbers, or sensitive client credentials).
          </p>
        </div>

        <div className="flex flex-col gap-1 pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Human-in-the-Loop &amp; Known Limitations
          </span>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            BriefReady is a decision-support tool and cannot know unstated client intent. Every quote is verified against the original text on the backend, and unmatched quotes are flagged for manual review. Always review, edit, and obtain client confirmation before treating any brief as a delivery baseline.
          </p>
        </div>

        <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Interface Theme
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Switch between warm editorial dark mode and daylight paper mode.
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
            <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>

        <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Local Data Controls
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Restore the default demo workspace or wipe all saved local projects from this browser.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetWorkspace}
              className="px-4 py-2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap"
            >
              Restore Default Demo
            </button>
            <button
              type="button"
              onClick={onClearAllSaved}
              className="px-4 py-2 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-label-lg cursor-pointer whitespace-nowrap"
            >
              Delete All Local Projects
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
