const encoder = new TextEncoder();

// The server stores passwords with bcrypt, which only reads 72 bytes. English letters, digits and symbols take
// 1 byte; letters of other alphabets (Arabic, for example) take 2, and emoji take 4.
export const MAX_PASSWORD_BYTES = 72;
export const passwordBytes = (pw: string): number => encoder.encode(pw).length;

interface PasswordRule {
  label: string;
  problem: string;
  test: (pw: string) => boolean;
  // Shown in the live checklist under the field. The byte limit is left out: it only matters when broken.
  inHint: boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    label: 'At least 8 characters',
    problem: 'Password: at least 8 characters.',
    test: (pw) => [...pw].length >= 8,
    inHint: true,
  },
  {
    label: 'At most 72 bytes',
    problem:
      'Password is too long: it can be at most 72 bytes. English letters, digits and symbols count as 1, letters of other alphabets (like Arabic) as 2, and emoji as 4.',
    test: (pw) => passwordBytes(pw) <= MAX_PASSWORD_BYTES,
    inHint: false,
  },
  // Any alphabet counts, the same as on the server.
  { label: 'Contains a letter', problem: 'Password: contains a letter.', test: (pw) => /\p{L}/u.test(pw), inHint: true },
  { label: 'Contains a digit', problem: 'Password: contains a digit.', test: (pw) => /[0-9]/.test(pw), inHint: true },
];

export function passwordProblem(pw: string): string | null {
  return PASSWORD_RULES.find((r) => !r.test(pw))?.problem ?? null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
