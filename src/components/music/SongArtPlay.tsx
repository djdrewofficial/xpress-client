import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';

import { Icon, PlayPauseIcon, useC } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { claimPreview, releasePreview } from '@/lib/previewCoordinator';
import { toSafeMediaUrl } from '@/lib/safeUrls';
import { preloadPreviewUrls, resolvePreviewUrlCached, type PreviewSeed } from '@/lib/songPreview';

export type PreviewTarget = {
  id: string;
  title: string;
  artist?: string | null;
  previewUrl?: string | null;
};

/** Outcome of a preview tap — callers open Listen-on when there is no clip. */
export type PreviewToggleResult = 'playing' | 'stopped' | 'no_preview';

/**
 * One shared expo-audio player for a song list (playlist rows, search, etc.).
 *
 * Android was slow because each tap often awaited an iTunes URL lookup and then
 * called `seekTo(0)` right after `replace`, which stalls ExoPlayer's first buffer.
 * We keep a single player, stream (no downloadFirst), cache/preload URLs, skip
 * the redundant seek on a fresh source, and expose `loadingId` for instant UI.
 */
export function useSongPreviewPlayer() {
  // downloadFirst defaults to false — progressive stream, don't wait for a full file.
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const gen = useRef(0);
  const currentUri = useRef<string | null>(null);
  const playingIdRef = useRef<string | null>(null);
  const loadingIdRef = useRef<string | null>(null);
  const claimToken = useRef<symbol | null>(null);
  playingIdRef.current = playingId;
  loadingIdRef.current = loadingId;

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  const stopLocal = useCallback(() => {
    gen.current += 1;
    try {
      player.pause();
    } catch {
      /* already stopped */
    }
    setPlayingId(null);
    setLoadingId(null);
  }, [player]);

  useEffect(
    () => () => {
      if (claimToken.current) {
        releasePreview(claimToken.current);
        claimToken.current = null;
      }
      try {
        player.pause();
      } catch {
        /* already stopped */
      }
    },
    [player],
  );

  useEffect(() => {
    if (status.didJustFinish) {
      setPlayingId(null);
      setLoadingId(null);
    }
  }, [status.didJustFinish]);

  const togglePlay = useCallback(
    async (target: PreviewTarget): Promise<PreviewToggleResult> => {
      // Tap again while playing or resolving this row → stop / cancel.
      if (playingIdRef.current === target.id || loadingIdRef.current === target.id) {
        stopLocal();
        if (claimToken.current) {
          releasePreview(claimToken.current);
          claimToken.current = null;
        }
        return 'stopped';
      }

      // Stop any other screen's preview before starting this one.
      claimToken.current = claimPreview(stopLocal);

      const ticket = ++gen.current;
      // Immediate feedback — don't wait for URL resolve or ExoPlayer buffer.
      setLoadingId(target.id);
      setPlayingId(null);
      try {
        player.pause();
      } catch {
        /* already stopped */
      }

      const resolved = await resolvePreviewUrlCached(target.title, target.artist, target.previewUrl);
      const url = toSafeMediaUrl(resolved);
      if (ticket !== gen.current) return 'stopped';
      if (!url) {
        setLoadingId(null);
        if (claimToken.current) {
          releasePreview(claimToken.current);
          claimToken.current = null;
        }
        return 'no_preview';
      }

      try {
        if (currentUri.current !== url) {
          player.replace({ uri: url });
          currentUri.current = url;
          // Fresh source already starts at 0. seekTo(0) after replace makes
          // Android ExoPlayer wait on the seek pipeline before the first buffer.
        } else {
          await player.seekTo(0);
          if (ticket !== gen.current) return 'stopped';
        }
        player.play();
        setPlayingId(target.id);
        setLoadingId(null);
        return 'playing';
      } catch {
        if (ticket !== gen.current) return 'stopped';
        currentUri.current = null;
        setPlayingId(null);
        setLoadingId(null);
        if (claimToken.current) {
          releasePreview(claimToken.current);
          claimToken.current = null;
        }
        return 'no_preview';
      }
    },
    [player, stopLocal],
  );

  const preload = useCallback((targets: PreviewSeed[], limit = 8) => {
    preloadPreviewUrls(targets, limit);
  }, []);

  const stop = useCallback(() => {
    stopLocal();
    if (claimToken.current) {
      releasePreview(claimToken.current);
      claimToken.current = null;
    }
  }, [stopLocal]);

  const busyId =
    loadingId ??
    (playingId && status.isBuffering && !status.playing ? playingId : null);

  return {
    playingId,
    loadingId: busyId,
    togglePlay,
    preload,
    stop,
  };
}

/**
 * Artwork thumbnail with a play/pause overlay (same look as Add music / SectionSongs).
 * Pressing play must not start a parent swipe — keep the control as its own Pressable.
 */
export function SongArtPlay({
  title,
  artworkUrl,
  playing,
  loading = false,
  onPress,
  size = 46,
}: {
  title: string;
  artworkUrl?: string | null;
  playing: boolean;
  loading?: boolean;
  onPress: () => void;
  size?: number;
}) {
  const c = useC();
  const { t } = useT();
  const radius = Math.max(8, Math.round(size / 6));
  const art = toSafeMediaUrl(artworkUrl);
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    setArtFailed(false);
  }, [art]);

  const showArt = !!art && !artFailed;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={t('add.previewA11y', { title })}
      style={[styles.wrap, { width: size, height: size, borderRadius: radius }]}>
      {showArt ? (
        <Image
          source={{ uri: art }}
          style={{ width: size, height: size, borderRadius: radius }}
          onError={() => setArtFailed(true)}
        />
      ) : (
        <LinearGradient
          colors={[c.accent, '#2a1a52']}
          style={{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="music" size={Math.round(size * 0.4)} color="#fff" />
        </LinearGradient>
      )}
      <View style={[styles.overlay, { borderRadius: radius }]}>
        {loading ? (
          <ActivityIndicator color="#fff" style={{ transform: [{ scale: Math.max(0.55, size / 46) }] }} />
        ) : (
          <PlayPauseIcon playing={playing} size={Math.round(size * 0.32)} color="#fff" />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
