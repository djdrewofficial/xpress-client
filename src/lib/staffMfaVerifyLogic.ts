/** Pure helpers for staff MFA factor choice (no Supabase / network). */

export type StaffMfaFactor = 'totp' | 'phone' | 'email';

/** Prefer authenticator, then SMS, then email — same order as XOS /2fa. */
export function pickStaffMfaFactor(input: {
  totp: boolean;
  phone: boolean;
  email: boolean;
}): StaffMfaFactor | null {
  if (input.totp) return 'totp';
  if (input.phone) return 'phone';
  if (input.email) return 'email';
  return null;
}

export function maskEmailHint(email: string | null | undefined): string | null {
  const raw = (email ?? '').trim().toLowerCase();
  if (!raw || !raw.includes('@')) return null;
  const [local, domain] = raw.split('@');
  if (!local || !domain) return null;
  const head = local.slice(0, 1) || '•';
  return `${head}•••@${domain}`;
}

export function isSixDigitCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}
