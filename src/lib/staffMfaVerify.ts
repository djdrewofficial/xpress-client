import { apiBase, authorizedFetch } from '@/lib/api';
import { asRecord } from '@/lib/mobileJson';
import {
  isSixDigitCode,
  maskEmailHint,
  pickStaffMfaFactor,
  type StaffMfaFactor,
} from '@/lib/staffMfaVerifyLogic';
import { supabase } from '@/lib/supabase';

export type { StaffMfaFactor } from '@/lib/staffMfaVerifyLogic';
export { isSixDigitCode, maskEmailHint, pickStaffMfaFactor } from '@/lib/staffMfaVerifyLogic';

export type StaffMfaCapability = {
  /** Preferred factor to challenge first (totp → phone → email). */
  factor: StaffMfaFactor | null;
  totpFactorId: string | null;
  phoneFactorId: string | null;
  /** True when app_metadata.email_mfa is set — XOS /api/mobile/mfa/email can record staff_mfa_sessions. */
  emailEnrolled: boolean;
  /** Masked destination for email codes when known. */
  emailHint: string | null;
};

export type StaffMfaVerifyResult = { ok: true } | { ok: false; error: string };

/** Probe which factors can verify the *app* session (not the browser). */
export async function loadStaffMfaCapability(): Promise<StaffMfaCapability> {
  const [{ data: factors }, { data: sessionData }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.getSession(),
  ]);
  const totp = factors?.totp?.find((f) => f.status === 'verified') ?? null;
  const phone = factors?.phone?.find((f) => f.status === 'verified') ?? null;
  const user = sessionData.session?.user;
  const emailEnrolled = user?.app_metadata?.email_mfa === true;
  return {
    factor: pickStaffMfaFactor({
      totp: Boolean(totp),
      phone: Boolean(phone),
      email: emailEnrolled,
    }),
    totpFactorId: totp?.id ?? null,
    phoneFactorId: phone?.id ?? null,
    emailEnrolled,
    emailHint: maskEmailHint(user?.email ?? null),
  };
}

/** Raise the app session to aal2 with the enrolled TOTP factor, then refresh. */
export async function verifyStaffTotp(code: string, factorId?: string | null): Promise<StaffMfaVerifyResult> {
  if (!isSixDigitCode(code)) return { ok: false, error: 'Enter the 6-digit authenticator code.' };
  const id = factorId ?? (await loadStaffMfaCapability()).totpFactorId;
  if (!id) return { ok: false, error: 'No authenticator is enrolled on this account.' };
  const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({ factorId: id });
  if (challengeErr || !challenge) {
    return { ok: false, error: challengeErr?.message ?? 'Could not start authenticator verification.' };
  }
  const { error: verifyErr } = await supabase.auth.mfa.verify({
    factorId: id,
    challengeId: challenge.id,
    code: code.trim(),
  });
  if (verifyErr) return { ok: false, error: verifyErr.message };
  await supabase.auth.refreshSession();
  return { ok: true };
}

/** Start an SMS challenge for an enrolled phone factor. Returns challenge id. */
export async function beginStaffPhoneChallenge(factorId: string): Promise<StaffMfaVerifyResult & { challengeId?: string }> {
  const { data, error } = await supabase.auth.mfa.challenge({ factorId, channel: 'sms' });
  if (error || !data) return { ok: false, error: error?.message ?? 'Could not text a code.' };
  return { ok: true, challengeId: data.id };
}

/** Raise the app session to aal2 with the SMS code from beginStaffPhoneChallenge. */
export async function verifyStaffPhone(
  code: string,
  factorId: string,
  challengeId: string,
): Promise<StaffMfaVerifyResult> {
  if (!isSixDigitCode(code)) return { ok: false, error: 'Enter the 6-digit code from the text message.' };
  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId,
    code: code.trim(),
  });
  if (error) return { ok: false, error: error.message };
  await supabase.auth.refreshSession();
  return { ok: true };
}

/**
 * POST /api/mobile/mfa/email — XOS records staff_mfa_sessions for this Bearer
 * session_id on verify. Does not go through requireMobileStaffModule.
 */
export async function sendStaffEmailMfaCode(): Promise<StaffMfaVerifyResult> {
  const base = apiBase();
  if (!base) return { ok: false, error: 'App is not configured.' };
  const res = await authorizedFetch(`${base}/api/mobile/mfa/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'send' }),
  });
  const json = asRecord(await res.json().catch(() => ({})));
  if (!res.ok || json.ok === false) {
    return { ok: false, error: typeof json.error === 'string' ? json.error : 'Could not send a verification email.' };
  }
  return { ok: true };
}

export async function verifyStaffEmailMfaCode(code: string): Promise<StaffMfaVerifyResult> {
  if (!isSixDigitCode(code)) return { ok: false, error: 'Enter the 6-digit code from the email.' };
  const base = apiBase();
  if (!base) return { ok: false, error: 'App is not configured.' };
  const res = await authorizedFetch(`${base}/api/mobile/mfa/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'verify', code: code.trim() }),
  });
  const json = asRecord(await res.json().catch(() => ({})));
  if (!res.ok || json.ok === false) {
    return { ok: false, error: typeof json.error === 'string' ? json.error : 'That code did not work.' };
  }
  return { ok: true };
}
