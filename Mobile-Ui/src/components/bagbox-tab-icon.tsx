import Svg, { Path, Rect } from 'react-native-svg';

export const BAGBOX_GREEN = '#111111';

export function BagboxTabIcon({
  color = BAGBOX_GREEN,
  size,
}: {
  color?: string;
  size: number;
}) {
  const detail = color === '#FFFFFF' || color === '#fff' ? '#111111' : '#FFFFFF';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="BagBox">
      <Path
        d="M9 7.1V5.4C9 4.3 9.9 3.4 11 3.4h2c1.1 0 2 .9 2 2v1.7"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        fill="none"
      />
      <Rect x="3" y="7.1" width="18" height="13.2" rx="2.2" fill={color} />
      <Path d="M3 11.4h18" stroke={detail} strokeWidth={1.2} opacity={0.55} />
      <Rect x="10.4" y="10.5" width="3.2" height="2.6" rx="0.6" fill={detail} opacity={0.9} />
    </Svg>
  );
}
