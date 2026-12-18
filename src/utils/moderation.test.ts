import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeReviewContent,
  clampRating,
  generateInviteCode,
  isValidInviteCodeFormat,
  normalizeInviteCode,
  sanitizeReviewPayload,
} from './moderation';
import { computeReviewStats, filterReviews } from './stats';
import type { ReviewRecord } from '../types/reviews';

const makeReview = (overrides: Partial<ReviewRecord> = {}): ReviewRecord => ({
  id: 'rev_1',
  authorUid: 'user_1',
  authorName: 'Julia White',
  authorRole: 'Architecture Studio',
  projectName: 'Studio Showcase Site',
  serviceType: 'Showcase Website',
  rating: 5,
  comment: 'Precise engineering, timely delivery, and strong attention to detail.',
  inviteCode: 'LNC-AB12-CD34',
  status: 'approved',
  moderationRisk: 'low',
  moderationFlags: [],
  moderationNote: '',
  ownerReply: '',
  createdAt: new Date('2026-10-01T10:00:00Z'),
  updatedAt: new Date('2026-10-01T10:00:00Z'),
  ...overrides,
});

test('computeReviewStats returns empty zeroes when no reviews exist', () => {
  const stats = computeReviewStats([]);
  assert.equal(stats.total, 0);
  assert.equal(stats.average, 0);
  assert.equal(stats.distribution.length, 6); // 5 down to 0
  assert.deepEqual(
    stats.distribution.map((d) => d.stars),
    [5, 4, 3, 2, 1, 0],
  );
  assert.equal(stats.byService.length, 0);
});

test('computeReviewStats supports 0 to 5 stars accurately', () => {
  const stats = computeReviewStats([
    makeReview({ id: 'r1', rating: 0, serviceType: 'E-commerce' }),
    makeReview({ id: 'r2', rating: 5, serviceType: 'E-commerce' }),
    makeReview({ id: 'r3', rating: 4, serviceType: 'Landing Page' }),
  ]);
  assert.equal(stats.total, 3);
  assert.equal(stats.average, 3);
  const zeroEntry = stats.distribution.find((d) => d.stars === 0);
  const fiveEntry = stats.distribution.find((d) => d.stars === 5);
  assert.equal(zeroEntry?.count, 1);
  assert.equal(fiveEntry?.count, 1);
  assert.equal(stats.byService.length, 2);
});

test('analyzeReviewContent flags spam, URLs, profanity, and validates lengths', () => {
  const clean = analyzeReviewContent({
    authorName: 'Mark Green',
    authorRole: 'Founder',
    projectName: 'Portal Redesign',
    serviceType: 'Website Redesign',
    rating: 5,
    comment: 'Great experience: fast site, clean layout, and delivered ahead of schedule.',
    inviteCode: 'lnc-1234-5678',
  });
  assert.equal(clean.isValidFormat, true);
  assert.equal(clean.risk, 'low');
  assert.equal(clean.flags.length, 0);

  const spammy = analyzeReviewContent({
    authorName: 'Bot',
    authorRole: '',
    projectName: 'Test',
    serviceType: 'Showcase Website',
    rating: 0,
    comment: 'VISIT NOW https://spam-casino.xyz TO WIN AAAAAAA',
    inviteCode: 'LNC-9999-AAAA',
  });
  assert.equal(spammy.isValidFormat, true);
  assert.equal(spammy.risk, 'high');
  assert.ok(spammy.flags.length >= 2);
});

test('invite code generator and normalizer conform to Firestore rules pattern', () => {
  const code = generateInviteCode('LNC');
  assert.equal(isValidInviteCodeFormat(code), true);
  assert.equal(normalizeInviteCode('  lnc-ab12-cd34 '), 'LNC-AB12-CD34');
  assert.equal(isValidInviteCodeFormat('bad'), false);
});

test('clampRating and sanitizeReviewPayload enforce 0..5 integer bounds', () => {
  assert.equal(clampRating(-3), 0);
  assert.equal(clampRating(7), 5);
  assert.equal(clampRating(2.6), 3);

  const sanitized = sanitizeReviewPayload({
    authorName: '  Elena Black ',
    authorRole: 'Founder',
    projectName: 'Fashion E-commerce',
    serviceType: 'E-commerce',
    rating: 9,
    comment: '  Excellent service and clear communication throughout the project.  ',
    inviteCode: 'lnc-4444-5555',
  });
  assert.equal(sanitized.rating, 5);
  assert.equal(sanitized.inviteCode, 'LNC-4444-5555');
  assert.equal(sanitized.authorName, 'Elena Black');
});

test('filterReviews filters by service, rating, flagged status, and search query', () => {
  const list = [
    makeReview({ id: '1', serviceType: 'E-commerce', rating: 5, status: 'approved' }),
    makeReview({
      id: '2',
      serviceType: 'QA Testing Consulting',
      rating: 1,
      status: 'pending',
      moderationRisk: 'medium',
      moderationFlags: ['Critical rating'],
    }),
  ];
  assert.equal(filterReviews(list, { service: 'E-commerce' }).length, 1);
  assert.equal(filterReviews(list, { rating: 1 }).length, 1);
  assert.equal(filterReviews(list, { status: 'flagged' }).length, 1);
  assert.equal(filterReviews(list, { search: 'qa testing' }).length, 1);
});
