import { View } from 'react-native';

/** Decorative vinyl disc used on the Music tab hero and add-music sheet. */
export function RecordVinyl({ size = 168 }: { size?: number }) {
  const rings = [0.92, 0.78, 0.64, 0.5];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#140c22',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {rings.map((scale) => (
        <View
          key={scale}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size * scale,
            height: size * scale,
            borderRadius: size,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
          }}
        />
      ))}
      <View
        style={{
          width: size * 0.34,
          height: size * 0.34,
          borderRadius: size,
          backgroundColor: '#fe3a3b',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View
          style={{
            width: size * 0.07,
            height: size * 0.07,
            borderRadius: size,
            backgroundColor: '#2a1024',
          }}
        />
      </View>
    </View>
  );
}
