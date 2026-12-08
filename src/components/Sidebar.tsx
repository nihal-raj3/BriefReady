import type { UserProfile, ViewId } from '../types';
import { getProfileInitials } from './ProfileView';

interface NavItem {
  id: ViewId;
  label: string;
  icon: string;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'analysis', label: 'New Project Analysis', icon: 'psychology' },
  { id: 'assistant', label: 'Scope Assistant', icon: 'smart_toy' },
  { id: 'questions', label: 'Client Questions', icon: 'forum' },
  { id: 'twin', label: 'Project Digital Twin', icon: 'account_tree' },
  { id: 'radar', label: 'Ambiguity Radar', icon: 'radar' },
  { id: 'simulator', label: 'Stakeholder Simulator', icon: 'groups' },
  { id: 'impact', label: 'Scope Impact Analysis', icon: 'bolt' },
  { id: 'tests', label: 'Acceptance Test Generator', icon: 'fact_check' },
  { id: 'saved', label: 'Saved Projects', icon: 'folder_open' },
  { id: 'profile', label: 'Profile', icon: 'person' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  unresolvedCount: number;
  savedCount: number;
  profile: UserProfile;
}

export function Sidebar({
  activeView,
  onSelectView,
  mobileOpen,
  onToggleMobile,
  unresolvedCount,
  savedCount,
  profile,
}: SidebarProps) {
  const handleSelect = (id: ViewId) => {
    onSelectView(id);
    if (mobileOpen) {
      onToggleMobile();
    }
  };

  return (
    <>
      {/* Mobile Top Navigation Bar */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hub</span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              BriefReady
            </span>
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap">
              Understand Before You Build
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMobile}
          aria-expanded={mobileOpen}
          aria-controls="sidebar-nav"
          className="px-3 py-1.5 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {mobileOpen ? 'close' : 'menu'}
          </span>
          <span className="font-body text-label-lg">Menu</span>
        </button>
      </div>

      {/* Persistent Sidebar */}
      <aside
        id="sidebar-nav"
        aria-label="Primary navigation"
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-72 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant dark:border-dark-outline-variant flex-col justify-between lg:min-h-screen lg:sticky lg:top-0 lg:max-h-screen overflow-y-auto`}
      >
        <div className="p-gutter-md flex flex-col gap-gutter-lg">
          {/* Brand */}
          <div className="hidden lg:flex items-center gap-gutter-sm px-2 pt-1">
            <div className="w-9 h-9 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">hub</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                BriefReady
              </span>
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary truncate">
                Understand Before You Build
              </span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-col gap-gutter-xs" aria-label="Platform modules">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              const badgeCount =
                item.id === 'questions' && unresolvedCount > 0
                  ? unresolvedCount
                  : item.id === 'saved' && savedCount > 0
                    ? savedCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded font-body text-label-lg text-left cursor-pointer transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm min-w-0">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount !== null && (
                    <span className="font-label text-label-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className={`w-full flex items-center gap-2.5 p-2 rounded border transition-colors cursor-pointer text-left ${
              activeView === 'profile'
                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
            }`}
          >
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded object-cover shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center font-headline text-label-lg shrink-0">
                {getProfileInitials(profile.fullName)}
              </div>
            )}
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-title text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                {profile.fullName || 'Reviewer Profile'}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {profile.studioName || profile.role}
              </span>
            </div>
          </button>
          <div className="flex flex-col gap-0.5 px-1">
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
              Evidence-First Engine
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No fabricated deadlines or scope
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
