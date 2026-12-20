export const LUANCER_SERVICES = [
  'Showcase Website',
  'E-commerce',
  'Landing Page',
  'Website Redesign',
  'Technical SEO',
  'Maintenance',
  'QA Testing Consulting',
  'Custom Web App',
] as const;

export type LuancerService = (typeof LUANCER_SERVICES)[number];

export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type ModerationRisk = 'low' | 'medium' | 'high';
export type InviteStatus = 'active' | 'used' | 'revoked';

export const REVIEW_LIMITS = {
  authorNameMin: 2,
  authorNameMax: 80,
  authorRoleMax: 100,
  projectNameMin: 2,
  projectNameMax: 120,
  commentMin: 10,
  commentMax: 2000,
  inviteCodeMin: 6,
  inviteCodeMax: 40,
  inviteCodePattern: /^[A-Z0-9_-]+$/,
  clientLabelMin: 2,
  clientLabelMax: 100,
  allowedEmailMax: 160,
  moderationNoteMax: 500,
  ownerReplyMax: 1200,
  maxFlags: 10,
  ratingMin: 0,
  ratingMax: 5,
} as const;

export const ADMIN_BOOTSTRAP_EMAIL = 'lucquixada@gmail.com';

export interface ReviewRecord {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  projectName: string;
  serviceType: LuancerService;
  rating: number;
  comment: string;
  inviteCode: string;
  status: ReviewStatus;
  moderationRisk: ModerationRisk;
  moderationFlags: string[];
  moderationNote: string;
  ownerReply: string;
  avatarUrl?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  moderatedAt?: Date | null;
  repliedAt?: Date | null;
}

export interface ReviewPrivateMeta {
  authorUid: string;
  authorEmail: string;
  inviteCode: string;
  createdAt: Date | null;
}

export interface VerifiedInviteRecord {
  code: string;
  clientLabel: string;
  allowedEmail: string;
  projectName: string;
  serviceType: LuancerService;
  status: InviteStatus;
  createdBy: string;
  usedByUid: string;
  reviewId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  usedAt?: Date | null;
}

export type AppView = 'public' | 'submit' | 'dashboard';
