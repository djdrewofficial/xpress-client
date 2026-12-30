import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { HomeBody } from '@/components/plan/HomeBody';
import { ThemeSchemeOverride } from '@/components/ui';
import { useDevLocale } from '@/lib/devLocale';

/**
 * Dev-only Home still (sample data).
 * Open /dev/home?scheme=light&booth=1|0
 * booth=1 shows the Photo Booth card; booth=0 hides it.
 */
export default function DevHomeStill() {
  useDevLocale();
  const { scheme, booth } = useLocalSearchParams<{ scheme?: string; booth?: string }>();
  if (!__DEV__) return <Redirect href="/login" />;

  const schemeValue = Array.isArray(scheme) ? scheme[0] : scheme;
  const boothValue = Array.isArray(booth) ? booth[0] : booth;
  const showBooth = boothValue !== '0';

  return (
    <ThemeSchemeOverride scheme={schemeValue === 'dark' ? 'dark' : 'light'}>
      <View style={{ flex: 1, width: 393, maxWidth: '100%', alignSelf: 'center', overflow: 'hidden' }}>
        <HomeBody
          greeting="GOOD AFTERNOON"
          eventName="Alex & Jordan"
          date="2027-10-16"
          dateLabel="Saturday, Oct 16"
          venue="Villa Toscana"
          progress={42}
          canSwitch={false}
          onSwitch={() => {}}
          resume={{
            icon: '💍',
            title: 'Ceremony Processional',
            meta: "2 questions left · Let's Plan",
          }}
          onContinue={() => {}}
          photobooth={
            showBooth
              ? {
                  title: 'Your Photo-booth Xperience',
                  icon: '📷',
                  onOpen: () => {},
                }
              : null
          }
          chapters={[
            { id: 'g1', index: 1, title: "Let's Plan", moments: 3, status: '1 of 3', done: false },
            { id: 'g2', index: 2, title: 'Ceremony', moments: 4, status: null, done: false },
            { id: 'g3', index: 3, title: 'Reception', moments: 5, status: null, done: false },
          ]}
          onChapter={() => {}}
          onSeeAll={() => {}}
        />
      </View>
    </ThemeSchemeOverride>
  );
}
