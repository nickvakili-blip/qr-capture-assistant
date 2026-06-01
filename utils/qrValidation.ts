export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates that the scanned QR code contains usable compliance evidence data.
 * A valid QR must have non-empty data that looks like a URL or a meaningful string.
 */
export function validateQrData(data: string): ValidationResult {
  if (!data || data.trim().length === 0) {
    return { valid: false, reason: 'QR code contains no data' };
  }

  const trimmed = data.trim();

  // Minimum meaningful data length
  if (trimmed.length < 4) {
    return { valid: false, reason: 'QR code data is too short to be valid' };
  }

  return { valid: true };
}

/**
 * Returns a short display-safe truncation of QR data for the confirmation screen.
 */
export function truncateQrData(data: string, maxLength = 80): string {
  if (data.length <= maxLength) return data;
  return data.slice(0, maxLength) + '…';
}

/**
 * Returns true if the QR data looks like a YouTube URL (primary signal).
 */
export function isYouTubeUrl(data: string): boolean {
  return /youtube\.com|youtu\.be/i.test(data);
}
