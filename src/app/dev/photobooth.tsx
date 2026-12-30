import { ScrollView, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PhotoBoothSection, type PhotoBoothPreview } from '@/components/PhotoBoothSection';
import { ThemeSchemeOverride, useC } from '@/components/ui';
import { useDevLocale } from '@/lib/devLocale';
import { DEFAULT_PHOTOBOOTH_DESIGNS_LABEL, DEFAULT_PHOTOBOOTH_DESIGNS_URL } from '@/lib/photoboothDesignsLink';
import { Space } from '@/lib/theme';

/**
 * Dev-only Photo Booth still (sample data).
 * Open /dev/photobooth?chrome=iphone&scheme=light|dark&lang=en|es
 */

const IPHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const SAMPLE_PREVIEW: PhotoBoothPreview = {
  backdrops: [
    {
      id: 'bd-1',
      name: 'Garden Arch',
      image_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=400&q=80',
      category: 'Outdoor',
    },
    {
      id: 'bd-2',
      name: 'Gold Sequins',
      image_url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=400&q=80',
      category: 'Glam',
    },
    {
      id: 'bd-3',
      name: 'Soft Neutral',
      image_url: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=400&q=80',
      category: 'Studio',
    },
    {
      id: 'bd-4',
      name: 'Night Lights',
      image_url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&q=80',
      category: 'Evening',
    },
  ],
  backdropId: 'bd-1',
  designsConfig: {
    photobooth_designs_url: DEFAULT_PHOTOBOOTH_DESIGNS_URL,
    photobooth_designs_label: DEFAULT_PHOTOBOOTH_DESIGNS_LABEL,
  },
};

function StillBody() {
  const c = useC();
  // Match MomentBody: paddingHorizontal 20 so the backdrop grid lays out like production.
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: 20, paddingTop: Space.md, paddingBottom: Space.sm }}>
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 22 }}>Photo Booth</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Space.xxl }}>
        <PhotoBoothSection eventId="__preview__" preview={SAMPLE_PREVIEW} />
      </ScrollView>
    </View>
  );
}

export default function DevPhotoboothStill() {
  useDevLocale();
  const { chrome, scheme } = useLocalSearchParams<{ chrome?: string; scheme?: string }>();
  if (!__DEV__) return <Redirect href="/login" />;

  const schemeValue = Array.isArray(scheme) ? scheme[0] : scheme;
  const chromeValue = Array.isArray(chrome) ? chrome[0] : chrome;
  const usePhone = chromeValue === 'iphone' || chromeValue === 'iphonese';

  const body = (
    <ThemeSchemeOverride scheme={schemeValue === 'dark' ? 'dark' : 'light'}>
      <StillBody />
    </ThemeSchemeOverride>
  );

  if (!usePhone) return body;
  return (
    <SafeAreaProvider initialMetrics={IPHONE}>
      <View
        style={{
          width: IPHONE.frame.width,
          height: IPHONE.frame.height,
          alignSelf: 'center',
          overflow: 'hidden',
          backgroundColor: '#000',
        }}>
        {body}
      </View>
    </SafeAreaProvider>
  );
}
