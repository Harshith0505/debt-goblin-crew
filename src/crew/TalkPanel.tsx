import { useId, useMemo, useRef, useState } from 'react';
import { PERSONALITIES } from '../dialogue';
import { buildAgentContext, buildChatMessage, DEFAULT_CONTEXT_OPTIONS, sanitizeText, serializeContext, SUGGESTED_PROMPTS, summarizeContext } from './context';
import type { ContextOptions, ContextSummary } from './context';
import type { Conversation } from './sdk';
import type { ViewProps } from '../ui/Views';

/** What the panel needs from the host. Injected so the panel never imports the SDK and works without it. */
export interface AgentAccess {
  /** Draft-only fallback (opens the routed chat page). Used only when no in-page conversation exists. */
  launcher: { openDraft(message: string): Promise<void> } | null;
  /** In-page conversation with the Debt Goblin agent, when the host offers createChat and ChatEmbed. */
  conversation?: Conversation | null;
  reason: string | null;
}

type Status = { kind: 'idle' } | { kind: 'starting' } | { kind: 'sent' } | { kind: 'error'; text: string };

/** The question line of a re-share, so the agent knows the numbers were refreshed by the person. */
export const UPDATE_QUESTION = 'Here is an updated summary of my numbers. Please use it from now on.';

const FOLLOW_UPS = SUGGESTED_PROMPTS.slice(0, 4);
const SEND_ERROR = 'The Debt Goblin agent did not answer the request. Nothing was shared. Check that the app is enabled and trusted in Kiro Crew, then try again.';
const FOLLOW_UP_ERROR = 'The follow-up could not be sent. Try again in a moment.';

function SummaryCard({ summary }: { summary: ContextSummary }) {
  return (
    <div className="dgcrew-summary">
      <p className="dgcrew-summary-creature">{summary.creature}</p>
      <h4>{summary.actualTitle}</h4>
      <ul>
        {summary.actual.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {summary.categories.length > 0 && (
        <>
          <h4>Biggest categories</h4>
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

/**
 * Talk to Your Goblin. Shows a readable summary of what would be shared (the exact text sits in an Advanced section),
 * asks for explicit consent, then starts a real Kiro Crew chat with the Debt Goblin agent and shows it in the page.
 * Nothing is created or sent before the consent box is ticked and the button is pressed. When the numbers change after
 * sharing, follow-up chips stop and the person must consent again to share the updated summary into the same chat.
 * This panel never changes transactions, budgets or creature state: it only receives read access through ViewProps.
 * Runtime behaviour in a real Kiro Crew host is NOT VERIFIED.
 */
export function TalkPanel({ state, d, agent }: ViewProps & { agent: AgentAccess }) {
  const [opts, setOpts] = useState<ContextOptions>(DEFAULT_CONTEXT_OPTIONS);
  const [question, setQuestion] = useState(SUGGESTED_PROMPTS[4]);
  // Consent is bound to the exact text it was given for: any change to the question, sections or ledger withdraws it.
  const [consentedTo, setConsentedTo] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [slotKey, setSlotKey] = useState<string | null>(null);
  /** Serialized context the goblin last saw in this conversation. */
  const [sharedCtx, setSharedCtx] = useState<string | null>(null);
  const [followUpError, setFollowUpError] = useState(false);
  const [busy, setBusy] = useState(false);
  /** A slot created by a start whose first send failed, reused by the retry so no empty chat is left behind. */
  const pendingSlot = useRef<string | null>(null);
  const id = useId();

  const conversation = agent.conversation ?? null;
  const inChat = slotKey !== null;
  const ctx = useMemo(() => buildAgentContext(state, d, opts), [state, d, opts]);
  const ctxText = useMemo(() => serializeContext(ctx), [ctx]);
  const message = useMemo(() => buildChatMessage(inChat ? UPDATE_QUESTION : question, ctx), [inChat, question, ctx]);
  const summary = useMemo(() => summarizeContext(ctx), [ctx]);
  const consented = consentedTo === message;
  const empty = state.transactions.length === 0;
  const unavailable = !conversation && agent.launcher === null;
  const stale = inChat && sharedCtx !== ctxText;
  const personality = PERSONALITIES[state.pet.personality].name;

  const start = async () => {
    if (!consented || busy || !conversation) return;
    setBusy(true);
    setStatus({ kind: 'starting' });
    try {
      const key = pendingSlot.current ?? (await conversation.start(`Debt Goblin: ${personality}`));
      pendingSlot.current = key;
      await conversation.send(key, message);
      pendingSlot.current = null;
      setSlotKey(key);
      setSharedCtx(ctxText);
      setConsentedTo(null);
      setFollowUpError(false);
      setStatus({ kind: 'sent' });
    } catch {
      // The error text is fixed on purpose: it never echoes the message or any figure.
      setStatus({ kind: 'error', text: SEND_ERROR });
    } finally {
      setBusy(false);
    }
  };

  const shareUpdate = async () => {
    if (!consented || busy || !conversation || !slotKey) return;
    setBusy(true);
    setStatus({ kind: 'starting' });
    try {
      await conversation.send(slotKey, message);
      setSharedCtx(ctxText);
      setConsentedTo(null);
      setStatus({ kind: 'sent' });
    } catch {
      setStatus({ kind: 'error', text: SEND_ERROR });
    } finally {
      setBusy(false);
    }
  };

  const openDraft = async () => {
    if (!consented || !agent.launcher) return;
    setStatus({ kind: 'idle' });
    try {
      await agent.launcher.openDraft(message);
      setStatus({ kind: 'sent' });
    } catch {
      setStatus({ kind: 'error', text: SEND_ERROR });
    }
  };

  const followUp = async (text: string) => {
    if (!conversation || !slotKey || stale || busy) return;
    setBusy(true);
    setFollowUpError(false);
    try {
      await conversation.send(slotKey, sanitizeText(text, 500));
    } catch {
      setFollowUpError(true);
    } finally {
      setBusy(false);
    }
  };

  const newConversation = () => {
    pendingSlot.current = null;
    setSlotKey(null);
    setSharedCtx(null);
    setConsentedTo(null);
    setFollowUpError(false);
    setStatus({ kind: 'idle' });
  };

  const toggle = (k: keyof ContextOptions) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  const chips = (
    <div className="dgcrew-followups">
      <div className="dgcrew-chips" role="group" aria-label="Suggested follow-up questions">
        {FOLLOW_UPS.map((p) => (
          <button key={p} type="button" className="btn tiny alt" disabled={stale || busy} onClick={() => void followUp(p)}>
            {p}
          </button>
        ))}
      </div>
      {followUpError && (
        <p className="dgcrew-alert" role="alert">
          {FOLLOW_UP_ERROR}
        </p>
      )}
    </div>
  );

  const consentBlock = (label: string, action: () => void, buttonText: string) => (
    <>
      <details className="dgcrew-advanced">
        <summary>Advanced: exact message that will be sent</summary>
        <p className="small">This is word for word what is sent to the agent.</p>
        <pre className="dgcrew-pre" tabIndex={0} aria-label="Exact message that will be shared with the agent">{message}</pre>
      </details>
      <label className="check dgcrew-consent">
        <input type="checkbox" checked={consented} disabled={unavailable || empty || busy} onChange={(e) => setConsentedTo(e.target.checked ? message : null)} />
        {label}
      </label>
      <div className="row">
        <button type="button" className="btn" disabled={!consented || unavailable || empty || busy} onClick={action}>
          {buttonText}
        </button>
      </div>
    </>
  );

  const sections = (
    <fieldset className="dgcrew-fieldset">
      <legend>{inChat ? 'What the goblin may see' : '2. Choose what the goblin may see'}</legend>
      <p className="small">Always included: totals, budget use, creature health and corruption. Never included by the app: merchant names, transaction descriptions, individual purchases, dates of purchases, places, or the creature's name. Text you type yourself (your question and custom category names) is sent as written, so check the exact message in the Advanced section before you consent.</p>
      <label className="check">
        <input type="checkbox" checked={opts.categories} onChange={() => toggle('categories')} /> Category totals
      </label>
      <label className="check">
        <input type="checkbox" checked={opts.mutations} onChange={() => toggle('mutations')} /> Active mutations and their evidence summaries
      </label>
      <label className="check">
        <input type="checkbox" checked={opts.simulations} onChange={() => toggle('simulations')} /> What-if savings from the simulation engine (labelled hypothetical)
      </label>
    </fieldset>
  );

  const disclosure = (
    <div className="privacy-card">
      <h3>Before you share</h3>
      <ul>
        <li>The model provider behind Kiro Crew may process this message and the answer. Kiro Crew, not Debt Goblin, sends it there.</li>
        <li>Deleting your ledger in Debt Goblin does <strong>not</strong> necessarily delete the conversation history. Remove old chats in Kiro Crew yourself.</li>
        {conversation ? (
          <li>This is a normal Kiro Crew chat with the Debt Goblin agent and it stays in your Kiro Crew chat history. Debt Goblin sends nothing until you press the button below.</li>
        ) : (
          <li>Debt Goblin sends nothing on its own. The message waits as an unsent draft until you press send in the chat.</li>
        )}
      </ul>
    </div>
  );

  return (
    <div className="dgcrew-talk">
      <h2 className="sm-title">Talk to Your Goblin</h2>
      <p className="small">Ask your {personality} about your numbers. The agent speaks in the personality you picked. It explains what the app calculated, keeps real spending apart from hypothetical savings, and cannot add, change or delete anything.</p>

      {unavailable && (
        <p className="dgcrew-alert" role="alert">
          <b>The goblin agent is unavailable.</b> {agent.reason} Everything else in Debt Goblin keeps working without it.
        </p>
      )}
      {empty && <p className="small">There is nothing to share yet. Add an expense or load the demo ledger first.</p>}

      {inChat && conversation && slotKey && (
        <section className="dgcrew-chat" aria-label="Conversation with your goblin">
          {stale && (
            <p className="dgcrew-stale" role="status">
              <b>Your numbers changed since the goblin last saw them.</b> Follow-up questions are paused. Anything you type in the chat box is answered from the older summary. Review and share the updated summary below to refresh it.
            </p>
          )}
          <conversation.Embed slotKey={slotKey} aboveComposer={chips} />
          <div className="row">
            <button type="button" className="btn tiny alt" onClick={newConversation}>
              New conversation
            </button>
          </div>
          {sections}
          {stale && (
            <>
              <SummaryCard summary={summary} />
              {disclosure}
              {consentBlock('I agree to share exactly the updated message in the Advanced section with the Debt Goblin agent.', () => void shareUpdate(), 'Share updated summary')}
            </>
          )}
        </section>
      )}

      {!inChat && (
        <>
          <fieldset className="dgcrew-fieldset">
            <legend>1. Pick a question</legend>
            <div className="dgcrew-chips">
              {SUGGESTED_PROMPTS.map((p) => (
                <button key={p} type="button" className={`btn tiny alt ${question === p ? 'on' : ''}`} aria-pressed={question === p} onClick={() => setQuestion(p)}>
                  {p}
                </button>
              ))}
            </div>
            <div className="field">
              <label htmlFor={`${id}-q`}>Or write your own</label>
              <textarea id={`${id}-q`} rows={2} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} />
            </div>
          </fieldset>

          {sections}

          <fieldset className="dgcrew-fieldset">
            <legend>3. Review what will be shared</legend>
            <SummaryCard summary={summary} />
          </fieldset>

          {disclosure}

          {conversation
            ? consentBlock('I agree to share exactly the message in the Advanced section with the Debt Goblin agent.', () => void start(), 'Start conversation')
            : consentBlock('I agree to share exactly the message in the Advanced section with the Debt Goblin agent.', () => void openDraft(), 'Open chat with the goblin')}
          {!conversation && agent.launcher && <p className="small">This host cannot show the chat inside Debt Goblin, so this opens the full Kiro Crew chat page with an unsent draft instead.</p>}
        </>
      )}

      <p className="small dgcrew-loading" role="status" aria-live="polite">
        {status.kind === 'starting' && 'The goblin is stirring...'}
        {status.kind === 'sent' && !conversation && 'The draft is waiting in the Kiro Crew chat. Read it, then press send there, or close the chat to share nothing.'}
        {status.kind === 'sent' && conversation && 'Shared. The goblin is reading your summary.'}
      </p>
      {status.kind === 'error' && (
        <p className="dgcrew-alert" role="alert">
          {status.text}
        </p>
      )}
    </div>
  );
}
