// Kept free of SDK imports so tests and the manifest check can use it without the host.
import type { ContextOptions } from './context';

export const AGENT_NAME = 'debt-goblin';
/** Must equal permissions.chatLaunch.keyPrefix in app.json (pinned by a test). */
export const SLOT_PREFIX = 'debt-goblin-';
/**
 * Must equal the only entry of permissions.chatLaunch.memoryModes (pinned by a test). Kiro Crew 0.14.1:
 * 'temporary' neither reads nor writes Crew memory, so the shared numbers never become learned memory and no other
 * memory is injected into this chat. The transcript itself is still kept in Crew's history like any chat.
 */
export const MEMORY_MODE = 'temporary' as const;

const SLOT_RE = /^debt-goblin-[a-z0-9]{8}$/;

/** A new unique slot key: the declared prefix and a short [a-z0-9] id. */
export function newSlotKey(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return SLOT_PREFIX + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export const isSlotKey = (v: unknown): v is string => typeof v === 'string' && SLOT_RE.test(v);

/**
 * The Talk tab's own record, under the Crew namespace but beside (never inside) the saved game at 'dgcrew:v1'.
 * It holds no figures: the conversation's slot key, a fingerprint of the context text last shared into it (so a
 * reopened tab can tell whether the goblin's numbers are still current) and the sharing choices.
 */
export const TALK_STORAGE_KEY = 'dgcrew:v1:talk';

export interface Kv {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TalkMemory {
  slotKey: string;
  /** hashText of the serialized context last shared into the slot, or null when none was confirmed. */
  sharedHash: string | null;
  opts: ContextOptions;
}

export function defaultKv(): Kv | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadTalkMemory(kv: Kv | null): TalkMemory | null {
  try {
    const raw = kv?.getItem(TALK_STORAGE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<TalkMemory> | null;
    if (!o || !isSlotKey(o.slotKey)) return null;
    const b = (v: unknown) => v !== false;
    const opts = o.opts && typeof o.opts === 'object' ? o.opts : ({} as Partial<ContextOptions>);
    return { slotKey: o.slotKey, sharedHash: typeof o.sharedHash === 'string' ? o.sharedHash : null, opts: { categories: b(opts.categories), mutations: b(opts.mutations), simulations: b(opts.simulations) } };
  } catch {
    return null;
  }
}

export function saveTalkMemory(kv: Kv | null, m: TalkMemory | null): void {
  try {
    if (!kv) return;
    if (m) kv.setItem(TALK_STORAGE_KEY, JSON.stringify(m));
    else kv.removeItem(TALK_STORAGE_KEY);
  } catch {
    // Storage full or blocked: the conversation still works, it just is not resumed after a reload.
  }
}

/** A 64-bit FNV-1a fingerprint (two 32-bit lanes) in hex. Not a security hash: it only detects a changed context. */
export function hashText(s: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193 ^ 0x2c1b3c6d) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
