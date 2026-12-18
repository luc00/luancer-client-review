import { useState } from 'react';
import { Star } from 'lucide-react';
import { RATING_LABELS } from '../utils/moderation';

interface StarRatingDisplayProps {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
  showNumeric?: boolean;
}

export function StarRatingDisplay({
  rating,
  size = 'md',
  showNumeric = true,
}: StarRatingDisplayProps) {
  const safeRating = Math.max(0, Math.min(5, Math.round(rating)));
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div
      className="inline-flex items-center gap-2"
      aria-label={`Rated ${safeRating} out of 5 stars`}
    >
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= safeRating;
          return (
            <Star
              key={star}
              className={`${iconSize} transition-colors ${
                filled
                  ? 'fill-[var(--foreground)] text-[var(--foreground)]'
                  : 'fill-transparent text-[#b8c7bd]'
              }`}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          );
        })}
      </div>
      {showNumeric && (
        <span className="font-mono-tabular text-xs font-medium text-[var(--muted-foreground)]">
          {safeRating}/5
        </span>
      )}
    </div>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function StarRatingInput({ value, onChange, disabled = false }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeValue = hovered ?? value;

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="Rating from 0 to 5 stars"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          role="radio"
          aria-checked={value === 0}
          aria-label="0 stars — Severely unsatisfactory"
          disabled={disabled}
          onClick={() => onChange(0)}
          onMouseEnter={() => setHovered(0)}
          onMouseLeave={() => setHovered(null)}
          className={`h-11 px-3 rounded-sm border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            value === 0
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          0 stars
        </button>

        <div className="inline-flex items-center gap-1 bg-[var(--card)] border border-[var(--border)] rounded-sm px-2.5 py-1.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= activeValue;
            const selected = value === star;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${star} ${star === 1 ? 'star' : 'stars'} out of 5 — ${RATING_LABELS[star]}`}
                disabled={disabled}
                onClick={() => onChange(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(null)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-sm hover:bg-[var(--mint)] transition-transform active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    filled
                      ? 'fill-[var(--foreground)] text-[var(--foreground)]'
                      : 'fill-transparent text-[#b8c7bd]'
                  }`}
                  strokeWidth={1.6}
                />
              </button>
            );
          })}
        </div>

        <span className="font-mono-tabular text-sm font-medium text-[var(--foreground)] pl-1">
          {activeValue}/5 ·{' '}
          <span className="font-sans font-normal text-[var(--muted-foreground)]">
            {RATING_LABELS[activeValue] ?? ''}
          </span>
        </span>
      </div>
    </div>
  );
}
