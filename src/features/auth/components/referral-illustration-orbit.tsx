import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { Icon, type IconName } from './icon';

function ReferralNode({ icon, position }: { icon: IconName; position: 'person' | 'business' }) {
  return <View style={[styles.node, styles[position]]}><Icon name={icon} size={25} /></View>;
}

/** Existing brand artwork and shared icons; decorative only. */
export function OrbitReferralIllustration() {
  return <View style={styles.art} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <View style={styles.outerRing} /><View style={styles.innerRing} /><View style={styles.connection} />
    <View style={styles.symbol}><Image source={require('../../../../assets/brand/splash-symbol-duotone.svg')} style={styles.image} contentFit="contain" transition={0} accessible={false} /></View>
    <ReferralNode icon="users" position="person" /><ReferralNode icon="briefcase" position="business" />
    <View style={styles.reward}><Icon name="check" size={18} /></View>
    <View style={[styles.dot, styles.dotOne]} /><View style={[styles.dot, styles.dotTwo]} />
  </View>;
}

const styles = StyleSheet.create({
  art: { width: 280, height: 196, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  outerRing: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: colors.border },
  innerRing: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: colors.soft },
  connection: { position: 'absolute', width: 216, height: 1, borderTopWidth: 1.5, borderColor: colors.muted, borderStyle: 'dashed', transform: [{ rotate: '-24deg' }] },
  symbol: { backgroundColor: colors.background, padding: 8, borderRadius: 26, transform: [{ rotate: '-8deg' }] }, image: { width: 72, height: 72 },
  node: { position: 'absolute', width: 58, height: 58, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  person: { left: 9, top: 107, transform: [{ rotate: '-10deg' }] }, business: { right: 9, top: 30, transform: [{ rotate: '10deg' }] },
  reward: { position: 'absolute', right: 76, bottom: 15, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, borderWidth: 4, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent }, dotOne: { left: 70, top: 29 }, dotTwo: { right: 30, bottom: 36, width: 5, height: 5, backgroundColor: colors.brand },
});
