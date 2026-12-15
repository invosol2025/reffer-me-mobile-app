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
    <BackgroundVideo active={focused && !reducedMotion && appState === 'active'} />
    <LinearGradient colors={['rgba(16,47,40,0.74)', 'rgba(16,47,40,0.28)', 'rgba(16,47,40,0.88)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
  </View>;
}

function BackgroundVideo({ active }: { active: boolean }) {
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
    if (status === 'readyToPlay' && active) player.play();
    if (status === 'error') { fade.current?.stop(); opacity.setValue(0); }
  });
  useEffect(() => {
    // Keep one player for the screen lifetime: blur/background only detach the view
    // and pause playback, rather than releasing a player during native view updates.
    if (active && player.status === 'readyToPlay') player.play();
    else {
      player.pause();
      if (!active) { fade.current?.stop(); opacity.setValue(0); started.current = false; }
    }
    return () => { fade.current?.stop(); player.pause(); };
  }, [active, opacity, player]);
  const firstFrame = () => {
    if (started.current) return;
    started.current = true;
    fade.current = Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: Platform.OS !== 'web' });
    fade.current.start();
  };
  if (!active) return null;
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
    <VideoView testID="welcome-background-video" player={player} style={[StyleSheet.absoluteFill, styles.video]} contentFit="cover" nativeControls={false} fullscreenOptions={{ enable: false }} allowsPictureInPicture={false} playsInline surfaceType="textureView" onFirstFrameRender={firstFrame} />
  </Animated.View>;
}

const styles = StyleSheet.create({ video: { width: '100%', height: '100%' } });
