# AfriScholar

African research discovery connecting thesis and journal metadata, researchers, institutions and reviewed citation relationships.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

- Discovery is public; metadata and citation submissions require a Clerk session.
- Administrator privileges must be explicitly granted through trusted Clerk public metadata. Never grant the first sign-up or a profile-editing request administrator privileges.
- Initial scholarship records and citation links are illustrative demonstration data, not harvested or externally verified research. Preserve clear demonstration labeling.
- Citation verification is a human administrator decision based on submitted evidence, not a claim of automatic Crossref or repository verification.

## Product

Public landing page and searchable thesis/journal index; researcher and institutional profiles; metadata registration; citation evidence submission and administrator review; initial bibliometric summaries.

The first demonstration follows a researcher searching for an African thesis, reading its metadata, discovering citing publications and exploring institutional and subject connections.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Clerk uses cookie-based web authentication. Do not add manual bearer-token handling to browser API calls.
- Development and production use separate Clerk identities and admin grants. An admin assignment in development does not grant production access.
- The initial dataset is seeded idempotently at API startup. Keep illustration labels when showing it.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
