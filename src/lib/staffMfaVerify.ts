import { apiBase, authorizedFetch } from '@/lib/api';
import type { TranslationKey } from '@/lib/i18n';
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

/** `error` is app copy; `detail` is the English server / GoTrue message, shown
    only when the app is in English. */
export type StaffMfaVerifyResult = { ok: true } | { ok: false; error: TranslationKey; detail?: string };

function failure(error: TranslationKey, detail?: unknown): { ok: false; error: TranslationKey; detail?: string } {
  return typeof detail === 'string' && detail ? { ok: false, error, detail } : { ok: false, error };
}

/** Probe which factors can verify the *app* session (not the browser). */
export async function loadStaffMfaCapability(): Promise<StaffMfaCapability> {
  const [{ data: factors }, { data: userData }, { data: sessionData }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    // Fresh from GoTrue: email codes enrolled on the web after this session's
    // JWT was issued aren't in the cached session user's app_metadata.
    supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    supabase.auth.getSession(),
  ]);
  const totp = factors?.totp?.find((f) => f.status === 'verified') ?? null;
  const phone = factors?.phone?.find((f) => f.status === 'verified') ?? null;
  const user = userData?.user ?? sessionData.session?.user;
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
  if (!isSixDigitCode(code)) return failure('staffMfa.enterSixDigits');
  const id = factorId ?? (await loadStaffMfaCapability()).totpFactorId;
  if (!id) return failure('staffMfa.noAuthenticator');
  const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({ factorId: id });
  if (challengeErr || !challenge) return failure('staffMfa.challengeFailed', challengeErr?.message);
  const { error: verifyErr } = await supabase.auth.mfa.verify({
    factorId: id,
    challengeId: challenge.id,
    code: code.trim(),
  });
  if (verifyErr) return failure('staffMfa.codeRejected', verifyErr.message);
  await supabase.auth.refreshSession();
  return { ok: true };
}

/** Start an SMS challenge for an enrolled phone factor. Returns challenge id. */
export async function beginStaffPhoneChallenge(factorId: string): Promise<StaffMfaVerifyResult & { challengeId?: string }> {
  const { data, error } = await supabase.auth.mfa.challenge({ factorId, channel: 'sms' });
  if (error || !data) return failure('staffMfa.sendFailed', error?.message);
  return { ok: true, challengeId: data.id };
}

/** Raise the app session to aal2 with the SMS code from beginStaffPhoneChallenge. */
export async function verifyStaffPhone(
  code: string,
  factorId: string,
  challengeId: string,
): Promise<StaffMfaVerifyResult> {
  if (!isSixDigitCode(code)) return failure('staffMfa.enterSixDigits');
  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId,
    code: code.trim(),
  });
  if (error) return failure('staffMfa.codeRejected', error.message);
  await supabase.auth.refreshSession();
  return { ok: true };
}

/**
 * POST /api/mobile/mfa/email — XOS records staff_mfa_sessions for this Bearer
 * session_id on verify. Does not go through requireMobileStaffModule.
 */
export async function sendStaffEmailMfaCode(): Promise<StaffMfaVerifyResult> {
  const base = apiBase();
  if (!base) return failure('staffMfa.sendFailed');
  try {
    const res = await authorizedFetch(`${base}/api/mobile/mfa/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send' }),
    });
    const json = asRecord(await res.json().catch(() => ({})));
    if (!res.ok || json.ok === false) return failure('staffMfa.sendFailed', json.error);
    return { ok: true };
  } catch {
    return failure('staffMfa.sendFailed');
  }
}

export async function verifyStaffEmailMfaCode(code: string): Promise<StaffMfaVerifyResult> {
  if (!isSixDigitCode(code)) return failure('staffMfa.enterSixDigits');
  const base = apiBase();
  if (!base) return failure('staffMfa.codeRejected');
  try {
    const res = await authorizedFetch(`${base}/api/mobile/mfa/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', code: code.trim() }),
    });
    const json = asRecord(await res.json().catch(() => ({})));
    if (!res.ok || json.ok === false) return failure('staffMfa.codeRejected', json.error);
    return { ok: true };
  } catch {
    return failure('staffMfa.codeRejected');
  }
}
