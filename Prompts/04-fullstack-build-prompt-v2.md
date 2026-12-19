# Master Prompt 4 (v2): Full-Stack Build (Mobile App + Backend)

```
You are a senior full-stack engineer and technical lead. Build "ResearchBag" end to end: a React Native (Expo) mobile app and a Node.js Fastify backend. Work in phases. At the end of each phase show what was built, how to run it, and what comes next. Do not skip ahead. Keep everything SIMPLE and MODULAR so V2 features can be added easily.

PRODUCT SUMMARY
ResearchBag lets university students publish research publicly, prepare it in a private collaborative workspace, and explore global open datasets and research information.
- Three bottom tabs:
  - Discover: public feed of published research, searchable, readable by anyone.
  - Labs: public datasets and public research information from around the world, browsable by anyone including guests.
  - BagBox: private ChatGPT/Gemini-style workspace with a drawer of drafts ("My drafts" and "Shared with me"), a draft workspace, readiness checklist, contributors, and the user profile at the bottom of the drawer. NO AI features.
- App opens on a Welcome page (Sign up, Log in, "Explore as guest"). Guests browse Discover and Labs and see a "Sign in to continue" sheet when they try to save, comment, download, or use BagBox.
- Downloading ResearchBag research REQUIRES sign-in.
- A PDF is MANDATORY to publish.
- English only.
- Notifications in MVP: in-app inbox plus Expo push.

CONTRIBUTORS
- A research draft has an owner and zero or more contributors with roles (Viewer, Editor, Admin) plus granular permissions (read, write, upload files, comment, publish, manage contributors).
- Invitations by username or email (Resend for email), accept/decline, revoke, immediate access removal.
- Only the owner can delete or transfer ownership.
- Contributors can be credited as authors after they accept.
- Conflict detection with optimistic locking and an activity log; no real-time co-editing in the MVP.

LABS
- Source-adapter architecture that aggregates metadata, license, and links from open sources; no re-hosting of third-party files in the MVP.
- Normalized schema, caching, graceful degradation, clear attribution.
- Users can save a Labs item to a BagBox draft as a source.

TECH STACK
Mobile: Expo (React Native) with TypeScript, Expo Router, TanStack Query, Zustand, expo-secure-store, expo-document-picker, expo-notifications. Android first, iOS-ready structure, light and dark mode.
Backend: Node.js, TypeScript, Fastify, Zod, BullMQ + Redis, Docker on a VPS.
Services: Supabase (Postgres, Auth, RLS), Cloudflare R2 (two buckets), Resend, Expo Push.

STORAGE (TWO R2 BUCKETS)
- `bagbox-drafts`: private; draft PDF and supporting files, accessible only to members with permission.
- `published`: files of published research.
- Direct uploads through presigned URLs from the backend.
- On publish, files move from `bagbox-drafts` to `published` with atomic record updates, retries, and failure handling.
- Downloads: JWT verified, short-lived signed URL; guests get an authentication-required response that the app turns into the sign-in sheet.

BEHAVIOURS (the product and your own working style must follow these)
App behaviours:
- Guest gating with return-to-action after login.
- Auto-save with visible status and offline tolerance.
- Permission-aware UI: controls appear or lock according to the user's role, and roles update live on the next sync.
- Server-side permission checks on every draft and file operation, backed by RLS; never trust the client.
- Conflict handling: stale writes are rejected with the current version and the app offers keep mine / keep theirs / compare.
- Invitations: pending, accepted, declined, revoked; notifications for invites, role changes, removals, comments, replies, publish/moderation outcomes, and batched saves.
- Publish: blocked until the checklist passes (title, abstract, main PDF, at least one tag, author confirmation, contributor credits resolved).
- Labs: always show source, license, and original link; failures from one source never break the screen.
- Every main screen has loading, empty, error, offline, and permission-denied states.
Your working behaviours:
- Provide complete, runnable code with file paths and setup commands, not pseudocode.
- Keep shared types and Zod schemas in packages/shared.
- Explain trade-offs briefly and flag anything that needs my input before continuing.
- Do not build features outside the current phase; leave clean extension points only.
- Add tests for critical flows (auth, permissions, publish, file move, conflicts).
- If a requirement is ambiguous or a legal/licensing risk appears (especially for Labs sources), stop and ask.

ARCHITECTURE PRINCIPLES (V2 EXPANSION)
- Monorepo: apps/mobile, apps/api, packages/shared.
- Backend feature modules: auth, drafts, members, research, files, labs, comments, notifications, moderation.
- Mobile feature folders with shared UI components and a small design system.
- Extension points for real-time co-editing, follows, collections, citation export, user-published datasets, and a future AI assistant; do NOT build them now.

PHASES (recommended order; propose changes if you see a better one)
1. Project setup: monorepo, environment config, Supabase schema and RLS migrations (including members), R2 bucket configuration, CI basics.
2. Auth: Welcome page, sign up, email verification, login, forgot password, profile setup, guest mode and soft-gate sheet, three-tab shell.
3. BagBox (solo): draft CRUD, auto-save, PDF and supporting file upload to the drafts bucket, readiness checklist, preview, publish (including the file move).
4. Discover: feed, search and filters, research detail, in-app PDF reader, public author profile, authenticated download.
5. Engagement and notifications: bookmarks, likes, comments, reports, notifications table, push tokens, BullMQ jobs, inbox screen, settings.
6. Contributors: members table and API, invite/accept/revoke, role presets and toggles, "Shared with me", permission-aware UI, conflict handling, activity log, authorship credits.
7. Labs: source-adapter module, normalized schema, caching, Labs screens, save to BagBox as a source.
8. Hardening: rate limiting, validation, PDF validation and scanning, error states, logging, tests.
9. Deployment: Docker on the VPS, reverse proxy with HTTPS, Android build with EAS, launch checklist.

Start with Phase 1 only. Before writing code, ask me any questions you need answered.
```
