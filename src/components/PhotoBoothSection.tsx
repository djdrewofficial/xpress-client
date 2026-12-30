import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';

import { Button, ContentColumn, Icon, useC } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { frameFor } from '@/lib/frame';
import { useT } from '@/lib/i18n';
import {
  getBoothSelection,
  listBackdrops,
  saveBackdrop,
  type Backdrop,
  type BoothDesign,
} from '@/lib/photobooth';
import {
  DEFAULT_PHOTOBOOTH_DESIGNS_LABEL,
  resolvePhotoboothDesignsLink,
} from '@/lib/photoboothDesignsLink';
import { boothCardWidth } from '@/lib/photoboothLayout';
import { safeExternalUrl } from '@/lib/safeUrls';
import { Brand, Radius, Shadow, Space } from '@/lib/theme';

const GAP = 10;

function openSafe(url: string | null | undefined) {
  const safe = safeExternalUrl(url);
  if (safe) Linking.openURL(safe).catch(() => {});
}

export type PhotoBoothPreview = {
  backdrops?: Backdrop[];
  backdropId?: string | null;
  design?: BoothDesign | null;
  /** Optional staff/config override bag (photobooth_designs_url / _label). */
  designsConfig?: { photobooth_designs_url?: string | null; photobooth_designs_label?: string | null } | null;
};

export function PhotoBoothSection({
  eventId,
  safety,
  reloadSignal = 0,
  preview,
}: {
  eventId: string;
  safety?: ReactNode;
  reloadSignal?: number;
  /** Dev stills only — skips network and uses sample data. */
  preview?: PhotoBoothPreview;
}) {
  const c = useC();
  const { t } = useT();
  const { width } = useWindowDimensions();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const [backdrops, setBackdrops] = useState<Backdrop[]>(preview?.backdrops ?? []);
  const [backdropId, setBackdropId] = useState<string | null>(preview?.backdropId ?? null);
  const [design, setDesign] = useState<BoothDesign | null>(preview?.design ?? null);
  // Defaults always work; optional URL/label override when a mobile payload carries them.
  const [designsLink, setDesignsLink] = useState(() => resolvePhotoboothDesignsLink(preview?.designsConfig));
  const [gridW, setGridW] = useState(0);

  useEffect(() => {
    if (preview) {
      setBackdrops(preview.backdrops ?? []);
      setBackdropId(preview.backdropId ?? null);
      setDesign(preview.design ?? null);
      setDesignsLink(resolvePhotoboothDesignsLink(preview.designsConfig));
      return;
    }
    let alive = true;
    (async () => {
      const [sel, bds] = await Promise.all([getBoothSelection(eventId), listBackdrops()]);
      if (!alive) return;
      setBackdrops(bds);
      setBackdropId(sel?.backdrop_id ?? null);
      setDesign(sel?.design ?? null);
      // No mobile endpoint exposes photobooth_designs_* yet (XOS PR #163 stores them on
      // company_settings only). Keep resolve() wired so a future payload can override.
      setDesignsLink(resolvePhotoboothDesignsLink());
    })();
    return () => {
      alive = false;
    };
    // preview is for /dev stills only (stable module-level sample). Avoid depending on
    // a new object identity each parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, reloadSignal, !!preview]);

  const chooseBackdrop = (b: Backdrop) => {
    setBackdropId(b.id);
    if (preview || !userId) return;
    saveBackdrop(eventId, b.id, userId);
  };

  const frame = frameFor(width);
  // Estimate before onLayout: window/content width minus the same 20pt side padding
  // MomentBody applies. Measured gridW wins once laid out.
  const estimated =
    (frame.form === 'tablet' ? frame.contentWidth : width) - frame.horizontalPadding * 2;
  const cardW = boothCardWidth(gridW > 0 ? gridW : estimated, frame.columns);
  const designsUrl = designsLink.url;
  const designsLabel = designsLink.label || DEFAULT_PHOTOBOOTH_DESIGNS_LABEL;

  return (
    <ContentColumn>
      <View style={{ gap: Space.xl }}>
        <View style={[styles.why, { backgroundColor: Brand.purple + '14', borderColor: Brand.purple + '33' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Icon name="camera" size={16} color={c.ink} />
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>{t('booth.whyTitle')}</Text>
          </View>
          <Text style={{ color: c.textSecondary, fontSize: 13, lineHeight: 19 }}>{t('booth.whyBody')}</Text>
          {safety && (backdropId || design) ? safety : null}
        </View>

        {design ? (
          <View
            style={[
              styles.legacyDesign,
              { backgroundColor: c.card, borderColor: Brand.purple + '33' },
            ]}>
            <Image
              source={{ uri: design.src }}
              style={styles.legacyThumb}
              contentFit="contain"
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="check" size={14} color="#10b981" />
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                  {t('booth.legacyDesignTitle')}
                </Text>
              </View>
              <Text style={{ color: c.textSecondary, fontSize: 12 }} numberOfLines={2}>
                {[design.no_of_images, design.layout_size].filter(Boolean).join(' · ') || t('booth.legacyDesignHint')}
              </Text>
            </View>
            {design.post_url ? (
              <Pressable onPress={() => openSafe(design.post_url)} hitSlop={8} accessibilityRole="link">
                <Text style={{ color: Brand.purple, fontWeight: '700', fontSize: 12 }}>{t('booth.view')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={{ gap: Space.sm }}>
          <Text style={[styles.lab, { color: c.textTertiary }]}>
            {t('booth.backdrop')}
            {backdropId ? t('booth.selected') : ''}
          </Text>
          {backdrops.length === 0 ? (
            <Text style={{ color: c.textTertiary, fontSize: 13, paddingVertical: Space.md }}>{t('booth.noBackdrops')}</Text>
          ) : (
            <View
              style={styles.grid}
              onLayout={(e) => {
                const next = Math.round(e.nativeEvent.layout.width);
                if (next > 0 && next !== gridW) setGridW(next);
              }}>
              {backdrops.map((b) => {
                const sel = b.id === backdropId;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => chooseBackdrop(b)}
                    style={[
                      styles.bdCard,
                      Shadow.card,
                      { width: cardW, borderColor: sel ? Brand.purple : c.border, backgroundColor: c.card },
                    ]}>
                    <Image source={{ uri: b.image_url }} style={{ width: '100%', height: cardW * 1.2 }} contentFit="cover" />
                    {sel ? (
                      <View style={styles.check}>
                        <Icon name="check" size={14} color="#fff" />
                      </View>
                    ) : null}
                    <View style={styles.bdLabel}>
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                        {b.name}
                      </Text>
                      {b.category ? (
                        <Text style={{ color: '#ffffffcc', fontSize: 11 }} numberOfLines={1}>
                          {b.category}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View style={{ gap: Space.sm }}>
          <Text style={[styles.lab, { color: c.textTertiary }]}>{t('booth.design')}</Text>
          {designsUrl ? (
            <View
              style={[
                styles.designsCta,
                { backgroundColor: Brand.purple + '0F', borderColor: Brand.purple + '33' },
              ]}>
              <Text style={{ color: c.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                {t('booth.designsHint')}
              </Text>
              <Button
                label={designsLabel}
                variant="primary"
                arrow="arrow-ur"
                onPress={() => openSafe(designsUrl)}
              />
            </View>
          ) : (
            <Text style={{ color: c.textTertiary, fontSize: 13, paddingVertical: Space.md }}>
              {t('booth.designsUnavailable')}
            </Text>
          )}
        </View>
      </View>
    </ContentColumn>
  );
}

const styles = StyleSheet.create({
  why: { borderRadius: Radius.lg, borderWidth: 1, padding: Space.md },
  lab: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  bdCard: { borderRadius: Radius.lg, borderWidth: 2, overflow: 'hidden' },
  bdLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: Space.sm, backgroundColor: '#00000066' },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Brand.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legacyDesign: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.sm,
  },
  legacyThumb: {
    width: 48,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: '#fff',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#00000022',
  },
  designsCta: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.lg,
    gap: Space.md,
  },
});
