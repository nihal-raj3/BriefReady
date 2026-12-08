import { useState, type FormEvent } from 'react';
import type { ChatMessage, ProjectAnalysis } from '../types';
import { sendChatApi } from '../utils/api';

interface ScopeAssistantViewProps {
  analysis: ProjectAnalysis;
  onUpdateAnalysis: (next: ProjectAnalysis) => void;
  onLoadSample: (key: 'ecommerce' | 'portfolio' | 'booking') => void;
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  onResetChat: () => void;
}

const SUGGESTED_PROMPTS = [
  'Why is "modern" marked Unclear?',
  'Draft a polite follow-up for missing items',
  'What should I ask about payment integration?',
  'Can I estimate a deadline from "quickly"?',
  'Client replied: Launch by May 15 using Stripe',
];

export function ScopeAssistantView({
  analysis,
  onUpdateAnalysis,
  onLoadSample,
  messages,
  onMessagesChange,
  onResetChat,
}: ScopeAssistantViewProps) {
  const [mode, setMode] = useState<'review' | 'client'>('review');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedThread, setCopiedThread] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const unresolved = analysis.unclear.length + analysis.missing.length;

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;

    setError(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: clean }];
    onMessagesChange(nextHistory);
    setSending(true);

    try {
      const res = await sendChatApi({
        message: clean,
        mode,
        requestText: analysis.text,
        analysisSummary: {
          confirmed: analysis.confirmed,
          unclear: analysis.unclear,
          missing: analysis.missing,
        },
        history: nextHistory,
      });

      if (Array.isArray(res.confirmedUpdates) && res.confirmedUpdates.length > 0) {
        const added = res.confirmedUpdates.map((u, idx) => ({
          id: `REQ-${String(analysis.confirmed.length + idx + 1).padStart(3, '0')}`,
          category: 'Feature' as const,
          conf: 'Client',
          title: u.title,
          quote: u.quote || clean,
          note: u.note,
          reviewStatus: 'user_confirmed' as const,
        }));
        onUpdateAnalysis({
          ...analysis,
          confirmed: [...analysis.confirmed, ...added],
          updatedAt: new Date().toISOString(),
        });
      }

      onMessagesChange([
        ...nextHistory,
        {
          role: 'assistant',
          text: res.reply,
          evidence: res.evidence,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Scope Assistant.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = input;
    setInput('');
    void sendPrompt(val);
  };

  const handleCopySummary = () => {
    const summary = messages
      .map((m) => (m.role === 'user' ? 'You: ' : 'BriefReady: ') + m.text)
      .join('\n\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedThread(true);
    setTimeout(() => setCopiedThread(false), 1400);
  };

  const handleCopyReply = (idx: number, text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1400);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Sidebar: Active Brief Context & Quick Prompts */}
        <aside aria-label="Active brief context" className="lg:col-span-4 flex flex-col gap-gutter-md">
          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Active request context
              </h2>
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary tabular-nums">
                {unresolved} unresolved
              </span>
            </div>

            {/* Preset Switcher */}
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {(
                [
                  { key: 'ecommerce', label: 'E-commerce' },
                  { key: 'portfolio', label: 'Portfolio' },
                  { key: 'booking', label: 'Booking App' },
                ] as const
              ).map((preset) => {
                const active = analysis.sampleKey === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => onLoadSample(preset.key)}
                    className={`px-2.5 py-1 rounded-md font-label text-label-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-gutter-sm text-pretty">
              &ldquo;{analysis.text}&rdquo;
            </p>

            <div className="grid grid-cols-3 gap-gutter-xs pt-1">
              <div className="rounded bg-light-secondary-container/40 dark:bg-dark-secondary-container/25 border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1 text-center font-label text-label-md text-light-secondary dark:text-dark-secondary tabular-nums">
                {analysis.confirmed.length} Confirmed
              </div>
              <div className="rounded bg-warning-container/40 dark:bg-warning/20 border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1 text-center font-label text-label-md text-on-warning-container dark:text-dark-primary tabular-nums">
                {analysis.unclear.length} Unclear
              </div>
              <div className="rounded bg-light-error-container/40 dark:bg-dark-error-container/30 border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1 text-center font-label text-label-md text-light-error dark:text-dark-error tabular-nums">
                {analysis.missing.length} Missing
              </div>
            </div>
          </div>

          <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Suggested prompts
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Click a prompt to inspect risks, clarify vague terms, or generate client-ready messages.
            </p>
            <div className="flex flex-col gap-gutter-xs">
              {SUGGESTED_PROMPTS.map((prompt) => {
                const isSim = prompt.startsWith('Client replied');
                return (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendPrompt(prompt)}
                    className="flex items-center justify-between gap-2 text-left rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                  >
                    <span>
                      {isSim ? 'Simulate client reply: "Launch May 15, Stripe"' : prompt}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[16px] shrink-0 ${
                        isSim
                          ? 'text-light-secondary dark:text-dark-secondary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      {isSim ? 'play_arrow' : 'arrow_forward'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Main Panel: Chatbot Conversation */}
        <section
          aria-labelledby="chat-heading"
          className="lg:col-span-8 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col"
        >
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-8 h-8 rounded bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">smart_toy</span>
              </div>
              <h2
                id="chat-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Scope clarification assistant
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <div
                role="tablist"
                aria-label="Assistant mode"
                className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'review'}
                  onClick={() => setMode('review')}
                  className={`px-2.5 py-1 rounded-sm font-body text-label-md cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'review'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Scope review
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'client'}
                  onClick={() => setMode('client')}
                  className={`px-2.5 py-1 rounded-sm font-body text-label-md cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'client'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Client message
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">content_copy</span>
                <span>{copiedThread ? 'Copied!' : 'Copy summary'}</span>
              </button>

              <button
                type="button"
                onClick={onResetChat}
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant underline hover:text-light-primary dark:hover:text-dark-primary cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </header>

          {/* Chat Thread */}
          <div className="p-gutter-lg flex flex-col gap-gutter-md min-h-[420px] max-h-[540px] overflow-y-auto">
            {messages.map((m, idx) =>
              m.role === 'user' ? (
                <div key={idx} className="flex justify-end">
                  <div className="max-w-xl rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-md py-gutter-sm flex flex-col gap-1">
                    <span className="font-label text-label-md opacity-80">You</span>
                    <p className="font-body text-body-md text-pretty">{m.text}</p>
                  </div>
                </div>
              ) : (
                <div key={idx} className="flex justify-start">
                  <div className="max-w-2xl rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                        BriefReady Assistant
                      </span>
                      {m.evidence && (
                        <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
                          {m.evidence}
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-line">
                      {m.text}
                    </p>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyReply(idx, m.text)}
                        className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant underline hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
                      >
                        {copiedIdx === idx ? 'Copied!' : 'Copy reply'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Reviewing active brief evidence...
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-md bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
                {error}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center gap-gutter-sm rounded-b-md"
          >
            <label htmlFor="chat-input" className="sr-only">
              Ask the Scope Assistant
            </label>
            <input
              id="chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about unclear phrases, missing scope, or paste a client reply..."
              className="flex-1 min-w-0 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Send</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">send</span>
            </button>
          </form>
        </section>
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
            No-assumption rule: The assistant only references stated phrases and never invents deadlines, prices, or client approvals.
          </p>
        </div>
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Human review required · Local session only
        </span>
      </footer>
    </div>
  );
}
