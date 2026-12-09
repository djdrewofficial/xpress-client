/* Copy for the last-resort error screen. It renders outside LocaleProvider (a
   provider may be what failed), so it carries its own strings and reads the
   device language directly. Error details are for development builds only. */

export type StartupLocale = 'en' | 'es';

export function localeFromTag(tag: string | null | undefined): StartupLocale {
  return /^es\b/i.test(tag ?? '') ? 'es' : 'en';
}

export function deviceLocale(): StartupLocale {
  try {
    return localeFromTag(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return 'en';
  }
}

const COPY = {
  en: {
    title: 'Something went wrong',
    body: 'The app hit a problem. Try again. If it keeps happening, close the app and open it again.',
    retry: 'Try again',
  },
  es: {
    title: 'Algo salió mal',
    body: 'La aplicación tuvo un problema. Inténtalo de nuevo. Si sigue pasando, cierra la aplicación y vuelve a abrirla.',
    retry: 'Intentar de nuevo',
  },
} as const;

export function startupErrorCopy(locale: StartupLocale) {
  return COPY[locale];
}

/** Message and stack, shown only when `dev` is true. */
export function startupErrorDetails(error: unknown, dev: boolean): string | null {
  if (!dev) return null;
  const e = error as { message?: string; stack?: string } | undefined;
  return `${String(e?.message ?? error)}\n\n${String(e?.stack ?? '')}`;
}
