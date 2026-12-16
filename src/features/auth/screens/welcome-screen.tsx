import { useCopy } from '@/i18n/provider';
import { LanguageSelector } from '@/i18n/language-selector';
import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth-context';
import { useAuthNavigation } from '../use-auth-navigation';
import { AccountRoleCard } from '../components/account-role-card';
import { WelcomeVideoBackground } from '../components/welcome-video-background';
import { Brand, Button, Copy, TextAction } from '../components/ui';
import { colors, spacing, screenLayout } from '../theme';

/** The original café-photo layout is preserved in welcome-screen-classic.tsx. */
export default function WelcomeScreen() {
  const t = useCopy();
  const { role, chooseRole, session } = useAuth();
  const insets = useSafeAreaInsets();
  const navigate = useAuthNavigation();
  if (session) return <Redirect href="/account" />;

  return <View style={styles.screen}>
    <StatusBar style="light" /><WelcomeVideoBackground />
    <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top, 24) + 16, paddingBottom: Math.max(insets.bottom, 24) }]} showsVerticalScrollIndicator={false} bounces={false}>
      <View style={styles.shell}>
        <View style={styles.brand}><Brand inverse /></View><LanguageSelector inverse style={{ position: 'absolute', top: 12, end: 0 }} />
        <View style={styles.hero}>
          <View style={styles.heading}><Copy accessibilityRole="header" weight="bold" style={styles.title}>{t("Let’s get you started")}</Copy><Copy tone="muted" weight="medium" style={styles.tagline}>{t("Choose your account type to continue.")}</Copy></View>
        </View>
        <View style={styles.form}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("Account type")} style={styles.options}>
            <AccountRoleCard role="freelancer" selected={role === 'freelancer'} onSelect={chooseRole} />
            <AccountRoleCard role="customer" selected={role === 'customer'} onSelect={chooseRole} />
          </View>
          <View style={styles.actions}><Button label={t("Log in")} variant="primary" icon="arrow-right" onPress={() => navigate('/auth/sign-in')} /><View style={styles.signup}><Copy tone="surface">{t("New here?")}</Copy><TextAction tone="surface" onPress={() => navigate('/auth/sign-up')}>{t("Create account")}</TextAction></View></View>
        </View>
      </View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.dark }, scroll: { flexGrow: 1, paddingHorizontal: screenLayout.horizontalPadding }, shell: { width: '100%', maxWidth: 432, flexGrow: 1, alignSelf: 'center' },
  brand: { alignItems: 'flex-start', paddingTop: spacing.lg }, hero: { flexGrow: 1, paddingTop: spacing.xxl, paddingBottom: spacing.xxl, gap: spacing.xxl },
  heading: { alignItems: 'flex-start', gap: spacing.sm }, title: { fontSize: 34, lineHeight: 44, letterSpacing: -1, color: colors.surface }, tagline: { fontSize: 16, lineHeight: 24, color: colors.soft },
  form: { gap: spacing.md }, options: { gap: spacing.md }, actions: { gap: spacing.lg, paddingTop: spacing.sm }, signup: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: spacing.xs, minHeight: 32 },
});
