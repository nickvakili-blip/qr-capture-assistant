// Simple in-memory store to pass capture results between screens.
// Avoids URL-encoding large data in router params.

export interface CaptureResult {
  imageUri: string;
  qrData: string;
  timestamp: string;
  location?: {
    latitude: number;
    longitude: number;
  };
}

let _captureResult: CaptureResult | null = null;

export const setCaptureResult = (result: CaptureResult): void => {
  _captureResult = result;
};

export const getCaptureResult = (): CaptureResult | null => {
  return _captureResult;
};

export const clearCaptureResult = (): void => {
  _captureResult = null;
};
