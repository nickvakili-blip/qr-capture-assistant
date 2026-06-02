import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { getCaptureResult, clearCaptureResult } from '../store/captureStore';
import { submitCapture } from '../utils/apiSubmit';
import { truncateQrData, isYouTubeUrl } from '../utils/qrValidation';

export default function ConfirmationScreen() {
  const result = getCaptureResult();
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [shopperId, setShopperId] = useState('');
  const [siteId, setSiteId] = useState('');
  const shopperInputRef = useRef<TextInput>(null);
  const siteInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!result) router.replace('/');
  }, [result]);

  useEffect(() => {
    const timer = setTimeout(() => shopperInputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!result) return null;

  const { imageUri, qrData, timestamp, location } = result;
  const isYT = isYouTubeUrl(qrData);
  const formattedTime = new Date(timestamp).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

  const canSubmit = shopperId.trim().length > 0 && siteId.trim().length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setStatus('submitting');
    const res = await submitCapture(result, shopperId.trim(), siteId.trim());
    if (res === 'success') {
      setStatus('success');
    } else {
      setStatus('error');
      Alert.alert('Submission failed', 'Could not submit. Please check your connection and try again.');
    }
  };

  const submitted = status === 'success';

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Capture confirmed badge */}
          <View style={styles.capturedBadge}>
            <View style={styles.capturedDot} />
            <Text style={styles.capturedText}>QR Captured — {formattedTime}</Text>
          </View>

          {/* ── SHOPPER ID ── */}
          <Text style={styles.fieldLabel}>SHOPPER ID</Text>
          <TextInput
            ref={shopperInputRef}
            style={[styles.fieldInput, shopperId.trim().length > 0 && styles.fieldInputFilled, submitted && styles.fieldInputDone]}
            value={shopperId}
            onChangeText={setShopperId}
            placeholder="Enter your Shopper ID"
            placeholderTextColor="#444"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => siteInputRef.current?.focus()}
            editable={!submitted}
          />

          {/* ── SITE ID ── */}
          <Text style={[styles.fieldLabel, { marginTop: 16 }]}>SITE ID</Text>
          <TextInput
            ref={siteInputRef}
            style={[styles.fieldInput, siteId.trim().length > 0 && styles.fieldInputFilled, submitted && styles.fieldInputDone]}
            value={siteId}
            onChangeText={setSiteId}
            placeholder="Enter your Site ID"
            placeholderTextColor="#444"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            editable={!submitted}
          />

          {/* ── SUBMIT ── */}
          <View style={styles.submitRow}>
            {!submitted ? (
              <TouchableOpacity
                style={[styles.submitButton, (!canSubmit || status === 'submitting') && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={!canSubmit || status === 'submitting'}
                activeOpacity={0.85}
              >
                {status === 'submitting'
                  ? <ActivityIndicator color="#000" />
                  : <Text style={styles.submitButtonText}>Submit</Text>}
              </TouchableOpacity>
            ) : (
              <View style={styles.submittedBanner}>
                <Text style={styles.submittedText}>✓ Evidence submitted</Text>
              </View>
            )}
            {status === 'error' && (
              <Text style={styles.errorHint}>Submission failed — check your connection and try again.</Text>
            )}
            {!submitted && !canSubmit && (
              <Text style={styles.hintText}>Fill in both fields above to submit</Text>
            )}
          </View>

          {/* ── CAPTURE IMAGE ── */}
          <Image source={{ uri: imageUri }} style={styles.captureImage} resizeMode="cover" />

          {/* ── QR DATA ── */}
          <View style={styles.dataCard}>
            <View style={styles.dataRow}>
              <Text style={styles.dataLabel}>QR DATA</Text>
              {isYT && <View style={styles.ytBadge}><Text style={styles.ytBadgeText}>YouTube</Text></View>}
            </View>
            <Text style={styles.dataValue} selectable>{truncateQrData(qrData)}</Text>
            <View style={styles.divider} />
            <Text style={styles.dataLabel}>TIMESTAMP</Text>
            <Text style={styles.dataValue}>{timestamp}</Text>
            {location && (<>
              <View style={styles.divider} />
              <Text style={styles.dataLabel}>GPS LOCATION</Text>
              <Text style={styles.dataValue}>{location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}</Text>
            </>)}
          </View>

          {/* ── SECONDARY ACTIONS ── */}
          <View style={styles.secondaryActions}>
            <TouchableOpacity
              style={styles.scanAgainButton}
              onPress={() => { clearCaptureResult(); router.replace('/scan'); }}
              activeOpacity={0.85}
            >
              <Text style={styles.scanAgainText}>Scan Again</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { clearCaptureResult(); router.replace('/'); }}>
              <Text style={styles.homeLink}>Back to home</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  scroll: { padding: 24, paddingBottom: 48 },

  capturedBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 28, marginTop: 4 },
  capturedDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00CC44', marginRight: 8 },
  capturedText: { color: '#666', fontSize: 13, fontWeight: '500' },

  fieldLabel: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  fieldInput: {
    backgroundColor: '#141414',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    color: '#FFF',
    fontSize: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  fieldInputFilled: { borderColor: '#00CC44' },
  fieldInputDone: { opacity: 0.6 },

  submitRow: { marginTop: 24, marginBottom: 28 },
  submitButton: { backgroundColor: '#00CC44', borderRadius: 14, paddingVertical: 18, alignItems: 'center' },
  submitButtonDisabled: { opacity: 0.35 },
  submitButtonText: { color: '#000', fontSize: 18, fontWeight: '800', letterSpacing: 0.3 },
  submittedBanner: { backgroundColor: '#0D2A1A', borderRadius: 14, paddingVertical: 18, alignItems: 'center', borderWidth: 1, borderColor: '#1A5C2E' },
  submittedText: { color: '#00CC44', fontSize: 17, fontWeight: '700' },
  errorHint: { color: '#FF4444', fontSize: 13, textAlign: 'center', marginTop: 10 },
  hintText: { color: '#444', fontSize: 13, textAlign: 'center', marginTop: 10 },

  captureImage: { width: '100%', height: 200, borderRadius: 14, backgroundColor: '#111', marginBottom: 16 },
  dataCard: { backgroundColor: '#141414', borderRadius: 14, padding: 18, marginBottom: 24, borderWidth: 1, borderColor: '#222' },
  dataRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  dataLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', flex: 1 },
  ytBadge: { backgroundColor: '#FF0000', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  ytBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  dataValue: { color: '#DDD', fontSize: 14, lineHeight: 20, fontFamily: 'monospace' },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 14 },

  secondaryActions: { gap: 10 },
  scanAgainButton: { backgroundColor: '#1A1A1A', borderRadius: 14, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A2A' },
  scanAgainText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  homeLink: { color: '#444', fontSize: 14, textAlign: 'center', paddingVertical: 8 },
});