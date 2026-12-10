import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import LaunchScreen from '@/features/auth/screens/launch-screen';
import { colors } from '@/features/auth/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function StartupShell({ fontsReady }: { fontsReady: boolean }) {
  const { restoring } = useAuth();
  const [launched, setLaunched] = useState(false);
  const complete = useCallback(() => setLaunched(true), []);
  const onLayout = useCallback(() => { void SplashScreen.hideAsync().catch(() => {}); }, []);
  const starting = !launched || !fontsReady || restoring;
  return <View style={styles.screen} onLayout={onLayout}>
    {fontsReady && <View style={styles.screen} accessibilityElementsHidden={starting} importantForAccessibility={starting ? 'no-hide-descendants' : 'auto'}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'slide_from_right' }} />
    </View>}
    {starting && <LaunchScreen ready={fontsReady && !restoring} onComplete={complete} />}
  </View>;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ManropeRegular: require('../../assets/fonts/manrope-400.ttf'),
    ManropeMedium: require('../../assets/fonts/manrope-500.ttf'),
    ManropeSemibold: require('../../assets/fonts/manrope-600.ttf'),
    ManropeBold: require('../../assets/fonts/manrope-700.ttf'),
  });
  return <SafeAreaProvider><StatusBar style="dark" /><AuthProvider><StartupShell fontsReady={loaded || Boolean(error)} /></AuthProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } });
