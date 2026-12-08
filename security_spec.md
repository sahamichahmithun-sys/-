# Security Specification — দিনলিপি (Dinlipi) Firestore Rules

## 1. Data Invariants
1. Every document across all 18 subcollections lives strictly beneath `/users/{userId}/...` where `{userId}` equals `request.auth.uid` and `ownerId == request.auth.uid`.
2. Subcollection access requires the parent `/users/{userId}` document to exist and belong to `request.auth.uid` (Master Gate).
3. All write operations require verified Google Authentication (`request.auth != null && request.auth.token.email_verified == true`).
4. Document IDs and foreign-key IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to `<= 128` characters.
5. `ownerId`, `id`, and `createdAt` (on UserProfile) are strictly immutable after creation.
6. Every `updatedAt` (and `createdAt` on UserProfile create) must equal server `request.time`.
7. No shadow/ghost keys are permitted on create (`hasOnly`) or update (`affectedKeys().hasOnly(...)`).
8. Every string has an explicit `.size()` upper bound and every list has a bounded `.size()` + element type guard.
9. No user PII (`email`, `phone`, `address`) is stored in Firestore; `/users` prohibits `list` queries and restricts `get` strictly to `isOwner(userId)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read (`GET /users/victimUid/expenses/exp-1` as `attackerUid`)** -> `PERMISSION_DENIED`.
2. **Blanket User Enumeration (`LIST /users` as any signed-in user)** -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create (`POST /users/userA/activities/a1` with `ownerId: "userB"`)** -> `PERMISSION_DENIED`.
4. **Shadow/Ghost Field Injection (`POST /users/userA/expenses/e1` adding `isAdmin: true`)** -> `PERMISSION_DENIED`.
5. **Unverified Email Spoof (`email_verified: false` writing to `/users/userA/tasks/t1`)** -> `PERMISSION_DENIED`.
6. **ID Poisoning (`POST /users/userA/tasks/invalid$id/../../pwn` or 200-char ID)** -> `PERMISSION_DENIED`.
7. **Orphaned Subcollection Write (creating `/users/userA/activities/a1` before `/users/userA` exists)** -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation (updating `ownerId` or `createdAt` on `/users/userA`)** -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery (writing client timestamp `updatedAt != request.time`)** -> `PERMISSION_DENIED`.
10. **Value Poisoning on Allowed Update Field (updating `amount: "1000"` string or `amount: -50` on Expense)** -> `PERMISSION_DENIED`.
11. **Oversized String / Denial-of-Wallet Payload (`journalNote` > 1500 chars or base64 image in Exercise)** -> `PERMISSION_DENIED`.
12. **Unbounded / Malformed Array Injection (`tags` with 25 items or `tags: [12345]`)** -> `PERMISSION_DENIED`.
