# Security Specification — 250 Students (مدرسة عزبة البوصه الثانويه المشتركه)

## Data Invariants
1. Public showcase documents in `/students/{studentId}` contain zero PII (no emails, phones, or addresses) and store only student code, Arabic name, high school grade level, and photo/avatar preset.
2. Public tombstone documents in `/hiddenBaseStudents/{studentId}` contain zero PII and zero student details—only the baseline ID (`^stu-[0-9]{3}$`), `visibility: 'public'`, `createdBy`, and `createdAt`—allowing public visitors to immediately hide archived baseline students without reading archived `/students` records.
3. Only verified Admins (the configured bootstrap admin account with `email_verified == true` or a document in `/admins/{uid}`) may create, update, or delete `/students/{studentId}` or create/delete `/hiddenBaseStudents/{studentId}`.
4. `/hiddenBaseStudents/{studentId}` documents are immutable once created (`allow update: if false;`) and may only be created or deleted by an Admin.
5. All document IDs must strictly match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `/hiddenBaseStudents/{studentId}` IDs must match `^stu-[0-9]{3}$`.
6. Every string field has strict `.size()` bounds matching `firebase-blueprint.json`, `gradeLevel`, `avatarKey`, and `visibility` are enum-validated, and `photoDataUrl` permits only `''`, `https://...`, or base64 JPEG/PNG/WebP data URLs (`<= 120000` chars).
7. `createdBy` must equal `request.auth.uid` on create and remain immutable on update; `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
8. `allow list` rules enforce `resource.data.visibility == 'public'` without any `get()` or `exists()` lookups to prevent O(n) read amplification.
9. No unauthenticated or non-admin user can write, modify, or spoof `admins`, `students`, or `hiddenBaseStudents`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated create on `/students/stu-999`.
2. Unauthenticated create/delete on `/hiddenBaseStudents/stu-001`.
3. Non-admin authenticated user creating `/hiddenBaseStudents/stu-001`.
4. Email spoofing: bootstrap admin email claim with `email_verified == false`.
5. Shadow field injection: adding `isAdmin: true` or `extra: 'x'` to `/students/{id}` or `/hiddenBaseStudents/{id}`.
6. Path/ID mismatch: writing `id: 'stu-002'` at `/hiddenBaseStudents/stu-001`.
7. Invalid base ID poisoning: writing `/hiddenBaseStudents/../../admin` or `/hiddenBaseStudents/custom-123`.
8. Update attempt on immutable `/hiddenBaseStudents/stu-001`.
9. Client timestamp forgery: `createdAt != request.time` or `updatedAt != request.time`.
10. Identity spoofing: setting `createdBy` to another UID on create or mutating `createdBy` on update.
11. Unfiltered public list of archived `/students` docs by unauthenticated visitor.
12. Malicious `photoDataUrl` (e.g., `javascript:alert(1)` or payload > 120,000 chars) on `/students/{id}`.
