let cachedToken: string | null = null;
let tokenExpiry: number = 0;
let tokenPromise: Promise<string> | null = null;

let lastTokenFailure: number = 0;
let consecutiveFailures: number = 0;
const TOKEN_COOLDOWN_MS = 30_000;
const MAX_CONSECUTIVE_FAILURES = 2;

async function fetchToken(): Promise<string> {
  if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
    const elapsed = Date.now() - lastTokenFailure;
    if (elapsed < TOKEN_COOLDOWN_MS) {
      const waitSec = Math.ceil((TOKEN_COOLDOWN_MS - elapsed) / 1000);
      throw new Error(
        `Authentication is temporarily paused (${waitSec}s cooldown). ` +
        `Too many failed attempts — please wait and try again.`
      );
    }
    consecutiveFailures = 0;
  }

  const response = await fetch('/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: 'avatax_api',
    }),
  });

  if (!response.ok) {
    consecutiveFailures++;
    lastTokenFailure = Date.now();
    const text = await response.text();
    throw new Error(`Token request failed (${response.status}): ${text}`);
  }

  consecutiveFailures = 0;
  const data = await response.json();
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken!;
}

export async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  if (!tokenPromise) {
    tokenPromise = fetchToken().finally(() => { tokenPromise = null; });
  }
  return tokenPromise;
}

export function clearTokenCache(): void {
  cachedToken = null;
  tokenExpiry = 0;
  tokenPromise = null;
}

export function markAuthFailure(): void {
  consecutiveFailures++;
  lastTokenFailure = Date.now();
}
