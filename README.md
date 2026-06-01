# QR Capture Assistant

EverPass field compliance tool for capturing YouTube QR code overlays as enforcement evidence.

## Quick Start

### Prerequisites
Install **Node.js LTS** from https://nodejs.org — then restart your terminal.

### Setup
```bash
cd "C:\Users\nick\Documents\qr-capture-assistant"
npm install
npx expo start
```

A QR code will appear in the terminal. Open **Expo Go** on your phone (App Store / Google Play) and scan it. The app will load instantly — no Xcode or Android Studio required.

### Configuration

Before deploying to field shoppers, update the email recipient in `constants.ts`:

```typescript
export const EMAIL_RECIPIENT = 'compliance@everpass.com';
```

## Jira Coverage

| Ticket | Feature | Status |
|--------|---------|--------|
| DLT-66 | QR detection library (expo-camera) | ✅ |
| DLT-67 | Live overlay feedback (Move closer / Hold steady / etc.) | ✅ |
| DLT-68 | Auto-capture when QR is visible, in focus, decodable | ✅ |
| DLT-69 | Capture trigger latency <1 second | ✅ |
| DLT-70 | QR code validation | ✅ |
| DLT-71 | Retry guidance on invalid capture | ✅ |
| DLT-72 | High-res image + QR string + timestamp | ✅ |
| DLT-73 | Optional GPS location (best-effort) | ✅ |
| DLT-76 | Submit evidence via native email (MailComposer) | ✅ |
| DLT-77 | Core user flow (Home → Scan → Confirmation) | ✅ |
| DLT-78 | ≤2 taps total | ✅ |
| DLT-79 | High-contrast overlays for dark environments | ✅ |
| DLT-80 | Silent operation (no shutter sound, no flash) | ✅ |
| DLT-81 | iOS support | ✅ (Expo Go) |
| DLT-82 | Android support | ✅ (Expo Go) |

## Project Structure

```
app/
  _layout.tsx       — Navigation stack setup
  index.tsx         — Home screen
  scan.tsx          — Camera + QR detection (DLT-66 to 69)
  confirmation.tsx  — Capture result + email submit (DLT-72, 76)
components/
  CameraOverlay.tsx — Real-time guidance overlay (DLT-67)
store/
  captureStore.ts   — In-memory capture result store
utils/
  qrValidation.ts   — QR data validation (DLT-70)
  emailSubmit.ts    — Email composition (DLT-76)
constants.ts        — Configurable thresholds and recipient
```
