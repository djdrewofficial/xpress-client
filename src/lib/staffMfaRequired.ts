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

/** Mark that XOS rejected a staff mobile call for MFA. Does not sign out. */
export function notifyStaffMfaRequired(): void {
  setRequired(true);
}

/** Clear after a successful verify (or dismiss). Does not loop requests. */
export function clearStaffMfaRequired(): void {
  setRequired(false);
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
