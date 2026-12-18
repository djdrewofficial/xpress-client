import {
  APP_NOTIF_TABS,
  type AppNotifTab,
  type AppNotifTapAction,
  type AppNotificationMessage,
  type AppNotificationPopup,
} from '@/lib/appNotificationsParse';

export type AppNotificationTarget =
  | { kind: 'tab'; tab: AppNotifTab; href: string; eventId?: string }
  | { kind: 'screen'; screenId: string; href: string; eventId?: string }
  | { kind: 'message'; messageId: string; eventId?: string }
  /** Open a specific event's planner (admin pushes with `/events/<id>` or `eventId`). */
  | { kind: 'event'; eventId: string; href: string }
  | { kind: 'none' };

const SCHEME = 'xpressclient';

/** Staff (and couples) land on the plan tab for a concrete event. */
export const PLANNER_HREF = '/(tabs)/(plan)';

/** XOS admin push `data.href` shape: `/events/<eventId>`. */
const EVENT_HREF_RE = /^\/events\/([^/?#]+)$/;

/** Parse `/events/<eventId>` from a push `href` (or null when it does not match). */
export function eventIdFromHref(href: string | null | undefined): string | null {
  const raw = (href ?? '').trim();
  if (!raw) return null;
  const match = raw.match(EVENT_HREF_RE);
  const id = match?.[1]?.trim();
  if (!id) return null;
  try {
    return decodeURIComponent(id) || null;
  } catch {
    return id;
  }
}

export function eventTarget(eventId: string): Extract<AppNotificationTarget, { kind: 'event' }> {
  return { kind: 'event', eventId, href: PLANNER_HREF };
}

/** One `?eventId=` only, and only when a context id is present. */
export function screenHref(screenId: string, eventId?: string | null): string {
  const id = encodeURIComponent(screenId);
  const base = `/notification-screen/${id}`;
  const ctx = (eventId ?? '').trim();
  return ctx ? `${base}?eventId=${encodeURIComponent(ctx)}` : base;
}

/** Map a contract tab name to an in-app href. Unbuilt tabs land on My Event. */
export function hrefForTab(tab: string): string {
  switch (tab) {
    case 'home':
    case 'planning':
      return '/';
    case 'timeline':
      return '/timeline';
    case 'music':
      return '/music';
    case 'payments':
    case 'documents':
    case 'guests':
    case 'settings':
      return '/you';
    default:
      return '/';
  }
}

export function isAppNotifTab(value: string): value is AppNotifTab {
  return (APP_NOTIF_TABS as readonly string[]).includes(value);
}

/**
 * Parse `xpressclient://message|screen|tab/...` (and https host paths if ever used).
 * Query string is separated from the id; optional `eventId` is kept on message/screen.
 * Returns null when the URL is not a notification deep link.
 */
export function parseAppNotificationUrl(url: string): AppNotificationTarget | null {
  const raw = (url ?? '').trim();
  if (!raw) return null;

  let path = '';
  let eventId: string | undefined;
  try {
    if (raw.startsWith(`${SCHEME}://`)) {
      // Custom scheme: host is the kind (`screen`), pathname is `/id`.
      const u = new URL(raw);
      path = [u.hostname, ...u.pathname.split('/')].filter(Boolean).join('/');
      const ctx = u.searchParams.get('eventId')?.trim();
      if (ctx) eventId = ctx;
    } else if (/^https?:\/\//i.test(raw)) {
      const u = new URL(raw);
      if (!u.hostname.includes('xpressdjs.com') && u.hostname !== 'xpressclient') return null;
      path = u.pathname.replace(/^\//, '');
      const ctx = u.searchParams.get('eventId')?.trim();
      if (ctx) eventId = ctx;
    } else if (raw.startsWith('/')) {
      const u = new URL(raw, 'https://xpressclient');
      path = u.pathname.replace(/^\//, '');
      const ctx = u.searchParams.get('eventId')?.trim();
      if (ctx) eventId = ctx;
    } else {
      return null;
    }
  } catch {
    return null;
  }

  const parts = path.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const [kind, rawId] = parts;
  // Strip a leftover query if the URL parser was skipped somehow.
  const id = decodeURIComponent((rawId ?? '').split('?')[0] ?? '');
  if (!id) return null;

  if (kind === 'message') {
    return eventId ? { kind: 'message', messageId: id, eventId } : { kind: 'message', messageId: id };
  }
  if (kind === 'screen') {
    return { kind: 'screen', screenId: id, href: screenHref(id, eventId), ...(eventId ? { eventId } : {}) };
  }
  if (kind === 'tab') {
    const tab = isAppNotifTab(id) ? id : 'home';
    return { kind: 'tab', tab, href: hrefForTab(tab), ...(eventId ? { eventId } : {}) };
  }
  // Admin / XOS paths: `/events/<eventId>` (and `xpressclient://events/<id>` if ever used).
  if (kind === 'events') {
    return eventTarget(id);
  }
  return null;
}

/** Resolve where a push/popup tap should go from the message fields + deep link. */
export function resolveNotificationTap(input: {
  deepLink?: string | null;
  tapAction?: AppNotifTapAction | string | null;
  tapTab?: string | null;
  screenId?: string | null;
  messageId?: string | null;
}): AppNotificationTarget {
  const fromLink = input.deepLink ? parseAppNotificationUrl(input.deepLink) : null;
  if (fromLink && fromLink.kind !== 'message') return fromLink;

  if (input.tapAction === 'screen' && input.screenId) {
    return {
      kind: 'screen',
      screenId: input.screenId,
      href: screenHref(input.screenId),
    };
  }
  if (input.tapAction === 'tab' && input.tapTab) {
    const tab = isAppNotifTab(input.tapTab) ? input.tapTab : 'home';
    return { kind: 'tab', tab, href: hrefForTab(tab) };
  }
  if (fromLink?.kind === 'message') return fromLink;
  if (input.messageId) return { kind: 'message', messageId: input.messageId };
  return { kind: 'none' };
}

export function targetFromMessage(message: AppNotificationMessage): AppNotificationTarget {
  return resolveNotificationTap({
    deepLink: message.deep_link,
    tapAction: message.tap_action,
    tapTab: message.tap_tab,
    screenId: message.screen_id,
    messageId: message.id,
  });
}

export function targetFromPopup(popup: AppNotificationPopup): AppNotificationTarget {
  return resolveNotificationTap({
    deepLink: popup.deep_link,
    screenId: popup.screen_id,
    messageId: popup.id,
    tapAction: popup.screen_id ? 'screen' : null,
  });
}

/** Expo push `data` payload helpers. Carries `eventId` when XOS included it. */
export function targetFromPushData(data: Record<string, unknown> | null | undefined): AppNotificationTarget {
  if (!data) return { kind: 'none' };
  const deepLink = typeof data.deepLink === 'string' ? data.deepLink : null;
  const messageId = typeof data.messageId === 'string' ? data.messageId : null;
  const eventId = typeof data.eventId === 'string' && data.eventId.trim() ? data.eventId.trim() : undefined;
  const screenId = typeof data.screenId === 'string' && data.screenId.trim() ? data.screenId.trim() : undefined;
  const hrefEventId = eventIdFromHref(typeof data.href === 'string' ? data.href : null) ?? undefined;
  const target = resolveNotificationTap({
    deepLink,
    messageId,
    screenId,
    tapAction: screenId ? 'screen' : null,
  });

  // Message / screen taps stay more specific; attach the best event id when present.
  if (target.kind === 'message') {
    const eid = eventId ?? hrefEventId;
    return eid ? { ...target, eventId: eid } : target;
  }
  if (target.kind === 'screen') {
    const eid = eventId ?? target.eventId ?? hrefEventId;
    return {
      ...target,
      ...(eid ? { eventId: eid } : {}),
      href: screenHref(target.screenId, eid),
    };
  }
  if (target.kind === 'tab') {
    const eid = eventId ?? hrefEventId;
    // Admin `client_joined_app` (and similar): tab/home + eventId → that event's planner.
    if (eid && (target.tab === 'home' || target.tab === 'planning')) {
      return eventTarget(eid);
    }
    return eid ? { ...target, eventId: eid } : target;
  }

  // No message/screen/tab deep link — resolve from `href: /events/<id>` or bare `eventId`.
  const eid = eventId ?? hrefEventId;
  if (eid) return eventTarget(eid);
  return target;
}

/** Build the sandboxed HTML document for staff-authored body + embed. */
export function buildScreenDocument(opts: {
  bodyHtml: string;
  embedHtml: string | null;
  background: string;
  ink: string;
  ink2: string;
}): string {
  const body = opts.bodyHtml || '';
  const embed = opts.embedHtml
    ? `<div class="embed">${opts.embedHtml}</div>`
    : '';
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<style>
  html, body { margin: 0; padding: 0; background: ${opts.background}; color: ${opts.ink};
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  .wrap { padding: 14px; box-sizing: border-box; }
  .body { font-size: 16px; line-height: 1.45; color: ${opts.ink}; margin: 0 0 12px; }
  .body p { margin: 0 0 10px; }
  .body a { color: #4b328e; }
  .embed { width: 100%; overflow: auto; -webkit-overflow-scrolling: touch; }
  .embed iframe { width: 100% !important; min-height: 520px; border: 0; display: block; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="body">${body}</div>
    ${embed}
  </div>
</body>
</html>`;
}

/** Neutral WebView base so relative embed URLs do not inherit the XOS origin. */
export const EMBED_BASE_URL = 'https://embed.xpressdjs.com';

/**
 * Origins that stay inside the screen WebView. The document is loaded with
 * `baseUrl`, and that initial load goes through the navigation filter too; XOS
 * only lists its own origin, so the base must be added here or the screen opens
 * in Safari instead of rendering.
 */
export function webViewOrigins(allowedOrigins: string[], baseUrl = EMBED_BASE_URL): string[] {
  return [new URL(baseUrl).origin, ...allowedOrigins.filter(Boolean)];
}

/** Whether a navigation URL is allowed inside the sandboxed WebView.
    Top-frame data:/blob:/javascript:/file: are blocked; only allow-listed
    https origins stay in the WebView; other http(s) open externally. */
export function allowWebViewNavigation(
  url: string,
  allowedOrigins: string[],
): 'allow' | 'external' | 'block' {
  const trimmed = (url ?? '').trim();
  if (!trimmed || trimmed === 'about:blank') return 'allow';
  if (/^(data:|blob:|file:|javascript:)/i.test(trimmed)) return 'block';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'block';
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'https:' && protocol !== 'http:') return 'block';
  if (allowedOrigins.some((o) => o === parsed.origin)) return 'allow';
  return 'external';
}
