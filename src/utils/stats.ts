import {
  LUANCER_SERVICES,
  type LuancerService,
  type ReviewRecord,
  type ReviewStatus,
} from '../types/reviews';

export interface RatingDistributionItem {
  stars: number; // 0 to 5
  count: number;
  percentage: number;
}

export interface ReviewStats {
  total: number;
  average: number;
  distribution: RatingDistributionItem[]; // ordered 5 down to 0
  byService: Array<{
    service: LuancerService;
    count: number;
    average: number;
  }>;
}

export function computeReviewStats(reviews: ReviewRecord[]): ReviewStats {
  const total = reviews.length;
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  let sum = 0;
  for (const r of reviews) {
    const clamped = Math.max(0, Math.min(5, Math.round(r.rating)));
    counts[clamped] = (counts[clamped] ?? 0) + 1;
    sum += clamped;
  }

  const average = total > 0 ? Number((sum / total).toFixed(2)) : 0;

  const distribution: RatingDistributionItem[] = [5, 4, 3, 2, 1, 0].map((stars) => {
    const count = counts[stars] ?? 0;
    return {
      stars,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  const serviceMap = new Map<LuancerService, { count: number; sum: number }>();
  for (const service of LUANCER_SERVICES) {
    serviceMap.set(service, { count: 0, sum: 0 });
  }
  for (const r of reviews) {
    const entry = serviceMap.get(r.serviceType);
    if (entry) {
      entry.count += 1;
      entry.sum += Math.max(0, Math.min(5, Math.round(r.rating)));
    }
  }

  const byService = LUANCER_SERVICES.map((service) => {
    const entry = serviceMap.get(service)!;
    return {
      service,
      count: entry.count,
      average: entry.count > 0 ? Number((entry.sum / entry.count).toFixed(2)) : 0,
    };
  }).filter((item) => item.count > 0);

  return {
    total,
    average,
    distribution,
    byService,
  };
}

export interface ReviewFilterOptions {
  service?: LuancerService | 'all';
  rating?: number | 'all';
  status?: ReviewStatus | 'all' | 'flagged';
  search?: string;
}

export function filterReviews(
  reviews: ReviewRecord[],
  options: ReviewFilterOptions,
): ReviewRecord[] {
  const query = (options.search ?? '').trim().toLowerCase();

  return reviews.filter((review) => {
    if (options.service && options.service !== 'all' && review.serviceType !== options.service) {
      return false;
    }
    if (
      options.rating !== undefined &&
      options.rating !== 'all' &&
      review.rating !== options.rating
    ) {
      return false;
    }
    if (options.status && options.status !== 'all') {
      if (options.status === 'flagged') {
        if (review.moderationFlags.length === 0 && review.moderationRisk === 'low') {
          return false;
        }
      } else if (review.status !== options.status) {
        return false;
      }
    }
    if (query.length > 0) {
      const haystack = [
        review.authorName,
        review.authorRole,
        review.projectName,
        review.serviceType,
        review.comment,
        review.inviteCode,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}
