/**
 * Minimal declarations for the parts of the host-provided SDK this app uses. The dashboard serves the full file at
 * /vendor/kirocrew-app-sdk.d.ts. The SDK is not an npm dependency: the host provides it at run time through its
 * import map, so the bundle treats it as external.
 */
declare module '@kirocrew/app-sdk' {
  export interface OpenChatOptions {
    message?: string;
    agent?: string;
    slotKey?: string;
    /** false stages the message as an unsent draft. */
    autoSend?: boolean;
    memoryMode?: 'persistent' | 'incognito' | 'temporary';
  }
  export interface ChatCreateOptions {
    slotKey: string;
    agent: string;
    title?: string;
    memoryMode?: 'persistent' | 'incognito' | 'temporary';
  }
  export function useChatLauncher(): { openChat: (options: OpenChatOptions) => unknown; createChat?: (options: ChatCreateOptions) => Promise<string> };
  export interface AppApi {
    post<T = unknown>(path: string, body?: unknown, init?: RequestInit): Promise<T>;
  }
  export function useAppApi(): AppApi;
  export type ChatEmbedHideKey = 'header' | 'attach' | 'stop' | 'queue' | 'toolDetails' | 'followUps';
  export interface ChatMessage {
    role: string;
    content: string;
    ts?: string;
    meta?: Record<string, unknown>;
  }
  export interface MessageRenderContext {
    wrapper: (children: import('react').ReactNode, isUser?: boolean) => import('react').ReactNode;
  }
  export interface MessageRenderer {
    id: string;
    roles: readonly string[];
    match?: (m: ChatMessage) => boolean;
    render: (m: ChatMessage, ctx: MessageRenderContext) => import('react').ReactNode;
  }
  export interface ChatEmbedProps {
    slotKey: string;
    agent?: string;
    placeholder?: string;
    startAtBottom?: boolean;
    aboveComposer?: import('react').ReactNode;
    composerMaxHeight?: number;
    hide?: readonly ChatEmbedHideKey[];
    renderers?: readonly MessageRenderer[];
  }
  export function ChatEmbed(props: ChatEmbedProps): import('react').ReactElement | null;
  export function useAppInfo(): { name?: string; version?: string; active?: boolean };
}
