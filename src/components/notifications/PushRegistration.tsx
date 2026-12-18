import { useEffect, useRef } from 'react';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Platform } from 'react-native';

import {
  fetchAppNotificationMessages,
  markAppNotification,
} from '@/lib/appNotifications';
import {
  eventIdFromHref,
  parseAppNotificationUrl,
  PLANNER_HREF,
  screenHref,
  targetFromMessage,
  targetFromPushData,
  type AppNotificationTarget,
} from '@/lib/appNotificationRouting';
import { useAuth } from '@/lib/auth';
import { useEvent } from '@/lib/events';
import { markPushTapHandled, pushTapAlreadyHandled } from '@/lib/pushTapDedupe';
import { syncPushRegistration } from '@/lib/pushRegistration';

type PendingTap =
  | { source: 'push'; data: Record<string, unknown>; responseId: string | null }
  | { source: 'url'; url: string };

function eventIdFromTarget(target: AppNotificationTarget): string | undefined {
  if (target.kind === 'message' || target.kind === 'screen' || target.kind === 'event' || target.kind === 'tab') {
    return target.eventId;
  }
  return undefined;
}

/**
 * After sign-in + an event is selected, request permission (once) and register
 * the Expo push token. Also handles notification taps → deep-link targets.
 * Mount only inside the signed-in `(app)` tree — never on the login screen.
 */
export function PushRegistration() {
  const { session, loading, profile } = useAuth();
  const { eventId, loading: eventLoading, focusEvent, openEventById } = useEvent();
  const router = useRouter();
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;
  const eventLoadingRef = useRef(eventLoading);
  eventLoadingRef.current = eventLoading;
  const authLoadingRef = useRef(loading);
  authLoadingRef.current = loading;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const focusEventRef = useRef(focusEvent);
  focusEventRef.current = focusEvent;
  const openEventByIdRef = useRef(openEventById);
  openEventByIdRef.current = openEventById;
  const pendingRef = useRef<PendingTap | null>(null);
  const handledUrls = useRef(new Set<string>());

  useEffect(() => {
    if (loading || eventLoading) return;
    const uid = session?.user.id ?? null;
    if (!uid) return;
    // Staff stay registered on launch even before opening an event; couples need an event.
    const isStaff = profile?.accountType === 'staff';
    if (!eventId && !isStaff) return;
    if (Platform.OS === 'web') return;

    let cancelled = false;
    const timer = setTimeout(() => {
      syncPushRegistration(uid).then(() => {});
    }, 2500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      void cancelled;
    };
  }, [session?.user.id, eventId, loading, eventLoading, profile?.accountType]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const uid = session?.user.id;
    if (!uid) return;
    let sub: { remove: () => void } | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Notifications = require('expo-notifications') as typeof import('expo-notifications');
      sub = Notifications.addPushTokenListener(() => {
        syncPushRegistration(uid).then(() => {});
      });
    } catch {
      /* native module unavailable — leave push listeners off */
    }
    return () => sub?.remove();
  }, [session?.user.id]);

  useEffect(() => {
    const navigate = (target: AppNotificationTarget, contextEventId?: string | null) => {
      if (target.kind === 'screen') {
        const eid = (contextEventId || target.eventId || eventIdRef.current || '').trim();
        router.push(screenHref(target.screenId, eid || null) as never);
      } else if (target.kind === 'event') {
        router.push(target.href as never);
      } else if (target.kind === 'tab') {
        router.push(target.href as never);
      }
    };

    const resolveMessageTarget = async (
      messageId: string,
      forEventId: string,
    ): Promise<AppNotificationTarget> => {
      const result = await fetchAppNotificationMessages(forEventId);
      if (!result.ok) return { kind: 'message', messageId, eventId: forEventId };
      const message = result.messages.find((m) => m.id === messageId);
      if (!message) return { kind: 'message', messageId, eventId: forEventId };
      return targetFromMessage(message);
    };

    const openResolved = async (target: AppNotificationTarget, contextEventId?: string | null) => {
      const eid = (contextEventId || eventIdFromTarget(target) || '').trim();

      if (eid) {
        if (profileRef.current?.accountType === 'staff') {
          // selectEvent before navigating so TabsLayout does not Redirect to /events.
          const ok = await openEventByIdRef.current(eid);
          if (!ok) return;
        } else {
          const ok = await openEventByIdRef.current(eid);
          if (!ok) focusEventRef.current(eid);
        }
      }

      if (target.kind === 'message') {
        const forEvent = eid || eventIdRef.current;
        if (!forEvent) {
          // Events still loading — caller should have queued; if not, wait for next load.
          return;
        }
        navigate(await resolveMessageTarget(target.messageId, forEvent), forEvent);
        return;
      }
      if (target.kind === 'event') {
        router.push((target.href || PLANNER_HREF) as never);
        return;
      }
      navigate(target, eid || null);
    };

    const openFromPushData = async (
      data: Record<string, unknown> | undefined,
      responseId: string | null,
    ) => {
      if (await pushTapAlreadyHandled(responseId)) return;
      if (responseId) await markPushTapHandled(responseId);
      await routePushData(data, responseId);
    };

    // A queued tap was already marked handled, so replays come straight here.
    const routePushData = async (data: Record<string, unknown> | undefined, responseId: string | null) => {
      if (eventLoadingRef.current || authLoadingRef.current || !profileRef.current) {
        pendingRef.current = { source: 'push', data: data ?? {}, responseId };
        return;
      }

      const target = targetFromPushData(data);
      const messageId =
        typeof data?.messageId === 'string'
          ? data.messageId
          : target.kind === 'message'
            ? target.messageId
            : null;
      const pushEventId =
        (typeof data?.eventId === 'string' && data.eventId.trim()) ||
        eventIdFromTarget(target) ||
        (typeof data?.href === 'string' ? eventIdFromHref(data.href) : null) ||
        null;

      if (messageId) await markAppNotification(messageId, 'opened').catch(() => {});

      if (target.kind === 'message' && messageId) {
        const forEvent = pushEventId || eventIdRef.current;
        if (!forEvent) {
          pendingRef.current = { source: 'push', data: data ?? {}, responseId };
          return;
        }
        await openResolved({ kind: 'message', messageId, eventId: forEvent }, forEvent);
        return;
      }
      await openResolved(target, pushEventId);
    };

    const openFromUrl = async (url: string) => {
      if (handledUrls.current.has(url)) return;
      const parsed = parseAppNotificationUrl(url);
      if (!parsed) return;
      handledUrls.current.add(url);

      if (eventLoadingRef.current || authLoadingRef.current || !profileRef.current) {
        pendingRef.current = { source: 'url', url };
        return;
      }

      if (parsed.kind === 'message') {
        await markAppNotification(parsed.messageId, 'opened').catch(() => {});
        const forEvent = parsed.eventId || eventIdRef.current;
        if (!forEvent) {
          pendingRef.current = { source: 'url', url };
          return;
        }
        await openResolved({ kind: 'message', messageId: parsed.messageId, eventId: forEvent }, forEvent);
        return;
      }
      await openResolved(
        parsed,
        parsed.kind === 'screen' || parsed.kind === 'event' || parsed.kind === 'tab'
          ? parsed.eventId
          : null,
      );
    };

    const flushPending = () => {
      const pending = pendingRef.current;
      if (!pending || eventLoadingRef.current || authLoadingRef.current || !profileRef.current) return;
      pendingRef.current = null;
      if (pending.source === 'push') {
        void routePushData(pending.data, pending.responseId);
      } else {
        handledUrls.current.delete(pending.url);
        void openFromUrl(pending.url);
      }
    };

    let responseSub: { remove: () => void } | null = null;
    if (Platform.OS !== 'web') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Notifications = require('expo-notifications') as typeof import('expo-notifications');
        responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
          const data = response.notification.request.content.data as Record<string, unknown> | undefined;
          const responseId = response.notification.request.identifier ?? null;
          void openFromPushData(data, responseId).finally(() => {
            Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
          });
        });
        Notifications.getLastNotificationResponseAsync()
          .then(async (response) => {
            if (!response) return;
            const data = response.notification.request.content.data as Record<string, unknown> | undefined;
            const responseId = response.notification.request.identifier ?? null;
            await openFromPushData(data, responseId);
            await Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
          })
          .catch(() => {});
      } catch {
        /* native module unavailable — deep-link listeners still work below */
      }
    }

    Linking.getInitialURL()
      .then((url) => {
        if (url) void openFromUrl(url);
      })
      .catch(() => {});
    const linkSub = Linking.addEventListener('url', (event) => {
      void openFromUrl(event.url);
    });

    // When auth + events finish loading, flush a tap that arrived too early.
    flushPending();

    return () => {
      responseSub?.remove();
      linkSub.remove();
    };
  }, [router, eventLoading, eventId, loading, profile?.accountType]);

  return null;
}
