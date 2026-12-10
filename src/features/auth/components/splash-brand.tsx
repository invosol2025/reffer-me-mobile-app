import { Image } from 'expo-image';
import { useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

/** Original artwork from Splash-1, Splash-2 and Splash-3; no icon substitution. */
export function SplashBrand({ growth, reveal, onReady }: { growth: Animated.Value; reveal: Animated.Value; onReady: () => void }) {
  const loaded = useRef(new Set<string>());
  const settled = (name: string) => { loaded.current.add(name); if (loaded.current.size === 4) onReady(); };
  const whiteScale = growth.interpolate({ inputRange: [0, 1], outputRange: [2 / 3, 1] });
  return <View style={styles.center}>
    <Animated.View style={[styles.symbol, { transform: [{ translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, -74] }) }] }]}>
      <Animated.View testID="splash-symbol-small" style={[styles.small, { opacity: growth.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: growth.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }]}>
        <Image source={require('../../../../assets/brand/splash-symbol-small.svg')} style={styles.smallImage} contentFit="contain" transition={0} accessible={false} onLoad={() => settled('small')} onError={() => settled('small')} />
      </Animated.View>
      <Animated.View testID="splash-symbol-white" style={[StyleSheet.absoluteFill, { opacity: growth, transform: [{ scale: whiteScale }] }]}>
        <Image source={require('../../../../assets/brand/splash-symbol.svg')} style={styles.symbolImage} contentFit="contain" transition={0} accessible={false} onLoad={() => settled('white')} onError={() => settled('white')} />
      </Animated.View>
      <Animated.View testID="splash-symbol-duotone" style={[StyleSheet.absoluteFill, { opacity: reveal, transform: [{ scale: whiteScale }] }]}>
        <Image source={require('../../../../assets/brand/splash-symbol-duotone.svg')} style={styles.symbolImage} contentFit="contain" transition={0} accessible={false} onLoad={() => settled('duotone')} onError={() => settled('duotone')} />
      </Animated.View>
    </Animated.View>
    <Animated.View testID="splash-wordmark" style={[styles.wordmark, { opacity: reveal }]}>
      <Image source={require('../../../../assets/brand/splash-wordmark.svg')} style={styles.wordmarkImage} contentFit="contain" transition={0} accessibilityLabel="Reffer Me" onLoad={() => settled('wordmark')} onError={() => settled('wordmark')} />
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  center: { position: 'absolute', top: '50%', left: '50%', width: 220, height: 72, marginLeft: -110, marginTop: -36 },
  symbol: { position: 'absolute', left: 74, top: 0, width: 72, height: 72 },
  small: { position: 'absolute', left: 12, top: 12, width: 48, height: 48 },
  smallImage: { width: 48, height: 48 }, symbolImage: { width: 72, height: 72 },
  // Figma wordmark ink bounds relative to the final icon at (91, 401).
  wordmark: { position: 'absolute', left: 84.1, top: 24.95 }, wordmarkImage: { width: 130, height: 23 },
});
