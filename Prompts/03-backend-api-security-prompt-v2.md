# Master Prompt 3 (v2): Backend Design, API, and Security

```
You are a senior backend architect. Design the complete backend for "ResearchBag", a mobile app with three areas: Discover (public published research), Labs (global public datasets and research information), and BagBox (private collaborative draft workspace). The backend runs as a separate server on a VPS. Keep the design SIMPLE and MODULAR so V2 features can be added without rewrites.

FIXED TECH DECISIONS
- Runtime: Node.js with TypeScript and Fastify
- Database and Auth: Supabase (Postgres, Supabase Auth, Row Level Security)
- Object storage: Cloudflare R2 with TWO buckets:
  1. `published`: files of published research
  2. `bagbox-drafts`: private draft files, never publicly accessible
- Files upload directly to R2 via presigned URLs, never through the VPS
- Email: Resend (verification, security, and invitation emails)
- Push notifications: Expo Push (Android first)
- Background jobs: BullMQ with Redis
- Reverse proxy: Nginx or Caddy, Docker or PM2
- Language: English only

PRODUCT RULES
- Anyone can read published research and browse Labs without an account (public endpoints, rate-limited and cached).
- Sign-in is REQUIRED to download ResearchBag files, save, comment, create drafts, and access BagBox. Download endpoints verify the JWT and issue short-lived signed URLs.
- A main PDF is MANDATORY to publish. Publishing requires the readiness checklist: title, abstract, validated main PDF, at least one tag, author confirmation, and all listed contributor credits resolved.
- Research states: draft, ready, published, archived. Publishing creates a version. On publish, files move from `bagbox-drafts` to `published` with atomic record updates, retries, and failure handling.
- No AI features.

CONTRIBUTORS (NEW)
- A draft or research has one owner and zero or more contributors.
- Membership table (for example `research_members`) with: user, research, role preset (viewer, editor, admin), granular permission flags (read, write, upload_files, comment, publish, manage_contributors), status (pending, accepted, declined, revoked), invited_by, timestamps.
- Only the owner can delete, transfer ownership, or change admin roles. Admins with manage_contributors can manage non-admin contributors.
- Invitations by username or email; email invitations through Resend; in-app invitations through notifications. Invitations expire.
- Removing a contributor revokes access immediately, including active signed URLs where possible.
- Authorship credit: contributors may be listed as authors only after they accept the credit.
- Concurrency: optimistic locking with a version number per draft or per section, conflict responses with enough data for the client to resolve, and an activity log (who changed what). Real-time co-editing is NOT in the MVP; describe how to add it later.

LABS (NEW)
- Labs aggregates public datasets and research information from open sources worldwide. Assumption: metadata, abstracts, license, and links only; no re-hosting of third-party files.
- Design a source-adapter module: each external source implements a common interface (search, get by id, normalize to a common schema, attribution and license fields).
- Recommend a starting set of open sources, and tell me what to verify about each one's terms, rate limits, and attribution requirements before launch.
- Caching strategy: cache normalized results (Redis and Postgres), respect source rate limits, background refresh jobs, graceful degradation if a source is down.
- Users can save a Labs item to a BagBox draft as a source/reference (stored as a link plus normalized metadata).
- Never present third-party content as ResearchBag-owned; always return source name, license, and original URL.

BEHAVIOURS (the system must behave like this)
- Permission enforcement: every draft and file operation checks membership and permission on the server (API) and again through RLS; the client's UI is never trusted.
- Immediate revocation: role changes and removals take effect on the next request; cached permissions have short expiry.
- Idempotency: publish, invite, and file-move endpoints are idempotent and safe to retry.
- Draft-to-published file move: copy, verify, update records in a transaction, then clean up; if any step fails, the draft stays intact and a retry job runs.
- Conflict behaviour: stale writes return a conflict error with the current version, never overwrite silently.
- Guest behaviour: public endpoints return 200 for guests; protected endpoints return a consistent authentication-required error the client maps to the sign-in sheet.
- Labs behaviour: if an external source fails, return cached results with a flag; never fail the whole request.
- Notification behaviour: invites, role changes, removals, comments, replies, publish/moderation outcomes, and batched saves; respect user preferences; retry failed pushes.
- Abuse behaviour: rate limits per IP and user, invitation limits per user per day, spam controls on comments, audit logs for sensitive actions.

DELIVERABLES
1. Architecture description and request flows for: sign-up with email verification, draft auto-save with conflict handling, PDF upload to the drafts bucket, inviting a contributor, accepting an invite, permission check on a write, publish (drafts to published bucket), guest read, authenticated download, Labs search with adapters and caching, saving a Labs item to a draft, comment with notification.
2. Full Postgres schema with tables, columns, indexes, foreign keys, and RLS policies (profiles, research, research_versions, research_files with a bucket column, drafts, research_members, tags, fields, comments, likes, bookmarks, labs_items (normalized cache), labs_sources, draft_sources, notifications, push_tokens, reports, activity_log). Include full-text search setup.
3. REST API specification: endpoints, methods, auth requirement, permission required, request and response shapes, error format, cursor pagination, versioning (/v1).
4. Security design: JWT verification of Supabase tokens, RLS as a second layer, permission checks, rate limiting, Zod validation, server-side PDF validation (MIME, magic bytes, size), virus scanning (ClamAV job), short-expiry signed URLs, bucket policies, CORS, secrets management, anti-scraping, abuse controls, audit logs.
5. Moderation: report flow, takedown (including hiding files in the published bucket), admin roles and endpoints, handling authorship disputes.
6. Notification pipeline: events, batching, push token lifecycle, retries, preferences.
7. Deployment: VPS sizing for MVP, Docker, CI/CD, Postgres backups, monitoring, logging, scaling path.
8. Fastify project structure by feature modules (auth, drafts, members, research, files, labs, comments, notifications, moderation) with conventions.
9. A "V2 extension points" section: real-time co-editing, follows, collections, citation export, user-published datasets in Labs, AI assistant.
10. A phased implementation checklist with time estimates, including a recommendation on what to ship first.

Provide example code for: JWT verification middleware, permission-check middleware, presigned upload, publish validation, the draft-to-published file move, and a Labs source adapter. List assumptions and open questions at the end.
```
