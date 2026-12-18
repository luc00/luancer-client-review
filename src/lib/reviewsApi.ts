import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  type InviteStatus,
  type LuancerService,
  REVIEW_LIMITS,
  type ReviewRecord,
  type ReviewStatus,
  type VerifiedInviteRecord,
} from '../types/reviews';
import {
  normalizeInviteCode,
  sanitizeReviewPayload,
  type ReviewDraftInput,
} from '../utils/moderation';

function toDateOrNull(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapReviewDoc(id: string, data: Record<string, unknown>): ReviewRecord {
  return {
    id,
    authorUid: String(data.authorUid ?? ''),
    authorName: String(data.authorName ?? ''),
    authorRole: String(data.authorRole ?? ''),
    projectName: String(data.projectName ?? ''),
    serviceType: String(data.serviceType ?? 'Showcase Website') as LuancerService,
    rating: Number(data.rating ?? 0),
    comment: String(data.comment ?? ''),
    inviteCode: String(data.inviteCode ?? ''),
    status: (data.status as ReviewStatus) ?? 'pending',
    moderationRisk: (data.moderationRisk as ReviewRecord['moderationRisk']) ?? 'low',
    moderationFlags: Array.isArray(data.moderationFlags)
      ? data.moderationFlags.map(String)
      : [],
    moderationNote: String(data.moderationNote ?? ''),
    ownerReply: String(data.ownerReply ?? ''),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    moderatedAt: toDateOrNull(data.moderatedAt),
    repliedAt: toDateOrNull(data.repliedAt),
  };
}

function mapInviteDoc(id: string, data: Record<string, unknown>): VerifiedInviteRecord {
  return {
    code: String(data.code ?? id),
    clientLabel: String(data.clientLabel ?? ''),
    allowedEmail: String(data.allowedEmail ?? ''),
    projectName: String(data.projectName ?? ''),
    serviceType: String(data.serviceType ?? 'Showcase Website') as LuancerService,
    status: (data.status as InviteStatus) ?? 'active',
    createdBy: String(data.createdBy ?? ''),
    usedByUid: String(data.usedByUid ?? ''),
    reviewId: String(data.reviewId ?? ''),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    usedAt: toDateOrNull(data.usedAt),
  };
}

function sortByCreatedDesc<T extends { createdAt: Date | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.getTime() ?? 0;
    const tb = b.createdAt?.getTime() ?? 0;
    return tb - ta;
  });
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_BOOTSTRAP_EMAIL) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeApprovedReviews(
  onData: (reviews: ReviewRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(
    collection(db, path),
    where('status', '==', 'approved'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapReviewDoc(d.id, d.data()));
      onData(sortByCreatedDesc(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeUserReviews(
  uid: string,
  onData: (reviews: ReviewRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(
    collection(db, path),
    where('authorUid', '==', uid),
    limit(25),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapReviewDoc(d.id, d.data()));
      onData(sortByCreatedDesc(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeAllReviewsForAdmin(
  onData: (reviews: ReviewRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapReviewDoc(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeInvitesForAdmin(
  onData: (invites: VerifiedInviteRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'invites';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapInviteDoc(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export type InviteCheckResult =
  | { valid: true; invite: VerifiedInviteRecord }
  | { valid: false; reason: string };

export async function verifyInviteCodeForUser(
  rawCode: string,
  user: User,
): Promise<InviteCheckResult> {
  const code = normalizeInviteCode(rawCode);
  const path = `invites/${code}`;
  try {
    const snap = await getDoc(doc(db, 'invites', code));
    if (!snap.exists()) {
      return { valid: false, reason: 'Client code not found. Please check that it was entered correctly.' };
    }
    const invite = mapInviteDoc(snap.id, snap.data());
    if (invite.status === 'used') {
      return { valid: false, reason: 'This code has already been used to submit a review.' };
    }
    if (invite.status === 'revoked') {
      return { valid: false, reason: 'This code has been revoked by administration.' };
    }
    if (
      invite.allowedEmail &&
      user.email &&
      invite.allowedEmail.toLowerCase() !== user.email.toLowerCase()
    ) {
      return {
        valid: false,
        reason: `This code is restricted to the account ${invite.allowedEmail}.`,
      };
    }
    return { valid: true, invite };
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return {
        valid: false,
        reason: 'You do not have permission to verify this code with your current account.',
      };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitVerifiedReview(
  user: User,
  invite: VerifiedInviteRecord,
  draft: ReviewDraftInput,
): Promise<string> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account.');
  }
  const sanitized = sanitizeReviewPayload({
    ...draft,
    inviteCode: invite.code,
  });
  if (!sanitized.analysis.isValidFormat) {
    throw new Error(sanitized.analysis.validationErrors[0] ?? 'Invalid review submission.');
  }

  const reviewRef = doc(collection(db, 'reviews'));
  const reviewMetaRef = doc(db, 'reviews', reviewRef.id, 'private', 'meta');
  const inviteRef = doc(db, 'invites', invite.code);

  const batch = writeBatch(db);
  batch.set(reviewRef, {
    authorUid: user.uid,
    authorName: sanitized.authorName,
    authorRole: sanitized.authorRole,
    projectName: sanitized.projectName,
    serviceType: sanitized.serviceType,
    rating: sanitized.rating,
    comment: sanitized.comment,
    inviteCode: invite.code,
    status: 'pending',
    moderationRisk: sanitized.moderationRisk,
    moderationFlags: sanitized.moderationFlags,
    moderationNote: '',
    ownerReply: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(reviewMetaRef, {
    authorUid: user.uid,
    authorEmail: user.email,
    inviteCode: invite.code,
    createdAt: serverTimestamp(),
  });

  batch.update(inviteRef, {
    status: 'used',
    usedByUid: user.uid,
    usedAt: serverTimestamp(),
    reviewId: reviewRef.id,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return reviewRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewRef.id}`);
  }
}

export async function createVerifiedInvite(
  adminUid: string,
  params: {
    code: string;
    clientLabel: string;
    allowedEmail: string;
    projectName: string;
    serviceType: LuancerService;
  },
): Promise<void> {
  const code = normalizeInviteCode(params.code);
  const path = `invites/${code}`;
  try {
    await setDoc(doc(db, 'invites', code), {
      code,
      clientLabel: params.clientLabel.trim().slice(0, REVIEW_LIMITS.clientLabelMax),
      allowedEmail: params.allowedEmail.trim().toLowerCase().slice(0, REVIEW_LIMITS.allowedEmailMax),
      projectName: params.projectName.trim().slice(0, REVIEW_LIMITS.projectNameMax),
      serviceType: params.serviceType,
      status: 'active',
      createdBy: adminUid,
      usedByUid: '',
      reviewId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInviteStatus(
  code: string,
  status: 'active' | 'revoked',
): Promise<void> {
  const path = `invites/${code}`;
  try {
    await updateDoc(doc(db, 'invites', code), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeInvite(code: string): Promise<void> {
  const path = `invites/${code}`;
  try {
    await deleteDoc(doc(db, 'invites', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function moderateReviewDecision(
  reviewId: string,
  status: ReviewStatus,
  moderationNote: string,
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      moderationNote: moderationNote.trim().slice(0, REVIEW_LIMITS.moderationNoteMax),
      moderatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveOwnerReply(reviewId: string, ownerReply: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      ownerReply: ownerReply.trim().slice(0, REVIEW_LIMITS.ownerReplyMax),
      repliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReview(reviewId: string): Promise<void> {
  const metaPath = `reviews/${reviewId}/private/meta`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId, 'private', 'meta'));
  } catch {
    // Private meta may already be absent; continue deleting parent review.
  }
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path ?? metaPath);
  }
}
