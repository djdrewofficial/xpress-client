import { clearAuthEmailRequest, lastAuthEmailRequest } from '@/lib/authEmailRequests';
import { stashPendingLink, tokenFromJoinUrl } from '@/lib/eventLinks';
import {
  applyAuthLink,
  classifyAuthUrl,
  sessionUserId,
  type AuthExchange,
  type AuthAdoptResult,
  type LinkConfirmation,
} from '@/lib/recoveryLink';
import { supabase } from '@/lib/supabase';

export type AdoptResult = AuthAdoptResult | 'join';

export type AdoptOutcome = {
  status: AdoptResult;
  /** Present only when this call established the recovery session. */
  userId: string | null;
};

const supabaseAuth: AuthExchange = {
  exchangeCodeForSession: (code) => supabase.auth.exchangeCodeForSession(code),
  verifyOtp: (args) => supabase.auth.verifyOtp(args),
  getSession: () => supabase.auth.getSession(),
};

/**
 * Join links are stashed and redeemed after a session exists.
 * Recovery links exchange a code or token hash. A recovery outcome is the only
 * one that opens the new-password screen, and only for the user id it established.
 * access_token fragments are ignored. They are not a sign-in path.
 */
export async function adoptIncomingUrl(
  url: string,
  confirm: (info: LinkConfirmation) => Promise<boolean>,
  client: AuthExchange = supabaseAuth,
): Promise<AdoptOutcome> {
  const joinToken = tokenFromJoinUrl(url);
  if (joinToken) {
    await stashPendingLink(joinToken);
    return { status: 'join', userId: null };
  }
  const link = classifyAuthUrl(url);
  const status = await applyAuthLink(link, client, { confirm, requestedAt: await lastAuthEmailRequest() });
  // One request opens one link without a prompt.
  if ((status === 'session' || status === 'recovery') && link.kind === 'credentials' && link.mode === 'otp') {
    await clearAuthEmailRequest();
  }
  if (status !== 'recovery') return { status, userId: null };
  const current = await client.getSession();
  const userId = sessionUserId(current.data.session);
  if (!userId) return { status: 'ignored', userId: null };
  return { status: 'recovery', userId };
}
