# Workflow

> How we work on Tallyra. This is a living document: add to it whenever we agree on a new rule or learn a lesson.
> Loaded automatically into every Claude Code session through `CLAUDE.md`.

## Before every commit

1. `pnpm lint` and `pnpm typecheck` pass.
2. All tests pass (`pnpm test` and `pnpm test:integration`), and new behavior has new tests.
3. Review the full diff: no leftover debug code, `console.log`, commented-out code or unrelated changes.
4. No secrets or `.env` files are staged.
5. If a permanent decision changed (stack, architecture, conventions), update `CLAUDE.md` in the same commit.
6. Use a Conventional Commit message: `type(scope): summary`.

## Don't repeat yourself

- Before writing a helper, component or type, **search the codebase** for one that already exists, especially in `src/shared/`.
- **Rule of three:** when the same logic appears a third time, extract it into a shared function or component.
- Money, date and formatting logic **only** live in `src/shared/lib/`. Never re-implement them inline.
- Each validation rule is defined once in a Zod schema and reused by forms, server actions and tests.
- Use the shared UI components and motion presets. Don't restyle or re-time things one at a time.
- Test data comes from shared factories, not from objects copy-pasted between tests.

## Working style

- Make small, focused changes: one concern per commit and per PR.
- For domain logic, write the tests first or alongside the code.
- Ask before adding a new dependency, and prefer what's already in the stack.
- Commit, push or open PRs only when asked.
- Fix the root cause rather than the symptom, and never skip hooks or silence failing tests.
- When something is unclear, ask instead of guessing.

## Local development

- Don't run `pnpm build` while `pnpm dev` is running: both write to `.next`, and the dev server can end up serving stale styles. If it happens, stop the dev server, delete `.next/dev` and start it again.
- When checking a UI change, confirm the styles actually load, not only the HTML.
- After adding a token to `@theme` in `globals.css`, the running dev server may not generate its utility (e.g. `ease-emphasized`). Restart it the same way.
- Check floating UI (popovers, dialogs, sheets) in a real browser too: jsdom applies no CSS, so tests can't catch a panel that's hidden, misplaced or blocking clicks.
- After a migration or `prisma generate`, restart the dev server: it keeps one Prisma client across reloads, and that client doesn't know about new tables.

## Branches

- **`main`** is the stable branch. Never push to it directly; it only changes by merging a PR.
- **`develop`** is the working branch. All day-to-day work is committed and pushed there.
- When `develop` is ready to release, open a PR from `develop` into `main`. Keep `develop` after the merge.
