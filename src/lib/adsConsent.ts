const STORAGE_KEY = "timetolearn_ads_consent_v1";
const CHANGE_EVENT = "timetolearn-ads-consent-change";

export type AdsConsent = "accepted" | "rejected" | null;

export function getAdsConsent(): AdsConsent {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(STORAGE_KEY);
  return value === "accepted" || value === "rejected" ? value : null;
}

export function subscribeAdsConsent(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function clearAdsConsent(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function saveAdsConsent(consent: Exclude<AdsConsent, null>): void {
  window.localStorage.setItem(STORAGE_KEY, consent);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
