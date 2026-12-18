import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, KeyRound, Lock, LogIn, ShieldAlert } from 'lucide-react';
import {
  LUANCER_SERVICES,
  REVIEW_LIMITS,
  type LuancerService,
  type ReviewRecord,
  type VerifiedInviteRecord,
} from '../types/reviews';
import { submitVerifiedReview, verifyInviteCodeForUser } from '../lib/reviewsApi';
import {
  analyzeReviewContent,
  isValidInviteCodeFormat,
  normalizeInviteCode,
} from '../utils/moderation';
import { StarRatingDisplay, StarRatingInput } from './StarRating';

interface SubmitReviewViewProps {
  user: User | null;
  authReady: boolean;
  initialInviteCode: string;
  userReviews: ReviewRecord[];
  onSignIn: () => void;
  onBackToPublic: () => void;
}

const STATUS_LABEL: Record<ReviewRecord['status'], string> = {
  pending: 'Pending moderation',
  approved: 'Approved and published',
  rejected: 'Not approved',
};

export function SubmitReviewView({
  user,
  authReady,
  initialInviteCode,
  userReviews,
  onSignIn,
  onBackToPublic,
}: SubmitReviewViewProps) {
  const [codeInput, setCodeInput] = useState(initialInviteCode);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [verifiedInvite, setVerifiedInvite] = useState<VerifiedInviteRecord | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [projectName, setProjectName] = useState('');
  const [serviceType, setServiceType] = useState<LuancerService>('Showcase Website');
  const [comment, setComment] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName);
    }
  }, [user, authorName]);

  useEffect(() => {
    if (initialInviteCode) {
      setCodeInput(initialInviteCode);
    }
  }, [initialInviteCode]);

  const moderationPreview = useMemo(
    () =>
      analyzeReviewContent({
        authorName,
        authorRole,
        projectName,
        serviceType,
        rating,
        comment,
        inviteCode: verifiedInvite?.code ?? codeInput,
      }),
    [authorName, authorRole, projectName, serviceType, rating, comment, verifiedInvite, codeInput],
  );

  const handleVerifyCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!user) return;
    const normalized = normalizeInviteCode(codeInput);
    if (!isValidInviteCodeFormat(normalized)) {
      setCodeError('Please enter a valid client code (e.g., LNC-AB12-CD34).');
      return;
    }
    setVerifyingCode(true);
    setCodeError(null);
    try {
      const result = await verifyInviteCodeForUser(normalized, user);
      if (result.valid) {
        setVerifiedInvite(result.invite);
        setProjectName(result.invite.projectName);
        setServiceType(
          LUANCER_SERVICES.includes(result.invite.serviceType)
            ? result.invite.serviceType
            : 'Showcase Website',
        );
      } else {
        setVerifiedInvite(null);
        setCodeError(result.reason);
      }
    } catch (err) {
      setCodeError(
        err instanceof Error ? err.message : 'Error while verifying the client code.',
      );
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !verifiedInvite) return;
    if (!moderationPreview.isValidFormat) {
      setSubmitError(moderationPreview.validationErrors[0] ?? 'Please check the required fields.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitVerifiedReview(user, verifiedInvite, {
        authorName,
        authorRole,
        projectName,
        serviceType,
        rating,
        comment,
        inviteCode: verifiedInvite.code,
      });
      setSubmittedSuccess(true);
      setVerifiedInvite(null);
      setCodeInput('');
      setComment('');
      setAuthorRole('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit review. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--foreground)]">
          Leave a Verified Review
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Sign in with Google, verify your client code, and rate 0 to 5 stars.
        </p>
      </div>

      {submittedSuccess && (
        <div
          role="status"
          className="bg-[var(--mint)] border border-[var(--mint-deep)]/40 rounded-md p-6 space-y-3"
        >
          <div className="flex items-center gap-2.5 text-[var(--foreground)]">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">
              Review received and queued for moderation
            </h2>
          </div>
          <p className="text-sm text-[var(--foreground)]/85 leading-relaxed">
            Thank you for your feedback. Our team will review your submission before publishing it to the public reviews page. You can track its live status below.
          </p>
          <button
            type="button"
            onClick={onBackToPublic}
            className="px-4 py-2 text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            Back to public reviews
          </button>
        </div>
      )}

      {/* Step 1: Google Verification + Client Invite Code */}
      <section className="bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--foreground)]">
              1. Verify your identity and client code
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Verified Google sign-in + single-use delivery code
            </p>
          </div>
          <Lock className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" aria-hidden="true" />
        </div>

        {!authReady ? (
          <p className="text-sm text-[var(--muted-foreground)]">Checking session status...</p>
        ) : !user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--muted)] border border-[var(--border)] rounded-sm p-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[var(--foreground)]">
                Sign in with Google to get started
              </p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Your email is used strictly to validate your client code and is never displayed publicly.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm bg-[var(--muted)] border border-[var(--border)] rounded-sm px-4 py-3">
              <span className="text-[var(--foreground)]">
                Verified account: <strong>{user.email}</strong>
              </span>
              <span className="text-xs text-[var(--mint-ink)] font-medium">
                Email verified
              </span>
            </div>

            <form onSubmit={handleVerifyCode} className="space-y-3">
              <label
                htmlFor="invite-code-input"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Verified Client Code
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <KeyRound
                    className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="invite-code-input"
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. LNC-4A9K-72MP"
                    maxLength={REVIEW_LIMITS.inviteCodeMax}
                    className="w-full h-11 pl-9 pr-3 font-mono-tabular text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifyingCode || !codeInput.trim()}
                  className="h-11 px-5 text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {verifyingCode ? 'Verifying...' : 'Verify Code'}
                </button>
              </div>
              {codeError && (
                <p role="alert" className="text-xs text-[var(--destructive)] font-medium">
                  {codeError}
                </p>
              )}
              {verifiedInvite && (
                <div className="bg-[var(--mint)] border border-[var(--mint-deep)]/40 rounded-sm p-3.5 text-xs text-[var(--foreground)] space-y-1">
                  <p className="font-semibold">
                    Active code verified: {verifiedInvite.code}
                  </p>
                  <p className="text-[var(--muted-foreground)]">
                    Client: {verifiedInvite.clientLabel} · Service: {verifiedInvite.serviceType} · Project: {verifiedInvite.projectName}
                  </p>
                </div>
              )}
            </form>
          </div>
        )}
      </section>

      {/* Step 2: 0-5 Star Rating & Review Form */}
      <section
        aria-labelledby="review-form-heading"
        className="bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-6"
      >
        <div className="border-b border-[var(--border)] pb-4">
          <h2
            id="review-form-heading"
            className="font-display text-lg font-semibold text-[var(--foreground)]"
          >
            2. Rate 0 to 5 stars and write your review
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            {verifiedInvite
              ? 'Share your honest evaluation. Every review is moderated before publication.'
              : 'Verify your client code in Step 1 above to unlock the submission form.'}
          </p>
        </div>

        <form onSubmit={handleSubmitReview} className="space-y-6">
          <div>
            <span className="block text-sm font-medium text-[var(--foreground)] mb-2">
              Overall rating (0–5 stars)
            </span>
            <StarRatingInput
              value={rating}
              onChange={setRating}
              disabled={!verifiedInvite || submitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="review-author-name"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Display name
              </label>
              <input
                id="review-author-name"
                type="text"
                required
                disabled={!verifiedInvite || submitting}
                maxLength={REVIEW_LIMITS.authorNameMax}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Laura R. or Mark Evans"
                className="w-full h-11 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-author-role"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Role or company (optional)
              </label>
              <input
                id="review-author-role"
                type="text"
                disabled={!verifiedInvite || submitting}
                maxLength={REVIEW_LIMITS.authorRoleMax}
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="e.g. Founder, Architecture Studio"
                className="w-full h-11 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="review-project-name"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Project name
              </label>
              <input
                id="review-project-name"
                type="text"
                required
                disabled={!verifiedInvite || submitting}
                maxLength={REVIEW_LIMITS.projectNameMax}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Company Website Redesign"
                className="w-full h-11 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-service-type"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Service delivered
              </label>
              <select
                id="review-service-type"
                disabled={!verifiedInvite || submitting}
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as LuancerService)}
                className="w-full h-11 px-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] disabled:opacity-60"
              >
                {LUANCER_SERVICES.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="review-comment"
                className="block text-sm font-medium text-[var(--foreground)]"
              >
                Your review
              </label>
              <span className="font-mono-tabular text-xs text-[var(--muted-foreground)]">
                {comment.length}/{REVIEW_LIMITS.commentMax}
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={5}
              required
              disabled={!verifiedInvite || submitting}
              minLength={REVIEW_LIMITS.commentMin}
              maxLength={REVIEW_LIMITS.commentMax}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Describe your experience with timelines, communication, technical quality, and final results..."
              className="w-full p-3 text-sm bg-[var(--background)] border border-[var(--border)] rounded-sm text-[var(--foreground)] leading-relaxed disabled:opacity-60"
            />
          </div>

          {/* Content Moderation Pre-check Notice */}
          {verifiedInvite && moderationPreview.flags.length > 0 && (
            <div
              role="note"
              className="bg-[var(--muted)] border border-[var(--border)] rounded-sm p-3.5 flex items-start gap-2.5 text-xs text-[var(--foreground)]"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[var(--mint-ink)]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Automatic pre-moderation notice:</p>
                <p className="text-[var(--muted-foreground)]">
                  {moderationPreview.flags.join(' · ')}
                </p>
              </div>
            </div>
          )}

          {submitError && (
            <p role="alert" className="text-sm text-[var(--destructive)] font-medium">
              {submitError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[var(--muted-foreground)]">
              Your client code will be marked as used immediately after submission.
            </p>
            <button
              type="submit"
              disabled={!verifiedInvite || submitting}
              className="px-6 py-2.5 text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </section>

      {/* Signed-in user's own submitted reviews */}
      {user && userReviews.length > 0 && (
        <section className="bg-[var(--card)] border border-[var(--border)] rounded-md p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[var(--foreground)]">
            Your submitted reviews
          </h2>
          <div className="divide-y divide-[var(--border)]">
            {userReviews.map((rev) => (
              <div key={rev.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm text-[var(--foreground)]">
                      {rev.projectName}
                    </span>
                    <StarRatingDisplay rating={rev.rating} size="sm" />
                  </div>
                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                    Status: {STATUS_LABEL[rev.status]}
                  </span>
                </div>
                <p className="text-sm text-[var(--muted-foreground)]">{rev.comment}</p>
                {rev.moderationNote && (
                  <p className="text-xs text-[var(--foreground)]">
                    Moderation note: {rev.moderationNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
