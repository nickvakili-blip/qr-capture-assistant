import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { clearCaptureResult } from '../store/captureStore';

export default function HomeScreen() {
  const handleStartScan = () => {
    clearCaptureResult();
    router.push('/scan');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoIcon}>⬛</Text>
          </View>
          <Text style={styles.title}>QR Capture{'\n'}Assistant</Text>
          <Text style={styles.subtitle}>EverPass Field Compliance</Text>
        </View>

        {/* Instructions */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>How to capture</Text>
          {STEPS.map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepNumber}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        {/* CTA */}
        <TouchableOpacity
          style={styles.scanButton}
          onPress={handleStartScan}
          activeOpacity={0.85}
        >
          <Text style={styles.scanButtonText}>Start Scan</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>
          Point your camera at a YouTube QR overlay on screen
        </Text>
      </View>
    </SafeAreaView>
  );
}

const STEPS = [
  'Tap Start Scan to open the camera',
  'Point at the QR code on the TV screen',
  'Hold steady — the app captures automatically',
  'Submit the evidence via email',
];

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  header: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  logoIcon: {
    fontSize: 32,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 36,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  instructionsCard: {
    width: '100%',
    backgroundColor: '#141414',
    borderRadius: 16,
    padding: 20,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#222',
  },
  instructionsTitle: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },
  stepNumber: {
    color: '#888',
    fontSize: 12,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    color: '#CCC',
    fontSize: 15,
    lineHeight: 22,
  },
  scanButton: {
    width: '100%',
    backgroundColor: '#00CC44',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  scanButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  hint: {
    color: '#444',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
