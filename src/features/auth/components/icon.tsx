import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useLanguage } from '../../../i18n/provider';
import { colors } from '../theme';

export type IconName = 'phone' | 'whatsapp' | 'plus' | 'user' | 'log-out' | 'arrow-left' | 'arrow-right' | 'check' | 'eye' | 'eye-off' | 'chevron-down' | 'upload' | 'file' | 'close' | 'shield' | 'briefcase' | 'users' | 'mail' | 'lock' | 'clock' | 'calendar' | 'globe';

export function Icon({ name, size = 22, color = colors.brand, strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const { direction } = useLanguage();
  const mirrored = direction === 'rtl' && (name === 'arrow-left' || name === 'arrow-right' || name === 'log-out');
  const paths: Partial<Record<IconName, string>> = {
    plus: 'M12 5v14M5 12h14',
    phone: 'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 18a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 3.2 2 2 0 0 1 4.1 1h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z',
    whatsapp: 'M 17.415 14.382 C 17.118 14.233 15.657 13.515 15.385 13.415 C 15.112 13.316 14.914 13.267 14.715 13.565 C 14.518 13.862 13.948 14.531 13.775 14.729 C 13.602 14.928 13.428 14.952 13.131 14.804 C 12.834 14.654 11.876 14.341 10.741 13.329 C 9.858 12.541 9.261 11.568 9.088 11.27 C 8.915 10.973 9.07 10.812 9.218 10.664 C 9.352 10.531 9.516 10.317 9.664 10.144 C 9.813 9.97 9.862 9.846 9.962 9.647 C 10.061 9.449 10.012 9.276 9.937 9.127 C 9.862 8.978 9.268 7.515 9.021 6.92 C 8.779 6.341 8.534 6.42 8.352 6.41 C 8.179 6.402 7.981 6.4 7.782 6.4 C 7.584 6.4 7.262 6.474 6.99 6.772 C 6.718 7.069 5.95 7.788 5.95 9.251 C 5.95 10.713 7.015 12.126 7.163 12.325 C 7.312 12.523 9.259 15.525 12.24 16.812 C 12.949 17.118 13.502 17.301 13.934 17.437 C 14.646 17.664 15.294 17.632 15.805 17.555 C 16.376 17.47 17.563 16.836 17.811 16.142 C 18.059 15.448 18.059 14.853 17.984 14.729 C 17.91 14.605 17.713 14.531 17.415 14.382 Z M 11.993 21.785 L 11.989 21.785 C 10.219 21.785 8.481 21.309 6.958 20.407 L 6.597 20.193 L 2.856 21.175 L 3.854 17.527 L 3.619 17.153 C 2.629 15.577 2.106 13.754 2.109 11.893 C 2.11 6.443 6.545 2.009 11.997 2.009 C 14.637 2.009 17.119 3.039 18.985 4.907 C 19.906 5.824 20.635 6.914 21.132 8.114 C 21.629 9.315 21.882 10.602 21.878 11.901 C 21.875 17.351 17.441 21.785 11.993 21.785 Z M 20.406 3.488 C 19.304 2.379 17.993 1.5 16.549 0.901 C 15.105 0.302 13.556 -0.004 11.993 0 C 5.438 0 0.103 5.335 0.1 11.892 C 0.1 13.988 0.647 16.034 1.688 17.837 L 0 24 L 6.305 22.346 C 8.049 23.296 10.002 23.794 11.988 23.794 L 11.993 23.794 C 18.547 23.794 23.883 18.459 23.886 11.901 C 23.891 10.338 23.586 8.79 22.988 7.346 C 22.391 5.902 21.513 4.591 20.406 3.488 Z',
    user: 'M19 21v-2a7 7 0 0 0-14 0v2',
    'log-out': 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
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
    globe: 'M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
    clock: 'M12 6v6l4 2',
    calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={mirrored && { transform: [{ scaleX: -1 }] }} aria-hidden>
      {paths[name] && <Path d={paths[name]} fill={name === 'whatsapp' ? color : 'none'} stroke={name === 'whatsapp' ? 'none' : color} />}
      {(name === 'eye' || name === 'eye-off') && <><Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><Circle cx={12} cy={12} r={3} />{name === 'eye-off' && <Path d="m3 3 18 18" />}</>}
      {name === 'briefcase' && <Rect x={3} y={6} width={18} height={15} rx={2} />}
      {name === 'users' && <Circle cx={9} cy={7} r={4} />}
      {name === 'mail' && <Rect x={2} y={4} width={20} height={16} rx={2} />}
      {name === 'lock' && <Rect x={4} y={11} width={16} height={11} rx={2} />}
      {name === 'user' && <Circle cx={12} cy={7} r={4} />}
      {name === 'globe' && <Circle cx={12} cy={12} r={9} />}
      {name === 'clock' && <Circle cx={12} cy={12} r={10} />}
    </Svg>
  );
}
