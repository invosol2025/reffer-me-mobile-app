import { useFonts } from 'expo-font';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import LaunchScreen from '@/features/auth/screens/launch-screen';
import { colors } from '@/features/auth/theme';

import { LocalizedView } from '@/i18n/localized-view';
import { LanguageProvider, useLanguage } from '@/i18n/provider';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function StartupShell({ fontsReady }: { fontsReady: boolean }) {
  const { restoring } = useAuth();
  const { direction, loaded: localeReady } = useLanguage();
  const [launched, setLaunched] = useState(false);
  const complete = useCallback(() => setLaunched(true), []);
  const onLayout = useCallback(() => { void SplashScreen.hideAsync().catch(() => {}); }, []);
  const starting = !launched || !fontsReady || !localeReady || restoring;
  return <LocalizedView style={styles.screen} onLayout={onLayout}>
    {fontsReady && <View style={styles.screen} accessibilityElementsHidden={starting} importantForAccessibility={starting ? 'no-hide-descendants' : 'auto'}>
      <LocaleProvider direction={direction}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background, ...(Platform.OS !== 'web' ? { direction } : {}) }, animation: direction === 'rtl' ? 'slide_from_left' : 'slide_from_right' }} /></LocaleProvider>
    </View>}
    {starting && <LaunchScreen ready={fontsReady && !restoring && localeReady} onComplete={complete} />}
  </LocalizedView>;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ManropeRegular: require('../../assets/fonts/manrope-400.ttf'),
    ManropeMedium: require('../../assets/fonts/manrope-500.ttf'),
    ManropeSemibold: require('../../assets/fonts/manrope-600.ttf'),
    ManropeBold: require('../../assets/fonts/manrope-700.ttf'),
    NotoSansArabicRegular: require('../../assets/fonts/NotoSansArabic-400.ttf'),
    NotoSansArabicBold: require('../../assets/fonts/NotoSansArabic-700.ttf'),
    NotoSansDevanagariRegular: require('../../assets/fonts/NotoSansDevanagari-400.ttf'),
    NotoSansDevanagariBold: require('../../assets/fonts/NotoSansDevanagari-700.ttf'),
  });
  return <SafeAreaProvider><StatusBar style="dark" /><AuthProvider><LanguageProvider><StartupShell fontsReady={loaded || Boolean(error)} /></LanguageProvider></AuthProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } });
