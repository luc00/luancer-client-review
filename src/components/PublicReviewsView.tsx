import { useMemo, useState } from 'react';
import { type ReviewRecord } from '../types/reviews';
import { computeReviewStats, filterReviews } from '../utils/stats';
import { LuancerLogo } from './LuancerLogo';
import { StarRatingDisplay } from './StarRating';

interface PublicReviewsViewProps {
  reviews: ReviewRecord[];
  loading: boolean;
  error: string | null;
  onGoToSubmit: () => void;
}

function formatDateEn(date: Date | null): string {
  if (!date) return 'Recent';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ReviewAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  const [failed, setFailed] = useState(false);

  if (!avatarUrl || failed) {
    return (
      <div
        aria-hidden="true"
        className="w-10 h-10 rounded-full bg-[var(--mint)] border border-[var(--border)] flex items-center justify-center text-xs font-semibold text-[var(--foreground)] shrink-0"
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt={`${name} profile photo`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-10 h-10 rounded-full object-cover object-center border border-[var(--border)] shrink-0 bg-[var(--muted)]"
    />
  );
}

const MASCOT_CUTOUT_SRC = '/assets/aistudio/mascotte_mint_cutout.png';

export function PublicReviewsView({
  reviews,
  loading,
  error,
  onGoToSubmit,
}: PublicReviewsViewProps) {
  const [selectedRating, setSelectedRating] = useState<number | 'all'>('all');
  const [mascotFailed, setMascotFailed] = useState(false);

  const stats = useMemo(() => computeReviewStats(reviews), [reviews]);

  const filteredReviews = useMemo(
    () =>
      filterReviews(reviews, {
        rating: selectedRating,
      }),
    [reviews, selectedRating],
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      {/* Minimal Header: Real Logo + 0-5 Summary + Primary Action + Mascot grounded on divider */}
      <section className="relative flex flex-col items-center text-center space-y-5 pb-0 md:pb-8 border-b border-[var(--border)]">
        <LuancerLogo variant="crest" />

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--foreground)] text-balance">
            Client Reviews
          </h1>
          <div className="flex items-center justify-center gap-3 pt-1">
            <StarRatingDisplay
              rating={Math.round(stats.average)}
              size="md"
              showNumeric={false}
            />
            <span className="font-mono-tabular text-sm text-[var(--foreground)] font-medium">
              {stats.total > 0 ? `${stats.average.toFixed(1)} / 5` : '0–5 stars'}
            </span>
            <span aria-hidden="true" className="text-[var(--muted-foreground)]">
              ·
            </span>
            <span className="font-mono-tabular text-sm text-[var(--muted-foreground)]">
              {stats.total} {stats.total === 1 ? 'review' : 'reviews'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToSubmit}
          className="px-5 py-2.5 text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] rounded-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          Leave a Review
        </button>

        {!mascotFailed && (
          <img
            src={MASCOT_CUTOUT_SRC}
            alt="Luancer & Co. mascot giving a thumbs up"
            referrerPolicy="no-referrer"
            onError={() => setMascotFailed(true)}
            className="block w-36 md:w-44 h-auto select-none pointer-events-none mt-2 md:mt-0 md:absolute md:right-0 md:bottom-0"
          />
        )}
      </section>

      {/* Optional compact 0-5 filter strip only when reviews exist */}
      {reviews.length > 0 && (
        <div
          aria-label="Filter by star rating"
          className="flex flex-wrap items-center justify-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedRating('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedRating === 'all'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            All ({stats.total})
          </button>
          {stats.distribution.map((row) => (
            <button
              key={row.stars}
              type="button"
              onClick={() =>
                setSelectedRating((prev) => (prev === row.stars ? 'all' : row.stars))
              }
              className={`px-3 py-1.5 text-xs font-mono-tabular rounded-sm border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedRating === row.stars
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {row.stars}★ ({row.count})
            </button>
          ))}
        </div>
      )}

      {/* Minimal Reviews Feed or Empty State */}
      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="h-32 bg-[var(--card)] border border-[var(--border)] rounded-md p-6 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-[var(--card)] border border-[var(--destructive)]/40 rounded-md p-5 text-sm text-center text-[var(--foreground)]"
        >
          Unable to load reviews right now.
        </div>
      ) : reviews.length === 0 ? (
        <section
          data-testid="empty-reviews-state"
          className="py-10 text-center space-y-2"
        >
          <p className="font-display text-lg font-medium text-[var(--foreground)]">
            No reviews yet.
          </p>
          <p className="text-sm text-[var(--muted-foreground)]">
            Only verified client reviews (0–5 stars) are published here.
          </p>
        </section>
      ) : filteredReviews.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-[var(--muted-foreground)]">
            No reviews with {selectedRating} {selectedRating === 1 ? 'star' : 'stars'}.
          </p>
          <button
            type="button"
            onClick={() => setSelectedRating('all')}
            className="px-4 py-1.5 text-xs font-medium border border-[var(--border)] bg-[var(--card)] rounded-sm hover:bg-[var(--muted)] cursor-pointer"
          >
            Show all
          </button>
        </div>
      ) : (
        <section aria-label="Reviews list" className="space-y-4">
          {filteredReviews.map((review) => (
            <article
              key={review.id}
              className="bg-[var(--card)] border border-[var(--border)] rounded-md p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <ReviewAvatar name={review.authorName} avatarUrl={review.avatarUrl} />
                  <p className="text-sm font-semibold text-[var(--foreground)] truncate">
                    {review.authorName}
                  </p>
                </div>
                <span className="text-xs text-[var(--muted-foreground)] font-mono-tabular whitespace-nowrap shrink-0">
                  {formatDateEn(review.createdAt)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <StarRatingDisplay rating={review.rating} size="md" />
                <span className="text-xs text-[var(--muted-foreground)]">
                  {review.serviceType}
                </span>
              </div>

              <p className="text-[15px] text-[var(--foreground)] leading-relaxed whitespace-pre-line">
                {review.comment}
              </p>

              {review.ownerReply && (
                <div className="bg-[var(--mint)]/45 border border-[var(--border)] rounded-sm p-3.5 text-sm text-[var(--foreground)] space-y-1">
                  <p className="text-xs font-semibold">Luancer &amp; Co.</p>
                  <p className="text-[var(--muted-foreground)]">{review.ownerReply}</p>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
