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
  export function useChatLauncher(): { openChat: (options: OpenChatOptions) => unknown };
  export function useAppInfo(): { name?: string; version?: string; active?: boolean };
}
