import type { AuthError } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import { noteAuthEmailRequested } from '@/lib/authEmailRequests';
import { emailLooksValid } from '@/lib/phone';
import { passwordIssue, passwordServerIssue, type PasswordIssue } from '@/lib/passwords';
import {
  authFailureFrom,
  isNetworkFailure,
  isRequestRateLimit,
  isSilentResetSendFailure,
  mapRecoveryCodeError,
  normalizeRecoveryCode,
  recoveryCodeReady,
  type AuthFailure,
} from '@/lib/recoveryCode';
import { isRecoverySessionFailure, recoveryRedirectUrl } from '@/lib/recoveryLink';
import { supabase } from '@/lib/supabase';

export function confirmRedirectUrl(): string {
  return Linking.createURL('auth/confirm');
}

export function resetRedirectUrl(): string {
  return recoveryRedirectUrl();
}

export type EmailAuthError =
  | 'invalidEmail'
  | 'passwordRequired'
  | 'badCredentials'
  | 'unconfirmed'
  | 'exists'
  | 'weak'
  | 'rate'
  | 'expired'
  | 'wrongCode'
  | 'codeRejected'
  | 'network'
  | 'generic'
  | PasswordIssue;

export function mapAuthError(error: AuthError | AuthFailure): EmailAuthError {
  const failure = authFailureFrom(error);
  if (isNetworkFailure(failure)) return 'network';
  if (isRequestRateLimit(failure)) return 'rate';
  const blob = `${failure.code ?? ''} ${failure.message ?? ''}`.toLowerCase();
  if (/rate|over_request|too many/.test(blob)) return 'rate';
  if (/not confirmed|email_not_confirmed/.test(blob)) return 'unconfirmed';
  if (/already registered|already been registered|user_already_exists|already exists/.test(blob)) return 'exists';
  if (/invalid login|invalid_credentials|invalid email or password/.test(blob)) return 'badCredentials';
  const passwordServer = passwordServerIssue(blob);
  if (passwordServer) return passwordServer;
  if (isRecoverySessionFailure(failure.code, failure.message)) return 'expired';
  return 'generic';
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ ok: true; needsConfirmation: boolean } | { ok: false; error: EmailAuthError }> {
  const clean = email.trim().toLowerCase();
  if (!emailLooksValid(clean)) return { ok: false, error: 'invalidEmail' };
  const issue = passwordIssue(password, clean);
  if (issue) return { ok: false, error: issue };
  await noteAuthEmailRequested();
  const { data, error } = await supabase.auth.signUp({
    email: clean,
    password,
    options: { emailRedirectTo: confirmRedirectUrl() },
  });
  if (error) return { ok: false, error: mapAuthError(error) };
  // Confirmations on: an existing email comes back as a user with no identities.
  const identities = data.user?.identities;
  if (data.user && Array.isArray(identities) && identities.length === 0) {
    return { ok: false, error: 'exists' };
  }
  return { ok: true, needsConfirmation: !data.session };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: EmailAuthError }> {
  const clean = email.trim().toLowerCase();
  if (!emailLooksValid(clean)) return { ok: false, error: 'invalidEmail' };
  if (!password) return { ok: false, error: 'passwordRequired' };
  const { error } = await supabase.auth.signInWithPassword({ email: clean, password });
  if (error) return { ok: false, error: mapAuthError(error) };
  return { ok: true };
}

export async function sendPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: EmailAuthError }> {
  const clean = email.trim().toLowerCase();
  if (!emailLooksValid(clean)) return { ok: false, error: 'invalidEmail' };
  try {
    await noteAuthEmailRequested();
    // Exact allow-listed value: xpressclient://auth/reset. The shared recovery
    // template uses this redirect to show {{ .Token }} for the app.
    const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: resetRedirectUrl() });
    if (!error || isSilentResetSendFailure(error)) return { ok: true };
    return { ok: false, error: mapAuthError(error) };
  } catch (error) {
    return { ok: false, error: mapAuthError(authFailureFrom(error)) };
  }
}

export async function verifyRecoveryCode(
  email: string,
  token: string,
): Promise<{ ok: true; userId: string } | { ok: false; error: EmailAuthError }> {
  const clean = email.trim().toLowerCase();
  const code = normalizeRecoveryCode(token);
  if (!emailLooksValid(clean)) return { ok: false, error: 'invalidEmail' };
  if (!recoveryCodeReady(code)) return { ok: false, error: 'wrongCode' };
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email: clean, token: code, type: 'recovery' });
    if (error) return { ok: false, error: mapRecoveryCodeError(error) };
    const userId = data.session?.user?.id || data.user?.id;
    if (!userId) return { ok: false, error: 'generic' };
    return { ok: true, userId };
  } catch (error) {
    const failure = authFailureFrom(error);
    return { ok: false, error: isNetworkFailure(failure) ? 'network' : mapAuthError(failure) };
  }
}

export async function resendConfirmation(email: string): Promise<{ ok: true } | { ok: false; error: EmailAuthError }> {
  const clean = email.trim().toLowerCase();
  if (!emailLooksValid(clean)) return { ok: false, error: 'invalidEmail' };
  await noteAuthEmailRequested();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: clean,
    options: { emailRedirectTo: confirmRedirectUrl() },
  });
  if (error) return { ok: false, error: mapAuthError(error) };
  return { ok: true };
}

export async function saveNewPassword(
  password: string,
  email: string,
): Promise<{ ok: true } | { ok: false; error: EmailAuthError }> {
  const issue = passwordIssue(password, email);
  if (issue) return { ok: false, error: issue };
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: mapAuthError(authFailureFrom(error)) };
  }
}
