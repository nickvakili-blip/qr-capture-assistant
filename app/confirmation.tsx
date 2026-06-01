import React, { useEffect, useState } from 'react';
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
import { submitViaEmail } from '../utils/emailSubmit';
import { truncateQrData, isYouTubeUrl } from '../utils/qrValidation';

export default function ConfirmationScreen() {
  const result = getCaptureResult();
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent' | 'cancelled' | 'unavailable' | 'error'>('idle');
  const [shopperId, setShopperId] = useState('');
  const [siteId, setSiteId] = useState('');

  useEffect(() => {
    if (!result) router.replace('/');
  }, [result]);

  if (!result) return null;

  const { imageUri, qrData, timestamp, location } = result;
  const captureDate = new Date(timestamp);
  const isYT = isYouTubeUrl(qrData);

  const formattedTime = captureDate.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

  const canSubmit = shopperId.trim().length > 0 && siteId.trim().length > 0;

  const handleSubmitEmail = async () => {
    if (!canSubmit) return;
    setEmailStatus('sending');
    const status = await submitViaEmail(result, shopperId.trim(), siteId.trim());
    setEmailStatus(status as typeof emailStatus);
    if (status === 'unavailable') Alert.alert('Mail not available', 'No email app is configured on this device.');
    else if (status === 'error') { Alert.alert('Email error', 'Could not open mail. Please try again.'); setEmailStatus('idle'); }
  };

  const submitted = emailStatus === 'sent' || emailStatus === 'saved';

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.successHeader}>
            <View style={styles.successIcon}><Text style={styles.successIconText}>✓</Text></View>
            <Text style={styles.successTitle}>QR Code Captured</Text>
            <Text style={styles.successSubtitle}>{formattedTime}</Text>
          </View>

          <Image source={{ uri: imageUri }} style={styles.captureImage} resizeMode="cover" />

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

          <View style={styles.formCard}>
            <Text style={styles.formTitle}>SUBMISSION DETAILS</Text>
            <Text style={styles.formLabel}>SHOPPER ID</Text>
            <TextInput
              style={styles.input}
              value={shopperId}
              onChangeText={setShopperId}
              placeholder="Enter your Shopper ID"
              placeholderTextColor="#444"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitted}
            />
            <View style={styles.fieldSpacer} />
            <Text style={styles.formLabel}>SITE ID</Text>
            <TextInput
              style={styles.input}
              value={siteId}
              onChangeText={setSiteId}
              placeholder="Enter your Site ID"
              placeholderTextColor="#444"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitted}
            />
          </View>

          <View style={styles.actions}>
            {!submitted ? (
              <TouchableOpacity
                style={[styles.emailButton, (!canSubmit || emailStatus === 'sending') && styles.emailButtonDisabled]}
                onPress={handleSubmitEmail}
                disabled={!canSubmit || emailStatus === 'sending'}
                activeOpacity={0.85}
              >
                {emailStatus === 'sending' ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.emailButtonText}>Submit via Email</Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.submittedBanner}>
                <Text style={styles.submittedText}>{emailStatus === 'sent' ? '✓ Evidence submitted' : '✓ Saved as draft'}</Text>
              </View>
            )}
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
  scroll: { padding: 20, paddingBottom: 40 },
  successHeader: { alignItems: 'center', marginBottom: 20, marginTop: 8 },
  successIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#00CC44', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIconText: { color: '#000', fontSize: 26, fontWeight: '800' },
  successTitle: { color: '#FFF', fontSize: 24, fontWeight: '800', marginBottom: 4 },
  successSubtitle: { color: '#666', fontSize: 14 },
  captureImage: { width: '100%', height: 220, borderRadius: 14, backgroundColor: '#111', marginBottom: 16 },
  dataCard: { backgroundColor: '#141414', borderRadius: 14, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#222' },
  dataRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  dataLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', flex: 1 },
  ytBadge: { backgroundColor: '#FF0000', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  ytBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  dataValue: { color: '#DDD', fontSize: 14, lineHeight: 20, fontFamily: 'monospace' },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 14 },
  formCard: { backgroundColor: '#141414', borderRadius: 14, padding: 18, marginBottom: 24, borderWidth: 1, borderColor: '#222' },
  formTitle: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 16 },
  formLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8 },
  input: { backgroundColor: '#1A1A1A', borderRadius: 10, borderWidth: 1, borderColor: '#2A2A2A', color: '#FFF', fontSize: 15, paddingHorizontal: 14, paddingVertical: 12 },
  fieldSpacer: { height: 14 },
  actions: { gap: 12 },
  emailButton: { backgroundColor: '#00CC44', borderRadius: 14, paddingVertical: 18, alignItems: 'center' },
  emailButtonDisabled: { opacity: 0.4 },
  emailButtonText: { color: '#000', fontSize: 17, fontWeight: '800' },
  submittedBanner: { backgroundColor: '#0D2A1A', borderRadius: 14, paddingVertical: 18, alignItems: 'center', borderWidth: 1, borderColor: '#1A5C2E' },
  submittedText: { color: '#00CC44', fontSize: 16, fontWeight: '700' },
  scanAgainButton: { backgroundColor: '#1A1A1A', borderRadius: 14, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A2A' },
  scanAgainText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  homeLink: { color: '#444', fontSize: 14, textAlign: 'center', paddingVertical: 8 },
});