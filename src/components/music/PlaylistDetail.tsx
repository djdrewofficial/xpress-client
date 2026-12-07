import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReorderableList, {
  useReorderableDrag,
  type ReorderableListReorderEvent,
} from 'react-native-reorderable-list';

import { RecordVinyl } from '@/components/music/RecordVinyl';
import { SongArtPlay, useSongPreviewPlayer } from '@/components/music/SongArtPlay';
import { Button, ContentColumn, FocusedStatusBar, Icon, Sheet, TrackRow, useC } from '@/components/ui';
import { useT } from '@/lib/i18n';
import {
  applySongReorder,
  playlistAtLimit,
  type EventPlaylist,
  type PlaylistSong,
} from '@/lib/playlists';
import { Fonts, Radius, Shadow, Type } from '@/lib/theme';

/**
 * One playlist's songs: add, remove, and (for hosts) reorder.
 * Presentational — the route owns load / mutation / AddMusicSheet.
 * Visual language matches PlaylistsHome (serif title, purple hero, cream rows).
 */
export function PlaylistDetail({
  playlist,
  canManage,
  userId = null,
  reordering,
  onToggleReorder,
  onBack,
  onAdd,
  onRemove,
  onReorder,
  onToggleMust,
}: {
  playlist: EventPlaylist;
  canManage: boolean;
  /** Signed-in user — guests may remove only songs they requested. */
  userId?: string | null;
  reordering: boolean;
  onToggleReorder: () => void;
  onBack: () => void;
  onAdd: () => void;
  onRemove: (song: PlaylistSong) => void;
  onReorder: (orderedIds: string[]) => void;
  onToggleMust?: (song: PlaylistSong) => void;
}) {
  const c = useC();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const preview = useSongPreviewPlayer();
  const atLimit = playlistAtLimit(playlist);
  const [menu, setMenu] = useState<PlaylistSong | null>(null);

  const data = useMemo(
    () => [...playlist.songs].sort((a, b) => a.sortOrder - b.sortOrder),
    [playlist.songs],
  );

  const songCount = data.length;
  const limit = playlist.songLimit;
  const progress = limit != null && limit > 0 ? Math.min(1, songCount / limit) : null;
  const canReorder = canManage && songCount > 1;

  useEffect(() => {
    preview.preload(
      data.map((song) => ({
        title: song.title,
        artist: song.artist,
        previewUrl: song.previewUrl,
      })),
      10,
    );
  }, [data, preview.preload]);

  const onDragReorder = useCallback(
    ({ from, to }: ReorderableListReorderEvent) => {
      const next = applySongReorder(data, from, to);
      onReorder(next.map((s) => s.id));
    },
    [data, onReorder],
  );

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
          {canReorder ? (
            <Pressable
              onPress={onToggleReorder}
              style={({ pressed }) => [styles.secondaryBtn, { opacity: pressed ? 0.92 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel={reordering ? t('playlists.reorderDone') : t('playlists.reorderA11y')}>
              <Icon name={reordering ? 'check' : 'drag'} size={16} color="#fff" />
              <Text style={styles.secondaryLabel}>
                {reordering ? t('playlists.reorderDone') : t('playlists.reorder')}
              </Text>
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
    songCount > 0 && songCount < 4 && !atLimit && !reordering ? (
      <View style={[styles.hintCard, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[Type.callout, { color: c.ink, flex: 1 }]}>{t('playlists.fewSongsHint')}</Text>
        <Pressable onPress={onAdd} hitSlop={8} accessibilityRole="button">
          <Text style={[Type.button, { color: c.red }]}>{t('playlists.addSong')}</Text>
        </Pressable>
      </View>
    ) : songCount > 0 && !atLimit && !reordering ? (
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
            {canReorder ? (
              <Pressable
                onPress={onToggleReorder}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={reordering ? t('playlists.reorderDone') : t('playlists.reorderA11y')}
                style={[styles.iconBtn, { backgroundColor: reordering ? c.accent : c.surface }, Shadow.card]}>
                <Icon name={reordering ? 'check' : 'drag'} size={18} color={reordering ? c.onAccent : c.ink} />
              </Pressable>
            ) : (
              <View style={styles.iconBtnSpacer} />
            )}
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
        ) : reordering && canManage ? (
          <ReorderableList
            data={data}
            keyExtractor={(item) => item.id}
            onReorder={onDragReorder}
            ListHeaderComponent={<View style={{ gap: 14, marginBottom: 4 }}>{hero}</View>}
            contentContainerStyle={listPad}
            renderItem={({ item, index }) => (
              <DragSongRow
                song={item}
                index={index}
                playingId={preview.playingId}
                loadingId={preview.loadingId}
                onTogglePlay={preview.togglePlay}
              />
            )}
          />
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={<View style={{ gap: 14, marginBottom: 4 }}>{hero}</View>}
            ListFooterComponent={footer}
            contentContainerStyle={listPad}
            renderItem={({ item, index }) => (
              <TrackRow
                index={index + 1}
                title={item.title}
                artist={item.artist}
                mustPlay={item.mustPlay}
                doNotPlay={item.doNotPlay}
                note={item.note}
                onPress={() => setMenu(item)}
                leading={
                  <SongArtPlay
                    title={item.title}
                    artworkUrl={item.artworkUrl}
                    playing={preview.playingId === item.id}
                    loading={preview.loadingId === item.id}
                    onPress={() =>
                      preview.togglePlay({
                        id: item.id,
                        title: item.title,
                        artist: item.artist,
                        previewUrl: item.previewUrl,
                      })
                    }
                  />
                }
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
              label={preview.playingId === menu.id ? t('moment.pause') : t('moment.play')}
              variant="secondary"
              onPress={() => {
                const song = menu;
                void preview.togglePlay({
                  id: song.id,
                  title: song.title,
                  artist: song.artist,
                  previewUrl: song.previewUrl,
                });
              }}
            />
            {canManage && onToggleMust && !menu.doNotPlay ? (
              <Button
                label={menu.mustPlay ? t('moment.removeMust') : t('moment.markMust')}
                variant="secondary"
                onPress={() => {
                  const song = menu;
                  setMenu(null);
                  onToggleMust(song);
                }}
              />
            ) : null}
            {canManage || (userId != null && menu.requestedBy === userId) ? (
              <Pressable
                onPress={() => {
                  const song = menu;
                  setMenu(null);
                  Alert.alert(t('moment.removeSong'), undefined, [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('common.remove'), style: 'destructive', onPress: () => onRemove(song) },
                  ]);
                }}
                style={{ alignItems: 'center', paddingVertical: 12 }}>
                <Text style={[Type.button, { color: c.danger }]}>{t('moment.removeSong')}</Text>
              </Pressable>
            ) : null}
            <Button label={t('common.close')} variant="ghost" onPress={() => setMenu(null)} />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function DragSongRow({
  song,
  index,
  playingId,
  loadingId,
  onTogglePlay,
}: {
  song: PlaylistSong;
  index: number;
  playingId: string | null;
  loadingId: string | null;
  onTogglePlay: (track: {
    id: string;
    title: string;
    artist?: string | null;
    previewUrl?: string | null;
  }) => void;
}) {
  const c = useC();
  const { t } = useT();
  const drag = useReorderableDrag();
  const loading = loadingId === song.id;
  return (
    <Pressable
      onLongPress={drag}
      delayLongPress={160}
      style={[styles.dragRow, { backgroundColor: c.surface, borderColor: c.line }]}>
      <SongArtPlay
        title={song.title}
        artworkUrl={song.artworkUrl}
        playing={playingId === song.id}
        loading={loading}
        size={44}
        onPress={() =>
          onTogglePlay({
            id: song.id,
            title: song.title,
            artist: song.artist,
            previewUrl: song.previewUrl,
          })
        }
      />
      <Text style={[styles.index, { color: c.ink3 }]}>{index + 1}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: c.ink }]} numberOfLines={1}>
          {song.title}
        </Text>
        {song.artist ? (
          <Text style={[Type.footnote, { color: c.ink2 }]} numberOfLines={1}>
            {song.artist}
          </Text>
        ) : null}
      </View>
      <Pressable onLongPress={drag} delayLongPress={120} hitSlop={8} accessibilityLabel={t('row.drag')}>
        <Icon name="drag" size={18} color={c.ink3} />
      </Pressable>
    </Pressable>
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
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  secondaryLabel: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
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
  dragRow: {
    minHeight: 68,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  index: { width: 18, fontFamily: Fonts.semibold, fontSize: 13, textAlign: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 20 },
});
