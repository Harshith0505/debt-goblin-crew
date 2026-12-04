import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { ChatEmbedHideKey, ChatEmbedProps, ChatMessage, MessageRenderContext, MessageRenderer } from '@kirocrew/app-sdk';
import { defaultSprite, drawPet, GRID_H, GRID_W } from '../render';
import type { VesselId } from '../render';
import type { Stage } from '../pet';
import { parseContextMessage } from './context';

export type SendMeta = Parameters<NonNullable<ChatEmbedProps['onSend']>>[1];

/** How the creature looks, for the avatars. Read by the row renderers through context, so the renderer array stays stable. */
export interface GoblinLook {
  stage: Stage;
  vessel: VesselId;
  layers: string[];
  name: string;
}
const LookContext = createContext<GoblinLook | null>(null);
export const GoblinLookProvider = LookContext.Provider;

/**
 * The creature drawn once with the existing sprite painter (src/render), no animation loop and no listeners, so a
 * long transcript costs one tiny canvas per goblin row. Purely decorative: the row text carries the meaning.
 */
export function GoblinAvatar({ look, scale = 2, className = 'dgc-avatar' }: { look: GoblinLook | null; scale?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = look ? `${look.stage}|${look.vessel}|${look.layers.join(',')}` : '';
  useEffect(() => {
    const c = ref.current;
    if (!c || !look) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = c.getContext?.('2d') ?? null;
    } catch {
      ctx = null;
    }
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawPet(ctx, { ...defaultSprite(), stage: look.stage, vessel: look.vessel, layers: look.layers, reducedMotion: true }, scale, 0, 0);
    // key carries every input that changes the drawing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scale]);
  return <canvas ref={ref} className={className} width={GRID_W * scale} height={GRID_H * scale} aria-hidden="true" />;
}

function RowAvatar() {
  return <GoblinAvatar look={useContext(LookContext)} />;
}

/** What the host SDK offers for restyling rows (api-reference "Restyling rows"). Null on a host without it. */
export interface RendererKit {
  defaults: readonly MessageRenderer[];
  resolve: (m: ChatMessage, list: readonly MessageRenderer[]) => MessageRenderer | undefined;
}

/** A user row that carries the shared context: the question and a chip, never the raw JSON. */
const CONTEXT_USER: MessageRenderer = {
  id: 'debt-goblin-context-user',
  roles: ['user'],
  match: (m: ChatMessage) => parseContextMessage(m.content) !== null,
  render: (m, ctx) => {
    const parsed = parseContextMessage(m.content);
    return ctx.wrapper(
      <div className="dgc-msg dgc-msg-user">
        <div className="dgc-bubble dgc-bubble-user dgcrew-ctxrow">
          <p className="dgcrew-ctxrow-q">{parsed?.question || 'Explain my current financial haunting.'}</p>
          <span className="dgcrew-ctxchip">Shared a summary of your numbers</span>
        </div>
      </div>,
      true,
    );
  },
};

/**
 * The renderer list handed to ChatEmbed. Following the documented pattern, the built-in user and assistant entries
 * are kept (markdown, streaming, compaction notices and all) and only their `ctx.wrapper` is wrapped: user rows get
 * a violet bubble on the right, goblin rows an emerald bubble with the creature's avatar on the left. Rows that the
 * built-ins would not draw as plain user or assistant bubbles fall through untouched.
 */
export function buildGoblinRenderers(kit: RendererKit | null): readonly MessageRenderer[] {
  const out: MessageRenderer[] = [CONTEXT_USER];
  if (!kit) return out;
  const user = kit.defaults.find((r) => r.id === 'user');
  const assistant = kit.defaults.find((r) => r.id === 'assistant');
  if (user)
    out.push({
      id: 'debt-goblin-user',
      roles: user.roles,
      match: (m) => kit.resolve(m, kit.defaults) === user,
      render: (m, ctx) =>
        user.render(m, {
          ...ctx,
          wrapper: (children, isUser) => ctx.wrapper(<div className="dgc-msg dgc-msg-user">{children}</div>, isUser),
        } as MessageRenderContext),
    });
  if (assistant)
    out.push({
      id: 'debt-goblin-assistant',
      roles: assistant.roles,
      match: (m) => kit.resolve(m, kit.defaults) === assistant,
      render: (m, ctx) =>
        assistant.render(m, {
          ...ctx,
          wrapper: (children, isUser) =>
            ctx.wrapper(
              <div className="dgc-msg dgc-msg-goblin">
                <RowAvatar />
                <div className="dgc-bubble dgc-bubble-goblin">{children}</div>
              </div>,
              isUser,
            ),
        } as MessageRenderContext),
    });
  return out;
}

/**
 * header: our own header replaces it. attach: nothing to attach. toolDetails: the agent has no tools. followUps: the
 * host's suggestion strip; our state-aware chips sit above the composer instead. Stop and the queue strip stay, so a
 * turn can always be halted and anything the server queued stays visible.
 */
export const EMBED_HIDE: readonly ChatEmbedHideKey[] = ['header', 'attach', 'toolDetails', 'followUps'];

export interface GoblinEmbedProps {
  slotKey: string;
  aboveComposer?: ReactNode;
  onSend?: (message: string, meta?: SendMeta) => Promise<unknown>;
  look?: GoblinLook | null;
}

/** Binds the host's ChatEmbed to this app's agent, look and options. The renderer array is built once per embed type. */
export function makeGoblinEmbed(Chat: (props: ChatEmbedProps) => ReactNode, kit: RendererKit | null = null) {
  const Embed = Chat as (props: ChatEmbedProps) => ReactElement | null;
  const renderers = buildGoblinRenderers(kit);
  function GoblinEmbed({ slotKey, aboveComposer, onSend, look = null }: GoblinEmbedProps) {
    return (
      <LookContext.Provider value={look}>
        <div className="dgc-embed">
          <Embed
            slotKey={slotKey}
            agent="debt-goblin"
            placeholder="Ask your goblin a follow-up..."
            frameless
            startAtBottom
            composerMaxHeight={120}
            hide={EMBED_HIDE}
            renderers={renderers}
            aboveComposer={aboveComposer}
            onSend={onSend}
          />
        </div>
      </LookContext.Provider>
    );
  }
  GoblinEmbed.renderers = renderers;
  return GoblinEmbed;
}
