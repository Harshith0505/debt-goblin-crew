/**
 * Declarations for the parts of the host-provided SDK this app uses, checked against Kiro Crew v0.14.1
 * (website/src/app-sdk/index.ts, ChatEmbed.tsx, messageRenderers.tsx, scopedApi.ts, chatLaunch.ts). The dashboard
 * serves the full file at /vendor/kirocrew-app-sdk.d.ts. The SDK is not an npm dependency: the host provides it at run
 * time through its import map, so the bundle treats it as external. Only members that exist in v0.14.1 are listed;
 * sdk.ts still feature-detects every value export, because a named import the host lacks fails the whole bundle.
 */
declare module '@kirocrew/app-sdk' {
  import type { ReactElement, ReactNode } from 'react';

  /** chatLaunch.ts L9. persistent reads and writes memory, incognito reads only, temporary neither. */
  export type ChatLaunchMemoryMode = 'persistent' | 'incognito' | 'temporary';

  /** index.ts L422-444. */
  export interface OpenChatOptions {
    message?: string;
    agent?: string;
    slotKey?: string;
    /** false stages the message as an unsent draft. */
    autoSend?: boolean;
    memoryMode?: ChatLaunchMemoryMode;
    sessionFolder?: false;
  }
  /** index.ts L452-464. Needs manifest permissions.chatLaunch. */
  export interface ChatCreateOptions {
    slotKey: string;
    agent: string;
    title?: string;
    folderId?: string;
    /** 'persistent' when omitted; must be one of chatLaunch.memoryModes. */
    memoryMode?: ChatLaunchMemoryMode;
  }
  /** index.ts L478-537. createChat resolves to the slot key and does not navigate. */
  export function useChatLauncher(): { openChat: (options?: OpenChatOptions) => void; createChat: (options: ChatCreateOptions) => Promise<string> };

  /** scopedApi.ts L25-43. Non-2xx responses throw an error carrying `status` and `body`. */
  export interface AppApi {
    raw(path: string, init?: RequestInit): Promise<Response>;
    request<T = unknown>(path: string, init?: RequestInit): Promise<T>;
    get<T = unknown>(path: string, init?: RequestInit): Promise<T>;
    post<T = unknown>(path: string, body?: unknown, init?: RequestInit): Promise<T>;
  }
  export function useAppApi(): AppApi;
  export function useAppInfo(): { name?: string; version?: string; active?: boolean };

  /** index.ts L46-50 and L284-308. `mode` is read from html[data-theme]. */
  export interface AppTheme {
    mode: 'dark' | 'light';
    accent: string;
    colorTheme: string;
  }
  export function useTheme(): AppTheme;

  /** chatEmbedHide.ts L12-28. */
  export type ChatEmbedHideKey = 'header' | 'attach' | 'stop' | 'queue' | 'toolDetails' | 'followUps';

  /** A transcript row (types/index.chat.ts L642-677, not re-exported by name). Only the fields this app reads. */
  export interface ChatMessage {
    role: string;
    content: string;
    cls?: string;
    ts?: string;
    meta?: Record<string, unknown>;
  }

  /** messageRenderers.tsx L93-162 (subset). */
  export interface MessageRenderContext {
    index: number;
    messages: readonly ChatMessage[];
    running: boolean;
    key: string;
    /** Bubble layout used by conversational rows. `isUser` right-aligns. */
    wrapper: (children: ReactNode, isUser?: boolean) => ReactNode;
    /** Full-width layout for cards, pills and banners. */
    row: (children: ReactNode, tight?: boolean) => ReactNode;
  }
  /** messageRenderers.tsx L164-174. */
  export interface MessageRenderer {
    id: string;
    roles: readonly string[];
    match?: (m: ChatMessage) => boolean;
    render: (m: ChatMessage, ctx: MessageRenderContext) => ReactNode;
  }
  export const defaultMessageRenderers: readonly MessageRenderer[];
  export function resolveRenderer(m: ChatMessage, renderers: readonly MessageRenderer[]): MessageRenderer | undefined;
  export function mergeRenderers(extra: readonly MessageRenderer[]): MessageRenderer[];

  /** ChatEmbed.tsx L128-234. */
  export interface ChatEmbedProps {
    slotKey: string;
    agent?: string;
    placeholder?: string;
    frameless?: boolean;
    startAtBottom?: boolean;
    /** Replaces POST /api/chat. `meta` is ChatEmbedSendMeta (L112-126), not exported by name. Forward meta.sendId on your own POST so the embed can prove delivery. */
    onSend?: (message: string, meta?: { sendId?: string; files?: string[]; pastes?: unknown[] }) => Promise<unknown> | void;
    aboveComposer?: ReactNode;
    composerMaxHeight?: number;
    onFileOpen?: (path: string, opts?: { line?: number; endLine?: number }) => void;
    onArtifactOpen?: (slug: string) => void;
    hide?: readonly ChatEmbedHideKey[];
    renderers?: readonly MessageRenderer[];
    proseFences?: readonly string[];
  }
  export function ChatEmbed(props: ChatEmbedProps): ReactElement | null;
}
