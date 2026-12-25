/**
 * Registriert den Service Worker am Base-Path der App.
 *
 * Der Dateiname bleibt bewusst service-worker.js (im Repo-Root und in dist/),
 * damit der SW-Scope genau dem App-Unterpfad entspricht.
 *
 * @param {string} baseUrl z. B. "/silvester-in-spanien/" (Vite BASE_URL)
 * @returns {Promise<{supported: boolean, registered: boolean, registration?: ServiceWorkerRegistration, error?: unknown, reason?: string}>}
 */
export function serviceWorkerScriptUrl(baseUrl = import.meta.env.BASE_URL) {
  const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  return `${base}/service-worker.js`;
}

export async function registerServiceWorker(baseUrl = import.meta.env.BASE_URL) {
  if (!('serviceWorker' in navigator)) {
    return { supported: false, registered: false };
  }

  try {
    const registration = await navigator.serviceWorker.register(serviceWorkerScriptUrl(baseUrl));
    return { supported: true, registered: true, registration };
  } catch (error) {
    console.error('Service-Worker konnte nicht registriert werden:', error);
    return { supported: true, registered: false, error };
  }
}