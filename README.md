# Tallyra

Track your monthly expenses and reach your savings goals.

See [CLAUDE.md](CLAUDE.md) for the project guide and [WORKFLOW.md](WORKFLOW.md) for how we work.

## Local setup

Requirements: **Node 24** (see `.nvmrc`) and **pnpm**.

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Create a Supabase project for development, then copy `.env.example` to `.env` and fill in
   `DATABASE_URL` and `DIRECT_URL` (Supabase → **Connect** → connection strings).
3. Start the dev server:
   ```bash
   pnpm dev
   ```
   Open http://localhost:3000. Check the database connection at http://localhost:3000/api/health.

## Scripts

| Command                         | What it does                          |
| ------------------------------- | ------------------------------------- |
| `pnpm dev`                      | Start the dev server                  |
| `pnpm build`                    | Production build                      |
| `pnpm lint` / `pnpm typecheck`  | ESLint / TypeScript checks            |
| `pnpm test` / `pnpm test:watch` | Run unit and component tests          |
| `pnpm format`                   | Format code with Prettier             |
| `pnpm db:migrate`               | Create and apply a database migration |
| `pnpm db:studio`                | Browse the database in Prisma Studio  |
