import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

export type IconName = 'arrow-left' | 'arrow-right' | 'check' | 'eye' | 'eye-off' | 'chevron-down' | 'upload' | 'file' | 'close' | 'shield' | 'briefcase' | 'users' | 'mail' | 'lock' | 'clock';

export function Icon({ name, size = 22, color = colors.brand, strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const paths: Partial<Record<IconName, string>> = {
    'arrow-left': 'm12 19-7-7 7-7M5 12h14',
    'arrow-right': 'm12 5 7 7-7 7M5 12h14',
    check: 'm5 12 4 4L19 6',
    'chevron-down': 'm6 9 6 6 6-6',
    close: 'm6 6 12 12M6 18 18 6',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M8 13h8M8 17h5',
    shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-4-10 3 3 5-6',
    briefcase: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12a20 20 0 0 0 18 0M12 12v3',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    mail: 'm3 5 9 7 9-7',
    lock: 'M7 11V7a5 5 0 0 1 10 0v4M12 15v2',
    clock: 'M12 6v6l4 2',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name] && <Path d={paths[name]} />}
      {(name === 'eye' || name === 'eye-off') && <><Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><Circle cx={12} cy={12} r={3} />{name === 'eye-off' && <Path d="m3 3 18 18" />}</>}
      {name === 'briefcase' && <Rect x={3} y={6} width={18} height={15} rx={2} />}
      {name === 'users' && <Circle cx={9} cy={7} r={4} />}
      {name === 'mail' && <Rect x={2} y={4} width={20} height={16} rx={2} />}
      {name === 'lock' && <Rect x={4} y={11} width={16} height={11} rx={2} />}
      {name === 'clock' && <Circle cx={12} cy={12} r={10} />}
    </Svg>
  );
}
