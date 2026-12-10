import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Platform, StyleSheet, View } from 'react-native';

const poster = require('../../../../assets/media/welcome-background.jpg');
const video = require('../../../../assets/media/welcome-background.mp4');

/** The poster and controls never wait for the optional video decoder. */
export function WelcomeVideoBackground() {
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [appState, setAppState] = useState(AppState.currentState);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReducedMotion(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const state = AppState.addEventListener('change', setAppState);
    return () => { active = false; motion.remove(); state.remove(); };
  }, []);
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessible={false} />
    {focused && !reducedMotion && appState === 'active' && <BackgroundVideo />}
    <LinearGradient colors={['rgba(16,47,40,0.74)', 'rgba(16,47,40,0.28)', 'rgba(16,47,40,0.88)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
  </View>;
}

function BackgroundVideo() {
  const [opacity] = useState(() => new Animated.Value(0));
  const started = useRef(false);
  const fade = useRef<Animated.CompositeAnimation | null>(null);
  const player = useVideoPlayer(video, instance => {
    instance.muted = true;
    instance.loop = true;
    instance.audioMixingMode = 'mixWithOthers';
    instance.staysActiveInBackground = false;
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') player.play();
    if (status === 'error') { fade.current?.stop(); opacity.setValue(0); }
  });
  useEffect(() => {
    // Web attaches its video element after the player setup callback.
    if (player.status === 'readyToPlay') player.play();
    return () => { fade.current?.stop(); };
  }, [player]);
  const firstFrame = () => {
    if (started.current) return;
    started.current = true;
    fade.current = Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: Platform.OS !== 'web' });
    fade.current.start();
  };
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
    <VideoView testID="welcome-background-video" player={player} style={[StyleSheet.absoluteFill, styles.video]} contentFit="cover" nativeControls={false} fullscreenOptions={{ enable: false }} allowsPictureInPicture={false} playsInline surfaceType="textureView" onFirstFrameRender={firstFrame} />
  </Animated.View>;
}

const styles = StyleSheet.create({ video: { width: '100%', height: '100%' } });
