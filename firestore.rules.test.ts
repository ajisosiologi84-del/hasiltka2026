/**
 * Security Rules Specification Verification Matrix (Payload-First TDD)
 * Run against Firebase Local Emulator Suite (`@firebase/rules-unit-testing`) when testing locally.
 */

export interface DirtyDozenCase {
  id: number;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anon' | 'siswa' | 'guru' | 'spoofed_admin' | 'admin';
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'DENY';
  pillar: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    collection: 'user_profiles/siswa1',
    operation: 'create',
    actor: 'siswa',
    payload: { uid: 'siswa1', email: 's@test.id', displayName: 'Siswa', role: 'admin' },
    expected: 'DENY',
    pillar: 'Prevent Self-Assigned Roles',
  },
  {
    id: 2,
    collection: 'user_profiles/siswa1',
    operation: 'update',
    actor: 'siswa',
    payload: { role: 'guru' },
    expected: 'DENY',
    pillar: 'Tiered Identity Logic',
  },
  {
    id: 3,
    collection: 'user_profiles/siswa1',
    operation: 'update',
    actor: 'siswa',
    payload: { linkedNisn: '0097890979', linkedClaimKey: 'fake_claim_key_123456' },
    expected: 'DENY',
    pillar: 'Global Consistency Invariant',
  },
  {
    id: 4,
    collection: 'user_profiles/siswa1',
    operation: 'create',
    actor: 'siswa',
    payload: { uid: 'siswa1', email: 's@test.id', displayName: 'Siswa', role: 'siswa', isVerified: true },
    expected: 'DENY',
    pillar: 'Validation Blueprints (hasOnly)',
  },
  {
    id: 5,
    collection: 'user_profiles/siswa2',
    operation: 'get',
    actor: 'siswa',
    expected: 'DENY',
    pillar: 'PII Isolation',
  },
  {
    id: 6,
    collection: 'students',
    operation: 'list',
    actor: 'siswa',
    expected: 'DENY',
    pillar: 'Secure List Queries',
  },
  {
    id: 7,
    collection: 'students/0092887574',
    operation: 'get',
    actor: 'siswa',
    expected: 'DENY',
    pillar: 'PII Isolation',
  },
  {
    id: 8,
    collection: 'students/0097890979',
    operation: 'update',
    actor: 'guru',
    payload: { bahasaIndonesia: 999 },
    expected: 'DENY',
    pillar: 'Tiered Identity Logic',
  },
  {
    id: 9,
    collection: 'students/0097890979',
    operation: 'update',
    actor: 'admin',
    payload: { bahasaIndonesia: 1500 },
    expected: 'DENY',
    pillar: 'Value Poisoning Guard',
  },
  {
    id: 10,
    collection: 'student_claims',
    operation: 'list',
    actor: 'siswa',
    expected: 'DENY',
    pillar: 'Secure List Queries',
  },
  {
    id: 11,
    collection: 'teacher_allowlist/hack@test.id',
    operation: 'create',
    actor: 'siswa',
    payload: { email: 'hack@test.id', nama: 'Attacker', mapel: 'None', addedBy: 'siswa1' },
    expected: 'DENY',
    pillar: 'Master Gate / RBAC',
  },
  {
    id: 12,
    collection: 'students/0097890979',
    operation: 'delete',
    actor: 'spoofed_admin',
    expected: 'DENY',
    pillar: 'Email Spoofing Guard (email_verified == true)',
  },
];
