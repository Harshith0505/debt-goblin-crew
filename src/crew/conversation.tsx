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
 * long transcript costs one tiny canvas per goblin group. Purely decorative: the row text carries the meaning.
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

// ── Grouping ──

/** Which bubble column a row belongs to. Null: a card, notice or tool row, which ends any group. */
export type Side = 'user' | 'goblin' | null;
/** Consecutive bubbles of one side further apart than this start a new group. */
export const GROUP_GAP_MS = 5 * 60_000;
/** A pause this long between groups earns a small centred time label above the next group. */
export const DIVIDER_GAP_MS = 30 * 60_000;

export interface GroupPos {
  /** First bubble of its group (the tail-less top corner). */
  first: boolean;
  /** Last bubble of its group: it carries the tail and, for the goblin, the avatar. */
  last: boolean;
  /** Time label drawn above this row, or null. */
  divider: string | null;
}

const tsOf = (m: ChatMessage | undefined) => (m?.ts ? Date.parse(m.ts) : NaN);
const near = (a: ChatMessage, b: ChatMessage, gap: number) => {
  const x = tsOf(a);
  const y = tsOf(b);
  return !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(y - x) <= gap;
};

/** A discreet time label: the time alone today, the weekday within a week, else the date. Local time zone and locale. */
export function formatDivider(ts: string, now = Date.now()): string | null {
  const t = Date.parse(ts);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (new Date(now).toDateString() === d.toDateString()) return `Today ${time}`;
  if (Math.abs(now - t) < 6 * 86_400_000) return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${time}`;
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${time}`;
}

/** Where the row at `index` sits in its run of same-side bubbles. Pure, from the transcript the renderer receives. */
export function groupPosition(messages: readonly ChatMessage[], index: number, sideOf: (m: ChatMessage) => Side, now = Date.now()): GroupPos {
  const cur = messages[index];
  const me = cur ? sideOf(cur) : null;
  const prev = messages[index - 1];
  const next = messages[index + 1];
  const first = !prev || me === null || sideOf(prev) !== me || !near(prev, cur, GROUP_GAP_MS);
  const last = !next || me === null || sideOf(next) !== me || !near(cur, next, GROUP_GAP_MS);
  const pause = !prev || !near(prev, cur, DIVIDER_GAP_MS);
  return { first, last, divider: first && pause && cur?.ts ? formatDivider(cur.ts, now) : null };
}

const posClass = (p: GroupPos) => `${p.first ? ' dgc-first' : ''}${p.last ? ' dgc-last' : ''}`;

function Divider({ label }: { label: string }) {
  return (
    <div className="dgc-divider" role="separator" aria-label={label}>
      <span aria-hidden="true">{label}</span>
    </div>
  );
}

// ── Turn details (the stats the host footer would print) ──

export interface TurnStatsLike {
  elapsed_ms?: number;
  credits?: number;
  cost_usd?: number;
  model?: string;
}

export const turnStatsOf = (m: ChatMessage): TurnStatsLike | null => {
  const s = m.meta?.turn_stats;
  return s && typeof s === 'object' ? (s as TurnStatsLike) : null;
};

/** One line, in words: model, credits or cost, and how long the turn took. */
export function describeTurn(s: TurnStatsLike): string {
  const parts: string[] = [];
  if (s.model) parts.push(String(s.model));
  if ((s.credits ?? 0) > 0) parts.push(`${Number(s.credits).toFixed(2)} credits`);
  else if ((s.cost_usd ?? 0) > 0) parts.push(`$${Number(s.cost_usd).toFixed(4)}`);
  if ((s.elapsed_ms ?? 0) > 0) parts.push(`${(Number(s.elapsed_ms) / 1000).toFixed(1)} s`);
  return parts.join(' \u00b7 ');
}

function TurnDetails({ stats }: { stats: TurnStatsLike }) {
  const text = describeTurn(stats);
  if (!text) return null;
  return (
    <details className="dgc-details">
      <summary>Details</summary>
      <span className="dgc-details-body">{text}</span>
    </details>
  );
}

/** A user row that carries the shared context: the question and a chip, never the raw JSON. */
function contextUser(sideOf: (m: ChatMessage) => Side): MessageRenderer {
  return {
    id: 'debt-goblin-context-user',
    roles: ['user'],
    match: (m: ChatMessage) => parseContextMessage(m.content) !== null,
    render: (m, ctx) => {
      const parsed = parseContextMessage(m.content);
      const pos = groupPosition(ctx.messages ?? [m], ctx.messages ? ctx.index : 0, sideOf);
      return ctx.wrapper(
        <>
          {pos.divider && <Divider label={pos.divider} />}
          <div className={`dgc-msg dgc-msg-user${posClass(pos)}`}>
            <div className="dgc-bubble dgc-bubble-user dgcrew-ctxrow">
              <p className="dgcrew-ctxrow-q">{parsed?.question || 'Explain my current financial haunting.'}</p>
              <span className="dgcrew-ctxchip">Shared a summary of your numbers</span>
            </div>
          </div>
        </>,
        true,
      );
    },
  };
}

/**
 * The renderer list handed to ChatEmbed. Following the documented pattern ("Restyling rows"), the built-in user and
 * assistant entries are kept (markdown, streaming, the hover row with timestamp and Copy) and only `ctx.wrapper` is
 * wrapped. Rows are grouped by side and time from `ctx.messages`/`ctx.index`: the last goblin bubble of a group gets
 * the avatar, a long pause gets a time label. The assistant row is handed a copy of the message without
 * `meta.turn_stats`, so the host does not print the model, credits and duration line under the bubble; the same
 * figures sit behind a small "Details" disclosure instead. Rows the built-ins would not draw as plain user or
 * assistant bubbles fall through untouched.
 */
export function buildGoblinRenderers(kit: RendererKit | null): readonly MessageRenderer[] {
  const user = kit?.defaults.find((r) => r.id === 'user');
  const assistant = kit?.defaults.find((r) => r.id === 'assistant');
  const sideOf = (m: ChatMessage): Side => {
    if (m.role === 'user') return parseContextMessage(m.content) !== null || (kit && kit.resolve(m, kit.defaults) === user) ? 'user' : null;
    if (m.role === 'assistant' || m.role === 'streaming') return kit && kit.resolve(m, kit.defaults) === assistant ? 'goblin' : null;
    return null;
  };
  const out: MessageRenderer[] = [contextUser(sideOf)];
  if (!kit) return out;
  if (user)
    out.push({
      id: 'debt-goblin-user',
      roles: user.roles,
      match: (m) => kit.resolve(m, kit.defaults) === user,
      render: (m, ctx) => {
        const pos = groupPosition(ctx.messages ?? [m], ctx.messages ? ctx.index : 0, sideOf);
        return user.render(m, {
          ...ctx,
          wrapper: (children, isUser) =>
            ctx.wrapper(
              <>
                {pos.divider && <Divider label={pos.divider} />}
                <div className={`dgc-msg dgc-msg-user${posClass(pos)}`}>{children}</div>
              </>,
              isUser,
            ),
        } as MessageRenderContext);
      },
    });
  if (assistant)
    out.push({
      id: 'debt-goblin-assistant',
      roles: assistant.roles,
      match: (m) => kit.resolve(m, kit.defaults) === assistant,
      render: (m, ctx) => {
        const pos = groupPosition(ctx.messages ?? [m], ctx.messages ? ctx.index : 0, sideOf);
        const stats = turnStatsOf(m);
        const shown: ChatMessage = stats ? { ...m, meta: { ...m.meta, turn_stats: undefined } } : m;
        const streaming = m.role === 'streaming';
        const typing = streaming && m.content.trim() !== '';
        return assistant.render(shown, {
          ...ctx,
          wrapper: (children, isUser) =>
            ctx.wrapper(
              <>
                {pos.divider && <Divider label={pos.divider} />}
                <div className={`dgc-msg dgc-msg-goblin${posClass(pos)}${typing ? ' dgc-msg-streaming' : ''}`}>
                  {pos.last ? <RowAvatar /> : <span className="dgc-avatar-slot" aria-hidden="true" />}
                  <div className="dgc-bubble dgc-bubble-goblin">
                    {children}
                    {stats && !streaming && <TurnDetails stats={stats} />}
                  </div>
                </div>
              </>,
              isUser,
            ),
        } as MessageRenderContext);
      },
    });
  return out;
}

/**
 * header: our own header replaces it. attach: nothing to attach. toolDetails: the agent has no tools. followUps: the
 * host's suggestion strip; our state-aware chips sit above the composer instead. Stop and the queue strip stay, so a
 * turn can always be halted and anything the server queued stays visible.
 */
export const EMBED_HIDE: readonly ChatEmbedHideKey[] = ['header', 'attach', 'toolDetails', 'followUps'];
export const PLACEHOLDER = 'Message your goblin...';
export const COMPOSER_MAX_HEIGHT = 120;

/**
 * The embed's transcript scroller (`.chat-container`, TranscriptScrollShell) is tabIndex -1: focusable by script and
 * click only. Made a tab stop here so the history can be reached and scrolled with the keyboard (PageUp/PageDown,
 * arrows). Watches the subtree because the scroller mounts after the first slot read.
 */
export function useFocusableHistory(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const fix = () => {
      const sc = host.querySelector('.chat-container');
      if (sc && sc.getAttribute('tabindex') !== '0') sc.setAttribute('tabindex', '0');
    };
    fix();
    if (typeof MutationObserver !== 'function') return;
    const mo = new MutationObserver(fix);
    mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex'] });
    return () => mo.disconnect();
  }, [ref]);
}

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
    const ref = useRef<HTMLDivElement>(null);
    useFocusableHistory(ref);
    return (
      <LookContext.Provider value={look}>
        <div className="dgc-embed" ref={ref}>
          <Embed
            slotKey={slotKey}
            agent="debt-goblin"
            placeholder={PLACEHOLDER}
            frameless
            startAtBottom
            composerMaxHeight={COMPOSER_MAX_HEIGHT}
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
