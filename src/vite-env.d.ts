/// <reference types="vite/client" />

/**
 * The app had no env plumbing before the ask panel — Firebase config is
 * hardcoded in `firebase/firebaseConfiguration.ts`. These three are the only
 * build-time values it needs, and all are public by design (the endpoint URL
 * and the reCAPTCHA site key are both visible in the shipped bundle; the actual
 * secrets live in Secret Manager, readable only by the Cloud Function).
 */
interface ImportMetaEnv {
  /** Full https URL of the deployed `ask` function. */
  readonly VITE_ASK_ENDPOINT?: string;
  /** reCAPTCHA Enterprise site key registered for App Check. */
  readonly VITE_RECAPTCHA_SITE_KEY?: string;
  /** Local-only App Check debug token; ignored outside dev. */
  readonly VITE_APPCHECK_DEBUG_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
