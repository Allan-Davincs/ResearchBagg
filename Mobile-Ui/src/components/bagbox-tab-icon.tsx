import { View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const knot = require('../../assets/images/bagbox-knot.png');

export function BagboxTabIcon({ color, size }: { color: string; size: number }) {
  const { colors } = useTheme();
  const knotSize = size * 0.46;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path fill={color} d="M12 2.8 21.2 7.4v8.9L12 21.3 2.8 16.3V7.4L12 2.8Z" />
        <Path fill={color} opacity={0.62} d="M12 11.9 21.2 7.4v8.9L12 21.3Z" />
        <Path fill={colors.background} d="M12 4.7 18.3 7.85 12 11 5.7 7.85Z" />
        <Path
          fill={color}
          d="M12 5.85 16.55 8.1 12 10.35 7.45 8.1Z"
          opacity={0.9}
        />
      </Svg>
      <Image
        source={knot}
        tintColor={colors.background}
        contentFit="contain"
        style={{
          position: 'absolute',
          width: knotSize,
          height: knotSize,
          left: (size - knotSize) / 2,
          top: size * 0.2,
        }}
      />
    </View>
  );
}
