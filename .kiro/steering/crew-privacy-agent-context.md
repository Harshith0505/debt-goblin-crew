---
inclusion: always
---

# Crew edition: privacy and agent context

Extends `accessibility-privacy.md` (imported).

- The ledger stays in browser storage under the `dgcrew:v1` prefix. The Crew edition adds no backend, no network permission and no analytics.
- Nothing goes to the agent without an explicit consent action on the exact message the user can read. Changing the message withdraws consent.
- Default context: totals in cents, category totals, discretionary share, health, corruption, active mutations with evidence summaries, what-if savings. Never merchants, descriptions, locations, individual amounts or dates, or the creature's name.
- Text from imports is untrusted. Descriptions are not sent. Any free text that is sent goes through `sanitizeText` and sits inside a labelled fence that the agent prompt calls data.
- Disclose that a model provider processes the shared text and that deleting the ledger does not delete conversation history.
- The agent is instructed to be read-only (host tool enforcement NOT VERIFIED; the contents of `@kirocrew-core` were never inspected). It has no `allowedTools` or `autoApprove`, and no API to the ledger.
- Test fixtures and screenshots use fictional demo data only. Never commit real transactions.
