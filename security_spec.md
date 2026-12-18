# Security Specification — Luancer & Co. Recensioni

## 1. Data Invariants
1. A review cannot be created without an existing, active `invites/{inviteCode}` document and a verified Google session (`request.auth.token.email_verified == true`).
2. Newly submitted reviews MUST start in `status == 'pending'` and can NEVER be created directly as `'approved'` by a client.
3. Creating a review MUST atomically mark its `invites/{inviteCode}` document as `status == 'used'` and write `reviews/{reviewId}/private/meta` in the same batch.
4. Public queries against `/reviews` can ONLY return documents with `status == 'approved'`; `pending` and `rejected` reviews are strictly scoped to the author (`authorUid == request.auth.uid`) or `isAdmin()`.
5. PII (`authorEmail`) is strictly isolated in `/reviews/{reviewId}/private/meta` and `/invites/{inviteCode}`, never exposed on public `/reviews/{reviewId}` documents.
6. Only verified admins (`lucquixada@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) can moderate reviews, reply as owner, delete reviews, or create/list/revoke verification invites.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approved Review**: Create `/reviews/r1` with `status: 'approved'`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Bypass**: Create `/reviews/r1` with `email_verified: false`. Expected: `PERMISSION_DENIED`.
3. **Orphan Review (No Invite)**: Create `/reviews/r1` without an active `/invites/{inviteCode}` document or without atomically marking it `'used'`. Expected: `PERMISSION_DENIED`.
4. **Invite Reuse Attack**: Create `/reviews/r2` referencing an invite whose status is already `'used'` or `'revoked'`. Expected: `PERMISSION_DENIED`.
5. **Email-Locked Invite Hijack**: User `attacker@gmail.com` tries to `get` or redeem an invite with `allowedEmail: 'client@azienda.it'`. Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Create `/reviews/r1` including extra ghost field `isVerified: true` or `authorEmail: 'x@y.it'`. Expected: `PERMISSION_DENIED`.
7. **Out-of-Bounds Rating**: Create `/reviews/r1` with `rating: 6` or `rating: -1` or `rating: 4.5`. Expected: `PERMISSION_DENIED`.
8. **Resource Exhaustion / ID Poisoning**: Create `/reviews/<2000-char-id>` or `comment` > 2000 chars. Expected: `PERMISSION_DENIED`.
9. **Spoofed Admin Email**: Auth token has `email: 'lucquixada@gmail.com'` with `email_verified: false`. Expected: `PERMISSION_DENIED`.
10. **Public Scraping of Pending Reviews**: Unauthenticated `list` query on `/reviews` without `where('status', '==', 'approved')`. Expected: `PERMISSION_DENIED`.
11. **PII Leak Attempt**: Unauthenticated or non-owner `get` on `/reviews/r1/private/meta`. Expected: `PERMISSION_DENIED`.
12. **Client Self-Moderation**: Review author attempts to `update` `/reviews/r1` to set `status: 'approved'` or alter `ownerReply`. Expected: `PERMISSION_DENIED`.
