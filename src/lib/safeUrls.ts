/** Schemes safe to hand to Linking.openURL from staff or company content. */
const EXTERNAL_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:', 'sms:']);

/**
 * Returns a URL string only when the scheme is allow-listed. Blocks javascript:,
 * file:, data:, intent:, and anything else unexpected.
 */
export function safeExternalUrl(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!EXTERNAL_SCHEMES.has(url.protocol.toLowerCase())) return null;
    return url.href;
  } catch {
    // Relative paths and bare emails/phones are not accepted here.
    return null;
  }
}

/**
 * Media (preview audio, artwork) must be https. Plain http is upgraded; anything
 * else is rejected so a malicious preview_url cannot open a non-https scheme.
 */
export function toSafeMediaUrl(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const protocol = url.protocol.toLowerCase();
    if (protocol === 'https:') return url.href;
    if (protocol === 'http:') {
      url.protocol = 'https:';
      return url.href;
    }
    return null;
  } catch {
    return null;
  }
}
