import * as sdk from '@kirocrew/app-sdk';
import type { OpenChatOptions } from '@kirocrew/app-sdk';

/**
 * Feature-detected access to the host SDK. A named import of something the host lacks fails the whole bundle, so every
 * export is read from the namespace and checked. When the host (or this app's session) is missing, the app reports
 * "agent unavailable" and every non-AI feature keeps working.
 */
export interface AgentLauncher {
  /** Opens the native Kiro Crew chat with an unsent draft. Throws when the host refuses. */
  openDraft(message: string): Promise<void>;
}

export const AGENT_NAME = 'debt-goblin';

type SdkShape = {
  useChatLauncher?: () => { openChat: (o: OpenChatOptions) => unknown };
  useAppInfo?: () => { active?: boolean };
};
const api = sdk as unknown as SdkShape;

export interface Availability {
  launcher: AgentLauncher | null;
  /** Why the agent cannot be reached, in words for the user. Null when it can. */
  reason: string | null;
}

/** Stable per bundle: the optional exports either exist for the whole session or never do, so hook order never changes. */
export function useAgentLauncher(): Availability {
  const chat = api.useChatLauncher?.();
  const info = api.useAppInfo?.();
  if (!chat) return { launcher: null, reason: 'This Kiro Crew host does not offer native chat to apps. Update Kiro Crew, or open the chat page yourself and paste the context.' };
  if (info && info.active === false) return { launcher: null, reason: 'This page is not the one on screen, so the dashboard ignores chat requests. Open the Debt Goblin page and try again.' };
  return {
    reason: null,
    launcher: {
      async openDraft(message) {
        // autoSend false: the message waits in the composer and nothing is sent until the user presses send.
        await chat.openChat({ message, agent: AGENT_NAME, autoSend: false });
      },
    },
  };
}
