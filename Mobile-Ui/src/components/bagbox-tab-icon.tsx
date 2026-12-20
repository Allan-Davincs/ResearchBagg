import Svg, { Path } from 'react-native-svg';

export const BAGBOX_GREEN = '#55F483';

export function BagboxTabIcon({
  color = BAGBOX_GREEN,
  size,
}: {
  color?: string;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="BagBox">
      <Path fill={color} d="M12 1.2 3.2 5.8 2.4 9.2 10.8 13.4 11.5 9.6 6 6.8Z" />
      <Path fill={color} d="M12 1.2 20.8 5.8 21.6 9.2 13.2 13.4 12.5 9.6 18 6.8Z" />
      <Path fill={color} d="M2 10.2 11.35 14.8 11.35 21.6 12 23.2 2 18Z" />
      <Path fill={color} d="M22 10.2 12.65 14.8 12.65 21.6 12 23.2 22 18Z" />
    </Svg>
  );
}
