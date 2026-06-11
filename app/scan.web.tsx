// Web-only scan screen. React Native Web automatically prefers this `.web.tsx`
// over `scan.tsx`, so the native Expo Go experience is untouched.
//
// Why a separate implementation: expo-camera's web barcode scanning depends on
// the browser BarcodeDetector API, which iOS Safari does NOT implement. Field
// shoppers are on iPhones, so we decode QR codes in JavaScript with jsQR
// (pure JS, works on every browser) over a getUserMedia camera stream.
//
// It reproduces the native guidance state machine (too-far / too-close /
// unsteady / ready → auto-capture) using jsQR's returned corner coordinates,
// then hands the captured frame to the SAME captureStore → confirmation →
// Supabase flow as native.
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import jsQR from 'jsqr';
import { setCaptureResult } from '../store/captureStore';
import { validateQrData } from '../utils/qrValidation';
import CameraOverlay, { GuidanceState } from '../components/CameraOverlay';
import {
  QR_MIN_WIDTH_FRACTION,
  QR_MAX_WIDTH_FRACTION,
  STABILITY_DURATION_MS,
} from '../constants';

// Downscaled width used for fast jsQR decoding (px). Detection accuracy at this
// size is plenty for on-screen QR overlays; smaller = faster.
const SCAN_CANVAS_WIDTH = 480;
// How often we sample a frame and run detection.
const SCAN_INTERVAL_MS = 120;
// Allowed QR-center movement between samples to count as "steady", as a
// fraction of the scan-canvas width (the native build uses screen points).
const WEB_STABILITY_MOVEMENT_FRACTION = 0.045;
// Consecutive empty samples before we drop back to the "no-qr" state — avoids
// flicker when a frame momentarily fails to decode.
const NO_QR_SAMPLES = 5;

type PermState = 'idle' | 'starting' | 'active' | 'denied' | 'error';

export default function ScanScreenWeb() {
  const [perm, setPerm] = useState<PermState>('idle');
  const [guidanceState, setGuidanceState] = useState<GuidanceState>('no-qr');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isCapturing = useRef(false);
  const stableStartTime = useRef<number | null>(null);
  const lastCenterRef = useRef<{ x: number; y: number } | null>(null);
  const noQrCountRef = useRef(0);

  const stopStream = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    const s = streamRef.current;
    if (s) {
      s.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => stopStream, [stopStream]);

  const triggerCapture = useCallback(
    async (qrData: string) => {
      if (isCapturing.current) return;
      const video = videoRef.current;
      if (!video) return;
      isCapturing.current = true;
      setGuidanceState('capturing');

      // Full-resolution evidence frame.
      let imageUri = '';
      try {
        const cc = document.createElement('canvas');
        cc.width = video.videoWidth || 1280;
        cc.height = video.videoHeight || 720;
        const ctx = cc.getContext('2d');
        if (!ctx) throw new Error('no 2d context');
        ctx.drawImage(video, 0, 0, cc.width, cc.height);
        imageUri = cc.toDataURL('image/jpeg', 0.92);
      } catch {
        isCapturing.current = false;
        setGuidanceState('no-qr');
        return;
      }

      const timestamp = new Date().toISOString();

      // Best-effort GPS — never blocks the capture.
      const location = await new Promise<
        { latitude: number; longitude: number } | undefined
      >((resolve) => {
        if (!('geolocation' in navigator)) return resolve(undefined);
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          () => resolve(undefined),
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
        );
      });

      stopStream();
      setCaptureResult({ imageUri, qrData, timestamp, location });
      router.replace('/confirmation');
    },
    [stopStream]
  );

  const tick = useCallback(() => {
    if (isCapturing.current) return;
    const video = videoRef.current;
    const canvas = scanCanvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

    const cw = SCAN_CANVAS_WIDTH;
    const ch = Math.round((video.videoHeight / video.videoWidth) * cw);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, cw, ch);
    const img = ctx.getImageData(0, 0, cw, ch);
    const code = jsQR(img.data, cw, ch, { inversionAttempts: 'dontInvert' });

    if (!code) {
      noQrCountRef.current += 1;
      if (noQrCountRef.current >= NO_QR_SAMPLES) {
        setGuidanceState('no-qr');
        stableStartTime.current = null;
        lastCenterRef.current = null;
      }
      return;
    }
    noQrCountRef.current = 0;

    if (!validateQrData(code.data).valid) {
      setGuidanceState('no-qr');
      stableStartTime.current = null;
      return;
    }

    const loc = code.location;
    const qrWidthPx = Math.hypot(
      loc.topRightCorner.x - loc.topLeftCorner.x,
      loc.topRightCorner.y - loc.topLeftCorner.y
    );
    const qrFraction = qrWidthPx / cw;

    if (qrFraction < QR_MIN_WIDTH_FRACTION) {
      setGuidanceState('too-far');
      stableStartTime.current = null;
      lastCenterRef.current = null;
      return;
    }
    if (qrFraction > QR_MAX_WIDTH_FRACTION) {
      setGuidanceState('too-close');
      stableStartTime.current = null;
      lastCenterRef.current = null;
      return;
    }

    const center = {
      x: (loc.topLeftCorner.x + loc.bottomRightCorner.x) / 2,
      y: (loc.topLeftCorner.y + loc.bottomRightCorner.y) / 2,
    };
    if (lastCenterRef.current) {
      const dx = Math.abs(center.x - lastCenterRef.current.x) / cw;
      const dy = Math.abs(center.y - lastCenterRef.current.y) / cw;
      if (
        dx > WEB_STABILITY_MOVEMENT_FRACTION ||
        dy > WEB_STABILITY_MOVEMENT_FRACTION
      ) {
        setGuidanceState('unsteady');
        stableStartTime.current = null;
        lastCenterRef.current = center;
        return;
      }
    }
    lastCenterRef.current = center;

    const now = Date.now();
    if (!stableStartTime.current) {
      stableStartTime.current = now;
      setGuidanceState('ready');
      return;
    }
    if (now - stableStartTime.current >= STABILITY_DURATION_MS) {
      triggerCapture(code.data);
    } else {
      setGuidanceState('ready');
    }
  }, [triggerCapture]);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setPerm('error');
      return;
    }
    setPerm('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.muted = true;
        video.setAttribute('playsinline', 'true');
        await video.play().catch(() => {});
      }
      isCapturing.current = false;
      stableStartTime.current = null;
      lastCenterRef.current = null;
      noQrCountRef.current = 0;
      setGuidanceState('no-qr');
      setPerm('active');
      intervalRef.current = setInterval(tick, SCAN_INTERVAL_MS);
    } catch (e: any) {
      const name = e && e.name;
      setPerm(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
    }
  }, [tick]);

  const cancel = useCallback(() => {
    stopStream();
    router.replace('/');
  }, [stopStream]);

  return (
    <View style={styles.container}>
      {/* Raw DOM camera + offscreen scan canvas (react-dom renders these). */}
      {/* @ts-ignore — intrinsic DOM elements under react-native-web */}
      <video
        ref={videoRef as any}
        playsInline
        muted
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          backgroundColor: '#000',
        }}
      />
      {/* @ts-ignore */}
      <canvas ref={scanCanvasRef as any} style={{ display: 'none' }} />

      {perm === 'active' && <CameraOverlay guidanceState={guidanceState} />}

      {perm !== 'active' && (
        <View style={styles.gate}>
          {perm === 'denied' ? (
            <>
              <Text style={styles.gateTitle}>Camera Access Blocked</Text>
              <Text style={styles.gateBody}>
                Enable camera access for this site in your browser settings, then
                reload and try again.
              </Text>
            </>
          ) : perm === 'error' ? (
            <>
              <Text style={styles.gateTitle}>Camera Unavailable</Text>
              <Text style={styles.gateBody}>
                This browser can't open the camera. Use Safari or Chrome over a
                secure (https) connection.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.gateTitle}>Scan a QR Code</Text>
              <Text style={styles.gateBody}>
                Tap below to open the camera, then point it at the QR code on the
                screen. Capture happens automatically.
              </Text>
            </>
          )}
          <TouchableOpacity
            style={styles.gateButton}
            onPress={startCamera}
            disabled={perm === 'starting'}
            activeOpacity={0.85}
          >
            <Text style={styles.gateButtonText}>
              {perm === 'starting'
                ? 'Starting…'
                : perm === 'denied' || perm === 'error'
                ? 'Try Again'
                : 'Open Camera'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={cancel}>
            <Text style={styles.cancelLink}>Go back</Text>
          </TouchableOpacity>
        </View>
      )}

      {perm === 'active' && (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={cancel}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.cancelText}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  gate: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
  },
  gateTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  gateBody: {
    color: '#999',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    maxWidth: 360,
  },
  gateButton: {
    backgroundColor: '#00CC44',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 40,
    marginBottom: 16,
  },
  gateButtonText: { color: '#000', fontSize: 16, fontWeight: '700' },
  cancelLink: { color: '#555', fontSize: 15, marginTop: 8 },
  cancelButton: {
    position: 'absolute',
    top: 24,
    right: 22,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  cancelText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
