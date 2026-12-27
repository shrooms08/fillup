// Server-only Sarvam client. Imported only from app/api/* route handlers.
// The key is read from SARVAM_API_KEY on the server and is never sent to the browser.
import { SarvamAIClient } from "sarvamai";

let cached: SarvamAIClient | null = null;

// Returns the Sarvam client, or null when no key is set (demo mode).
export function getSarvamClient(): SarvamAIClient | null {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return null;
  if (!cached) {
    // The SDK sends this key in the "api-subscription-key" header.
    cached = new SarvamAIClient({ apiSubscriptionKey: key });
  }
  return cached;
}

export function hasSarvamKey(): boolean {
  return Boolean(process.env.SARVAM_API_KEY?.trim());
}
