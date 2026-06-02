// ─── Configuration ───────────────────────────────────────────────────────────
// Update EMAIL_RECIPIENT before deploying to field shoppers.
export const EMAIL_RECIPIENT = 'nvakili@everpass.com';

// QR detection thresholds (fraction of screen width)
export const QR_MIN_WIDTH_FRACTION = 0.12; // smaller = too far away
export const QR_MAX_WIDTH_FRACTION = 0.85; // larger = too close

// How long the QR must be stable before auto-capture fires (ms)
export const STABILITY_DURATION_MS = 600;

// Max allowed movement between frames to be considered "stable" (points)
export const STABILITY_MOVEMENT_THRESHOLD = 10;

// Throttle barcode scanning callback to this interval (ms) — limits CPU usage
export const SCAN_THROTTLE_MS = 100;

// How long after losing QR detection before resetting guidance state (ms)
export const NO_QR_RESET_DELAY_MS = 800;


// Supabase — replace placeholder values with your project credentials
// Settings → API in the Supabase dashboard
export const SUPABASE_URL      = 'https://wypmnubpsvhhskjytuwy.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_uiYIlz216R-gA5kaADsYFw_3IpG1ACk';