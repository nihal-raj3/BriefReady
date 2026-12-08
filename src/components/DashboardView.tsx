import type { ProjectAnalysis, ViewId } from '../types';

interface DashboardViewProps {
  analysis: ProjectAnalysis;
  savedProjects: ProjectAnalysis[];
  onNavigate: (view: ViewId) => void;
  onLoadSample: (key: 'ecommerce' | 'portfolio' | 'booking') => void;
  onLoadProject: (project: ProjectAnalysis) => void;
}

export function DashboardView({
  analysis,
  savedProjects,
  onNavigate,
  onLoadSample,
  onLoadProject,
}: DashboardViewProps) {
  const highRiskCount = analysis.risks.filter(
    (r) => r.severity === 'Critical' || r.severity === 'High'
  ).length;
  const totalProjects = Math.max(3, savedProjects.length + 3);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-gutter-md">
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Projects analysed
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {totalProjects}
          </span>
        </div>

        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Confirmed
          </span>
          <span className="font-headline text-headline-lg text-light-secondary dark:text-dark-primary tabular-nums">
            {analysis.confirmed.length}
          </span>
        </div>

        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Unclear
          </span>
          <span className="font-headline text-headline-lg text-light-tertiary dark:text-dark-tertiary tabular-nums">
            {analysis.unclear.length}
          </span>
        </div>

        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Missing decisions
          </span>
          <span className="font-headline text-headline-lg text-light-error dark:text-dark-error tabular-nums">
            {analysis.missing.length}
          </span>
        </div>

        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Risk score ({highRiskCount} high)
          </span>
          <span className="font-headline text-headline-lg text-light-error dark:text-dark-error tabular-nums">
            {analysis.riskReport.overallScore}/100
          </span>
        </div>

        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pending clarifications
          </span>
          <span className="font-headline text-headline-lg text-light-secondary dark:text-dark-secondary tabular-nums">
            {analysis.questions.length}
          </span>
        </div>
      </div>

      {/* Active Project Highlight + Intelligence Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className="lg:col-span-7 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Recent analysed projects
            </h2>
            <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
              Local browser storage
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {/* Active Workspace Project */}
            <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1 max-w-xl">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {analysis.title}
                  </span>
                  <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
                    {analysis.isDemo ? 'Active · Demo Example' : 'Active · AI-Analyzed'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  &ldquo;{analysis.text}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analysis')}
                className="px-3.5 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              >
                Open
              </button>
            </div>

            {/* Architecture Studio Portfolio Sample */}
            <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Architecture Studio Portfolio
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Demo Example
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  3 Confirmed · 1 Unclear · 4 Missing
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onLoadSample('portfolio');
                    onNavigate('radar');
                  }}
                  className="px-3 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap"
                >
                  Inspect risks
                </button>
              </div>
            </div>

            {/* Salon Booking App Sample */}
            <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Salon Booking App
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Demo Example
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  3 Confirmed · 3 Unclear · 3 Missing
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoadSample('booking');
                  onNavigate('analysis');
                }}
                className="px-3 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Load sample
              </button>
            </div>

            {/* Saved custom projects preview if any */}
            {savedProjects.slice(0, 2).map((proj) => (
              <div
                key={proj.id}
                className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
              >
                <div className="flex flex-col gap-1 min-w-0 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {proj.title}
                    </span>
                    <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                      {proj.isDemo ? 'Saved Demo' : 'AI-Analyzed'}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {proj.confirmed.length} Confirmed · {proj.unclear.length} Unclear · {proj.missing.length} Missing
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLoadProject(proj);
                    onNavigate('analysis');
                  }}
                  className="px-3 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open brief
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Intelligence modules
          </h2>
          <div className="grid grid-cols-1 gap-gutter-sm">
            {[
              {
                view: 'assistant' as ViewId,
                label: 'Scope Clarification Assistant (AI Chat)',
                iconColor: 'text-light-primary dark:text-dark-primary',
              },
              {
                view: 'questions' as ViewId,
                label: 'Client Clarification Questions Generator',
                iconColor: 'text-light-secondary dark:text-dark-secondary',
              },
              {
                view: 'twin' as ViewId,
                label: 'Project Digital Twin (Dependency Graph)',
                iconColor: 'text-light-primary dark:text-dark-primary',
              },
              {
                view: 'simulator' as ViewId,
                label: '4-Perspective Stakeholder Simulator',
                iconColor: 'text-light-secondary dark:text-dark-secondary',
              },
              {
                view: 'impact' as ViewId,
                label: 'Scope Change Impact Predictor',
                iconColor: 'text-light-tertiary dark:text-dark-tertiary',
              },
              {
                view: 'tests' as ViewId,
                label: 'Requirement-to-Test Generator',
                iconColor: 'text-light-primary dark:text-dark-primary',
              },
            ].map((mod) => (
              <button
                key={mod.view}
                type="button"
                onClick={() => onNavigate(mod.view)}
                className="text-left rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-2 cursor-pointer transition-colors duration-state-change"
              >
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {mod.label}
                </span>
                <span
                  className={`material-symbols-outlined text-[18px] shrink-0 ${mod.iconColor}`}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
