import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ProjectAnalysis, UserProfile } from '../types';

export const DEFAULT_PROFILE: UserProfile = {
  fullName: 'Alex Rivera',
  role: 'Independent Product Engineer',
  studioName: 'Rivera Digital Studio',
  email: 'alex@riverastudio.dev',
  website: 'https://riverastudio.dev',
  location: 'San Francisco, CA',
  availability: 'Available for projects',
  bio: 'Helping founders and agencies turn ambiguous client briefs into clear, testable engineering scopes before writing a line of code.',
  defaultCurrency: 'USD ($)',
  outreachTone: 'Warm & consultative',
  preferredGateways: 'Stripe, PayPal, Razorpay',
  emailSignOff: 'Best regards,\nAlex Rivera\nRivera Digital Studio',
  avatarDataUrl: '',
  guardrails: {
    flagSubjectiveDesign: true,
    requireDeadlineBeforeQuote: true,
    askHostingOwnership: true,
  },
};

interface ProfileViewProps {
  profile: UserProfile;
  onSaveProfile: (next: UserProfile) => void;
  analysis: ProjectAnalysis;
  savedCount: number;
}

export function getProfileInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileView({
  profile,
  onSaveProfile,
  analysis,
  savedCount,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initials = getProfileInitials(draft.fullName);
  const completedChecklist = analysis.checklist.filter((c) => c.checked).length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleReset = () => {
    setDraft(DEFAULT_PROFILE);
    onSaveProfile(DEFAULT_PROFILE);
    setUploadError(null);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Please choose an image smaller than 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compactUrl = canvas.toDataURL('image/jpeg', 0.85);
        setDraft((prev) => ({ ...prev, avatarDataUrl: compactUrl }));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
      {/* Top Identity Summary Banner */}
      <section className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="relative shrink-0">
            {draft.avatarDataUrl ? (
              <img
                src={draft.avatarDataUrl}
                alt={draft.fullName || 'Reviewer profile photo'}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-md object-cover border border-light-outline-variant dark:border-dark-outline-variant"
              />
            ) : (
              <div className="w-16 h-16 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-headline text-headline-md select-none">
                {initials}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {draft.fullName || 'Unnamed Reviewer'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {draft.role || 'Project Reviewer'}
              {draft.studioName ? ` · ${draft.studioName}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-0.5">
              <span className="text-light-secondary dark:text-dark-secondary">
                {draft.availability}
              </span>
              {draft.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{draft.location}</span>
                </>
              )}
              {draft.email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{draft.email}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              photo_camera
            </span>
            <span>Upload photo</span>
          </button>
          {draft.avatarDataUrl && (
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, avatarDataUrl: '' }))}
              className="px-3 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md cursor-pointer whitespace-nowrap"
            >
              Remove
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {savedFeedback ? 'check' : 'save'}
            </span>
            <span>{savedFeedback ? 'Profile saved' : 'Save profile'}</span>
          </button>
        </div>
      </section>

      {uploadError && (
        <div className="rounded bg-light-error-container/30 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error">
          {uploadError}
        </div>
      )}

      {/* Workspace Activity Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Saved local briefs
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {savedCount}
          </span>
        </div>
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Active confirmed items
          </span>
          <span className="font-headline text-headline-lg text-light-secondary dark:text-dark-secondary tabular-nums">
            {analysis.confirmed.length}
          </span>
        </div>
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Open clarifications
          </span>
          <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
            {analysis.unclear.length + analysis.missing.length}
          </span>
        </div>
        <div className="glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Checklist progress
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {completedChecklist} / {analysis.checklist.length}
          </span>
        </div>
      </div>

      {/* Main Two-Column Profile Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Personal & Studio Details */}
        <section className="lg:col-span-7 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Reviewer Identity
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Used to personalize your workspace and sign outgoing client clarification drafts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Full name
              </span>
              <input
                type="text"
                value={draft.fullName}
                onChange={(e) => setDraft((prev) => ({ ...prev, fullName: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Role / Title
              </span>
              <input
                type="text"
                value={draft.role}
                onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Studio or Agency
              </span>
              <input
                type="text"
                value={draft.studioName}
                onChange={(e) => setDraft((prev) => ({ ...prev, studioName: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Contact email
              </span>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Location / Timezone
              </span>
              <input
                type="text"
                value={draft.location}
                onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Availability
              </span>
              <select
                value={draft.availability}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    availability: e.target.value as UserProfile['availability'],
                  }))
                }
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              >
                <option value="Available for projects">Available for projects</option>
                <option value="Limited availability">Limited availability</option>
                <option value="Booked — waitlist">Booked — waitlist</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Portfolio / Website
            </span>
            <input
              type="url"
              value={draft.website}
              onChange={(e) => setDraft((prev) => ({ ...prev, website: e.target.value }))}
              className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Bio &amp; Scoping Specialty
            </span>
            <textarea
              rows={3}
              value={draft.bio}
              onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
              className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
          </label>
        </section>

        {/* Right: Outreach Defaults & Guardrails */}
        <section className="lg:col-span-5 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Outreach &amp; Review Defaults
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Applied to generated client clarification emails and scope checks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Outreach tone
              </span>
              <select
                value={draft.outreachTone}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    outreachTone: e.target.value as UserProfile['outreachTone'],
                  }))
                }
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              >
                <option value="Warm & consultative">Warm &amp; consultative</option>
                <option value="Concise & direct">Concise &amp; direct</option>
                <option value="Formal agency">Formal agency</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Default currency
              </span>
              <select
                value={draft.defaultCurrency}
                onChange={(e) => setDraft((prev) => ({ ...prev, defaultCurrency: e.target.value }))}
                className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              >
                <option value="USD ($)">USD ($)</option>
                <option value="EUR (€)">EUR (€)</option>
                <option value="GBP (£)">GBP (£)</option>
                <option value="INR (₹)">INR (₹)</option>
                <option value="AUD ($)">AUD ($)</option>
                <option value="CAD ($)">CAD ($)</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Preferred payment gateways
            </span>
            <input
              type="text"
              value={draft.preferredGateways}
              onChange={(e) => setDraft((prev) => ({ ...prev, preferredGateways: e.target.value }))}
              className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Default client email sign-off
            </span>
            <textarea
              rows={3}
              value={draft.emailSignOff}
              onChange={(e) => setDraft((prev) => ({ ...prev, emailSignOff: e.target.value }))}
              className="rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
          </label>

          {/* Guardrails */}
          <div className="flex flex-col gap-2 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
              No-Assumption Guardrails
            </span>
            {[
              {
                key: 'flagSubjectiveDesign' as const,
                label: 'Always flag subjective design words ("modern", "clean")',
              },
              {
                key: 'requireDeadlineBeforeQuote' as const,
                label: 'Require a concrete launch date before quoting',
              },
              {
                key: 'askHostingOwnership' as const,
                label: 'Always clarify hosting and asset ownership',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 cursor-pointer py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <input
                  type="checkbox"
                  checked={draft.guardrails[item.key]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      guardrails: { ...prev.guardrails, [item.key]: e.target.checked },
                    }))
                  }
                  className="rounded border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Saved locally in your browser
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant underline hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
            >
              Reset defaults
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
