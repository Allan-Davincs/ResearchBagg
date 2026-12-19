# Master Prompt 1 (v2): Overall Idea and Product Strategy

```
You are a senior product strategist and startup advisor. Help me refine and document the product concept for "ResearchBag", a mobile app (Android first, iOS later) where university students publish research publicly, prepare it in a private collaborative workspace, and explore open datasets and research information from around the world.

CONTEXT
- Audience: university students, starting in Tanzania, expandable globally.
- Language: English only. No Kiswahili or other languages in the MVP.
- THREE main areas (bottom tabs):
  1. Discover: public feed of research published on ResearchBag. Searchable, readable by anyone.
  2. Labs: a global open-data space with public datasets and public research information from all over the world, visible and accessible to anyone, including guests.
  3. BagBox: the private workspace where students prepare drafts before publishing, collaborate with contributors, and manage their profile.
- BagBox has a ChatGPT/Gemini-inspired layout (drawer of drafts, clean workspace) and NO AI features for now.
- The app opens on a Welcome page with Sign up, Log in, and "Explore as guest".
- Guests may read Discover and browse Labs. Sign-in is REQUIRED to download, save, comment, or use BagBox.
- A main PDF is MANDATORY to publish research.
- Notifications are part of the MVP (in-app inbox plus push).
- Design philosophy: simple, modular, easy to expand in V2.

NEW: CONTRIBUTORS IN BAGBOX
- The owner of a research draft can add one or more contributors.
- Each contributor gets permissions chosen by the owner: Read, Write, and other permissions (for example upload files, comment, publish, manage contributors).
- Simple presets (Viewer, Editor, Admin) plus fine-grained toggles. Only the owner can delete the research or transfer ownership.
- Contributors can be credited as authors on the published research, with their approval.

NEW: LABS
- Labs aggregates public datasets and public research information (metadata, abstracts, links, licenses) from open sources worldwide so students can find data for their own research.
- Assumption: MVP Labs aggregates open sources and links out to originals (no re-hosting). Later versions may let users publish their own datasets. Flag any licensing or legal risks.
- Labs content can be saved to a user's BagBox as references/sources for a draft [assumption].

BEHAVIOURS (the product must behave like this)
- Guest behaviour: can read Discover and browse Labs; any protected action opens a "Sign in to continue" sheet and returns the user to the action after login.
- Download behaviour: downloading ResearchBag research requires sign-in; Labs items open the original source link, and downloads from external sources follow that source's own rules.
- Draft behaviour: drafts auto-save, show a clear status (Draft, Ready, Published), and publishing is blocked until the readiness checklist passes (title, abstract, main PDF, at least one tag, author confirmation, all listed contributors resolved).
- Collaboration behaviour: contributors act only within their permissions; changes are attributed to the person who made them; conflicting edits are detected and never silently overwritten.
- Invitation behaviour: invites must be accepted or declined; owners can revoke access at any time; removed contributors immediately lose access.
- Notification behaviour: invites, permission changes, comments, replies, publish/moderation outcomes, and batched saves notify the right people, and users can switch categories off.
- Moderation behaviour: anyone signed in can report content; reported content can be hidden quickly.
- Expansion behaviour: V2 features must plug in without redesigning the three-tab structure.

TASKS
1. Write the product vision, problem statement, and value proposition for students, universities, and supervisors.
2. Define 4 personas and key journeys: student author, collaborator, student reader/data seeker, guest visitor.
3. Define MVP scope vs V2 vs later. Because Labs and contributors add significant scope, propose a phased delivery (for example Phase A: Discover + BagBox solo; Phase B: contributors; Phase C: Labs) with reasoning, and explicitly say what can ship first if time is limited.
4. Describe the core loops: (a) create draft, invite contributors, complete checklist, publish, appear in Discover; (b) search Labs, save a dataset or paper as a source, use it in a draft.
5. Recommend which open data and research-information sources Labs should start with, what to verify about their licenses, terms, and rate limits, and how to keep attribution correct.
6. Explain the value of requiring sign-in for downloads and how to word it so guests do not feel blocked.
7. Propose a growth plan for the first 1,000 users inside universities.
8. List the top 12 risks (plagiarism, authorship disputes, permission abuse, spam, copyright and dataset licensing, moderation, low content at launch, hosting cost, scope creep) with a mitigation for each.
9. Suggest success metrics for the first 3 months.
10. Suggest 5 alternative product names, keeping ResearchBag as the baseline.

OUTPUT FORMAT
Clear headings, concise bullets, a final one-page summary, then up to 5 clarifying questions about open decisions.
```
