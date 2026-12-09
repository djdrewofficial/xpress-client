import fs from 'node:fs';
import path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * The Google iOS URL scheme is the reversed iOS client id. It has to be in the
 * native build, so set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID before `eas build`.
 * A placeholder keeps prebuild from throwing when the id is not in the environment yet.
 * Google sign-in will not return to the app until the real scheme is compiled in.
 */
function googleIosUrlScheme(): string {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';
  const suffix = '.apps.googleusercontent.com';
  if (clientId.endsWith(suffix)) {
    return `com.googleusercontent.apps.${clientId.slice(0, -suffix.length)}`;
  }
  return 'com.googleusercontent.apps.missing-ios-client-id';
}

/**
 * FCM / Google Services for Android push. Prefer `GOOGLE_SERVICES_JSON` when
 * EAS injects a temp file path on the build machine; otherwise use
 * `./google-services.json` at the repo root if present (gitignored). Returns
 * undefined when neither exists so local prebuild still works without it.
 */
function androidGoogleServicesFile(): string | undefined {
  const fromEnv = process.env.GOOGLE_SERVICES_JSON;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const candidate = path.join(__dirname, 'google-services.json');
  return fs.existsSync(candidate) ? './google-services.json' : undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = androidGoogleServicesFile();
  return {
    ...config,
    name: config.name ?? 'Xpress DJs',
    slug: config.slug ?? 'xpress-client',
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [
      ...(config.plugins ?? []),
      ['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme() }],
      './plugins/withStripAudioServices',
    ],
  };
};
