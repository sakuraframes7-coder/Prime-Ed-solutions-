# Security Specification — Prime Ed Solutions

## 1. Data Invariants
1. Learning materials in `/materials/{materialId}` and built-in overrides in `/material_overrides/{materialId}` can only be created, updated, or deleted by the verified primary owner (`onlinestore.info.lk@gmail.com`) or an authorized editor in `/access_grants/{grantId}` or `/admins/{uid}` (`email_verified == true`).
2. Access grants in `/access_grants/{grantId}` and `/admins/{userId}` can ONLY be listed, created, or deleted by the primary owner (`onlinestore.info.lk@gmail.com`). Users can only check their own matching `access_grants/{grantId}` document.
3. Every learning material must specify a valid `subject` (`Economics`, `Accounting`, or `Business Studies`), `folder` (`theory`, `revision`, or `past_papers`), `materialType` (`pdf`, `image`, `audio`, `video`, `video_link`), bounded string lengths, valid `lecturerId` regex (`^[a-zA-Z0-9_-]+$`), and `uploadedBy == request.auth.uid`.
4. Timestamps (`createdAt`, `updatedAt`) must equal `request.time`; `createdAt` and `uploadedBy` are immutable after creation.
5. Student bookmarks in `/users/{userId}/bookmarks/{materialId}` are private to `userId` (`request.auth.uid == userId` and `email_verified == true`), and `materialId` must match a built-in material ID or exist in `/materials/{materialId}` on creation.
6. Local file downloads (`/api/download`) strictly confine paths to `/uploads/` or `/assets/aistudio/` via `path.resolve` prefix checks; Gemini AI requests (`/api/ai/ask`) execute strictly server-side using `process.env.GEMINI_API_KEY`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated material upload**: `{ title: "Cheat Sheet", subject: "Economics", ... }` with `request.auth == null`.
2. **Unauthorized student material upload/edit/delete**: Signed-in student without `/access_grants` or `/admins` creating, modifying, or deleting `/materials/m1` or `/material_overrides/builtin-1`.
3. **Spoofed owner email with `email_verified: false`**: `email: "onlinestore.info.lk@gmail.com"`, `email_verified: false` attempting any privileged write.
4. **Shadow field injection on material create**: Editor payload including extra key `isFeatured: true` (rejected by `keys().hasOnly(...)`).
5. **Invalid subject enum**: Editor payload with `subject: "Physics"` (not in `['Economics', 'Accounting', 'Business Studies']`).
6. **Invalid materialType enum**: Editor payload with `materialType: "executable"`.
7. **ID poisoning**: Document ID longer than 128 chars or containing `../` in `/materials/{materialId}`.
8. **Value poisoning / oversized string**: `title` exceeding 160 chars or `url` exceeding 1000 chars.
9. **Client timestamp forgery**: `createdAt` set to a past client timestamp instead of `request.time`.
10. **Immutable field mutation on update**: Updating `uploadedBy` or `createdAt` on `/materials/{materialId}`.
11. **Non-owner access escalation**: Granted editor or student attempting to write or list `/access_grants/{grantId}` or `/admins/{userId}`.
12. **Cross-user bookmark snooping / orphan bookmark**: User A reading `/users/userB/bookmarks/m1` or creating a bookmark for a non-existent `materialId`.
