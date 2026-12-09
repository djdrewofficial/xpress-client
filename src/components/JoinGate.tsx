import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { useAuth } from '@/lib/auth';
import { clearPendingLink, onPendingLink, peekPendingLink, redeemEventLink } from '@/lib/eventLinks';
import { useEvent } from '@/lib/events';
import { joinFailureKey } from '@/lib/joinFailure';
import type { TranslationKey } from '@/lib/i18n';
import { rememberMembership } from '@/lib/membership';

const LinkErrorContext = createContext<TranslationKey | null>(null);

export function useJoinLinkError() {
  return useContext(LinkErrorContext);
}

/**
 * Redeems a stashed host or guest link as soon as a session exists, including
 * one that was opened before sign-in. The join screen itself is shown by
 * OnboardingGate after Welcome, when the account still has no event.
 */
export function JoinGate({ children }: PropsWithChildren) {
  const { session, reloadProfile } = useAuth();
  const { focusEvent, reload } = useEvent();
  const [linkError, setLinkError] = useState<TranslationKey | null>(null);
  const chain = useRef(Promise.resolve());
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const consume = useCallback(() => {
    chain.current = chain.current
      .then(async () => {
        const current = sessionRef.current;
        const token = await peekPendingLink();
        if (!token || !current?.user.id) return;
        const result = await redeemEventLink(token);
        if (result.ok) {
          await rememberMembership(current.user.id, result.data.eventId, result.data.role);
          focusEvent(result.data.eventId);
          await clearPendingLink();
          setLinkError(null);
          await reloadProfile();
          await reload();
        } else {
          // Bad, gone, or expired tokens should not keep retrying themselves.
          if (result.status === 400 || result.status === 404 || result.status === 410) {
            await clearPendingLink();
          }
          setLinkError(joinFailureKey(result.status, 'link'));
        }
      })
      .catch(() => {
        // A rejected redeem must not stall every later join attempt.
      });
  }, [focusEvent, reload, reloadProfile]);

  useEffect(() => {
    consume();
    const unsubscribe = onPendingLink(() => {
      peekPendingLink().then((token) => {
        if (token) consume();
      });
    });
    return () => {
      unsubscribe();
    };
  }, [consume]);

  return <LinkErrorContext.Provider value={linkError}>{children}</LinkErrorContext.Provider>;
}
