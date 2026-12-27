/**
 * Keeps the GitHub key on this device, encrypted with the dashboard password.
 * The password is never stored; the unlocked key lives in memory until the tab closes.
 */
const KEY = 'portfolio-dashboard-vault';
const ROUNDS = 600_000;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ROUNDS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const hasVault = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
export const clearVault = () => localStorage.removeItem(KEY);

export async function lockAway(token: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derive(password, salt), new TextEncoder().encode(token));
  localStorage.setItem(KEY, JSON.stringify({ salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) }));
}

/** Returns null when the password is wrong. */
export async function unlock(password: string): Promise<string | null> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)!);
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(v.iv) }, await derive(password, bytes(v.salt)), bytes(v.data));
    return new TextDecoder().decode(data);
  } catch { return null; }
}
