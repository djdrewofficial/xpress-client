import { useCallback, useState } from 'react';

import { clearStoredAccount, deleteAccount } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { appleAuthorizationCode, sessionUsesApple } from '@/lib/socialAuth';

export type DeletePhase = 'confirm' | 'working' | 'done' | 'error';

/** Shared state for DeleteAccountSheet, so every signed-in screen that offers
    deletion (My Event, Join your event) runs the same flow. */
export function useDeleteAccount() {
  const { session, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<DeletePhase>('confirm');

  const start = useCallback(() => {
    setPhase('confirm');
    setOpen(true);
  }, []);

  const confirm = useCallback(async () => {
    setPhase('working');
    // Apple only returns a fresh authorization code from another Sign in with Apple
    // prompt. Cancel still deletes the Xpress account. Revocation itself is server-side.
    const code = sessionUsesApple(session) ? await appleAuthorizationCode() : null;
    const ok = await deleteAccount({ appleAuthorizationCode: code });
    if (!ok) {
      setPhase('error');
      return;
    }
    await clearStoredAccount(session?.user.id ?? null);
    setOpen(false);
    await signOut();
  }, [session, signOut]);

  return {
    start,
    deleting: phase === 'working',
    sheet: {
      visible: open,
      phase,
      onClose: () => {
        if (phase === 'working') return;
        setOpen(false);
      },
      onConfirm: () => void confirm(),
      onDone: () => {
        setOpen(false);
        void signOut();
      },
    },
  };
}
