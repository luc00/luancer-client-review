import { useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, LogOut, Menu, X } from 'lucide-react';
import type { AppView } from '../types/reviews';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  onNavigate,
  user,
  authReady,
  isAdmin,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'public', label: 'Reviews' },
    { id: 'submit', label: 'Leave a Review' },
    ...(authReady && user && isAdmin
      ? [{ id: 'dashboard' as AppView, label: 'Dashboard' }]
      : []),
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[var(--background)]/95 backdrop-blur-sm border-b border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-end md:justify-between gap-8">

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[var(--foreground)] text-[var(--foreground)]'
                    : 'border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <a
            href="https://luancerco.it"
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          >
            Main Website
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {authReady && user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] rounded-sm hover:bg-[var(--muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={`Sign out from ${user.email ?? 'account'}`}
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{user.displayName || user.email}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={!authReady}
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-sm border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--background)] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-sm cursor-pointer ${
                activeView === item.id
                  ? 'bg-[var(--mint)] text-[var(--foreground)]'
                  : 'text-[var(--muted-foreground)] hover:bg-[var(--muted)]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <a
            href="https://luancerco.it"
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] rounded-sm"
          >
            Main Website (luancerco.it)
          </a>
          <div className="pt-2 border-t border-[var(--border)]">
            {authReady && user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-[var(--border)] bg-[var(--card)] rounded-sm cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out ({user.email})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
