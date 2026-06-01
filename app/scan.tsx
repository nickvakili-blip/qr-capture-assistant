import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  Alert,
  Animated,
  PanResponder,
} from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { setCaptureResult } from '../store/captureStore';
import { validateQrData } from '../utils/qrValidation';
import CameraOverlay, { GuidanceState } from '../components/CameraOverlay';
import {
  QR_MIN_WIDTH_FRACTION,
  QR_MAX_WIDTH_FRACTION,
  STABILITY_DURATION_MS,
  STABILITY_MOVEMENT_THRESHOLD,
  SCAN_THROTTLE_MS,
  NO_QR_RESET_DELAY_MS,
} from '../constants';

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [guidanceState, setGuidanceState] = useState<GuidanceState>('no-qr');
  const [zoom, setZoom] = useState(0);

  const cameraRef = useRef<CameraView>(null);
  const isCapturing = useRef(false);
  const lastScanTime = useRef(0);
  const stableStartTime = useRef<number | null>(null);
  const lastBoundsRef = useRef<BarcodeScanningResult['bounds'] | null>(null);
  const noQrTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const zoomRef = useRef(0);
  const pinchStartDistanceRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(0);
  const zoomIndicatorOpacity = useRef(new Animated.Value(0)).current;
  const zoomHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { width: screenWidth } = useWindowDimensions();
  const QR_MIN_WIDTH = screenWidth * QR_MIN_WIDTH_FRACTION;
  const QR_MAX_WIDTH = screenWidth * QR_MAX_WIDTH_FRACTION;

  function showZoomBadge() {
    if (zoomHideTimerRef.current) clearTimeout(zoomHideTimerRef.current);
    zoomIndicatorOpacity.setValue(1);
    zoomHideTimerRef.current = setTimeout(() => {
      Animated.timing(zoomIndicatorOpacity, { toValue: 0, duration: 500, useNativeDriver: true }).start();
    }, 1200);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (e) => e.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponder: (e) => e.nativeEvent.touches.length === 2,
      onPanResponderGrant: (e) => {
        const t = e.nativeEvent.touches;
        if (t.length >= 2) {
          const dx = t[1].pageX - t[0].pageX;
          const dy = t[1].pageY - t[0].pageY;
          pinchStartDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
          pinchStartZoomRef.current = zoomRef.current;
        }
      },
      onPanResponderMove: (e) => {
        const t = e.nativeEvent.touches;
        if (t.length < 2 || pinchStartDistanceRef.current === null) return;
        const dx = t[1].pageX - t[0].pageX;
        const dy = t[1].pageY - t[0].pageY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const scale = dist / pinchStartDistanceRef.current;
        const newZoom = Math.min(1, Math.max(0, pinchStartZoomRef.current + (scale - 1) * 0.8));
        zoomRef.current = newZoom;
        setZoom(newZoom);
        showZoomBadge();
      },
      onPanResponderRelease: () => { pinchStartDistanceRef.current = null; },
      onPanResponderTerminate: () => { pinchStartDistanceRef.current = null; },
    })
  ).current;

  const scheduleNoQrReset = useCallback(() => {
    if (noQrTimerRef.current) clearTimeout(noQrTimerRef.current);
    noQrTimerRef.current = setTimeout(() => {
      if (!isCapturing.current) {
        setGuidanceState('no-qr');
        stableStartTime.current = null;
        lastBoundsRef.current = null;
      }
    }, NO_QR_RESET_DELAY_MS);
  }, []);

  const triggerCapture = useCallback(
    async (qrData: string) => {
      if (isCapturing.current || !cameraRef.current) return;
      isCapturing.current = true;
      setGuidanceState('capturing');

      try {
        const photo = await cameraRef.current.takePictureAsync({ quality: 0.92, skipProcessing: false });
        const timestamp = new Date().toISOString();

        let location: { latitude: number; longitude: number } | undefined;
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            location = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          }
        } catch { }

        setCaptureResult({ imageUri: photo.uri, qrData, timestamp, location });
        router.replace('/confirmation');
      } catch {
        isCapturing.current = false;
        setGuidanceState('no-qr');
        Alert.alert('Capture failed', 'Could not take photo. Please try again.');
      }
    },
    []
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (isCapturing.current) return;

      const now = Date.now();
      if (now - lastScanTime.current < SCAN_THROTTLE_MS) return;
      lastScanTime.current = now;

      scheduleNoQrReset();

      const { bounds, data } = result;
      const validation = validateQrData(data);
      if (!validation.valid) {
        setGuidanceState('no-qr');
        stableStartTime.current = null;
        return;
      }

      const qrWidth = bounds.size.width;

      if (qrWidth < QR_MIN_WIDTH) {
        setGuidanceState('too-far');
        stableStartTime.current = null;
        lastBoundsRef.current = bounds;
        return;
      }

      if (qrWidth > QR_MAX_WIDTH_FRACTION) {
        setGuidanceState('too-close');
        stableStartTime.current = null;
        lastBoundsRef.current = bounds;
        return;
      }

      if (lastBoundsRef.current) {
        const dx = Math.abs(bounds.origin.x - lastBoundsRef.current.origin.x);
        const dy = Math.abs(bounds.origin.y - lastBoundsRef.current.origin.y);
        if (dx > STABILITY_MOVEMENT_THRESHOLD || dy > STABILITY_MOVEMENT_THRESHOLD) {
          setGuidanceState('unsteady');
          stableStartTime.current = null;
          lastBoundsRef.current = bounds;
          return;
        }
      }

      lastBoundsRef.current = bounds;

      if (!stableStartTime.current) {
        stableStartTime.current = now;
        setGuidanceState('ready');
        return;
      }

      const stableDuration = now - stableStartTime.current;
      if (stableDuration >= STABILITY_DURATION_MS) {
        triggerCapture(data);
      } else {
        setGuidanceState('ready');
      }
    },
    [QR_MIN_WIDTH, QR_MAX_WIDTH, scheduleNoQrReset, triggerCapture]
  );

  useEffect(() => {
    return () => {
      if (noQrTimerRef.current) clearTimeout(noQrTimerRef.current);
      if (zoomHideTimerRef.current) clearTimeout(zoomHideTimerRef.current);
    };
  }, []);

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionBody}>Camera access is required to detect and capture QR code compliance evidence.</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.cancelLink}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const zoomLabel = `${(1 + zoom * 4).toFixed(1)}×`;

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFillObject}
        facing="back"
        zoom={zoom}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={!isCapturing.current ? handleBarcodeScanned : undefined}
      />
      <CameraOverlay guidanceState={guidanceState} />
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={() => router.replace('/')}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.cancelText}>✕</Text>
      </TouchableOpacity>
      <Animated.View style={[styles.zoomBadge, { opacity: zoomIndicatorOpacity }]}>
        <Text style={styles.zoomBadgeText}>{zoomLabel}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  permissionContainer: { flex: 1, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center', padding: 36 },
  permissionTitle: { color: '#FFF', fontSize: 22, fontWeight: '700', textAlign: 'center', marginBottom: 12 },
  permissionBody: { color: '#999', fontSize: 16, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
  permissionButton: { backgroundColor: '#00CC44', borderRadius: 12, paddingVertical: 16, paddingHorizontal: 32, marginBottom: 16 },
  permissionButtonText: { color: '#000', fontSize: 16, fontWeight: '700' },
  cancelLink: { color: '#555', fontSize: 15, marginTop: 8 },
  cancelButton: { position: 'absolute', top: 60, right: 22, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  cancelText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  zoomBadge: { position: 'absolute', bottom: 48, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  zoomBadgeText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
});