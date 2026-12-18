import assert from 'node:assert/strict';
import test from 'node:test';

import {
  allowWebViewNavigation,
  buildScreenDocument,
  EMBED_BASE_URL,
  eventIdFromHref,
  hrefForTab,
  parseAppNotificationUrl,
  PLANNER_HREF,
  resolveNotificationTap,
  screenHref,
  targetFromMessage,
  targetFromPopup,
  targetFromPushData,
  webViewOrigins,
} from './appNotificationRouting.ts';

test('hrefForTab maps shipped tabs and falls back My Event for unpaid surfaces', () => {
  assert.equal(hrefForTab('home'), '/');
  assert.equal(hrefForTab('planning'), '/');
  assert.equal(hrefForTab('timeline'), '/timeline');
  assert.equal(hrefForTab('music'), '/music');
  assert.equal(hrefForTab('payments'), '/you');
  assert.equal(hrefForTab('documents'), '/you');
  assert.equal(hrefForTab('guests'), '/you');
  assert.equal(hrefForTab('settings'), '/you');
  assert.equal(hrefForTab('unknown'), '/');
});

test('parseAppNotificationUrl reads message, screen, and tab deep links', () => {
  assert.deepEqual(parseAppNotificationUrl('xpressclient://message/abc-123'), {
    kind: 'message',
    messageId: 'abc-123',
  });
  assert.deepEqual(parseAppNotificationUrl('xpressclient://screen/scr-9'), {
    kind: 'screen',
    screenId: 'scr-9',
    href: '/notification-screen/scr-9',
  });
  assert.deepEqual(parseAppNotificationUrl('xpressclient://tab/music'), {
    kind: 'tab',
    tab: 'music',
    href: '/music',
  });
  assert.equal(parseAppNotificationUrl('https://example.com/nope'), null);
  assert.equal(parseAppNotificationUrl(''), null);
});

test('parseAppNotificationUrl reads /events/<eventId> admin hrefs', () => {
  const eid = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  assert.deepEqual(parseAppNotificationUrl(`/events/${eid}`), {
    kind: 'event',
    eventId: eid,
    href: PLANNER_HREF,
  });
  assert.deepEqual(parseAppNotificationUrl(`xpressclient://events/${eid}`), {
    kind: 'event',
    eventId: eid,
    href: PLANNER_HREF,
  });
  assert.equal(eventIdFromHref(`/events/${eid}`), eid);
  assert.equal(eventIdFromHref('/events/'), null);
  assert.equal(eventIdFromHref('/timeline'), null);
});

test('parseAppNotificationUrl keeps a single eventId query and encodes the id', () => {
  assert.deepEqual(parseAppNotificationUrl('xpressclient://screen/scr-9?eventId=evt-1'), {
    kind: 'screen',
    screenId: 'scr-9',
    eventId: 'evt-1',
    href: '/notification-screen/scr-9?eventId=evt-1',
  });
  assert.deepEqual(parseAppNotificationUrl('xpressclient://message/m1?eventId=evt-2'), {
    kind: 'message',
    messageId: 'm1',
    eventId: 'evt-2',
  });
  assert.equal(screenHref('scr-9', 'evt-1'), '/notification-screen/scr-9?eventId=evt-1');
  assert.equal(screenHref('scr-9', null), '/notification-screen/scr-9');
  assert.equal(screenHref('a/b', 'x y'), '/notification-screen/a%2Fb?eventId=x%20y');
  // Query must not stick to the id when sliced as a path.
  const messy = parseAppNotificationUrl('xpressclient://screen/scr-9?eventId=evt-1&extra=1');
  assert.equal(messy?.kind, 'screen');
  if (messy?.kind === 'screen') {
    assert.equal(messy.screenId, 'scr-9');
    assert.equal(messy.eventId, 'evt-1');
    assert.equal(messy.href.includes('?eventId='), true);
    assert.equal(messy.href.includes('?eventId=evt-1?eventId='), false);
  }
});

test('resolveNotificationTap prefers deep_link tab/screen over message id', () => {
  assert.deepEqual(
    resolveNotificationTap({
      deepLink: 'xpressclient://tab/timeline',
      messageId: 'm1',
      tapAction: 'none',
    }),
    { kind: 'tab', tab: 'timeline', href: '/timeline' },
  );
  assert.deepEqual(
    resolveNotificationTap({
      tapAction: 'screen',
      screenId: 's1',
      deepLink: 'xpressclient://message/m1',
    }),
    { kind: 'screen', screenId: 's1', href: '/notification-screen/s1' },
  );
});

test('targetFromMessage and targetFromPopup follow contract fields', () => {
  assert.deepEqual(
    targetFromMessage({
      id: 'm1',
      title: 't',
      body: 'b',
      deep_link: 'xpressclient://tab/home',
      tap_action: 'tab',
      tap_tab: 'home',
      screen_id: null,
      show_as_popup: true,
      status: 'sent',
      queued_at: '',
      sent_at: null,
    }),
    { kind: 'tab', tab: 'home', href: '/' },
  );
  assert.deepEqual(
    targetFromPopup({
      id: 'm2',
      title: 'Book',
      body: '',
      deep_link: 'xpressclient://screen/s2',
      screen_id: 's2',
    }),
    { kind: 'screen', screenId: 's2', href: '/notification-screen/s2' },
  );
});

test('targetFromPushData reads Expo data payload including eventId', () => {
  assert.deepEqual(
    targetFromPushData({ deepLink: 'xpressclient://tab/music', messageId: 'm9' }),
    { kind: 'tab', tab: 'music', href: '/music' },
  );
  assert.deepEqual(targetFromPushData({ messageId: 'only-id' }), {
    kind: 'message',
    messageId: 'only-id',
  });
  assert.deepEqual(targetFromPushData({ messageId: 'm1', eventId: 'evt-9' }), {
    kind: 'message',
    messageId: 'm1',
    eventId: 'evt-9',
  });
  assert.deepEqual(
    targetFromPushData({
      deepLink: 'xpressclient://screen/scr-1',
      screenId: 'scr-1',
      eventId: 'evt-3',
      messageId: 'm2',
    }),
    {
      kind: 'screen',
      screenId: 'scr-1',
      eventId: 'evt-3',
      href: '/notification-screen/scr-1?eventId=evt-3',
    },
  );
  assert.deepEqual(targetFromPushData(null), { kind: 'none' });
});

test('targetFromPushData opens the event planner for admin href / eventId payloads', () => {
  const eid = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  assert.deepEqual(targetFromPushData({ href: `/events/${eid}` }), {
    kind: 'event',
    eventId: eid,
    href: PLANNER_HREF,
  });
  assert.deepEqual(
    targetFromPushData({
      href: `/events/${eid}`,
      eventId: eid,
      deepLink: 'xpressclient://tab/home',
    }),
    {
      kind: 'event',
      eventId: eid,
      href: PLANNER_HREF,
    },
  );
  assert.deepEqual(
    targetFromPushData({
      eventId: eid,
      deepLink: 'xpressclient://tab/home',
    }),
    {
      kind: 'event',
      eventId: eid,
      href: PLANNER_HREF,
    },
  );
  assert.deepEqual(targetFromPushData({ eventId: eid }), {
    kind: 'event',
    eventId: eid,
    href: PLANNER_HREF,
  });
  // Couple message/screen payloads still win over a bare href.
  assert.deepEqual(
    targetFromPushData({
      href: `/events/${eid}`,
      messageId: 'm-couple',
      eventId: eid,
    }),
    {
      kind: 'message',
      messageId: 'm-couple',
      eventId: eid,
    },
  );
});

test('allowWebViewNavigation sandboxes origins and opens other https externally', () => {
  const allowed = ['https://calendar.example.com'];
  assert.equal(allowWebViewNavigation('about:blank', allowed), 'allow');
  assert.equal(allowWebViewNavigation('https://calendar.example.com/book', allowed), 'allow');
  assert.equal(allowWebViewNavigation('https://other.example.com/x', allowed), 'external');
  assert.equal(allowWebViewNavigation('javascript:alert(1)', allowed), 'block');
  assert.equal(allowWebViewNavigation('file:///etc/passwd', allowed), 'block');
  assert.equal(allowWebViewNavigation('data:text/html,hi', allowed), 'block');
  assert.equal(allowWebViewNavigation('blob:https://x/1', allowed), 'block');
});

test('buildScreenDocument wraps body and a scrollable iframe embed', () => {
  const html = buildScreenDocument({
    bodyHtml: '<p>Hello</p>',
    embedHtml: '<iframe src="https://calendar.example.com/x"></iframe>',
    background: '#fff',
    ink: '#000',
    ink2: '#666',
  });
  assert.match(html, /<p>Hello<\/p>/);
  assert.match(html, /iframe src="https:\/\/calendar\.example\.com\/x"/);
  assert.match(html, /min-height: 520px/);
  assert.match(html, /-webkit-overflow-scrolling: touch/);
});

test('the WebView base document load stays in the WebView with the origins XOS sends', () => {
  // XOS lists its own origin plus the embed's; it does not know the app's base URL.
  const fromXos = ['https://xos.xpressdjs.com', 'https://api.leadconnectorhq.com'];
  const origins = webViewOrigins(fromXos);
  assert.equal(allowWebViewNavigation(EMBED_BASE_URL, origins), 'allow');
  assert.equal(allowWebViewNavigation(`${EMBED_BASE_URL}/`, origins), 'allow');
  assert.equal(allowWebViewNavigation('https://api.leadconnectorhq.com/widget/booking/x', origins), 'allow');
  assert.equal(allowWebViewNavigation('https://evil.example/', origins), 'external');
  assert.deepEqual(webViewOrigins(['', 'https://a.example']), [new URL(EMBED_BASE_URL).origin, 'https://a.example']);
});
