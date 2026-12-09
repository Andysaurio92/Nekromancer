# Security Specification — NEKROMANCER Firestore Rules

## 1. Data Invariants
1. **Identity Isolation**: A player document at `/users/{userId}` can only be read, created, or updated by the authenticated Firebase user whose `request.auth.uid == userId`.
2. **PII Separation**: Email addresses are stored solely in `/users/{userId}/private/info` and are strictly unreadable and unwritable by any user other than `request.auth.uid == userId`.
3. **Username Uniqueness Without Scraping**: `/usernames/{usernameKey}` stores only `{ uid, username, createdAt }` (no email or PII), forbids `list` queries, and enforces `uid == request.auth.uid` on creation and deletion.
4. **Strict Schema & Bounds**: Every string (`username`, `furColor`, `eyeColor`, `email`, `uid`) enforces explicit `.size()` bounds and regex checks; arrays (`ownedWeapons`, `ownedArmors`) enforce bounded `.size() <= 20`; numeric progression fields (`level`, `highestLevel`, `gold`, `souls`) enforce valid ranges.
5. **Immutable Audit & Ownership Fields**: `uid` and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
6. **Verified Supreme Admin**: `isAdmin()` grants profile administration strictly to `ngandres92@gmail.com` with `request.auth.token.email_verified == true` (preventing email spoofing), while `/users/{userId}/private/info` PII remains owner-only.

## 2. Adversarial ("Dirty Dozen") Payloads Rejected with PERMISSION_DENIED
1. **Unauthenticated Read/Write**: Reading `/users/{uid}` or writing `/usernames/hero` with `request.auth == null`.
2. **Cross-User Profile Hijack**: Authenticated user A attempting `get`/`update` on `/users/{userB}`.
3. **PII Snooping**: Authenticated user A reading `/users/{userB}/private/info`.
4. **Collection Scraping**: Executing `list` on `/users` or `/usernames` to enumerate accounts.
5. **Identity Spoofing on Create**: Creating `/users/{uidA}` with payload `uid: uidB`.
6. **Shadow / Ghost Field Injection**: Adding `isAdmin: true` or `role: "god"` on `/users/{uid}`.
7. **Immutable Field Tampering**: Updating `createdAt` or `uid` on an existing `/users/{uid}` document.
8. **Timestamp Forgery**: Sending a client-backdated `updatedAt` instead of `request.time`.
9. **Oversized ID Poisoning**: Attempting to write `/usernames/<200-char string>` or `/users/<invalid!id>`.
10. **Username Squatting / Overwrite**: Authenticated user B attempting to overwrite `/usernames/existing_user`.
11. **Invalid Enum Poisoning**: Sending `appearance.breed: "dragon"` or `appearance.accessory: "hack"` outside allowed enums.
12. **Array Exhaustion Attack**: Sending `stats.ownedWeapons` with 500 elements to bloat document size.
