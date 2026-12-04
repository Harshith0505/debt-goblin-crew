import type { ReactElement, ReactNode } from 'react';
import type { ChatEmbedProps, ChatMessage, MessageRenderer } from '@kirocrew/app-sdk';
import { parseContextMessage } from './context';

/**
 * User rows that carry the shared context draw as a compact bubble: the question and a chip, never the raw JSON. The
 * entry has its own id, so the built-in user row (and every ordinary row) is untouched. Module level so the array
 * identity is stable, as ChatEmbed asks. A row that does not parse falls through to the built-in row.
 */
export const GOBLIN_RENDERERS: readonly MessageRenderer[] = [
  {
    id: 'debt-goblin-context-user',
    roles: ['user'],
    match: (m: ChatMessage) => parseContextMessage(m.content) !== null,
    render: (m, ctx) => {
      const parsed = parseContextMessage(m.content);
      return ctx.wrapper(
        <div className="dgcrew-ctxrow">
          <p className="dgcrew-ctxrow-q">{parsed?.question || 'Explain my current financial haunting.'}</p>
          <span className="dgcrew-ctxchip">Shared a summary of your numbers</span>
        </div>,
        true,
      );
    },
  },
];

const HIDE = ['header', 'attach', 'toolDetails'] as const;

/** Binds the host's ChatEmbed to this app's agent, look and options. */
export function makeGoblinEmbed(Chat: (props: ChatEmbedProps) => ReactNode) {
  const Embed = Chat as (props: ChatEmbedProps) => ReactElement | null;
  return function GoblinEmbed({ slotKey, aboveComposer }: { slotKey: string; aboveComposer?: ReactNode }) {
    return (
      <div className="dgcrew-embed">
        <Embed
          slotKey={slotKey}
          agent="debt-goblin"
          placeholder="Ask your goblin a follow-up..."
          startAtBottom
          composerMaxHeight={140}
          hide={HIDE}
          renderers={GOBLIN_RENDERERS}
          aboveComposer={aboveComposer}
        />
      </div>
    );
  };
}
