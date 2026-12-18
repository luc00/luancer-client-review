import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  KeyRound,
  LogIn,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  LUANCER_SERVICES,
  REVIEW_LIMITS,
  type LuancerService,
  type ReviewRecord,
  type ReviewStatus,
  type VerifiedInviteRecord,
} from '../types/reviews';
import {
  createVerifiedInvite,
  moderateReviewDecision,
  removeInvite,
  removeReview,
  saveOwnerReply,
  updateInviteStatus,
} from '../lib/reviewsApi';
import { generateInviteCode } from '../utils/moderation';
import { computeReviewStats, filterReviews } from '../utils/stats';
import { StarRatingDisplay } from './StarRating';

interface DashboardViewProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  reviews: ReviewRecord[];
  invites: VerifiedInviteRecord[];
  onSignIn: () => void;
}

type DashboardTab = 'moderation' | 'invites';
type ModerationFilter = ReviewStatus | 'all' | 'flagged';

const STATUS_TEXT: Record<ReviewStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

const RISK_TEXT: Record<ReviewRecord['moderationRisk'], string> = {
  low: 'Low risk',
  medium: 'Needs check',
  high: 'High alert',
};

export function DashboardView({
  user,
  authReady,
  isAdmin,
  adminChecking,
  reviews,
  invites,
  onSignIn,
}: DashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('moderation');
  const [statusFilter, setStatusFilter] = useState<ModerationFilter>('all');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Invite creation form state
  const [inviteCode, setInviteCode] = useState(() => generateInviteCode('LNC'));
  const [clientLabel, setClientLabel] = useState('');
  const [allowedEmail, setAllowedEmail] = useState('');
  const [projectName, setProjectName] = useState('');
  const [serviceType, setServiceType] = useState<LuancerService>('Showcase Website');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status === 'approved'),
    [reviews],
  );
  const pendingCount = useMemo(
    () => reviews.filter((r) => r.status === 'pending').length,
    [reviews],
  );
  const approvedStats = useMemo(
    () => computeReviewStats(approvedReviews),
    [approvedReviews],
  );

  const filteredReviews = useMemo(
    () =>
      filterReviews(reviews, {
        status: statusFilter,
        rating: ratingFilter,
        search: searchQuery,
      }),
    [reviews, statusFilter, ratingFilter, searchQuery],
  );

  if (!authReady || adminChecking) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-8 text-sm text-[var(--muted-foreground)]">
          Checking permissions...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <section className="bg-[var(--card)] border border-[var(--border)] rounded-md p-8 space-y-5 text-center">
          <div className="w-11 h-11 mx-auto rounded-sm bg-[var(--mint)] flex items-center justify-center text-[var(--foreground)]">
            <Shield className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[var(--foreground)]">
            Management &amp; Moderation Dashboard
          </h1>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Restricted area for Luancer &amp; Co. administration. Sign in with your authorized Google account to moderate submitted reviews and issue verified client codes.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Sign in as Administrator</span>
          </button>
        </section>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <section className="bg-[var(--card)] border border-[var(--border)] rounded-md p-8 space-y-4">
          <h1 className="font-display text-xl font-semibold text-[var(--foreground)]">
            Administrator access required
          </h1>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            The account <strong>{user.email}</strong> does not have moderation permissions. Only the authorized administrator ({ADMIN_BOOTSTRAP_EMAIL}) or registered moderators can manage reviews and client codes.
          </p>
        </section>
      </div>
    );
  }

  const handleModerate = async (review: ReviewRecord, status: ReviewStatus) => {
    setBusyId(review.id);
    setActionMessage(null);
    try {
      const note = noteDrafts[review.id] ?? review.moderationNote;
      await moderateReviewDecision(review.id, status, note);
      setActionMessage(`Review "${review.projectName}" updated to: ${STATUS_TEXT[status]}.`);
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Error updating moderation status.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReply = async (review: ReviewRecord) => {
    setBusyId(review.id);
    setActionMessage(null);
    try {
      const reply = replyDrafts[review.id] ?? review.ownerReply;
      await saveOwnerReply(review.id, reply);
      setActionMessage(`Official reply saved for "${review.projectName}".`);
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Error saving reply.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReview = async (review: ReviewRecord) => {
    setBusyId(review.id);
    setActionMessage(null);
    try {
      await removeReview(review.id);
      setActionMessage(`Review "${review.projectName}" deleted.`);
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Error deleting review.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingInvite(true);
    setActionMessage(null);
    try {
      await createVerifiedInvite(user.uid, {
        code: inviteCode,
        clientLabel,
        allowedEmail,
        projectName,
        serviceType,
      });
      setActionMessage(`Client code ${inviteCode} created and ready to share.`);
      setInviteCode(generateInviteCode('LNC'));
      setClientLabel('');
      setAllowedEmail('');
      setProjectName('');
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Unable to create client code.',
      );
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyInviteLink = async (code: string) => {
    const url = `${window.location.origin}/?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setActionMessage(`Copy this invite link manually: ${url}`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] uppercase text-[var(--muted-foreground)]">
            Luancer &amp; Co. Administration
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--foreground)]">
            Moderation &amp; Verified Clients Dashboard
          </h1>
        </div>

        {/* Segmented Tab Controls */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className="inline-flex items-center p-1 bg-[var(--muted)] border border-[var(--border)] rounded-sm self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'moderation'}
            onClick={() => setActiveTab('moderation')}
            className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'moderation'
                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            Moderation ({reviews.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invites'}
            onClick={() => setActiveTab('invites')}
            className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'invites'
                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            Client Codes ({invites.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Review metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-5">
          <p className="text-xs text-[var(--muted-foreground)]">Total reviews</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--foreground)] mt-1">
            {reviews.length}
          </p>
        </div>
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-5">
          <p className="text-xs text-[var(--muted-foreground)]">Pending review</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--foreground)] mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-5">
          <p className="text-xs text-[var(--muted-foreground)]">Approved public</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--foreground)] mt-1">
            {approvedReviews.length}
          </p>
        </div>
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-5">
          <p className="text-xs text-[var(--muted-foreground)]">Real average (0–5)</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[var(--foreground)] mt-1">
            {approvedStats.total > 0 ? approvedStats.average.toFixed(2) : '—'}
          </p>
        </div>
      </section>

      {actionMessage && (
        <div
          role="status"
          className="bg-[var(--mint)] border border-[var(--mint-deep)]/40 rounded-sm px-4 py-3 text-sm text-[var(--foreground)] flex items-center justify-between gap-4"
        >
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            aria-label="Dismiss notice"
            className="p-1 hover:bg-[var(--background)]/60 rounded-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'moderation' ? (
        <section className="space-y-6">
          {/* Moderation Filter Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[var(--card)] border border-[var(--border)] rounded-md p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'rejected', label: 'Rejected' },
                  { id: 'flagged', label: 'Flagged' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="dash-rating-filter" className="sr-only">
                Filter by rating
              </label>
              <select
                id="dash-rating-filter"
                value={ratingFilter === 'all' ? 'all' : String(ratingFilter)}
                onChange={(e) =>
                  setRatingFilter(
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                  )
                }
                className="h-9 px-3 text-xs bg-[var(--background)] border border-[var(--border)] rounded-sm"
              >
                <option value="all">Stars: All (0–5)</option>
                {[5, 4, 3, 2, 1, 0].map((v) => (
                  <option key={v} value={v}>
                    {v} {v === 1 ? 'star' : 'stars'}
                  </option>
                ))}
              </select>

              <label htmlFor="dash-search" className="sr-only">
                Search reviews
              </label>
              <input
                id="dash-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search author, code, or text..."
                className="h-9 px-3 text-xs bg-[var(--background)] border border-[var(--border)] rounded-sm w-56"
              />
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-md p-10 text-center space-y-2">
              <p className="font-display text-base font-semibold text-[var(--foreground)]">
                No reviews in this view
              </p>
              <p className="text-sm text-[var(--muted-foreground)]">
                Generate a code in the “Client Codes” tab so verified clients can submit real reviews.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReviews.map((review) => {
                const isBusy = busyId === review.id;
                const noteVal = noteDrafts[review.id] ?? review.moderationNote;
                const replyVal = replyDrafts[review.id] ?? review.ownerReply;

                return (
                  <article
                    key={review.id}
                    className="bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-5"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="font-display text-lg font-semibold text-[var(--foreground)]">
                            {review.projectName}
                          </h2>
                          <StarRatingDisplay rating={review.rating} size="sm" />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                          <span>{review.authorName}</span>
                          {review.authorRole && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{review.authorRole}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{review.serviceType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{review.inviteCode}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                        <span className="font-semibold text-[var(--foreground)]">
                          Status: {STATUS_TEXT[review.status]}
                        </span>
                        <span aria-hidden="true" className="text-[var(--muted-foreground)]">
                          ·
                        </span>
                        <span
                          className={
                            review.moderationRisk === 'high'
                              ? 'font-semibold text-[var(--destructive)]'
                              : 'text-[var(--muted-foreground)]'
                          }
                        >
                          {RISK_TEXT[review.moderationRisk]}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-[var(--foreground)] leading-relaxed whitespace-pre-line">
                      {review.comment}
                    </p>

                    {review.moderationFlags.length > 0 && (
                      <div className="bg-[var(--muted)] border border-[var(--border)] rounded-sm px-3.5 py-2.5 text-xs text-[var(--foreground)]">
                        <strong>Automated flags:</strong>{' '}
                        {review.moderationFlags.join(' · ')}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={`note-${review.id}`}
                          className="block text-xs font-medium text-[var(--muted-foreground)]"
                        >
                          Internal moderation note (optional)
                        </label>
                        <input
                          id={`note-${review.id}`}
                          type="text"
                          maxLength={REVIEW_LIMITS.moderationNoteMax}
                          value={noteVal}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [review.id]: e.target.value,
                            }))
                          }
                          placeholder="Reason for approval or rejection..."
                          className="w-full h-9 px-3 text-xs bg-[var(--background)] border border-[var(--border)] rounded-sm"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`reply-${review.id}`}
                          className="block text-xs font-medium text-[var(--muted-foreground)]"
                        >
                          Public reply from Luancer &amp; Co.
                        </label>
                        <div className="flex gap-2">
                          <input
                            id={`reply-${review.id}`}
                            type="text"
                            maxLength={REVIEW_LIMITS.ownerReplyMax}
                            value={replyVal}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [review.id]: e.target.value,
                              }))
                            }
                            placeholder="Thank or respond to the client..."
                            className="flex-1 h-9 px-3 text-xs bg-[var(--background)] border border-[var(--border)] rounded-sm"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveReply(review)}
                            className="h-9 px-3 text-xs font-medium border border-[var(--border)] bg-[var(--background)] rounded-sm hover:bg-[var(--muted)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            Save Reply
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy || review.status === 'approved'}
                          onClick={() => handleModerate(review, 'approved')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Approve &amp; Publish</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || review.status === 'rejected'}
                          onClick={() => handleModerate(review, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] rounded-sm hover:bg-[var(--muted)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteReview(review)}
                        aria-label={`Delete review ${review.projectName}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--muted)] rounded-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Generate New Verified Client Code */}
          <form
            onSubmit={handleCreateInvite}
            className="lg:col-span-5 bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-lg font-semibold text-[var(--foreground)]">
                New verified client code
              </h2>
              <KeyRound className="w-4 h-4 text-[var(--muted-foreground)]" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-invite-code"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Unique code
              </label>
              <div className="flex gap-2">
                <input
                  id="new-invite-code"
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className="flex-1 h-10 px-3 font-mono-tabular text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm uppercase"
                />
                <button
                  type="button"
                  onClick={() => setInviteCode(generateInviteCode('LNC'))}
                  className="h-10 px-3 text-xs font-medium border border-[var(--border)] bg-[var(--muted)] rounded-sm hover:bg-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Regenerate
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-client-label"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Client name / Company
              </label>
              <input
                id="new-client-label"
                type="text"
                required
                minLength={2}
                maxLength={REVIEW_LIMITS.clientLabelMax}
                value={clientLabel}
                onChange={(e) => setClientLabel(e.target.value)}
                placeholder="e.g. Conti Law Firm"
                className="w-full h-10 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-project-name"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Delivered project
              </label>
              <input
                id="new-project-name"
                type="text"
                required
                minLength={2}
                maxLength={REVIEW_LIMITS.projectNameMax}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Showcase website + local SEO"
                className="w-full h-10 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-service-type"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Service
              </label>
              <select
                id="new-service-type"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as LuancerService)}
                className="w-full h-10 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm"
              >
                {LUANCER_SERVICES.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-allowed-email"
                className="block text-xs font-medium text-[var(--foreground)]"
              >
                Client Google email (optional)
              </label>
              <input
                id="new-allowed-email"
                type="email"
                maxLength={REVIEW_LIMITS.allowedEmailMax}
                value={allowedEmail}
                onChange={(e) => setAllowedEmail(e.target.value)}
                placeholder="If blank, any Google account with this code can submit"
                className="w-full h-10 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm"
              />
            </div>

            <button
              type="submit"
              disabled={creatingInvite}
              className="w-full h-10 text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {creatingInvite ? 'Creating...' : 'Create Verified Code'}
            </button>
          </form>

          {/* Invites List */}
          <div className="lg:col-span-7 bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[var(--foreground)] border-b border-[var(--border)] pb-3">
              Issued codes ({invites.length})
            </h2>

            {invites.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                No client codes created yet. Generate your first code using the panel on the left.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {invites.map((inv) => (
                  <div key={inv.code} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular text-sm font-semibold text-[var(--foreground)]">
                          {inv.code}
                        </span>
                        <span className="text-xs text-[var(--muted-foreground)] ml-2">
                          · {inv.clientLabel}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-[var(--foreground)]">
                        {inv.status === 'active'
                          ? 'Active'
                          : inv.status === 'used'
                            ? 'Used'
                            : 'Revoked'}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--muted-foreground)]">
                      {inv.projectName} · {inv.serviceType}
                      {inv.allowedEmail ? ` · Locked to ${inv.allowedEmail}` : ''}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyInviteLink(inv.code)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--mint)] text-[var(--foreground)] rounded-sm hover:bg-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {copiedCode === inv.code ? 'Link copied' : 'Copy invite link'}
                        </span>
                      </button>

                      {inv.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => updateInviteStatus(inv.code, 'revoked')}
                          className="px-3 py-1.5 text-xs font-medium border border-[var(--border)] rounded-sm hover:bg-[var(--muted)] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                      {inv.status === 'revoked' && (
                        <button
                          type="button"
                          onClick={() => updateInviteStatus(inv.code, 'active')}
                          className="px-3 py-1.5 text-xs font-medium border border-[var(--border)] rounded-sm hover:bg-[var(--muted)] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Reactivate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeInvite(inv.code)}
                        aria-label={`Delete code ${inv.code}`}
                        className="px-2.5 py-1.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--muted)] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
