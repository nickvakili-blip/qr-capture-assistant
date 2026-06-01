import * as MailComposer from 'expo-mail-composer';
import { CaptureResult } from '../store/captureStore';
import { EMAIL_RECIPIENT } from '../constants';

export type EmailStatus = 'sent' | 'saved' | 'cancelled' | 'unavailable' | 'error';

/**
 * Opens the native mail app with the capture evidence pre-filled.
 * Attaches the captured image and includes QR data + timestamp in the body.
 */
export async function submitViaEmail(result: CaptureResult): Promise<EmailStatus> {
  const isAvailable = await MailComposer.isAvailableAsync();
  if (!isAvailable) {
    return 'unavailable';
  }

  const { imageUri, qrData, timestamp, location } = result;

  const captureDate = new Date(timestamp);
  const formattedDate = captureDate.toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  });

  const locationLine = location
    ? `GPS Location:     ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}\n`
    : '';

  const body = [
    'QR CAPTURE EVIDENCE REPORT',
    '===========================',
    '',
    `Captured:        ${formattedDate}`,
    `QR Code Data:    ${qrData}`,
    locationLine,
    'This image was automatically captured by the EverPass QR Capture Assistant',
    'when a YouTube NFL Sunday Ticket QR code overlay was detected.',
    '',
    'Evidence image is attached.',
  ].join('\n');

  try {
    const composeResult = await MailComposer.composeAsync({
      recipients: [EMAIL_RECIPIENT],
      subject: `[EverPass Evidence] QR Capture —  ${formattedDate}`,
      body,
      attachments: [imageUri],
    });

    switch (composeResult.status) {
      case MailComposer.MailComposerStatus.SENT:
        return 'sent';
      case MailComposer.MailComposerStatus.SAVED:
        return 'saved';
      case MailComposer.MailComposerStatus.CANCELLED:
        return 'cancelled';
      default:
        return 'error';
    }
  } catch {
    return 'error';
  }
}
