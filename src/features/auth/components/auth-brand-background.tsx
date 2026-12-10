import { Image } from 'expo-image';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors } from '../theme';

/** Static logo backdrop for the login and Create account screens. */
export function AuthBrandBackground() {
  const { width, height } = useWindowDimensions();
  const chainSize = Math.max(width * 2, height * 0.95);

  return <View testID="auth-brand-background" pointerEvents="none" style={styles.background} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <Image source={require('../../../../assets/brand/auth-background.svg')} style={StyleSheet.absoluteFill} contentFit="fill" transition={0} accessible={false} />
    <View style={[styles.chain, { width: chainSize, height: chainSize, marginLeft: -chainSize / 2, marginTop: -chainSize / 2 }]}>
      <Image testID="login-large-chain" source={require('../../../../assets/brand/auth-connection-mark.svg')} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} accessible={false} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  background: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', backgroundColor: colors.background },
  chain: { position: 'absolute', left: '50%', top: '54%', transform: [{ rotate: '-12deg' }], opacity: 0.065 },
});
