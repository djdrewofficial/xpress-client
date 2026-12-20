import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListenOnButtons, ListenOnSheet } from '@/components/music/ListenOnSheet';
import { RecordVinyl } from '@/components/music/RecordVinyl';
import { SongArtPlay, useSongPreviewPlayer } from '@/components/music/SongArtPlay';
import { Button, ContentColumn, FocusedStatusBar, Icon, Sheet, TrackRow, useC } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { playlistAtLimit, type EventPlaylist, type PlaylistSong } from '@/lib/playlists';
import { Fonts, Radius, Shadow, Type } from '@/lib/theme';

/**
 * One playlist's songs: add, remove, and (for hosts) must-play.
 * Presentational — the route owns load / mutation / AddMusicSheet.
 * Visual language matches PlaylistsHome (serif title, purple hero, cream rows).
 * Swipe left on a row for Must play / Delete. Do-not-play is not shown here
 * (Music to Avoid was removed; crossed-out titles belong to that leftover flag).
 */
export function PlaylistDetail({
  playlist,
  canManage,
  userId = null,
  onBack,
  onAdd,
  onRemove,
  onToggleMust,
}: {
  playlist: EventPlaylist;
  canManage: boolean;
  /** Signed-in user — guests may remove only songs they requested. */
  userId?: string | null;
  onBack: () => void;
  onAdd: () => void;
  onRemove: (song: PlaylistSong) => void;
  onToggleMust?: (song: PlaylistSong) => void;
}) {
  const c = useC();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { preload: preloadPreviews, togglePlay: togglePreview, playingId: previewPlayingId, loadingId: previewLoadingId } = useSongPreviewPlayer();
  const atLimit = playlistAtLimit(playlist);
  const [menu, setMenu] = useState<PlaylistSong | null>(null);
  const [listen, setListen] = useState<{ song: PlaylistSong; reason: 'choose' | 'no_preview' } | null>(null);

  const playSong = async (song: PlaylistSong) => {
    const result = await togglePreview({
      id: song.id,
      title: song.title,
      artist: song.artist,
      previewUrl: song.previewUrl,
    });
    if (result === 'no_preview') {
      setMenu(null);
      setListen({ song, reason: 'no_preview' });
    }
  };

  const data = useMemo(
    () => [...playlist.songs].sort((a, b) => a.sortOrder - b.sortOrder),
    [playlist.songs],
  );

  const songCount = data.length;
  const limit = playlist.songLimit;
  const progress = limit != null && limit > 0 ? Math.min(1, songCount / limit) : null;

  useEffect(() => {
    preloadPreviews(
      data.map((song) => ({
        title: song.title,
        artist: song.artist,
        previewUrl: song.previewUrl,
      })),
      10,
    );
  }, [data, preloadPreviews]);

  const countLabel =
    limit != null
      ? t('playlists.ofLimit', { count: songCount, limit })
      : t(songCount === 1 ? 'playlists.songCount' : 'playlists.songsCount', { count: songCount });

  const hero = (
    <View style={styles.heroWrap}>
      <LinearGradient
        colors={['#241447', '#3d2278', '#5a2d88']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}>
        <View style={styles.vinyl} pointerEvents="none">
          <RecordVinyl />
        </View>
        <Text style={styles.heroEyebrow}>{t('playlists.momentEyebrow')}</Text>
        <View style={styles.countRow}>
          <Text style={styles.count}>{songCount}</Text>
          <Text style={styles.countWord} numberOfLines={2}>
            {limit != null ? t('playlists.ofLimitShort', { limit }) : t('playlists.songsWord')}
          </Text>
        </View>
        {progress != null ? (
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: limit ?? 0, now: songCount }}
            accessibilityLabel={countLabel}>
            <View style={[styles.progressFill, { width: `${Math.max(progress * 100, songCount > 0 ? 6 : 0)}%` }]} />
          </View>
        ) : (
          <Text style={styles.heroMeta}>{countLabel}</Text>
        )}
        {atLimit ? <Text style={styles.limitWarn}>{t('playlists.atLimit', { limit: limit ?? 0 })}</Text> : null}
        <View style={styles.heroActions}>
          {!atLimit ? (
            <Pressable
              onPress={onAdd}
              style={({ pressed }) => [styles.addBtn, { opacity: pressed ? 0.92 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel={t('playlists.addSongA11y', { title: playlist.title })}>
              <Icon name="plus" size={16} color="#fff" />
              <Text style={styles.addLabel}>{t('playlists.addSong')}</Text>
            </Pressable>
          ) : null}
        </View>
      </LinearGradient>
    </View>
  );

  const empty = (
    <View style={[styles.empty, { backgroundColor: c.surface }, Shadow.card]}>
      <Icon name="vinyl" size={32} color={c.ink3} />
      <Text style={[Type.headline, { color: c.ink, textAlign: 'center' }]}>{t('playlists.noSongsYet')}</Text>
      <Text style={[Type.footnote, { color: c.ink2, textAlign: 'center' }]}>{t('playlists.emptyDetail')}</Text>
      {!atLimit ? (
        <Pressable
          onPress={onAdd}
          style={({ pressed }) => [styles.emptyAdd, { opacity: pressed ? 0.92 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={t('playlists.addSongA11y', { title: playlist.title })}>
          <Icon name="plus" size={16} color="#fff" />
          <Text style={styles.addLabel}>{t('playlists.addSong')}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const footer =
    songCount > 0 && songCount < 4 && !atLimit ? (
      <View style={[styles.hintCard, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[Type.callout, { color: c.ink, flex: 1 }]}>{t('playlists.fewSongsHint')}</Text>
        <Pressable onPress={onAdd} hitSlop={8} accessibilityRole="button">
          <Text style={[Type.button, { color: c.red }]}>{t('playlists.addSong')}</Text>
        </Pressable>
      </View>
    ) : songCount > 0 && !atLimit ? (
      <Pressable
        onPress={onAdd}
        style={({ pressed }) => [
          styles.addRow,
          { backgroundColor: pressed ? c.surface2 : c.surface, borderColor: c.line },
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('playlists.addSongA11y', { title: playlist.title })}>
        <Icon name="plus" size={18} color={c.red} />
        <Text style={[Type.button, { color: c.red }]}>{t('playlists.addSong')}</Text>
      </Pressable>
    ) : null;

  const listPad = { paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 100, gap: 10 };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FocusedStatusBar />
      <View style={{ paddingTop: insets.top, backgroundColor: c.bg }}>
        <ContentColumn>
          <View style={styles.topBar}>
            <Pressable
              onPress={onBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('playlists.back')}
              style={[styles.iconBtn, { backgroundColor: c.surface }, Shadow.card]}>
              <Icon name="chev-l" size={22} color={c.ink} />
            </Pressable>
            <View style={{ flex: 1 }} />
            <View style={styles.iconBtnSpacer} />
          </View>
          <Text
            style={[styles.playlistTitle, { color: c.ink }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.35}
            adjustsFontSizeToFit
            minimumFontScale={0.85}>
            {playlist.title}
          </Text>
        </ContentColumn>
      </View>

      <ContentColumn fill>
        {songCount === 0 ? (
          <View style={{ paddingHorizontal: 20, gap: 14 }}>
            {hero}
            {empty}
          </View>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={<View style={{ gap: 14, marginBottom: 4 }}>{hero}</View>}
            ListFooterComponent={footer}
            contentContainerStyle={listPad}
            renderItem={({ item, index }) => (
              <SwipeSongRow
                song={item}
                index={index}
                canManage={canManage}
                canRemove={canManage || (userId != null && item.requestedBy === userId)}
                playingId={previewPlayingId}
                loadingId={previewLoadingId}
                onTogglePlay={playSong}
                onOpenMenu={() => setMenu(item)}
                onToggleMust={onToggleMust}
                onRemove={onRemove}
              />
            )}
          />
        )}
      </ContentColumn>

      <Sheet visible={menu != null} onClose={() => setMenu(null)} title={menu?.title}>
        {menu ? (
          <View style={{ gap: 10 }}>
            {menu.artist ? (
              <Text style={[Type.footnote, { color: c.ink2, textAlign: 'center' }]}>{menu.artist}</Text>
            ) : null}
            <Button
              label={previewPlayingId === menu.id ? t('moment.pause') : t('moment.play')}
              variant="secondary"
              onPress={() => {
                const song = menu;
                void playSong(song);
              }}
            />
            <Text style={[Type.footnote, { color: c.ink2, textAlign: 'center', marginTop: 4 }]}>
              {t('listen.subtitle')}
            </Text>
            <ListenOnButtons
              title={menu.title}
              artist={menu.artist}
              externalUrl={menu.externalUrl}
              onOpened={() => setMenu(null)}
            />
            <Button label={t('common.close')} variant="ghost" onPress={() => setMenu(null)} />
          </View>
        ) : null}
      </Sheet>

      <ListenOnSheet
        visible={listen != null}
        track={listen?.song ?? null}
        reason={listen?.reason ?? 'choose'}
        onClose={() => setListen(null)}
      />
    </View>
  );
}

function SwipeSongRow({
  song,
  index,
  canManage,
  canRemove,
  playingId,
  loadingId,
  onTogglePlay,
  onOpenMenu,
  onToggleMust,
  onRemove,
}: {
  song: PlaylistSong;
  index: number;
  canManage: boolean;
  canRemove: boolean;
  playingId: string | null;
  loadingId: string | null;
  onTogglePlay: (song: PlaylistSong) => void;
  onOpenMenu: () => void;
  onToggleMust?: (song: PlaylistSong) => void;
  onRemove: (song: PlaylistSong) => void;
}) {
  const { t } = useT();
  const swipe = useRef<SwipeableMethods>(null);
  const showMust = canManage && !!onToggleMust;
  const showActions = showMust || canRemove;

  const row = (
    <TrackRow
      index={index + 1}
      title={song.title}
      artist={song.artist}
      mustPlay={song.mustPlay}
      // Never strikethrough on playlist detail — doNotPlay was Music to Avoid.
      doNotPlay={false}
      note={song.note}
      onPress={onOpenMenu}
      leading={
        <SongArtPlay
          title={song.title}
          artworkUrl={song.artworkUrl}
          playing={playingId === song.id}
          loading={loadingId === song.id}
          onPress={() => onTogglePlay(song)}
        />
      }
    />
  );

  if (!showActions) return row;

  const close = () => swipe.current?.close();

  return (
    <ReanimatedSwipeable
      ref={swipe}
      friction={2}
      overshootRight={false}
      rightThreshold={40}
      renderRightActions={() => (
        <View style={styles.swipeActions}>
          {showMust ? (
            <Pressable
              onPress={() => {
                close();
                onToggleMust?.(song);
              }}
              style={({ pressed }) => [
                styles.swipeBtn,
                styles.mustBtn,
                { opacity: pressed ? 0.9 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={song.mustPlay ? t('playlists.swipeRemoveMust') : t('playlists.swipeMust')}>
              <Icon name="star" size={16} color="#fff" />
              <Text style={styles.swipeLabel} numberOfLines={2}>
                {song.mustPlay ? t('playlists.swipeRemoveMust') : t('playlists.swipeMust')}
              </Text>
            </Pressable>
          ) : null}
          {canRemove ? (
            <Pressable
              onPress={() => {
                close();
                Alert.alert(t('moment.removeSong'), undefined, [
                  { text: t('common.cancel'), style: 'cancel' },
                  { text: t('playlists.swipeDelete'), style: 'destructive', onPress: () => onRemove(song) },
                ]);
              }}
              style={({ pressed }) => [
                styles.swipeBtn,
                styles.deleteBtn,
                { opacity: pressed ? 0.9 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t('playlists.swipeDelete')}>
              <Icon name="trash" size={16} color="#fff" />
              <Text style={styles.swipeLabel} numberOfLines={2}>
                {t('playlists.swipeDelete')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}>
      {row}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnSpacer: { width: 40, height: 40 },
  playlistTitle: {
    fontFamily: Fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.28,
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingTop: 4,
  },
  heroWrap: { marginTop: 4 },
  hero: { borderRadius: Radius.lg, padding: 18, overflow: 'hidden', minHeight: 168 },
  vinyl: { position: 'absolute', right: -36, top: -8 },
  heroEyebrow: {
    color: 'rgba(255,255,255,0.78)',
    fontFamily: Fonts.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  countRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6, paddingRight: 72 },
  count: { color: '#fff', fontFamily: Fonts.display, fontSize: 48, lineHeight: 52 },
  countWord: {
    color: '#fff',
    fontFamily: Fonts.displayItalic,
    fontSize: 20,
    lineHeight: 28,
    marginBottom: 6,
    flexShrink: 1,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginTop: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#fe3a3b',
  },
  heroMeta: {
    marginTop: 10,
    color: 'rgba(255,255,255,0.78)',
    fontFamily: Fonts.semibold,
    fontSize: 13,
  },
  limitWarn: {
    marginTop: 10,
    color: '#ffb4b4',
    fontFamily: Fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    paddingRight: 48,
  },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, paddingRight: 48 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fe3a3b',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
  },
  addLabel: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
  empty: {
    borderRadius: Radius.lg,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  emptyAdd: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fe3a3b',
    height: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
  },
  hintCard: {
    marginTop: 6,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addRow: {
    marginTop: 4,
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  swipeActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginLeft: 8,
  },
  swipeBtn: {
    width: 88,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  mustBtn: { backgroundColor: '#4b328e' },
  deleteBtn: { backgroundColor: '#fe3a3b', marginLeft: 6 },
  swipeLabel: {
    color: '#fff',
    fontFamily: Fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
});
