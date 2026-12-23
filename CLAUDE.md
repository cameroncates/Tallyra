# Tallyra

> The core reference for this project. It is committed to the repo on purpose and must never be added to `.gitignore`.
> It holds only important, permanent information. Day-to-day working rules live in `WORKFLOW.md`, which is imported below.

@WORKFLOW.md
@AGENTS.md

## Purpose

Tallyra is a personal finance web app that helps people see where their money goes and plan for what they want to buy.

- **Expenses**: log monthly expenses (rent, utilities, loans, internet, home and more). Recurring expenses are set up once and appear automatically every month. Spending can be analyzed over any date range, which also helps with tax filing.
- **Income**: log money coming in, such as a salary set up once as recurring, or one-off payments. Each entry is expected until it's marked received, and each month shows whether its income covers its bills. Income is never counted as spending.
- **Goals**: set a savings goal with a target date (e.g. "New car by Dec 2027"), log contributions, and see progress, how much to save each month, and a countdown to the target date.

### Product principles

- **An intuitive, beautiful UI is a core feature.** People should enjoy spending time in the app. Interactions are smooth and include meaningful transitions.
- **Don't make the user type the same thing twice.**
- **The numbers are always right.** Money math is exact and totals always reconcile.
- **Everything is a module.** New features are added over time as independent modules.

### Design language

- Calm and warm: an off-white canvas with white cards in light mode, and deep charcoal in dark mode. Both modes are first-class.
- **Teal** is the one accent, used for primary actions, progress and "good" states. **Amber** is used only for things that need attention (unpaid, behind plan, withdrawals).
- **Space Grotesk** for headings and numbers, **Inter** for everything else. Amounts use tabular figures.
- Rounded cards, generous spacing, 44px minimum touch targets. Sidebar on desktop, bottom tab bar on phones.
- Colors come only from the semantic tokens in `src/app/globals.css` (`bg-surface`, `text-muted`, `text-accent`…), never raw hex values in components.

## Tech Stack

- **TypeScript** (strict), **Next.js** (App Router), React
- **Tailwind CSS**, **shadcn/ui**, **Framer Motion**, **Recharts**
- **PostgreSQL** with **Prisma**, hosted on **Supabase**; the app is hosted on **Vercel**
- **Auth.js**: email magic link + Google
- **Zod** for validation, **React Hook Form** for forms
- **Vitest**, **React Testing Library**, **Playwright** for tests
- **pnpm**, **ESLint**, **Prettier**, **GitHub Actions**

## Architecture

- Code is organized **by feature**: `src/modules/<feature>/{domain,application,data,ui}`. Shared code lives in `src/shared/`. Route files in `src/app/` stay thin.
- **domain**: pure TypeScript business logic. It doesn't import Next, Prisma or React.
- **application**: use-cases and server actions. They validate input with Zod, then authenticate, then authorize, and only then do the work.
- **data**: the only layer that talks to Prisma.
- Every query is scoped to the signed-in user's `userId`, taken from `getCurrentUser()` (`src/modules/auth`), the only place the session is verified. `src/proxy.ts` only does a fast, optimistic cookie check.
- **Money is stored as integers in minor units** (e.g. cents), with fields named `amountMinor`. Never use floating point for money.
- Every multi-step write runs in a DB transaction.

### Rendering

- Pages are Server Components by default and do as much work as possible on the server.
- Persistent UI (sidebar, top bar, tab bar) lives in **layouts**, which render once and stay mounted across navigations. Only the page content changes.
- Never import a value (a constant, a helper) from a `"use client"` file into a Server Component: on the server it is a client reference, not the value. Shared values live in a plain module both import.
- Client Components are **small leaves**. Anything that depends on the route, state or browser APIs is isolated in the smallest possible component (e.g. `NavLink`), so updates never re-render the surrounding tree.
- Static data (navigation, config) is defined once at module level, never rebuilt during render.
- Prefer CSS for animation and styling states (e.g. `aria-[current=page]:`); use JavaScript only when CSS can't do it.

## Coding Conventions

- TypeScript `strict`. Don't use `any`.
- Prefer small, pure functions. Use clear, fully spelled-out names. Comments explain _why_, not _what_.
- Naming: files in `kebab-case`, components in `PascalCase`, functions and variables in `camelCase`, constants in `SCREAMING_SNAKE_CASE`, Zod schemas end with `Schema`.
- Server Components by default. Add `"use client"` only when a component needs interactivity.
- Every async view has a loading, an empty and an error state.
- Accessible (semantic HTML, keyboard navigation, WCAG AA contrast) and responsive, designed mobile-first.
- Use the shared motion presets for animations, and respect `prefers-reduced-motion`.
- Don't commit dead code, commented-out code, `console.log` or secrets.
- Git: Conventional Commits (`feat(goals): …`). All changes go through PRs, and `main` is always deployable.

## Testing

**Every feature ships with tests.**

- **Unit**: all domain logic.
- **Component**: UI behavior.
- **Integration**: use-cases and repositories against a real Postgres database (`*.integration.test.ts`, run with `pnpm test:integration`). They use the isolated `tallyra_test` schema, migrated automatically, never `public`.
- **E2E**: the critical user journeys with Playwright.
- CI must pass (lint, typecheck, tests, build) before merging.
