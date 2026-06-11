// Web build of apiSubmit. Identical to apiSubmit.ts but WITHOUT the
// `react-native-get-random-values` polyfill import — browsers already provide
// crypto.getRandomValues / crypto.randomUUID, and the RN polyfill's native
// module isn't available on web. Metro resolves this `.web.ts` over the `.ts`.
import { v4 as uuidv4 } from 'uuid';
import { supabase } from './supabaseClient';
import { CaptureResult } from '../store/captureStore';
import { isYouTubeUrl } from './qrValidation';

export type SubmitStatus = 'success' | 'error';

export async function submitCapture(
  result: CaptureResult,
  shopperId: string,
  siteId: string
): Promise<SubmitStatus> {
  try {
    const id = uuidv4();
    const capturedAt = new Date(result.timestamp);
    const year = capturedAt.getUTCFullYear();
    const month = String(capturedAt.getUTCMonth() + 1).padStart(2, '0');
    const imagePath = `${year}/${month}/${id}.jpg`;

    // result.imageUri is a data: URL on web — fetch() decodes it to a Blob.
    const imageResponse = await fetch(result.imageUri);
    const imageBlob = await imageResponse.blob();

    const { error: uploadError } = await supabase.storage
      .from('qr-captures')
      .upload(imagePath, imageBlob, { contentType: 'image/jpeg', upsert: false });

    if (uploadError) throw uploadError;

    const { error: insertError } = await supabase.from('submissions').insert({
      id,
      shopper_id: shopperId,
      site_id: siteId,
      qr_data: result.qrData,
      is_youtube_qr: isYouTubeUrl(result.qrData),
      captured_at: result.timestamp,
      image_path: imagePath,
      latitude: result.location?.latitude ?? null,
      longitude: result.location?.longitude ?? null,
    });

    if (insertError) throw insertError;

    return 'success';
  } catch {
    return 'error';
  }
}
