/** XOS returns this on staff /api/mobile/* calls when the Bearer session
    has not finished two-factor (aal2 / staff_mfa_sessions / grandfather).
    Couples never see it. Status is normally 403; treat 401 the same by code. */
export const MFA_REQUIRED_CODE = 'mfa_required';

/** True when a JSON body is XOS's staff MFA gate response. */
export function isMfaRequiredPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const code = (payload as { code?: unknown }).code;
  return code === MFA_REQUIRED_CODE;
}

/** True when status + body mean staff must complete two-factor sign-in. */
export function isMfaRequiredResponse(status: number, payload: unknown): boolean {
  if (status !== 401 && status !== 403) return false;
  return isMfaRequiredPayload(payload);
}

type Listener = (required: boolean) => void;

let required = false;
const listeners = new Set<Listener>();

/** Last /api/mobile call blocked by MFA — retried once after a successful verify. */
type PendingRequest = { url: string; init: RequestInit };
let pending: PendingRequest | null = null;

/** Current gate state (for hosts that mount after the first 403). */
export function staffMfaIsRequired(): boolean {
  return required;
}

/** Subscribe to MFA-required changes. Returns an unsubscribe. */
export function subscribeStaffMfaRequired(listener: Listener): () => void {
  listeners.add(listener);
  listener(required);
  return () => {
    listeners.delete(listener);
  };
}

function setRequired(next: boolean) {
  if (required === next) return;
  required = next;
  listeners.forEach((listener) => listener(required));
}

/** Snapshot a failed request so we can retry it once after in-app verify. */
export function rememberMfaBlockedRequest(url: string, init: RequestInit = {}): void {
  // Drop AbortSignal — the original caller's timeout must not cancel the retry.
  const { signal: _signal, ...rest } = init;
  const headers = rest.headers ? new Headers(rest.headers) : undefined;
  pending = {
    url,
    init: {
      ...rest,
      headers,
      // Body is a string for our JSON callers; FormData/streams are not re-readable.
      body: typeof rest.body === 'string' ? rest.body : rest.body ?? undefined,
    },
  };
}

export function takeMfaBlockedRequest(): PendingRequest | null {
  const next = pending;
  pending = null;
  return next;
}

export function peekMfaBlockedRequest(): PendingRequest | null {
  return pending;
}

/** Only reads are replayed after verify. The original caller has already shown
    a blocked mutation as failed, so replaying it would land a change the screen
    doesn't know about (and a second tap would duplicate it). */
export function isReplayableRequest(init: RequestInit = {}): boolean {
  const method = (init.method ?? 'GET').toUpperCase();
  return method === 'GET' || method === 'HEAD';
}

/** Mark that XOS rejected a staff mobile call for MFA. Does not sign out. */
export function notifyStaffMfaRequired(): void {
  setRequired(true);
}

/** Clear after a successful verify (or dismiss). Does not loop requests. */
export function clearStaffMfaRequired(): void {
  setRequired(false);
}

/** Dismiss, sign-out, or account switch: drop the gate and the blocked call so
    nothing carries over to the next person signed in on this device. */
export function resetStaffMfaGate(): void {
  pending = null;
  setRequired(false);
}

export type StaffMfaRetryResult = 'ok' | 'still_required' | 'no_pending' | 'not_replayed';

const RETRY_TIMEOUT_MS = 12000;

/** After a successful verify: re-issue a blocked read once to confirm XOS now
    accepts this session, then clear the gate. Blocked mutations are not replayed
    ('not_replayed') — the person repeats the action. The gate stays up while the
    probe runs so the prompt doesn't close and reopen (which would auto-send a
    fresh email / SMS code). `fetcher` is authorizedFetch, which reads the
    current (now aal2 / refreshed) token on every call. */
export async function replayMfaBlockedRequest(
  fetcher: (url: string, init: RequestInit) => Promise<Response>,
  timeoutMs = RETRY_TIMEOUT_MS,
): Promise<StaffMfaRetryResult> {
  const blocked = takeMfaBlockedRequest();
  if (!blocked) {
    clearStaffMfaRequired();
    return 'no_pending';
  }
  if (!isReplayableRequest(blocked.init)) {
    clearStaffMfaRequired();
    return 'not_replayed';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetcher(blocked.url, { ...blocked.init, signal: controller.signal });
    if (await detectMfaRequiredResponse(res)) return 'still_required';
  } catch {
    // Network failure or timeout after a successful verify: don't trap the prompt.
  } finally {
    clearTimeout(timer);
  }
  clearStaffMfaRequired();
  return 'ok';
}

/** authorizedFetch hook: on mfa_required, remember the call and raise the gate
    (idempotent, so simultaneous 403s show one prompt; last blocked call wins).
    Returns true when the response was the MFA gate. No refresh, no sign-out. */
export async function noteMfaBlockedResponse(url: string, init: RequestInit, res: Response): Promise<boolean> {
  if (!(await detectMfaRequiredResponse(res))) return false;
  // Never replace the blocked staff call with the MFA email challenge itself.
  if (!url.includes('/api/mobile/mfa/')) rememberMfaBlockedRequest(url, init);
  notifyStaffMfaRequired();
  return true;
}

/** Peek a Response body for mfa_required without consuming the caller's body. */
export async function detectMfaRequiredResponse(res: Response): Promise<boolean> {
  if (res.status !== 401 && res.status !== 403) return false;
  try {
    const payload = await res.clone().json();
    return isMfaRequiredPayload(payload);
  } catch {
    return false;
  }
}
