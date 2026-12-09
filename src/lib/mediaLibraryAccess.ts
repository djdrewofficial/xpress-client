import { Platform } from 'react-native';

/**
 * Android 13+ photo picks use the system photo picker and need no storage
 * permission. Requesting READ/WRITE_EXTERNAL_STORAGE on older SDKs is what
 * pulled those permissions into the merged manifest; we block them and skip
 * the request on Android. iOS still uses the Photos permission string.
 */
export function needsMediaLibraryPermissionRequest(platform: string = Platform.OS): boolean {
  return platform === 'ios';
}
