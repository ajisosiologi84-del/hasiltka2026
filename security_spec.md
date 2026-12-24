# Security Specification — Database Nilai TKA 2026 (SMA Negeri 2 Pasuruan)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied for both reads and writes.
2. **Prevent Self-Assigned Roles**: A user registering `/user_profiles/{uid}` cannot assign themselves `role: 'admin'`. They may only assign `'siswa'` (or `'guru'` if and only if their verified Google email exists in `/teacher_allowlist/{emailKey}`).
3. **Immutable Identity Fields**: `uid`, `email`, and `createdAt` on `/user_profiles/{uid}` cannot be altered by non-admin updates.
4. **Zero Student Enumeration by Siswa**: A student (`siswa`) can NEVER `list` `/students` or `/student_claims`. A student may `get` only:
   - `/student_claims/{nisn_nomorPeserta}` when they know both their exact NISN and Nomor Peserta.
   - `/students/{nisn}` when their own `/user_profiles/{uid}.linkedNisn == nisn`.
5. **Teacher & Admin Separation**: Only verified Guru (allowlisted email or admin-assigned `role == 'guru'`) and Admin (`ajisosiologi84@gmail.com` with `email_verified == true` or present in `/admins/{uid}`) may `list` `/students`. Only Admin may create, update, or delete `/students`, `/student_claims`, `/teacher_allowlist`, `/school_meta`, `/admins`, or read `/audit_logs`.
6. **Verified Email Mandate**: All write operations require `request.auth.token.email_verified == true`.
7. **Strict Validation Synchronicity**: Every string check enforces exact length bounds from `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\-]+$`, scores are constrained to `0 <= score <= 1000`, and predikat is strictly in `['Istimewa', 'Baik', 'Memadai', 'Kurang']`.
8. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps must match `request.time` on creation/update.

## 2. The "Dirty Dozen" Adversarial Payloads
| # | Target Collection | Attack Vector | Expected Result |
|---|-------------------|---------------|-----------------|
| 1 | `/user_profiles/{uid}` | Student self-registers with `{ role: "admin" }` | `PERMISSION_DENIED` |
| 2 | `/user_profiles/{uid}` | Student updates own profile to `{ role: "guru" }` without allowlist entry | `PERMISSION_DENIED` |
| 3 | `/user_profiles/{uid}` | Student links `linkedNisn` using non-existent `linkedClaimKey` | `PERMISSION_DENIED` |
| 4 | `/user_profiles/{uid}` | Shadow field injection `{ isVerified: true }` on create | `PERMISSION_DENIED` |
| 5 | `/user_profiles/{otherUid}` | Non-admin reads another user's profile (PII leak) | `PERMISSION_DENIED` |
| 6 | `/students` | Unauthenticated user or Siswa calls `list` on `/students` | `PERMISSION_DENIED` |
| 7 | `/students/{otherNisn}` | Siswa calls `get` on a different student's NISN | `PERMISSION_DENIED` |
| 8 | `/students/{nisn}` | Guru attempts to `update` or `delete` a student score | `PERMISSION_DENIED` |
| 9 | `/students/{nisn}` | Value poisoning with `bahasaIndonesia: 1500` or string `"Baik"` | `PERMISSION_DENIED` |
| 10 | `/student_claims` | Siswa calls `list` on `/student_claims` to scrape all credentials | `PERMISSION_DENIED` |
| 11 | `/teacher_allowlist/{email}` | Non-admin adds own email to `/teacher_allowlist` | `PERMISSION_DENIED` |
| 12 | `/students/{nisn}` | Spoofed email matching admin string with `email_verified: false` | `PERMISSION_DENIED` |

## 3. Master Relationship Map
- **Bootstrapped Admin**: `request.auth.token.email == 'ajisosiologi84@gmail.com' && request.auth.token.email_verified == true` OR `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
- **Teacher (`guru`)**: `exists(/databases/$(database)/documents/teacher_allowlist/$(request.auth.token.email))` OR `/user_profiles/{uid}.role == 'guru'`.
- **Student (`siswa`)**: Owns `/user_profiles/{uid}`; links to `/students/{nisn}` via verified `/student_claims/{claimKey}` lookup.
