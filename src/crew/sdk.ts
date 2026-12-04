import * as sdk from '@kirocrew/app-sdk';
import type { ReactNode } from 'react';
import type { AppApi, ChatCreateOptions, ChatEmbedProps, ChatMessage, MessageRenderer, OpenChatOptions } from '@kirocrew/app-sdk';
import { makeGoblinEmbed } from './conversation';
import type { GoblinEmbedProps, RendererKit } from './conversation';
import { AGENT_NAME, MEMORY_MODE, newSlotKey, SLOT_PREFIX } from './slot';

/**
 * Feature-detected access to the host SDK. A named import of something the host lacks fails the whole bundle, so every
 * export is read from the namespace and checked. When the host (or this app's session) is missing, the app reports
 * "agent unavailable" and every non-AI feature keeps working.
 */
export interface AgentLauncher {
  /** Opens the native Kiro Crew chat with an unsent draft. Throws when the host refuses. */
  openDraft(message: string): Promise<void>;
}

export interface SendReceipt {
  /** The gateway queued the message behind a running turn instead of dispatching it. */
  queued: boolean;
}

/** A real Kiro Crew chat bound to the Debt Goblin agent, shown inside the page. */
export interface Conversation {
  /** Creates a chat slot for the agent (createChat) and resolves to its key. */
  start(title: string): Promise<string>;
  /** Sends one message into the slot through POST /api/chat, forwarding the embed's sendId. Throws on refusal. */
  send(slotKey: string, message: string, meta?: { sendId?: string }): Promise<SendReceipt>;
  /**
   * Whether a turn is running, from GET /api/chat/slots/{key} (covered by the "/api/chat" grant, which matches on
   * path segments). Resolves null when the slot no longer exists. Throws on any other failure.
   */
  status?(slotKey: string): Promise<{ running: boolean } | null>;
  /** The SDK's ChatEmbed, with this app's renderers and options applied. */
  Embed: (props: GoblinEmbedProps) => ReactNode;
}

export { AGENT_NAME, newSlotKey, SLOT_PREFIX };

type SdkShape = {
  useChatLauncher?: () => { openChat: (o: OpenChatOptions) => unknown; createChat?: (o: ChatCreateOptions) => Promise<string> };
  useAppApi?: () => AppApi;
  ChatEmbed?: (props: ChatEmbedProps) => ReactNode;
  useAppInfo?: () => { active?: boolean };
  defaultMessageRenderers?: readonly MessageRenderer[];
  resolveRenderer?: (m: ChatMessage, list: readonly MessageRenderer[]) => MessageRenderer | undefined;
};
const api = sdk as unknown as SdkShape;

export interface Availability {
  /** Draft-only fallback: opens the routed Kiro Crew chat page with an unsent draft. */
  launcher: AgentLauncher | null;
  /** In-page conversation. Null when the host lacks createChat, ChatEmbed or the scoped api. */
  conversation: Conversation | null;
  /** Why the agent cannot be reached, in words for the user. Null when it can. */
  reason: string | null;
}

const statusOf = (e: unknown) => (e && typeof e === 'object' && 'status' in e ? Number((e as { status: unknown }).status) : 0);

/** Builds the conversation from the host's pieces. Exported for tests; the page uses useAgentLauncher. */
export function makeConversation(createChat: (o: ChatCreateOptions) => Promise<string>, scoped: AppApi, Chat: (props: ChatEmbedProps) => ReactNode, kit: RendererKit | null): Conversation {
  return {
    start: (title) => createChat({ slotKey: newSlotKey(), agent: AGENT_NAME, title, memoryMode: MEMORY_MODE }),
    async send(slotKey, message, meta) {
      // ?ws=1 selects the JSON receipt, as the SDK's own embed send does (appSendWire.ts L68-84). The scoped client
      // throws on non-2xx. meta.sendId lets the embed prove by id that a typed send landed.
      const body = await scoped.post<{ queued?: boolean } | null>('/api/chat?ws=1', { message, slot: slotKey, agent: AGENT_NAME, ...(meta?.sendId ? { meta: { sendId: meta.sendId } } : {}) });
      return { queued: !!body?.queued };
    },
    status: typeof scoped.get === 'function'
      ? async (slotKey) => {
          try {
            const body = await scoped.get<{ running?: boolean } | null>(`/api/chat/slots/${encodeURIComponent(slotKey)}?limit=1`);
            return { running: !!body?.running };
          } catch (e) {
            if (statusOf(e) === 404) return null;
            throw e;
          }
        }
      : undefined,
    Embed: getEmbed(Chat, kit),
  };
}

/** Stable per bundle: the optional exports either exist for the whole session or never do, so hook order never changes. */
export function useAgentLauncher(): Availability {
  const chat = api.useChatLauncher?.();
  const info = api.useAppInfo?.();
  const scoped = api.useAppApi?.();
  if (!chat) return { launcher: null, conversation: null, reason: 'This Kiro Crew host does not offer native chat to apps. Update Kiro Crew, or open the chat page yourself and paste the context.' };
  if (info && info.active === false) return { launcher: null, conversation: null, reason: 'This page is not the one on screen, so the dashboard ignores chat requests. Open the Debt Goblin page and try again.' };
  const createChat = chat.createChat;
  const Chat = api.ChatEmbed;
  const kit: RendererKit | null = api.defaultMessageRenderers && api.resolveRenderer ? { defaults: api.defaultMessageRenderers, resolve: api.resolveRenderer } : null;
  return {
    reason: null,
    conversation: createChat && Chat && scoped ? cachedConversation(createChat, scoped, Chat, kit) : null,
    launcher: {
      async openDraft(message) {
        // autoSend false: the message waits in the composer and nothing is sent until the user presses send.
        await chat.openChat({ message, agent: AGENT_NAME, autoSend: false, memoryMode: MEMORY_MODE });
      },
    },
  };
}

let embed: Conversation['Embed'] | null = null;
function getEmbed(Chat: (props: ChatEmbedProps) => ReactNode, kit: RendererKit | null): Conversation['Embed'] {
  embed ??= makeGoblinEmbed(Chat, kit);
  return embed;
}

// One object per set of host pieces, so the page's agent prop (and the TalkPanel effects keyed on it) stay stable.
let cache: { parts: unknown[]; value: Conversation } | null = null;
function cachedConversation(createChat: (o: ChatCreateOptions) => Promise<string>, scoped: AppApi, Chat: (props: ChatEmbedProps) => ReactNode, kit: RendererKit | null): Conversation {
  const parts = [createChat, scoped, Chat, kit?.defaults];
  if (!cache || cache.parts.some((p, i) => p !== parts[i])) cache = { parts, value: makeConversation(createChat, scoped, Chat, kit) };
  return cache.value;
}
