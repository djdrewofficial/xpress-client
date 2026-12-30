/** Default photo-strip designs CTA (staff-editable in XOS once migration 00278 is applied). */
export const DEFAULT_PHOTOBOOTH_DESIGNS_URL = 'https://xpressdjs.com/photobooth-templates/';
export const DEFAULT_PHOTOBOOTH_DESIGNS_LABEL = 'Browse photo-strip designs';

export type PhotoboothDesignsLink = {
  /** Normalized http(s) URL, or null when staff cleared the link (hide button). */
  url: string | null;
  label: string;
};

/** Normalize staff-entered URL: blank → hide button; invalid → null. */
export function normalizePhotoboothDesignsUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizePhotoboothDesignsLabel(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  return trimmed || DEFAULT_PHOTOBOOTH_DESIGNS_LABEL;
}

/**
 * Resolve URL + label from an optional config bag (e.g. future mobile/company payload).
 * Missing / unrecognized fields fall back to the shipping defaults so the button
 * works without any new XOS endpoint.
 */
export function resolvePhotoboothDesignsLink(
  config?: { photobooth_designs_url?: string | null; photobooth_designs_label?: string | null } | null,
): PhotoboothDesignsLink {
  if (!config || typeof config !== 'object') {
    return { url: DEFAULT_PHOTOBOOTH_DESIGNS_URL, label: DEFAULT_PHOTOBOOTH_DESIGNS_LABEL };
  }
  const hasUrl = Object.prototype.hasOwnProperty.call(config, 'photobooth_designs_url');
  const hasLabel = Object.prototype.hasOwnProperty.call(config, 'photobooth_designs_label');
  if (!hasUrl && !hasLabel) {
    return { url: DEFAULT_PHOTOBOOTH_DESIGNS_URL, label: DEFAULT_PHOTOBOOTH_DESIGNS_LABEL };
  }
  // Explicit null/blank URL means "hide" (matches XOS settings behavior).
  const url = hasUrl
    ? normalizePhotoboothDesignsUrl(config.photobooth_designs_url)
    : DEFAULT_PHOTOBOOTH_DESIGNS_URL;
  const label = hasLabel
    ? normalizePhotoboothDesignsLabel(config.photobooth_designs_label)
    : DEFAULT_PHOTOBOOTH_DESIGNS_LABEL;
  return { url, label };
}
