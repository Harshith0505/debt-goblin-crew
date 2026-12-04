import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { PERSONALITIES } from '../dialogue';
import { useFocusTrap } from '../ui/useFocusTrap';
import type { ViewProps } from '../ui/Views';
import { buildAgentContext, buildChatMessage, contextualPrompts, DEFAULT_CONTEXT_OPTIONS, serializeContext, summarizeContext } from './context';
import type { ContextOptions, ContextSummary } from './context';
import { useChatFit } from './chatFit';
import { GoblinAvatar, PLACEHOLDER } from './conversation';
import type { GoblinLook, SendMeta } from './conversation';
import type { Conversation } from './sdk';
import { defaultKv, hashText, loadTalkMemory, saveTalkMemory } from './slot';
import type { Kv } from './slot';
import './talk.css';

/** What the panel needs from the host. Injected so the panel never imports the SDK and works without it. */
export interface AgentAccess {
  /** Draft-only fallback (opens the routed chat page). Used only when no in-page conversation exists. */
  launcher: { openDraft(message: string): Promise<void> } | null;
  /** In-page conversation with the Debt Goblin agent, when the host offers createChat and ChatEmbed. */
  conversation?: Conversation | null;
  reason: string | null;
}

/** The question line of a re-share, so the agent knows the numbers were refreshed by the person. */
export const UPDATE_QUESTION = 'Here is an updated summary of my numbers. Please use it from now on.';

export const SEND_ERROR = 'The Debt Goblin agent did not answer the request. Nothing was shared. Check that the app is enabled and trusted in Kiro Crew, then try again.';
export const FOLLOW_UP_ERROR = 'The question could not be sent. Try again in a moment.';
export const STALE_TEXT = 'Your numbers changed since the goblin last saw them. Questions are paused until you share the update.';
export const RUNNING_TEXT = 'The goblin is still answering. Your text is back in the box: send it when the reply has finished.';
export const SHARED_LABEL = 'Financial summary shared with your permission';
export const TYPED_ERROR = 'Your message did not reach the goblin. It is back in the box: press Enter to try again.';
export const THINKING_LABEL = 'Goblin is thinking...';

/** Three dots in a goblin bubble while a turn this app started runs and no reply text has arrived yet. Static under reduced motion and calm mode (talk.css). */
export function TypingDots() {
  return (
    <div className="dgc-typing" role="status" aria-label={THINKING_LABEL}>
      <span className="dgc-typing-bubble" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

/** The circular send arrow, drawn inline so the bundle needs no icon set. */
function UpArrow() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M8 13V3.5M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Status = { kind: 'idle' } | { kind: 'starting' } | { kind: 'drafted' } | { kind: 'error'; text: string };
type DialogKind = 'start' | 'update' | 'prefs' | 'review';
type Blocked = null | 'stale' | 'running';
/** A failed follow-up: a chip (Retry sends the same text again) or a typed message (the embed hands it back to the composer). */
type FollowUpError = null | { kind: 'chip'; text: string } | { kind: 'typed' };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** How long one turn may keep the composer locked before the panel gives up waiting for the host to report idle. */
const MAX_TURN_MS = 5 * 60_000;

export function SummaryCard({ summary }: { summary: ContextSummary }) {
  return (
    <div className="dgcrew-summary">
      <p className="dgcrew-summary-creature">{summary.creature}</p>
      <div className="dgcrew-actual">
        <h4>{summary.actualTitle}</h4>
        <ul>
          {summary.actual.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {summary.categories.length > 0 && (
          <>
            <h4>Biggest categories (after refunds)</h4>
            <ul>
              {summary.categories.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
        {summary.mutations.length > 0 && (
          <>
            <h4>Active mutations</h4>
            <ul>
              {summary.mutations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      {summary.hypothetical.length > 0 && (
        <div className="dgcrew-hypo">
          <h4>{summary.hypotheticalTitle}</h4>
          <ul>
            {summary.hypothetical.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

interface DialogProps {
  kind: DialogKind;
  question: string;
  summary: ContextSummary;
  opts: ContextOptions;
  onToggle: (k: keyof ContextOptions) => void;
  message: string;
  inPage: boolean;
  stale: boolean;
  canSend: boolean;
  opener: HTMLElement | null;
  onAgree: () => void;
  onCancel: () => void;
  onUpdate: () => void;
}

const TITLES: Record<DialogKind, string> = {
  start: 'Share your numbers with the goblin?',
  update: 'Share your updated numbers?',
  prefs: 'Change what the goblin may see',
  review: 'What the goblin can see',
};

/** Renders `node` into the app root when there is one, keeping the .dgc-talk theme tokens via a display:contents wrapper. */
function withPortal(host: Element | null, node: ReactNode) {
  return host ? createPortal(<div className="dgc-talk dgc-talk-portal">{node}</div>, host) : node;
}

/** The consent dialog. Modal, focus-trapped, Escape closes, focus returns to the control that opened it. */
function ConsentDialog(p: DialogProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(true, ref, ref, () => p.opener, p.onCancel);
  const review = p.kind === 'review';
  return (
    <div className="modal-backdrop dgc-backdrop" onClick={p.onCancel}>
      <div className="card modal dgc-modal" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`} onClick={(e) => e.stopPropagation()}>
        <h3 id={`${id}-t`} className="modal-title">
          {TITLES[p.kind]}
        </h3>
        <p id={`${id}-d`} className="dgc-modal-desc">
          {review
            ? p.stale
              ? 'Your numbers changed after you shared them. Below is what would be shared now. The goblin still has the older summary until you share the update.'
              : 'This is the summary the goblin received, built on your device from your ledger. Nothing else was shared.'
            : 'The goblin can only answer from what you share. Read the summary, choose the sections, and press Agree & send. Nothing is sent before that.'}
        </p>
        {!review && (
          <p className="dgc-modal-q">
            <span className="small">Your question</span> {p.question}
          </p>
        )}
        <SummaryCard summary={p.summary} />
        {!review && (
          <fieldset className="dgcrew-fieldset">
            <legend>The goblin may see</legend>
            <p className="small">Always: totals, budget use, health and corruption. Never: merchant names, transaction descriptions, single purchases, dates of purchases, places or your creature's name.</p>
            <label className="check">
              <input type="checkbox" checked={p.opts.categories} onChange={() => p.onToggle('categories')} /> Category totals
            </label>
            <label className="check">
              <input type="checkbox" checked={p.opts.mutations} onChange={() => p.onToggle('mutations')} /> Active mutations and their evidence summaries
            </label>
            <label className="check">
              <input type="checkbox" checked={p.opts.simulations} onChange={() => p.onToggle('simulations')} /> What-if savings from the simulation engine (labelled hypothetical)
            </label>
          </fieldset>
        )}
        <ul className="dgc-disclose">
          <li>The model provider behind Kiro Crew processes this message and the reply. Kiro Crew sends it there, not Debt Goblin.</li>
          <li>
            The full shared summary stays in Kiro Crew's native chat history and sidebar, even though this view hides it. Deleting your ledger in Debt Goblin does <strong>not</strong> delete the Kiro Crew or provider conversation history. Remove old chats in Kiro Crew yourself.
          </li>
          {p.inPage ? (
            <li>The chat is a temporary Kiro Crew chat: Kiro Crew does not save it to memory or feed your other memories into it. The transcript is still kept in Kiro Crew's history.</li>
          ) : (
            <li>This host cannot show the chat here. Agree opens Kiro Crew's chat page with an unsent draft; nothing is sent until you press send there.</li>
          )}
        </ul>
        <details className="dgcrew-advanced">
          <summary>{review ? 'Advanced: the exact data block' : 'Advanced: exact message that will be sent'}</summary>
          <p className="small">{review ? (p.stale ? 'Word for word the data block an update would share.' : 'Word for word the data block the goblin received.') : 'Word for word what is sent to the agent.'}</p>
          <pre className="dgcrew-pre" tabIndex={0} aria-label={review ? 'Exact data block shared with the agent' : 'Exact message that will be shared with the agent'}>
            {p.message}
          </pre>
        </details>
        <div className="row dgc-modal-actions">
          {review ? (
            <>
              {p.stale && (
                <button type="button" className="btn" onClick={p.onUpdate}>
                  Update financial context
                </button>
              )}
              <button type="button" className="btn alt" onClick={p.onCancel}>
                Close
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" disabled={!p.canSend} onClick={p.onAgree}>
                {p.inPage ? 'Agree & send' : 'Agree & open draft'}
              </button>
              <button type="button" className="btn alt" onClick={p.onCancel}>
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Goblin Confessional: talk to the Debt Goblin agent about your numbers. The conversation UI shows first; the first
 * question opens a consent dialog with the readable summary, section choices, disclosures and the exact text. Only
 * "Agree & send" creates the chat and posts the context, once. Follow-ups (chips or typed into the embed, which routes
 * through onSend) carry only the question. When the numbers change, sends stop until the person shares the update.
 * This panel never changes transactions, budgets or creature state: it only receives read access through ViewProps.
 */
export function TalkPanel({ state, d, agent, storage, pollMs = 1500 }: ViewProps & { agent: AgentAccess; storage?: Kv | null; pollMs?: number }) {
  const conversation = agent.conversation ?? null;
  const [kv] = useState<Kv | null>(() => (storage === undefined ? defaultKv() : storage));
  const [memory] = useState(() => (conversation ? loadTalkMemory(kv) : null));
  const [opts, setOpts] = useState<ContextOptions>(memory?.opts ?? DEFAULT_CONTEXT_OPTIONS);
  const [slotKey, setSlotKey] = useState<string | null>(memory?.slotKey ?? null);
  /** Fingerprint of the serialized context the goblin last received in this conversation. */
  const [sharedHash, setSharedHash] = useState<string | null>(memory?.sharedHash ?? null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<{ kind: DialogKind; question: string; opener: HTMLElement | null } | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusyState] = useState(false);
  const [running, setRunningState] = useState(false);
  const [blocked, setBlocked] = useState<Blocked>(null);
  const [followUpError, setFollowUpError] = useState<FollowUpError>(null);
  const [chipsOpen, setChipsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [gone, setGone] = useState(false);
  /** A slot created by a start whose first send failed, reused by the retry so no empty chat is left behind. */
  const pendingSlot = useRef<string | null>(null);
  const lastQuestion = useRef('');
  const id = useId();
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useChatFit(rootRef);

  const ctx = useMemo(() => buildAgentContext(state, d, opts), [state, d, opts]);
  const ctxHash = useMemo(() => hashText(serializeContext(ctx)), [ctx]);
  const fullCtx = useMemo(() => buildAgentContext(state, d, DEFAULT_CONTEXT_OPTIONS), [state, d]);
  const chips = useMemo(() => contextualPrompts(fullCtx), [fullCtx]);
  const summary = useMemo(() => summarizeContext(ctx), [ctx]);
  const look = useMemo<GoblinLook>(() => ({ stage: state.pet.stage, vessel: state.vessel, layers: d.mutations.flatMap((m) => m.layers), name: state.pet.name }), [state.pet.stage, state.vessel, state.pet.name, d.mutations]);

  const inChat = !!conversation && slotKey !== null;
  const stale = inChat && sharedHash !== ctxHash;
  const empty = state.transactions.length === 0;
  const unavailable = !conversation && agent.launcher === null;
  const personality = PERSONALITIES[state.pet.personality].name;
  const dialogQuestion = dialog ? (dialog.kind === 'start' ? dialog.question : UPDATE_QUESTION) : '';
  const message = useMemo(() => (dialog ? buildChatMessage(dialogQuestion, ctx) : ''), [dialog, dialogQuestion, ctx]);
  const thinking = busy || running || status.kind === 'starting';

  // Refs for the send handler the embed calls: it must see the latest state, whenever the embed calls it.
  const live = useRef({ conversation, slotKey, stale, busy, running });
  live.current = { conversation, slotKey, stale, busy, running };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const setBusy = (v: boolean) => {
    live.current.busy = v;
    setBusyState(v);
  };
  const setRunning = useCallback((v: boolean) => {
    live.current.running = v;
    if (alive.current) setRunningState(v);
    if (!v) setBlocked((b) => (b === 'running' ? null : b));
  }, []);

  const watch = useRef(0);
  /**
   * Waits until the host reports the slot idle (GET /api/chat/slots/{key}). A turn that has not been seen running
   * after three reads, or three failed reads, counts as finished, and no turn holds the lock past MAX_TURN_MS.
   */
  const waitIdle = useCallback(
    async (key: string): Promise<'idle' | 'gone'> => {
      const st = live.current.conversation?.status;
      const mine = ++watch.current;
      if (!st) {
        setRunning(false);
        return 'idle';
      }
      setRunning(true);
      let seen = false;
      let misses = 0;
      const until = Date.now() + MAX_TURN_MS;
      while (alive.current && mine === watch.current && Date.now() < until) {
        let r: { running: boolean } | null | undefined;
        try {
          r = await st(key);
        } catch {
          r = undefined;
        }
        if (r === null) {
          if (mine === watch.current) setRunning(false);
          return 'gone';
        }
        if (r?.running) seen = true;
        else if (seen || ++misses >= 3) break;
        await sleep(pollMs);
      }
      if (mine === watch.current) setRunning(false);
      return 'idle';
    },
    [pollMs, setRunning],
  );

  const remember = (key: string | null, hash: string | null, o: ContextOptions) => saveTalkMemory(kv, key ? { slotKey: key, sharedHash: hash, opts: o } : null);

  const forget = () => {
    watch.current++;
    pendingSlot.current = null;
    setSlotKey(null);
    setSharedHash(null);
    setRunning(false);
    setBlocked(null);
    setFollowUpError(null);
    setStatus({ kind: 'idle' });
    setMenuOpen(false);
    remember(null, null, opts);
  };

  // A resumed conversation: check once that the slot still exists and whether a turn is still running.
  useEffect(() => {
    if (!memory || !conversation?.status) return;
    let cancelled = false;
    void conversation.status(memory.slotKey).then(
      (r) => {
        if (cancelled) return;
        if (r === null) {
          setGone(true);
          forget();
        } else if (r.running) void waitIdle(memory.slotKey);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
    // Runs once for the record read at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Posts one question (no context) into the conversation, then holds until the turn finishes. */
  const deliver = useCallback(
    async (key: string, text: string, sendId?: string) => {
      const conv = live.current.conversation;
      if (!conv) throw new Error('no conversation');
      setBusy(true);
      setRunning(true);
      try {
        await conv.send(key, text, sendId ? { sendId } : undefined);
      } catch (e) {
        setRunning(false);
        setBusy(false);
        throw e;
      }
      try {
        const r = await waitIdle(key);
        if (r === 'gone' && alive.current) {
          setGone(true);
          forget();
        }
      } finally {
        setBusy(false);
      }
    },
    // forget only touches setters and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setRunning, waitIdle],
  );

  /**
   * ChatEmbed's onSend: every typed follow-up comes here instead of the generic POST. A rejection makes the embed hand
   * the text back to the composer (ChatEmbed.tsx L1131-1142), so nothing typed is lost when a send is refused.
   */
  const onSend = useCallback(
    async (text: string, meta?: SendMeta) => {
      const s = live.current;
      if (!s.slotKey || !s.conversation) throw new Error('no conversation');
      if (s.stale) {
        setBlocked('stale');
        throw new Error('stale context');
      }
      if (s.busy || s.running) {
        setBlocked('running');
        throw new Error('turn running');
      }
      setBlocked(null);
      setFollowUpError(null);
      try {
        await deliver(s.slotKey, text, meta?.sendId);
      } catch (e) {
        if (alive.current) setFollowUpError({ kind: 'typed' });
        throw e;
      }
    },
    [deliver],
  );

  const openDialog = (kind: DialogKind, question = '') => {
    setMenuOpen(false);
    // Switching from one dialog to another keeps the control that opened the first, so focus returns there.
    const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    // A menu item unmounts with its menu, so focus goes back to the menu button instead.
    const opener = active && menuRef.current?.contains(active) ? menuBtnRef.current : active;
    setDialog((cur) => ({ kind, question, opener: cur?.opener ?? opener }));
  };
  const closeDialog = () => setDialog(null);

  /** A chip or the pre-chat box. Before any share it asks for consent; in a chat it sends only the question. */
  const ask = (text: string) => {
    const q = text.trim();
    if (!q || unavailable || empty) return;
    if (!inChat) {
      lastQuestion.current = q;
      openDialog('start', q);
      return;
    }
    if (stale) {
      setBlocked('stale');
      return;
    }
    if (busy || running) {
      setBlocked('running');
      return;
    }
    setFollowUpError(null);
    setChipsOpen(false);
    deliver(slotKey!, q).catch(() => {
      if (alive.current) setFollowUpError({ kind: 'chip', text: q });
    });
  };

  const agree = async () => {
    if (!dialog || dialog.kind === 'review') return;
    // Consent is to exactly this text, as shown in the dialog at the moment of the click.
    const text = message;
    const hash = ctxHash;
    const kind = dialog.kind;
    const shareOpts = opts;
    closeDialog();
    if (!conversation) {
      if (!agent.launcher) return;
      try {
        await agent.launcher.openDraft(text);
        setStatus({ kind: 'drafted' });
      } catch {
        setStatus({ kind: 'error', text: SEND_ERROR });
      }
      return;
    }
    setStatus({ kind: 'starting' });
    setBusy(true);
    setGone(false);
    try {
      let key = kind === 'start' ? null : slotKey;
      if (!key) {
        key = pendingSlot.current ?? (await conversation.start(`Debt Goblin: ${personality}`));
        pendingSlot.current = key;
      }
      setRunning(true);
      await conversation.send(key, text);
      pendingSlot.current = null;
      setSlotKey(key);
      setSharedHash(hash);
      remember(key, hash, shareOpts);
      setBlocked(null);
      setFollowUpError(null);
      setDraft('');
      setStatus({ kind: 'idle' });
      setBusy(false);
      void waitIdle(key);
    } catch {
      // The error text is fixed on purpose: it never echoes the message or any figure.
      setRunning(false);
      setBusy(false);
      setStatus({ kind: 'error', text: SEND_ERROR });
    }
  };

  const toggle = (k: keyof ContextOptions) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  const submitDraft = (e: FormEvent) => {
    e.preventDefault();
    ask(draft);
  };
  const draftKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      ask(draft);
    }
  };

  const dot = unavailable ? 'off' : status.kind === 'error' || followUpError ? 'error' : thinking ? 'thinking' : 'idle';
  const dotLabel = { off: 'Unavailable', error: 'Having trouble', thinking: THINKING_LABEL, idle: inChat ? 'Listening' : 'Waiting for your question' }[dot];
  const chipsDisabled = unavailable || empty || thinking || stale;
  /** Once the conversation has messages the chips fold into one "Suggestions" toggle. */
  const chipsCollapsible = inChat;
  const chipsShown = !chipsCollapsible || chipsOpen;

  const closeMenu = (refocus: boolean) => {
    setMenuOpen(false);
    if (refocus) menuBtnRef.current?.focus();
  };
  // Opening the menu moves focus to its first item; a click outside closes it.
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !menuBtnRef.current?.contains(t)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [menuOpen]);
  const menuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      closeMenu(true);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = items.length;
      if (n) items[(at + (e.key === 'ArrowDown' ? 1 : n - 1) + n) % n].focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Tab') closeMenu(false);
  };

  const chipRow = (
    <div className="dgc-suggest">
      {chipsCollapsible && (
        <button type="button" className="dgc-suggest-toggle" aria-expanded={chipsOpen} aria-controls={`${id}-chips`} onClick={() => setChipsOpen((o) => !o)}>
          <span aria-hidden="true">{'\u2728'}</span> Suggestions
        </button>
      )}
      {chipsShown && (
        <div id={`${id}-chips`} className="dgc-chips" role="group" aria-label="Suggested questions">
          {chips.map((p) => (
            <button key={p} type="button" className="dgc-chip" disabled={chipsDisabled} onClick={() => ask(p)}>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const notices = (
    <>
      {blocked === 'running' && running && (
        <p className="dgc-note" role="status">
          {RUNNING_TEXT}
        </p>
      )}
      {followUpError?.kind === 'chip' && (
        <div className="dgcrew-alert dgc-note" role="alert">
          <span>{FOLLOW_UP_ERROR}</span>
          <button type="button" className="dgc-retry" disabled={thinking || stale} onClick={() => ask(followUpError.text)}>
            Retry
          </button>
        </div>
      )}
      {followUpError?.kind === 'typed' && (
        <p className="dgcrew-alert dgc-note" role="alert">
          {TYPED_ERROR}
        </p>
      )}
    </>
  );

  // The dialog is drawn at the app root, not inside the panel: the panel's stacking context (z-index 1 inside the
  // z-index 2 layout) would otherwise put the notices strip and the possession plate (z-index 5) above the dialog.
  const portalHost = rootRef.current?.closest('.app') ?? null;

  return (
    <div className="dgc-talk" ref={rootRef} data-personality={state.pet.personality} data-chat={inChat ? 'open' : 'none'} data-thinking={thinking ? '' : undefined}>
      <header className="dgc-head">
        <span className="dgc-head-frame" aria-hidden="true">
          <GoblinAvatar look={look} scale={2} className="dgc-head-avatar" />
        </span>
        <div className="dgc-head-text">
          <p className="dgc-eyebrow">Goblin Confessional</p>
          <h2 className="dgc-title">{personality}</h2>
          <p className="dgc-sub">
            <span className={`dgc-dot dgc-dot-${dot}`} aria-hidden="true" />
            <span className="dgc-state" aria-live="polite">
              {dotLabel}
            </span>
          </p>
        </div>
        {inChat && (
          <div className="dgc-ctx">
            <span className={`dgc-ctx-label ${stale ? 'stale' : ''}`} title={stale ? 'Numbers changed since you shared' : SHARED_LABEL}>
              {stale ? 'Numbers changed since you shared' : SHARED_LABEL}
            </span>
            <button
              ref={menuBtnRef}
              type="button"
              className="dgc-menu-btn"
              aria-label="Conversation options"
              title="Conversation options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={`${id}-menu`}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                <circle cx="3" cy="8" r="1.6" fill="currentColor" />
                <circle cx="8" cy="8" r="1.6" fill="currentColor" />
                <circle cx="13" cy="8" r="1.6" fill="currentColor" />
              </svg>
            </button>
            {menuOpen && (
              <div id={`${id}-menu`} ref={menuRef} className="dgc-ctx-menu" role="menu" aria-label="Conversation options" onKeyDown={menuKey}>
                <button type="button" role="menuitem" onClick={forget}>
                  New conversation
                </button>
                <button type="button" role="menuitem" onClick={() => openDialog('review')}>
                  Review shared info
                </button>
                <button type="button" role="menuitem" disabled={thinking} onClick={() => openDialog('update')}>
                  Update financial context
                </button>
                <button type="button" role="menuitem" disabled={thinking} onClick={() => openDialog('prefs')}>
                  Sharing preferences
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {unavailable && (
        <p className="dgcrew-alert dgc-note" role="alert">
          <b>The goblin agent is unavailable.</b> {agent.reason} Everything else in Debt Goblin keeps working without it.
        </p>
      )}
      {gone && !inChat && <p className="dgc-note small">The previous conversation is no longer available in Kiro Crew, so a new one starts with your next question.</p>}
      {stale && (
        <div className="dgcrew-stale dgc-note" role="status">
          <span>
            <b>{STALE_TEXT}</b>
          </span>
          <button type="button" className="btn tiny" onClick={() => openDialog('update')} disabled={thinking}>
            Update financial context
          </button>
        </div>
      )}
      {status.kind === 'error' && (
        <div className="dgcrew-alert dgc-note" role="alert">
          <span>{status.text}</span>
          <button type="button" className="btn tiny alt" onClick={() => openDialog(inChat ? 'update' : 'start', lastQuestion.current)}>
            Try again
          </button>
        </div>
      )}

      <section className="dgc-stage" aria-label="Conversation with your goblin">
        {inChat && conversation ? (
          <conversation.Embed
            slotKey={slotKey!}
            look={look}
            onSend={onSend}
            aboveComposer={
              <div className="dgc-above">
                {thinking && <TypingDots />}
                {notices}
                {chipRow}
              </div>
            }
          />
        ) : (
          <>
            <div className="dgc-empty">
              <span className="dgc-empty-frame" aria-hidden="true">
                <GoblinAvatar look={look} scale={4} className="dgc-empty-avatar" />
              </span>
              <p className="dgc-empty-title">{empty ? 'Nothing to confess yet.' : 'The confessional is open.'}</p>
              <p className="dgc-empty-text">
                {empty
                  ? 'Add an expense or load the demo ledger first, then come back and ask.'
                  : `Ask your ${personality} about this period's numbers. Before anything is sent you will see exactly what is shared, and nothing leaves until you agree.`}
              </p>
              <p className="dgc-ctx-label">Nothing shared yet</p>
              {status.kind === 'starting' && <TypingDots />}
            </div>
            <div className="dgc-composer">
              {notices}
              {chipRow}
              <form className="dgc-form" onSubmit={submitDraft}>
                <label htmlFor={`${id}-q`} className="sr-only">
                  Your question for the goblin
                </label>
                <textarea id={`${id}-q`} rows={1} maxLength={500} value={draft} placeholder={PLACEHOLDER} disabled={unavailable || empty || thinking} onChange={(e) => setDraft(e.target.value)} onKeyDown={draftKey} />
                <button type="submit" className="dgc-send" aria-label="Ask" title="Ask" disabled={unavailable || empty || thinking || !draft.trim()}>
                  <UpArrow />
                </button>
              </form>
              {!conversation && agent.launcher && <p className="small dgc-hint">This host cannot show the chat here, so asking opens Kiro Crew's chat page with an unsent draft.</p>}
              <p className="small dgc-hint" role="status" aria-live="polite">
                {status.kind === 'starting' && 'The goblin is stirring...'}
                {status.kind === 'drafted' && 'The draft is waiting in the Kiro Crew chat. Read it, then press send there, or close the chat to share nothing.'}
              </p>
            </div>
          </>
        )}
      </section>

      {dialog &&
        withPortal(
          portalHost,
          <ConsentDialog
            kind={dialog.kind}
            question={dialogQuestion}
            summary={summary}
            opts={opts}
            onToggle={toggle}
            message={dialog.kind === 'review' ? '```debt-goblin-context\n' + serializeContext(ctx) + '\n```' : message}
            inPage={!!conversation}
            stale={stale}
            canSend={!empty && !unavailable && !busy}
            opener={dialog.opener}
            onAgree={() => void agree()}
            onCancel={closeDialog}
            onUpdate={() => openDialog('update')}
          />,
        )}
    </div>
  );
}
