import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase';
import {
  checkIsAdminUser,
  subscribeAllReviewsForAdmin,
  subscribeApprovedReviews,
  subscribeInvitesForAdmin,
  subscribeUserReviews,
} from './lib/reviewsApi';
import type {
  AppView,
  ReviewRecord,
  VerifiedInviteRecord,
} from './types/reviews';
import { normalizeInviteCode } from './utils/moderation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { PublicReviewsView } from './components/PublicReviewsView';
import { SubmitReviewView } from './components/SubmitReviewView';
import { DashboardView } from './components/DashboardView';
import { SplashScreen } from './components/SplashScreen';
import { FEATURED_REVIEWS } from './data/featuredReviews';

function getInitialInviteFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('code') ?? params.get('codice') ?? '';
  return raw ? normalizeInviteCode(raw) : '';
}

function getInitialViewFromUrl(initialCode: string): AppView {
  if (initialCode) return 'submit';
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view')?.toLowerCase();
  if (view === 'dashboard' || window.location.hash === '#dashboard') {
    return 'dashboard';
  }
  return 'public';
}

function AppShell() {
  const [initialCode] = useState<string>(() => getInitialInviteFromUrl());
  const [activeView, setActiveView] = useState<AppView>(() =>
    getInitialViewFromUrl(initialCode),
  );
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [approvedReviews, setApprovedReviews] = useState<ReviewRecord[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  const [userReviews, setUserReviews] = useState<ReviewRecord[]>([]);
  const [adminReviews, setAdminReviews] = useState<ReviewRecord[]>([]);
  const [adminInvites, setAdminInvites] = useState<VerifiedInviteRecord[]>([]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAdminChecking(true);
        try {
          const adminFlag = await checkIsAdminUser(nextUser);
          setIsAdmin(adminFlag);
        } catch {
          setIsAdmin(false);
        } finally {
          setAdminChecking(false);
        }
      } else {
        setIsAdmin(false);
        setAdminChecking(false);
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to public approved reviews
  useEffect(() => {
    setPublicLoading(true);
    const unsubscribe = subscribeApprovedReviews(
      (items) => {
        setApprovedReviews(items);
        setPublicLoading(false);
        setPublicError(null);
      },
      (err) => {
        setPublicError(err.message);
        setPublicLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  // Subscribe to signed-in user's own submitted reviews
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setUserReviews([]);
      return;
    }
    const unsubscribe = subscribeUserReviews(
      uid,
      (items) => setUserReviews(items),
      () => {},
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Subscribe to admin moderation queues only when verified admin
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      setAdminReviews([]);
      setAdminInvites([]);
      return;
    }
    const unsubReviews = subscribeAllReviewsForAdmin(
      (items) => setAdminReviews(items),
      () => {},
    );
    const unsubInvites = subscribeInvitesForAdmin(
      (items) => setAdminInvites(items),
      () => {},
    );
    return () => {
      unsubReviews();
      unsubInvites();
    };
  }, [authReady, uid, isAdmin]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was canceled or blocked by the browser.',
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
    if (activeView === 'dashboard') {
      setActiveView('public');
    }
  };

  const publicReviews = useMemo(() => {
    const merged = [...approvedReviews, ...FEATURED_REVIEWS];
    const seen = new Set<string>();
    return merged
      .filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }, [approvedReviews]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        user={user}
        authReady={authReady}
        isAdmin={isAdmin}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {authError && (
        <div
          role="alert"
          className="bg-[var(--card)] border-b border-[var(--destructive)]/40 px-4 py-2.5 text-xs text-[var(--destructive)] text-center"
        >
          {authError}
        </div>
      )}

      <main className="flex-1">
        {activeView === 'public' && (
          <PublicReviewsView
            reviews={publicReviews}
            loading={publicLoading && approvedReviews.length === 0 && FEATURED_REVIEWS.length === 0}
            error={publicError}
            onGoToSubmit={() => setActiveView('submit')}
          />
        )}

        {activeView === 'submit' && (
          <SubmitReviewView
            user={user}
            authReady={authReady}
            initialInviteCode={initialCode}
            userReviews={userReviews}
            onSignIn={handleSignIn}
            onBackToPublic={() => setActiveView('public')}
          />
        )}

        {activeView === 'dashboard' && (
          <DashboardView
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            adminChecking={adminChecking}
            reviews={adminReviews}
            invites={adminInvites}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--background)] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--muted-foreground)]">
          <p>© 2026 Luancer and Co. · Quality you can trust.</p>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="https://luancerco.it"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--foreground)] transition-colors"
            >
              luancerco.it
            </a>
            <a
              href="mailto:luancerandco@gmail.com"
              className="hover:text-[var(--foreground)] transition-colors"
            >
              luancerandco@gmail.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
