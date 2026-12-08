import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ClarificationQuestion, ProjectAnalysis, UserProfile } from '../types';

interface QuestionsGeneratorViewProps {
  analysis: ProjectAnalysis;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
  profile: UserProfile;
}

export function QuestionsGeneratorView({
  analysis,
  onUpdateAnalysis,
  profile,
}: QuestionsGeneratorViewProps) {
  const [filter, setFilter] = useState<'all' | 'High' | 'Medium'>('all');
  const [format, setFormat] = useState<'email' | 'bullets'>('email');
  const [customText, setCustomText] = useState('');
  const [customPriority, setCustomPriority] = useState<'High' | 'Medium'>('High');
  const [copied, setCopied] = useState(false);

  const selectedQuestions = useMemo(
    () => analysis.questions.filter((q) => q.selected),
    [analysis.questions]
  );

  const generatedMessage = useMemo(() => {
    if (selectedQuestions.length === 0) {
      return 'Select at least one clarification question on the left to generate a client message.';
    }
    const numbered = selectedQuestions.map((q, i) => `${i + 1}. ${q.question}`).join('\n');
    const signOff = profile.emailSignOff.trim() || 'Best regards,';
    if (format === 'email') {
      return (
        'Hi there,\n\n' +
        `Thanks for sharing your ${analysis.title.toLowerCase()} request. Before I prepare an accurate timeline and scope, could you clarify a few quick details?\n\n` +
        numbered +
        `\n\nOnce these are confirmed, I can share a clear project brief and delivery plan.\n\n${signOff}`
      );
    }
    return numbered;
  }, [selectedQuestions, format, analysis.title, profile.emailSignOff]);

  const [draftMessage, setDraftMessage] = useState(generatedMessage);

  useEffect(() => {
    setDraftMessage(generatedMessage);
  }, [generatedMessage]);

  const visibleQuestions = useMemo(() => {
    if (filter === 'all') return analysis.questions;
    return analysis.questions.filter((q) => q.priority === filter);
  }, [analysis.questions, filter]);

  const highCount = analysis.questions.filter((q) => q.priority === 'High').length;
  const mediumCount = analysis.questions.filter((q) => q.priority === 'Medium').length;

  const toggleQuestion = (id: number) => {
    const next: ClarificationQuestion[] = analysis.questions.map((q) =>
      q.id === id ? { ...q, selected: !q.selected } : q
    );
    onUpdateAnalysis({ ...analysis, questions: next, updatedAt: new Date().toISOString() });
  };

  const handleAddCustom = (e: FormEvent) => {
    e.preventDefault();
    const clean = customText.trim();
    if (!clean) return;
    const nextQ: ClarificationQuestion = {
      id: Date.now(),
      priority: customPriority,
      source: 'Custom question',
      question: clean,
      reason: 'Added manually by reviewer.',
      selected: true,
    };
    onUpdateAnalysis({
      ...analysis,
      questions: [...analysis.questions, nextQ],
      updatedAt: new Date().toISOString(),
    });
    setCustomText('');
  };

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(draftMessage).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Source Context Strip */}
      <section
        aria-label="Source request summary"
        className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-col gap-gutter-xs max-w-3xl">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Active client request
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
            &ldquo;{analysis.text}&rdquo;
          </p>
        </div>
        <div className="flex items-center gap-gutter-md shrink-0 font-label text-label-md tabular-nums">
          <span className="text-warning dark:text-dark-primary">
            {analysis.unclear.length} Unclear
          </span>
          <span aria-hidden="true" className="text-light-outline dark:text-dark-outline">
            ·
          </span>
          <span className="text-light-error dark:text-dark-error">
            {analysis.missing.length} Missing
          </span>
        </div>
      </section>

      {/* Two-Column Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Prioritised Questions Builder */}
        <section
          aria-labelledby="questions-builder-heading"
          className="lg:col-span-7 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="questions-builder-heading"
                className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Prioritised clarification questions
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Select which questions to include in your client message. Ordered by impact on scope, timeline, and cost.
              </p>
            </div>
          </div>

          {/* Priority Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Filter by priority">
              {(
                [
                  { id: 'all', label: `All (${analysis.questions.length})` },
                  { id: 'High', label: `High priority (${highCount})` },
                  { id: 'Medium', label: `Medium priority (${mediumCount})` },
                ] as const
              ).map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-1.5 rounded-md font-label text-label-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary tabular-nums">
              {selectedQuestions.length} selected
            </span>
          </div>

          {/* Questions List */}
          <div className="flex flex-col gap-gutter-sm">
            {visibleQuestions.map((q) => (
              <label
                key={q.id}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center gap-gutter-sm cursor-pointer hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-lowest transition-colors duration-state-change"
              >
                <input
                  type="checkbox"
                  checked={q.selected}
                  onChange={() => toggleQuestion(q.id)}
                  className="rounded border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary shrink-0"
                />
                <div className="flex-1 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {q.source}
                    </span>
                    <span
                      className={`font-label text-label-md whitespace-nowrap ${
                        q.priority === 'High'
                          ? 'text-light-error dark:text-dark-error'
                          : 'text-warning dark:text-dark-primary'
                      }`}
                    >
                      {q.priority} priority
                    </span>
                  </div>
                  <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                    {q.question}
                  </p>
                </div>
              </label>
            ))}
          </div>

          {/* Add Custom Question */}
          <form
            onSubmit={handleAddCustom}
            className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
          >
            <label
              htmlFor="custom-question-input"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Add a custom question
            </label>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-gutter-sm">
              <input
                id="custom-question-input"
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="e.g., Will you need multi-currency checkout or shipping zones?"
                className="flex-1 min-w-0 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
              />
              <select
                aria-label="Question priority"
                value={customPriority}
                onChange={(e) => setCustomPriority(e.target.value as 'High' | 'Medium')}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              >
                <option value="High">High priority</option>
                <option value="Medium">Medium priority</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                <span>Add</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: Client-Ready Message Preview */}
        <aside
          aria-labelledby="message-preview-heading"
          className="lg:col-span-5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md lg:sticky lg:top-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
            <h2
              id="message-preview-heading"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Client-ready message
            </h2>

            <div
              role="tablist"
              aria-label="Message format"
              className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={format === 'email'}
                onClick={() => setFormat('email')}
                className={`px-3 py-1 rounded-sm font-body text-label-md cursor-pointer whitespace-nowrap shrink-0 ${
                  format === 'email'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Email draft
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={format === 'bullets'}
                onClick={() => setFormat('bullets')}
                className={`px-3 py-1 rounded-sm font-body text-label-md cursor-pointer whitespace-nowrap shrink-0 ${
                  format === 'bullets'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Bullet list
              </button>
            </div>
          </div>

          <textarea
            aria-label="Editable client message"
            rows={14}
            value={draftMessage}
            onChange={(e) => setDraftMessage(e.target.value)}
            className="w-full rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
          />

          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Editable before sending
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                content_copy
              </span>
              <span>{copied ? 'Copied!' : 'Copy message'}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Responsible Design Footer */}
      <footer className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          >
            shield
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Human-in-the-loop: Review and tailor questions before sending to your client. BriefReady never sends messages automatically.
          </p>
        </div>
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No external messaging integrations · Local browser draft only
        </span>
      </footer>
    </div>
  );
}
