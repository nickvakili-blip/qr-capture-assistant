import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
} from 'react-native';

export type GuidanceState =
  | 'no-qr'
  | 'too-far'
  | 'too-close'
  | 'unsteady'
  | 'ready'
  | 'capturing';

interface Props {
  guidanceState: GuidanceState;
}

const GUIDANCE_CONFIG: Record<
  GuidanceState,
  { message: string; color: string; icon: string }
> = {
  'no-qr':     { message: 'Point camera at QR code',  color: '#444',   icon: '⬛' },
  'too-far':   { message: 'Move closer ↑',             color: '#E07000', icon: '🔍' },
  'too-close': { message: 'Back up slightly ↓',        color: '#E07000', icon: '🔍' },
  'unsteady':  { message: 'Hold steady...',            color: '#E07000', icon: '⚠️' },
  'ready':     { message: 'Hold steady — capturing',   color: '#00AA44', icon: '✓' },
  'capturing': { message: 'Capturing...',              color: '#FFFFFF', icon: '📸' },
};

const VIEWFINDER_SIZE_FRACTION = 0.68;
const CORNER_SIZE = 24;
const CORNER_WIDTH = 3;

interface CornerProps {
  top?: boolean;
  left?: boolean;
  color: string;
}

function CornerBracket({ top = true, left = true, color }: CornerProps) {
  return (
    <View
      style={[
        styles.corner,
        top ? styles.cornerTop : styles.cornerBottom,
        left ? styles.cornerLeft : styles.cornerRight,
        {
          borderTopWidth: top ? CORNER_WIDTH : 0,
          borderBottomWidth: top ? 0 : CORNER_WIDTH,
          borderLeftWidth: left ? CORNER_WIDTH : 0,
          borderRightWidth: left ? 0 : CORNER_WIDTH,
          borderColor: color,
        },
      ]}
    />
  );
}

export default function CameraOverlay({ guidanceState }: Props) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const config = GUIDANCE_CONFIG[guidanceState];

  const viewfinderSize = screenWidth * VIEWFINDER_SIZE_FRACTION;
  const viewfinderLeft = (screenWidth - viewfinderSize) / 2;
  const viewfinderTop = (screenHeight - viewfinderSize) / 2 - 40;

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (guidanceState === 'ready') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.4, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [guidanceState, pulseAnim]);

  const flashAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (guidanceState === 'capturing') {
      Animated.sequence([
        Animated.timing(flashAnim, { toValue: 0.6, duration: 80, useNativeDriver: true }),
        Animated.timing(flashAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    }
  }, [guidanceState, flashAnim]);

  const borderColor =
    guidanceState === 'no-qr' ? 'rgba(255,255,255,0.25)' : config.color;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      <View style={[styles.overlayPanel, { height: viewfinderTop, top: 0, left: 0, right: 0 }]} />
      <View style={[styles.overlayPanel, { top: viewfinderTop, left: 0, width: viewfinderLeft, height: viewfinderSize }]} />
      <View style={[styles.overlayPanel, { top: viewfinderTop, left: viewfinderLeft + viewfinderSize, right: 0, height: viewfinderSize }]} />
      <View style={[styles.overlayPanel, { top: viewfinderTop + viewfinderSize, left: 0, right: 0, bottom: 0 }]} />

      <Animated.View style={[styles.viewfinder, { width: viewfinderSize, height: viewfinderSize, left: viewfinderLeft, top: viewfinderTop, opacity: pulseAnim }]}>
        <CornerBracket top left color={borderColor} />
        <CornerBracket top left={false} color={borderColor} />
        <CornerBracket top={false} left color={borderColor} />
        <CornerBracket top={false} left={false} color={borderColor} />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFillObject, { backgroundColor: '#fff', opacity: flashAnim }]} />

      <View style={[styles.statusContainer, { top: viewfinderTop + viewfinderSize + 28 }]}>
        <View style={[styles.statusPill, { backgroundColor: guidanceState === 'capturing' ? 'rgba(0,0,0,0.75)' : config.color + 'EE' }]}>
          <Text style={styles.statusText}>{config.message}</Text>
        </View>
      </View>

      <View style={styles.topLabelContainer}>
        <Text style={styles.topLabel}>EverPass ‒ QR Capture</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayPanel: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.62)' },
  viewfinder: { position: 'absolute' },
  corner: { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE },
  cornerTop: { top: 0 },
  cornerBottom: { bottom: 0 },
  cornerLeft: { left: 0 },
  cornerRight: { right: 0 },
  statusContainer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  statusPill: { borderRadius: 24, paddingVertical: 10, paddingHorizontal: 22, maxWidth: '80%' },
  statusText: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center', letterSpacing: 0.3 },
  topLabelContainer: { position: 'absolute', top: 64, left: 0, right: 0, alignItems: 'center' },
  topLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '500', letterSpacing: 0.5 },
});
