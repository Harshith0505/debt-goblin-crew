import * as sdk from '@kirocrew/app-sdk';
import type { ReactNode } from 'react';
import type { AppApi, ChatCreateOptions, ChatEmbedProps, OpenChatOptions } from '@kirocrew/app-sdk';
import { makeGoblinEmbed } from './conversation';
import { AGENT_NAME, newSlotKey, SLOT_PREFIX } from './slot';

/**
 * Feature-detected access to the host SDK. A named import of something the host lacks fails the whole bundle, so every
 * export is read from the namespace and checked. When the host (or this app's session) is missing, the app reports
 * "agent unavailable" and every non-AI feature keeps working.
 */
export interface AgentLauncher {
  /** Opens the native Kiro Crew chat with an unsent draft. Throws when the host refuses. */
  openDraft(message: string): Promise<void>;
}

/** A real Kiro Crew chat bound to the Debt Goblin agent, shown inside the page. */
export interface Conversation {
  /** Creates a chat slot for the agent (createChat) and resolves to its key. */
  start(title: string): Promise<string>;
  /** Sends one message into the slot through the documented POST /api/chat. Throws on refusal. */
  send(slotKey: string, message: string): Promise<void>;
  /** The SDK's ChatEmbed, with this app's renderers and options applied. */
  Embed: (props: { slotKey: string; aboveComposer?: ReactNode }) => ReactNode;
}

export { AGENT_NAME, newSlotKey, SLOT_PREFIX };

type SdkShape = {
  useChatLauncher?: () => { openChat: (o: OpenChatOptions) => unknown; createChat?: (o: ChatCreateOptions) => Promise<string> };
  useAppApi?: () => AppApi;
  ChatEmbed?: (props: ChatEmbedProps) => ReactNode;
  useAppInfo?: () => { active?: boolean };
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

/** Stable per bundle: the optional exports either exist for the whole session or never do, so hook order never changes. */
export function useAgentLauncher(): Availability {
  const chat = api.useChatLauncher?.();
  const info = api.useAppInfo?.();
  const scoped = api.useAppApi?.();
  if (!chat) return { launcher: null, conversation: null, reason: 'This Kiro Crew host does not offer native chat to apps. Update Kiro Crew, or open the chat page yourself and paste the context.' };
  if (info && info.active === false) return { launcher: null, conversation: null, reason: 'This page is not the one on screen, so the dashboard ignores chat requests. Open the Debt Goblin page and try again.' };
  const createChat = chat.createChat;
  const Chat = api.ChatEmbed;
  const conversation: Conversation | null =
    createChat && Chat && scoped
      ? {
          start: (title) => createChat({ slotKey: newSlotKey(), agent: AGENT_NAME, title, memoryMode: 'persistent' }),
          async send(slotKey, message) {
            // ?ws=1 selects the JSON receipt, as the SDK's own embed send does. The scoped client throws on non-2xx.
            await scoped.post('/api/chat?ws=1', { message, slot: slotKey, agent: AGENT_NAME });
          },
          Embed: getEmbed(Chat),
        }
      : null;
  return {
    reason: null,
    conversation,
    launcher: {
      async openDraft(message) {
        // autoSend false: the message waits in the composer and nothing is sent until the user presses send.
        await chat.openChat({ message, agent: AGENT_NAME, autoSend: false });
      },
    },
  };
}

let embed: Conversation['Embed'] | null = null;
function getEmbed(Chat: (props: ChatEmbedProps) => ReactNode): Conversation['Embed'] {
  embed ??= makeGoblinEmbed(Chat);
  return embed;
}
