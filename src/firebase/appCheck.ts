import {
  ReCaptchaEnterpriseProvider,
  getToken,
  initializeAppCheck,
  type AppCheck,
} from "firebase/app-check";
import { app } from "./firebaseConfiguration";

/**
 * App Check for the public ask endpoint.
 *
 * The endpoint costs money per question, so it needs proof the caller is this
 * site rather than a script. App Check is that proof: the browser solves a
 * reCAPTCHA Enterprise challenge and the Cloud Function verifies the resulting
 * token server-side.
 *
 * Initialisation is lazy and failure is soft — a missing site key or a blocked
 * reCAPTCHA script must degrade the ask panel, never break the rest of the
 * site. The server rejects a request with no token, so a soft failure here
 * surfaces as a clear panel error rather than an unprotected endpoint.
 */

let instance: AppCheck | null = null;
let attempted = false;

const ensureAppCheck = (): AppCheck | null => {
  if (attempted) return instance;
  attempted = true;

  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  if (!siteKey) {
    console.warn(
      "App Check is not configured (VITE_RECAPTCHA_SITE_KEY is unset) — the ask panel will be unavailable.",
    );
    return null;
  }

  // Must be set before initializeAppCheck, and only ever in development.
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  if (import.meta.env.DEV && debugToken) {
    (
      globalThis as typeof globalThis & {
        FIREBASE_APPCHECK_DEBUG_TOKEN?: string;
      }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
  }

  try {
    instance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn("App Check could not be initialised", error);
    instance = null;
  }

  return instance;
};

/**
 * The App Check header for an ask request, or an empty object when a token
 * can't be obtained. Callers send whatever comes back; the server decides.
 */
export const getAppCheckHeader = async (): Promise<Record<string, string>> => {
  const appCheck = ensureAppCheck();
  if (!appCheck) return {};

  try {
    const { token } = await getToken(appCheck, false);
    return { "X-Firebase-AppCheck": token };
  } catch (error) {
    console.warn("Could not obtain an App Check token", error);
    return {};
  }
};
