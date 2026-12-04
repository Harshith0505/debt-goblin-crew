// Kept free of SDK imports so tests and the manifest check can use it without the host.
export const AGENT_NAME = 'debt-goblin';
/** Must equal permissions.chatLaunch.keyPrefix in app.json (pinned by a test). */
export const SLOT_PREFIX = 'debt-goblin-';

/** A new unique slot key: the declared prefix and a short [a-z0-9] id. */
export function newSlotKey(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return SLOT_PREFIX + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
