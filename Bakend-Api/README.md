# ResearchBag API

Node.js, TypeScript, and Fastify backend for ResearchBag. Data is stored in PostgreSQL, which can be Supabase Postgres. Files are stored in three private Cloudflare R2 buckets.

## Storage buckets

| Bucket | Purpose |
|---|---|
| `bagbox-drafts` | Private BagBox draft files |
| `published` | Files of published ResearchBag research, served through short-lived signed URLs |
| `labs-documents` | Documents and datasets published into Labs by administrators and Labs editors |

## Setup

1. Copy `.env.example` to `.env`.
2. Replace every placeholder. Each signing secret must be unique. Generate one with `openssl rand -base64 48`. The API refuses to start if two secrets have the same value.
3. Set `DATABASE_URL`.
4. Install, migrate, and run:

```bash
npm install
npm run migrate
npm run dev
```

The API listens on `http://localhost:4000`, and routes are under `/api/v1`.

For local development without Cloudflare R2, set `STORAGE_DRIVER=local`. Files are then stored in `LOCAL_STORAGE_DIR` and served through signed links from the API.

For local development without Resend, set `EMAIL_DRIVER=log`. Verification codes and invitation emails are printed in the API console.

Create the first administrator:

```bash
npm run bootstrap-admin
```

This uses `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`.

## Modules

`auth`, `profiles`, `research` and `drafts`, `members`, `files`, `engagement`, `labs`, `notifications`, `moderation` and `admin`, and `internal`.

Each module is separate so it can later move into its own microservice. Domain events are written to `outbox_events`. Future services read them through `/api/v1/internal/events`, and each service authenticates with its own `INTERNAL_SERVICE_TOKEN_*`.

## Authentication

- Email and password, with a 6-digit email verification code.
- Google sign-in and sign-up through `POST /api/v1/auth/google` with a Google ID token.
- Access tokens are short-lived. Refresh tokens rotate, and reuse of an old refresh token revokes the user's sessions.

## Database growth

The schema uses UUID keys, lookup tables for research statuses, Labs statuses, staff roles, permissions, and storage buckets, JSONB metadata columns, nullable organization links, and soft deletion. Row level security is enabled, and each request runs with the current user set for those policies.

## Admin API

Admin routes are under `/api/v1/admin` for the future admin portal. They cover reports, moderation, users, staff roles, the audit log, and Labs document publishing.

## Tests

```bash
npm test
npm run typecheck
```

Tests run against an embedded PostgreSQL database and do not need external services.
