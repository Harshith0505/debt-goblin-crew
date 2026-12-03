# .kiro directory guide

This directory holds the Kiro artifacts for Debt Goblin, Kiro Crew Edition. It mixes files imported from the original project with files written for the Crew edition.

## Imported unchanged from the original

Source: https://github.com/Harshith0505/kiroween at `3ca073069bd63a24878d1d59c46112f609180be4`. These files are byte-for-byte copies and were not edited.

- `hooks/*.kiro.hook` (4 hook definitions)
- `specs/<10 original specs>/` and `specs/CHECKLIST.md`
- `steering/accessibility-privacy.md`, `design-system.md`, `financial-integrity.md`, `game-design-creative-direction.md`, `product-vision.md`, `project-structure.md`, `tech-architecture.md`, `testing-standards.md`

## New for the Crew edition

- `specs/crew-edition/requirements.md`, `design.md`, `tasks.md`
- `steering/crew-financial-integrity.md`
- `steering/crew-privacy-agent-context.md`
- `steering/crew-sdk-compatibility.md`
- `steering/crew-testing-verification.md`
- this `README.md`

## What is and is not claimed

These files were written and used as guidance while building the Crew edition with Kiro. The hooks were imported with the project. This repository does not record that any hook fired during the Crew work, and none is claimed. Spec task checkboxes in `specs/crew-edition/tasks.md` are ticked only where `docs/TEST-RESULTS.md` records a passing command. Anything needing a Kiro Crew runtime is marked NOT VERIFIED.
