# Security Specification — Atelier Étudiant (Firestore Rules)

## 1. Data Invariants
- Every document lives strictly under `/users/{userId}` or one of its four subcollections: `notes`, `tasks`, `bookmarks`, `grades`.
- Only the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) can write to their own workspace; only the authenticated owner can read their own documents.
- No PII (`email`, `phone`, `address`) is persisted inside Firestore documents.
- `userId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
- Every document ID matches `^[a-zA-Z0-9_\-]+$` with length <= 128.
- Strict schema keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly` on update) and verbatim volumetric limits matching `firebase-blueprint.json`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User A calls `get /users/userB/notes/n1`.
2. **Cross-user write**: User A creates `/users/userB/tasks/t1` with `userId: "userB"`.
3. **Identity spoofing**: User A creates `/users/userA/notes/n1` with `userId: "userB"`.
4. **Unverified email write**: Token with `email_verified: false` attempts to create a task.
5. **Shadow / ghost field injection**: Create note containing `{ ..., isAdmin: true }`.
6. **Update shadow field**: Update task adding `{ role: "admin" }`.
7. **Immutable field tampering**: Update note modifying `createdAt` or `userId`.
8. **Forged timestamp**: Create bookmark with client timestamp instead of `request.time`.
9. **Resource poisoning (ID)**: Create note at `/users/userA/notes/bad$id` or 200-char ID.
10. **Resource poisoning (payload)**: Create note with 60,000-char `content` (limit 50,000).
11. **Invalid enum / protocol**: Create bookmark with `url: "javascript:alert(1)"` or note with invalid `subject`.
12. **Out-of-bounds grade**: Create grade with `score: 25` (limit 0–20) or `coefficient: 0`.
