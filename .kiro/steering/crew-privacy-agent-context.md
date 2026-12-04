---
inclusion: always
---

# Crew edition: privacy and agent context

Extends `accessibility-privacy.md` (imported).

- The ledger stays in browser storage under the `dgcrew:v1` prefix. The Crew edition adds no backend, no network permission and no analytics.
- Nothing goes to the agent without "Agree & send" in the consent dialog, which shows the exact message. The click sends the text shown at that moment. Follow-ups send only the question. When the context changes, every send is refused until the user agrees to an update.
- Default context: totals in cents, category totals, discretionary share, health, corruption, active mutations with evidence summaries, what-if savings. Never merchants, descriptions, locations, individual amounts or dates, or the creature's name.
- Text from imports is untrusted. Descriptions are not sent. Any free text that is sent goes through `sanitizeText` and sits inside a labelled fence that the agent prompt calls data.
- Disclose that a model provider processes the shared text, that the full shared context stays visible in Kiro Crew's native chat History even though the embedded view hides it, and that deleting the ledger does not remove Kiro Crew or provider history.
- Memory mode is `temporary` only: no memory is read or written, but the transcript stays in History.
- Host-enforced by config: `tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false`, no `allowedTools`, no `autoApprove`, and no API to the ledger (runtime acceptance of `excludedTools` NOT VERIFIED). Prompt-only: read-only behaviour, context as data, short answers, calculated apart from hypothetical. Keep the two lists apart in docs.
- Test fixtures and screenshots use fictional demo data only. Never commit real transactions.
