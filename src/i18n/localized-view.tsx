import { Platform, View, type ViewProps } from 'react-native';
import { useLanguage } from './provider';

/** Direction must be applied again at modal portal roots. */
export function LocalizedView({ style, ...props }: ViewProps) {
  const { direction, locale } = useLanguage();
  return <View {...props} {...(Platform.OS === 'web' ? { dir: direction, lang: locale } : {})}
    style={[style, Platform.OS !== 'web' && { direction }]} />;
}
