import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth-context';
import { useAuthNavigation } from '../use-auth-navigation';
import { AccountSwitch, Button, Copy, TextAction } from '../components/ui';
import { colors } from '../theme';

export default function ClassicWelcomeScreen() {
  const { role, chooseRole, session } = useAuth();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigate = useAuthNavigation();
  if (session) return <Redirect href="/account" />;

  return <View style={styles.screen}>
    <StatusBar style="light" />
    <View style={styles.shell}>
      <Image source={require('../../../../assets/brand/welcome-cafe.png')} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, minHeight: height, justifyContent: 'flex-end' }} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom + 12, 46) }]}>
          <Copy accessibilityRole="header" weight="bold" style={styles.title}>Welcome to Reffer Me</Copy>
          <Copy weight="medium" tone="muted" style={styles.subtitle}>Select your account type to continue.</Copy>
          <AccountSwitch value={role} onChange={chooseRole} />
          <View style={styles.actions}>
            <Button label="Log in" onPress={() => navigate('/auth/sign-in')} />
            <TextAction onPress={() => navigate('/auth/sign-up')}>Create account</TextAction>
          </View>
        </View>
      </ScrollView>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  panel: { backgroundColor: colors.background, borderTopLeftRadius: 29, borderTopRightRadius: 29, paddingTop: 33, paddingHorizontal: 30, gap: 17 },
  title: { fontSize: 28, lineHeight: 38 }, subtitle: { fontSize: 15, lineHeight: 20 }, actions: { gap: 12 },
});
