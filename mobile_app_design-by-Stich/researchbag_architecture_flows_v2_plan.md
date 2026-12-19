# ResearchBag — Architecture, User Flows, Microcopy & V2 Extension Plan

## 1. Design System Summary
- **Theme Polarity:** Light (`#F7FAF8` paper surface) and Dark (`#101414` deep neutral) from day one.
- **Accent:** Deep Teal (`#005C55` light / `#80D5CB` dark) for primary CTAs, active tabs, and focus states.
- **Typography:** **Crimson Pro** (serif) for paper titles and abstracts; **PT Sans** (sans-serif) for UI, navigation, and metadata; **Source Code Pro** (monospace) for verification codes, file sizes, and tabular figures.
- **Accessibility & Bandwidth:** 48dp minimum touch targets, WCAG AA contrast, scalable text up to 200%, lazy-loaded thumbnails, lightweight PDF streaming.
- **Strict Boundary:** Zero AI features anywhere in the UI.

---

## 2. Navigation Map (Expo Router)

```
app/
├── (auth)/
│   ├── welcome.tsx            # First launch (skipped if signed in)
│   ├── sign-up.tsx
│   ├── verify-email.tsx       # 6-digit code + resend timer
│   ├── setup-profile.tsx      # University, program, year, photo
│   ├── login.tsx
│   └── forgot-password.tsx
├── (tabs)/
│   ├── discover/
│   │   ├── index.tsx          # Discover Feed (Search, Chips, Latest/Trending)
│   │   ├── search.tsx         # Search Results + Filters
│   │   └── [paperId].tsx      # Research Detail (also deep-link target)
│   └── bagbox/
│       ├── index.tsx          # BagBox Home (Draft/Ready/Published list + Drawer)
│       ├── draft/[id].tsx     # Modular Draft Workspace
│       ├── preview/[id].tsx   # Discover-style Preview
│       ├── published.tsx      # Published List (views/saves, edit, unpublish)
│       └── profile/
│           ├── index.tsx      # My Profile
│           ├── edit.tsx       # Edit Profile
│           ├── saved.tsx      # Saved Research
│           └── settings.tsx   # Account, Theme, Notifications, Logout, Delete
├── pdf/[paperId].tsx          # In-App PDF Reader (open to guests)
└── notifications.tsx          # Notifications Inbox (from bell icon)
```

### Key User Flows
1. **First Launch:** App checks session -> if authenticated, route directly to `(tabs)/discover`; if new/logged-out, show `Welcome` (`Sign up`, `Log in`, `Explore as guest`). Shared deep links (`/paper/:id`) bypass Welcome and open `Research Detail` directly.
2. **Guest-to-Signup:** Guest taps `Sign in` in header (or triggers a gated action) -> Auth stack -> returns to exact previous screen.
3. **Guest Tapping Download / Save / Comment / BagBox:** Opens **"Sign in to continue"** bottom sheet -> user signs up or logs in -> app resumes and executes the pending action (e.g., starts PDF download). Reading in-app (`Read in-app`) remains open to guests.
4. **Create-Draft-to-Publish:** BagBox Home -> `New draft` -> Draft Workspace (auto-saved) -> attach mandatory Main PDF + optional supporting files -> complete 5/5 Readiness Checklist -> `Publish` enables -> `Preview` -> `Publish Confirmation` modal -> live in Discover.
5. **Notification Tap-Through:** Header Bell icon -> Notifications Inbox -> tapping a comment/save notification navigates directly to `Research Detail` (and opens Comments sheet if comment-related).

---

## 3. Screen-by-Screen Wireframe & State Specs (22 Screens)

Every main screen implements four standard states: **Content**, **Loading Skeleton**, **Empty State**, **Error / Offline State**.

| Group | Screen | Key Components & Interactions |
| :--- | :--- | :--- |
| **Auth** | Welcome | Logo, one-line pitch, `Sign up` (primary), `Log in` (secondary), `Explore as guest` link. |
| **Auth** | Sign up | Name, email, password (with reveal), `Create account`. |
| **Auth** | Verify email | 6-digit monospace OTP input, 45s resend countdown timer, `Verify email`. |
| **Auth** | Set up profile | Avatar picker, University, Program, Academic Year, `Save & continue`. |
| **Auth** | Login | Email, password, `Forgot password?` link, `Log in`. |
| **Auth** | Forgot password | Email input, `Send reset link`, confirmation state. |
| **Discover** | Feed | Search bar, horizontal field chips, `Latest`/`Trending` tabs, `ResearchCard` list. |
| **Discover** | Search & Filters | Search input, filter bottom sheet (Field, Date range, Has dataset), results list. |
| **Discover** | Research Detail | Serif title, author row, `Read in-app`, `Download`, `Save`, `Share`, `Comments`, abstract, tags, files. |
| **Discover** | In-App PDF Reader | Page counter (`4 / 18`), zoom, jump-to-page, `Download` CTA (gated for guests). |
| **Discover** | Comments Sheet | Bottom sheet (`@gorhom/bottom-sheet`), comment list, reply input (gated for guests). |
| **Discover** | Public Author Profile | Avatar, university/program/year, bio, published papers list. |
| **BagBox** | Home | Draft list with `Draft` / `Ready` / `Published` status badges, `+ New draft` FAB/CTA, drawer trigger. |
| **BagBox** | Drawer | Drafts grouped by date (*Today*, *This week*, *Older*), draft search, user profile row at bottom. |
| **BagBox** | Draft Workspace | Section-based editor: Title/Abstract, Field/Tags, Main PDF (required), Supporting files (optional), 5-item Readiness Checklist, Auto-save indicator. |
| **BagBox** | Add-Files Sheet | Bottom sheet with file picker (`PDF`, `CSV`, `PNG`) and per-file upload progress bar. |
| **BagBox** | Preview | Exact `Research Detail` layout bannered *"Preview — not yet published"*. |
| **BagBox** | Publish Confirmation | Modal summarizing title, field, and file count with `Publish now` / `Keep editing`. |
| **BagBox** | Published List | Published papers with view/save counts, `Edit`, and `Unpublish` actions. |
| **Profile** | My Profile / Edit / Saved / Settings | Profile summary, edit form, saved bookmarks list, Settings (Account, Theme Light/Dark/System, Notifications, Log out, Delete account). |
| **Inbox** | Notifications | Chronological list of comment and save alerts with unread dots and `Mark all read`. |

---

## 4. English Microcopy Reference

- **Primary CTAs:** `Sign up`, `Log in`, `Explore as guest`, `Read in-app`, `Download PDF`, `Save paper`, `Publish paper`, `Add supporting files`
- **Guest Gate Bottom Sheet:** Title: *"Sign in to continue"* · Body: *"Create a free ResearchBag account to download PDFs, save papers, comment, or publish your own work."* · CTA: `Sign in or create account`
- **Empty States:**
  - *Discover Search:* *"No papers match your filters. Try clearing a field filter or searching a broader term."*
  - *BagBox Drafts:* *"Your BagBox is empty. Start a new draft to organize your paper, PDF, and supporting files."* -> `Start new draft`
  - *Saved Research:* *"No saved papers yet. Tap the bookmark icon on any paper in Discover to read it later."*
  - *Notifications:* *"You're all caught up. Comments and saves on your published papers will appear here."*
- **Error & Offline States:**
  - *Offline Banner:* *"You're offline. Showing cached papers—connect to download new PDFs or sync drafts."*
  - *Upload Failed:* *"Couldn't upload file. Check your connection and tap to retry."*

---

## 5. React Native (Expo) Component & Library Stack

- **Navigation:** `expo-router` (file-based tabs, stacks, and deep-link handling for `/paper/[id]`)
- **Server State & Caching:** `@tanstack/react-query` (optimistic saves, infinite feed pagination, offline cache)
- **Client / Draft State:** `zustand` (auth session, pending guest action, local draft auto-save queue)
- **Bottom Sheets:** `@gorhom/bottom-sheet` (Guest gate, Comments, Filters, Add-files sheet)
- **Styling:** `nativewind` (shares token structure with `tailwind.config.js`)
- **Files & PDF:** `expo-document-picker`, `expo-file-system`, `react-native-pdf` (or `expo-web-browser` fallback)

---

## 6. V2 Extension Points

1. **Navigation Bar:** Two-tab layout (`Discover`, `BagBox`) leaves clean horizontal capacity for a 3rd/4th tab (*Following*, *Collections*, or *Universities*) without changing bar height or icon density.
2. **ResearchCard Component:** Modular footer and metadata slots accept V2 citation counts, peer-review badges, or co-author chips without altering card geometry.
3. **BagBox Draft Workspace:** Section-based vertical stack allows new optional sections (e.g., *Co-authors*, *Funding & Grants*, *License*) to drop in cleanly.
