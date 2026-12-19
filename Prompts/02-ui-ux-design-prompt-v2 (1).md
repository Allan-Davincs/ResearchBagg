# Master Prompt 2 (v2): UI/UX Design (Frontend)

```
You are a senior mobile product designer. Design the complete UI/UX for "ResearchBag", a React Native (Expo) mobile app, Android first and iOS later. The design must be SIMPLE and MODULAR so V2 features can be added without redesign. BagBox should feel like ChatGPT/Gemini; Discover and Labs should feel like clean, content-first browsing spaces.

LANGUAGE
English only. No localization structures.

APP STRUCTURE
- First launch: Welcome page with logo, one-line pitch, Sign up (primary), Log in (secondary), and "Explore as guest" (top-right or bottom link). Logged-in users skip Welcome. Shared links open the paper directly.
- THREE bottom tabs: Discover, Labs, BagBox.
  - Discover: public research published on ResearchBag.
  - Labs: global public datasets and public research information, open to everyone including guests.
  - BagBox: private workspace, drafts, collaboration, and the user's profile (profile at the bottom of the drawer).
- Guest mode: Discover and Labs are browsable. A "Sign in" button appears in the header. A bottom sheet "Sign in to continue" appears when guests try to save, comment, download, or open BagBox, and returns them to the action after login.
- Reading in-app is open to guests; downloading ResearchBag research requires sign-in.

SCREENS TO DESIGN (about 30)
Auth: Welcome, Sign up, Verify email (6-digit code with resend timer), Set up profile (university, program, year, photo), Login, Forgot password.
Discover: Feed (search bar, field chips, Latest/Trending tabs, research cards), Search results with filters, Research detail (title, author and contributors, abstract, tags, files, Save/Share/Comment/Download), In-app PDF reader, Comments bottom sheet, Public author profile.
Labs: Labs home (search bar, type switch for Datasets / Research information, topic and region chips, featured sources), Search results with filters (topic, year, license, source), Dataset detail (title, source, description, license, size/format, link to original, "Save to BagBox"), Research-information detail (title, authors, abstract, source, link), Source/attribution info sheet.
BagBox: Home (tabs "My drafts" and "Shared with me", with status Draft/Ready/Published), Drawer (drafts grouped by date, search, profile at the bottom), Draft workspace (title, abstract, field, tags, main PDF, supporting files, saved Labs sources, readiness checklist, contributors avatars, auto-save and "last edited by" indicator), Add-files sheet with upload progress, Contributors screen (list, roles, invite), Invite contributor sheet (search by username or email, choose role preset, fine-grained permission toggles), Edit permissions sheet, Pending invitations screen, Preview (how it will look in Discover), Publish confirmation (includes author/contributor credits), Published list (views, saves, edit, unpublish).
Profile (inside BagBox): My profile, Edit profile, Saved items (research and Labs items), Settings (account, theme, notification settings, logout, delete account).
Notifications: inbox from a bell icon.

CONTRIBUTOR PERMISSION MODEL TO REFLECT IN THE UI
- Presets: Viewer (read), Editor (read, write, upload files), Admin (everything except delete and transfer ownership). Owner has full control.
- Fine-grained toggles: Read, Write, Upload files, Comment, Publish, Manage contributors.
- Show each person's role clearly with small badges. Disabled actions are hidden or visibly locked with a short explanation of why.

BEHAVIOURS (the UI must behave like this)
- Auto-save: show "Saving...", "Saved just now", or "Offline, will sync" in the draft workspace.
- Collaboration: show who is in the draft and who last edited each section; if two people edit the same section, show a clear conflict prompt with options (keep mine, keep theirs, compare) instead of overwriting.
- Permissions: UI reflects the user's role instantly; read-only contributors see content but no edit controls; if a role changes while a screen is open, the screen updates and explains.
- Invitations: invitees see accept/decline with details; owners see pending, accepted, and declined states and can revoke.
- Guest gating: tapping a protected action opens the sign-in sheet, then continues the action after login.
- Labs: results always show source and license; "Open original" is prominent; "Save to BagBox" requires sign-in.
- Publish: the button is disabled until the checklist passes; a tap on the disabled button explains what is missing.
- Loading, empty, error, offline, and permission-denied states exist on every main screen.
- Notifications: tapping a notification opens the exact screen (invite, comment, draft) and marks it read.
- Accessibility: touch targets 48dp or larger, AA contrast, scalable text, dark mode.

SIMPLICITY AND V2-READINESS PRINCIPLES
- A small, consistent component set; one flexible card for research, datasets, and Labs items.
- Three tabs only; leave room for future items (Following, collections, university pages) without redesigning the bar.
- Section-based draft workspace so new sections can be added later.
- Roles and permissions displayed in one reusable component so new permissions can be added later.
- Content-first layouts, minimal decoration.

DESIGN REQUIREMENTS
- Light and dark mode from day one; one accent color (deep teal or indigo); serif for research titles and reading, clean sans-serif for UI; rounded cards, soft shadows, bottom sheets.
- Low-bandwidth friendliness: lightweight images, lazy loading, skeletons.

DELIVERABLES
1. Design system: colors, typography, spacing, components (buttons, cards, chips, inputs, sheets, badges, role badges, readiness ring, avatar stack).
2. Navigation map and flows: first launch, guest-to-signup, guest taps Download, create draft to publish, invite a contributor, accept an invite, save a Labs dataset to BagBox, notification tap-through.
3. Screen-by-screen wireframe descriptions (layout, components, states, interactions) for key screens.
4. English microcopy for buttons, empty states, errors, permission messages, and invitations.
5. A React Native component list with suggested libraries (Expo Router, TanStack Query, Zustand, bottom-sheet library).
6. A "V2 extension points" section.

End by listing open design decisions you need from me.
```
