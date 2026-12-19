import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

export function BagboxTabIcon({
  color,
  size,
  focused,
}: {
  color: string;
  size: number;
  focused?: boolean;
}) {
  const { colors } = useTheme();
  const stroke = focused ? 2 : 1.5;
  const box = size * 0.7;
  const handle = size * 0.34;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          width: handle,
          height: size * 0.22,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: handle / 2,
          borderTopRightRadius: handle / 2,
        }}
      />
      <View
        style={{
          width: box,
          height: size * 0.58,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 5,
          backgroundColor: focused ? color : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: size * 0.06,
        }}>
        <View
          style={{
            width: box * 0.42,
            height: stroke,
            borderRadius: 1,
            backgroundColor: focused ? colors.background : color,
          }}
        />
      </View>
    </View>
  );
}
