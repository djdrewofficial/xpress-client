/**
 * expo-audio declares AudioControlsService (mediaPlayback) and
 * AudioRecordingService (microphone). This app never starts either — preview
 * uses the in-process player, not lock-screen controls or recording — so the
 * merged services are removed. FOREGROUND_SERVICE_MEDIA_PLAYBACK is also listed
 * in android.blockedPermissions; update the Play Console foreground-service
 * declaration when this ships (the listing previously declared media playback).
 *
 * @param {import('@expo/config-plugins').ExportedConfig} config
 */
function withStripAudioServices(config) {
  const { withAndroidManifest } = require('@expo/config-plugins');
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = stripExpoAudioServices(cfg.modResults);
    return cfg;
  });
}

const REMOVE_SERVICES = [
  'expo.modules.audio.service.AudioControlsService',
  'expo.modules.audio.service.AudioRecordingService',
];

/** Pure manifest transform — unit-tested without the Expo plugin host. */
function stripExpoAudioServices(androidManifest) {
  const manifest = androidManifest?.manifest;
  if (!manifest) return androidManifest;
  if (!manifest.application) manifest.application = [{}];
  const app = manifest.application[0] ?? (manifest.application[0] = {});
  if (!Array.isArray(app.service)) app.service = [];

  for (const name of REMOVE_SERVICES) {
    const existing = app.service.find((service) => service?.$?.['android:name'] === name);
    if (existing) {
      existing.$ = { ...(existing.$ ?? {}), 'android:name': name, 'tools:node': 'remove' };
    } else {
      app.service.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
    }
  }

  if (!manifest.$) manifest.$ = {};
  if (!manifest.$['xmlns:tools']) {
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
  }

  return androidManifest;
}

module.exports = withStripAudioServices;
module.exports.stripExpoAudioServices = stripExpoAudioServices;
module.exports.REMOVE_SERVICES = REMOVE_SERVICES;
