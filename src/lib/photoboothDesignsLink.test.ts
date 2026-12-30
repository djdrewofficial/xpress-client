import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_PHOTOBOOTH_DESIGNS_LABEL,
  DEFAULT_PHOTOBOOTH_DESIGNS_URL,
  normalizePhotoboothDesignsLabel,
  normalizePhotoboothDesignsUrl,
  resolvePhotoboothDesignsLink,
} from './photoboothDesignsLink.ts';

describe('photobooth designs link defaults', () => {
  it('defaults to the Xpress photobooth-templates page', () => {
    assert.equal(DEFAULT_PHOTOBOOTH_DESIGNS_URL, 'https://xpressdjs.com/photobooth-templates/');
    assert.equal(DEFAULT_PHOTOBOOTH_DESIGNS_LABEL, 'Browse photo-strip designs');
  });

  it('hides the button when the URL is cleared', () => {
    assert.equal(normalizePhotoboothDesignsUrl(''), null);
    assert.equal(normalizePhotoboothDesignsUrl('   '), null);
    assert.equal(normalizePhotoboothDesignsUrl(null), null);
  });

  it('accepts http(s) URLs and rejects junk', () => {
    assert.equal(
      normalizePhotoboothDesignsUrl('https://xpressdjs.com/photobooth-templates/'),
      'https://xpressdjs.com/photobooth-templates/',
    );
    assert.equal(normalizePhotoboothDesignsUrl('ftp://example.com'), null);
    assert.equal(normalizePhotoboothDesignsUrl('not a url'), null);
  });

  it('falls back to the default label when blank', () => {
    assert.equal(normalizePhotoboothDesignsLabel(''), DEFAULT_PHOTOBOOTH_DESIGNS_LABEL);
    assert.equal(normalizePhotoboothDesignsLabel('  Pick a design  '), 'Pick a design');
  });

  it('resolvePhotoboothDesignsLink uses defaults without config', () => {
    assert.deepEqual(resolvePhotoboothDesignsLink(), {
      url: DEFAULT_PHOTOBOOTH_DESIGNS_URL,
      label: DEFAULT_PHOTOBOOTH_DESIGNS_LABEL,
    });
    assert.deepEqual(resolvePhotoboothDesignsLink({}), {
      url: DEFAULT_PHOTOBOOTH_DESIGNS_URL,
      label: DEFAULT_PHOTOBOOTH_DESIGNS_LABEL,
    });
  });

  it('resolvePhotoboothDesignsLink honors explicit staff values', () => {
    assert.deepEqual(
      resolvePhotoboothDesignsLink({
        photobooth_designs_url: 'https://example.com/designs',
        photobooth_designs_label: 'See designs',
      }),
      { url: 'https://example.com/designs', label: 'See designs' },
    );
    assert.equal(
      resolvePhotoboothDesignsLink({ photobooth_designs_url: '' }).url,
      null,
    );
  });
});
