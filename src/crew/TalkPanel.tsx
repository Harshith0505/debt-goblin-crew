import { useId, useMemo, useState } from 'react';
import { PERSONALITIES } from '../dialogue';
import { buildAgentContext, buildChatMessage, DEFAULT_CONTEXT_OPTIONS, SUGGESTED_PROMPTS } from './context';
import type { ContextOptions } from './context';
import type { ViewProps } from '../ui/Views';

/** What the panel needs from the host. Injected so the panel never imports the SDK and works without it. */
export interface AgentAccess {
  launcher: { openDraft(message: string): Promise<void> } | null;
  reason: string | null;
}

type Status = { kind: 'idle' } | { kind: 'sent' } | { kind: 'error'; text: string };

/**
 * Talk to Your Goblin. Shows the exact message that would be shared, asks for explicit consent, then opens the native
 * Kiro Crew chat with an unsent draft. Nothing reaches the agent before the consent box is ticked and the button is
 * pressed, and the draft is still not sent until the person presses send in the chat. This panel never changes
 * transactions, budgets or creature state: it only receives read access through ViewProps.
 */
export function TalkPanel({ state, d, agent }: ViewProps & { agent: AgentAccess }) {
  const [opts, setOpts] = useState<ContextOptions>(DEFAULT_CONTEXT_OPTIONS);
  const [question, setQuestion] = useState(SUGGESTED_PROMPTS[4]);
  // Consent is bound to the exact text it was given for: any change to the question or sections withdraws it.
  const [consentedTo, setConsentedTo] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const id = useId();

  const message = useMemo(() => buildChatMessage(question, buildAgentContext(state, d, opts)), [state, d, opts, question]);
  const consented = consentedTo === message;
  const empty = state.transactions.length === 0;
  const unavailable = agent.launcher === null;

  const open = async () => {
    if (!consented || !agent.launcher) return;
    setStatus({ kind: 'idle' });
    try {
      await agent.launcher.openDraft(message);
      setStatus({ kind: 'sent' });
    } catch {
      // The error text is fixed on purpose: it never echoes the message or any figure.
      setStatus({ kind: 'error', text: 'The Debt Goblin agent did not answer the request. Nothing was shared. Check that the app is enabled and trusted in Kiro Crew, then try again.' });
    }
  };

  const toggle = (k: keyof ContextOptions) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  return (
    <div className="dgcrew-talk">
      <h2 className="sm-title">Talk to Your Goblin</h2>
      <p className="small">Ask your {PERSONALITIES[state.pet.personality].name} about your numbers. The agent speaks in the personality you picked. It explains what the app calculated and cannot add, change or delete anything.</p>

      {unavailable && (
        <p className="dgcrew-alert" role="alert">
          <b>The goblin agent is unavailable.</b> {agent.reason} Everything else in Debt Goblin keeps working without it.
        </p>
      )}
      {empty && <p className="small">There is nothing to share yet. Add an expense or load the demo ledger first.</p>}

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

      <fieldset className="dgcrew-fieldset">
        <legend>2. Choose what the goblin may see</legend>
        <p className="small">Always included: totals, budget use, creature health and corruption. Never included by the app: merchant names, transaction descriptions, individual purchases, dates of purchases, places, or the creature's name. Text you type yourself (your question and custom category names) is sent as written, so check the message below before you consent.</p>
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

      <fieldset className="dgcrew-fieldset">
        <legend>3. Review the exact message</legend>
        <p className="small">This is word for word what will be placed in the chat draft.</p>
        <pre className="dgcrew-pre" tabIndex={0} aria-label="Exact message that will be shared with the agent">{message}</pre>
      </fieldset>

      <div className="privacy-card">
        <h3>Before you share</h3>
        <ul>
          <li>The model provider behind Kiro Crew may process this message and the answer. Kiro Crew, not Debt Goblin, sends it there.</li>
          <li>Deleting your ledger in Debt Goblin does <strong>not</strong> necessarily delete the conversation history. Remove old chats in Kiro Crew yourself.</li>
          <li>Debt Goblin sends nothing on its own. The message waits as an unsent draft until you press send in the chat.</li>
        </ul>
      </div>

      <label className="check dgcrew-consent">
        <input type="checkbox" checked={consented} disabled={unavailable || empty} onChange={(e) => setConsentedTo(e.target.checked ? message : null)} />
        I agree to share exactly the message above with the Debt Goblin agent.
      </label>
      <div className="row">
        <button type="button" className="btn" disabled={!consented || unavailable || empty} onClick={open}>
          Open chat with the goblin
        </button>
      </div>
      <p className="small" role="status" aria-live="polite">
        {status.kind === 'sent' && 'The draft is waiting in the Kiro Crew chat. Read it, then press send there, or close the chat to share nothing.'}
      </p>
      {status.kind === 'error' && (
        <p className="dgcrew-alert" role="alert">
          {status.text}
        </p>
      )}
    </div>
  );
}
