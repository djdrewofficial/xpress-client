import type { TranslationKey } from '@/lib/i18n';

/** Message for a failed join. Status 0 is mobileJson's "no response" (offline,
    timeout), which must not read as "joining isn't set up". */
export function joinFailureKey(status: number, kind: 'link' | 'code'): TranslationKey {
  if (status === 0) return 'joinEvent.network';
  if (status === 429) return 'joinEvent.rate';
  if (status === 503 || status === 501) return 'joinEvent.setup';
  if (status === 403) return 'joinEvent.forbidden';
  if (status === 400 || status === 404) return kind === 'link' ? 'joinEvent.badLink' : 'joinEvent.badCode';
  if (status === 410) return kind === 'link' ? 'joinEvent.badLink' : 'joinEvent.badCode';
  return 'joinEvent.generic';
}
