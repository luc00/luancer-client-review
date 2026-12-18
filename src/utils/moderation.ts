import {
  LUANCER_SERVICES,
  type LuancerService,
  type ModerationRisk,
  REVIEW_LIMITS,
} from '../types/reviews';

export interface ModerationAnalysis {
  isValidFormat: boolean;
  validationErrors: string[];
  flags: string[];
  risk: ModerationRisk;
}

export interface ReviewDraftInput {
  authorName: string;
  authorRole: string;
  projectName: string;
  serviceType: string;
  rating: number;
  comment: string;
  inviteCode: string;
}

const BANNED_TERMS_REGEX =
  /\b(cazzo|merda|stronzo|vaffanculo|idiota|coglione|puttana|truffa|scam|spam|casino|viagra|crypto|porn|fuck|shit|bitch|asshole)\b/i;

const URL_REGEX = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|it|net|org|ru|xyz|info)\b)/i;
const REPEATED_CHAR_REGEX = /(.)\1{5,}/;

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidInviteCodeFormat(code: string): boolean {
  const normalized = normalizeInviteCode(code);
  return (
    normalized.length >= REVIEW_LIMITS.inviteCodeMin &&
    normalized.length <= REVIEW_LIMITS.inviteCodeMax &&
    REVIEW_LIMITS.inviteCodePattern.test(normalized)
  );
}

export function generateInviteCode(prefix = 'LNC'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (count: number) => {
    let out = '';
    for (let i = 0; i < count; i += 1) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return out;
  };
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'LNC';
  return `${cleanPrefix}-${pick(4)}-${pick(4)}`;
}

export function clampRating(rating: number): number {
  if (!Number.isFinite(rating)) return 0;
  const rounded = Math.round(rating);
  return Math.max(REVIEW_LIMITS.ratingMin, Math.min(REVIEW_LIMITS.ratingMax, rounded));
}

export function analyzeReviewContent(input: ReviewDraftInput): ModerationAnalysis {
  const validationErrors: string[] = [];
  const flags: string[] = [];

  const authorName = input.authorName.trim();
  const authorRole = input.authorRole.trim();
  const projectName = input.projectName.trim();
  const comment = input.comment.trim();
  const inviteCode = normalizeInviteCode(input.inviteCode);

  if (authorName.length < REVIEW_LIMITS.authorNameMin) {
    validationErrors.push('Please enter your name (at least 2 characters).');
  }
  if (authorName.length > REVIEW_LIMITS.authorNameMax) {
    validationErrors.push(`Name cannot exceed ${REVIEW_LIMITS.authorNameMax} characters.`);
  }
  if (authorRole.length > REVIEW_LIMITS.authorRoleMax) {
    validationErrors.push(`Role or company cannot exceed ${REVIEW_LIMITS.authorRoleMax} characters.`);
  }
  if (projectName.length < REVIEW_LIMITS.projectNameMin) {
    validationErrors.push('Please enter the project name (at least 2 characters).');
  }
  if (projectName.length > REVIEW_LIMITS.projectNameMax) {
    validationErrors.push(`Project name cannot exceed ${REVIEW_LIMITS.projectNameMax} characters.`);
  }
  if (!LUANCER_SERVICES.includes(input.serviceType as LuancerService)) {
    validationErrors.push('Please select a valid Luancer & Co. service.');
  }
  if (!Number.isInteger(input.rating) || input.rating < 0 || input.rating > 5) {
    validationErrors.push('Rating must be a whole number between 0 and 5 stars.');
  }
  if (comment.length < REVIEW_LIMITS.commentMin) {
    validationErrors.push('Please write a detailed review (at least 10 characters).');
  }
  if (comment.length > REVIEW_LIMITS.commentMax) {
    validationErrors.push(`Review cannot exceed ${REVIEW_LIMITS.commentMax} characters.`);
  }
  if (!isValidInviteCodeFormat(inviteCode)) {
    validationErrors.push('Invalid verified client code.');
  }

  const combinedText = `${authorName} ${authorRole} ${projectName} ${comment}`;

  if (BANNED_TERMS_REGEX.test(combinedText)) {
    flags.push('Potentially offensive or spam language');
  }

  if (URL_REGEX.test(comment)) {
    flags.push('Contains external links or domains');
  }

  if (REPEATED_CHAR_REGEX.test(comment)) {
    flags.push('Abnormal character repetition');
  }

  const letters = comment.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (letters.length >= 16) {
    const uppercaseCount = letters.replace(/[^A-ZÀ-Ý]/g, '').length;
    if (uppercaseCount / letters.length > 0.55) {
      flags.push('Excessive uppercase usage');
    }
  }

  if (comment.length >= REVIEW_LIMITS.commentMin && comment.split(/\s+/).length < 4) {
    flags.push('Very brief text to review');
  }

  if (input.rating <= 1) {
    flags.push('Critical rating (0-1 stars): priority review');
  }

  let risk: ModerationRisk = 'low';
  if (
    flags.some(
      (f) =>
        f.includes('offensive') ||
        f.includes('links') ||
        f.includes('repetition'),
    )
  ) {
    risk = 'high';
  } else if (flags.length > 0) {
    risk = 'medium';
  }

  return {
    isValidFormat: validationErrors.length === 0,
    validationErrors,
    flags: flags.slice(0, REVIEW_LIMITS.maxFlags).map((f) => f.slice(0, 80)),
    risk,
  };
}

export function sanitizeReviewPayload(input: ReviewDraftInput) {
  const analysis = analyzeReviewContent(input);
  return {
    authorName: input.authorName.trim().slice(0, REVIEW_LIMITS.authorNameMax),
    authorRole: input.authorRole.trim().slice(0, REVIEW_LIMITS.authorRoleMax),
    projectName: input.projectName.trim().slice(0, REVIEW_LIMITS.projectNameMax),
    serviceType: (LUANCER_SERVICES.includes(input.serviceType as LuancerService)
      ? input.serviceType
      : 'Showcase Website') as LuancerService,
    rating: clampRating(input.rating),
    comment: input.comment.trim().slice(0, REVIEW_LIMITS.commentMax),
    inviteCode: normalizeInviteCode(input.inviteCode).slice(0, REVIEW_LIMITS.inviteCodeMax),
    moderationFlags: analysis.flags,
    moderationRisk: analysis.risk,
    analysis,
  };
}

export const RATING_LABELS: Record<number, string> = {
  0: 'Severely unsatisfactory',
  1: 'Very poor',
  2: 'Unsatisfactory',
  3: 'Fair',
  4: 'Very good',
  5: 'Excellent',
};
