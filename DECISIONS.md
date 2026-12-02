# TEM Board: Decisions

Each row gives the decision and a one-line reason. Source: the build spec (`.claude/general-claudius/missions/tem-board-spec.md`), the security design note and the API contract.

## A. Spec decisions ([CALL] items)

| # | Decision | Why |
|---|---|---|
| A1 | Express is a separate service, joined to Next by a rewrite `/api/*` | One origin means no CORS, and the login cookie is first-party. |
| A2 | No manual card order. Sort is priority, then due date, then created date | Manual order plus polling from three people causes write conflicts; a computed order has no state to conflict on. |
| A3 | Username and password login, JWT in an httpOnly SameSite=Lax cookie (7 days). No sign-up route, no roles; users are created by CLI only | A three-person team does not need a sign-up surface. |
| A4 | Any user can edit any task. `creator` is immutable. The activity log provides accountability | It is a trust-based team; the log shows who did what. |
| A5 | Statuses: todo, doing, blocked, done (`blocked` added) | A stuck task needs its own state, so "doing" stays honest. |
| A6 | Poll every 5 s with ETag, and optimistic updates | Polling is far simpler than websockets and fast enough for three users. |
| A7 | The current user's lane is first (rightmost in RTL) | "My work" is where the eye starts. |
| A8 | Dragging a card to another lane reassigns it | The lane shows the owner, so dragging is the natural way to reassign. |
| A9 | Done tasks collapse at the bottom of each lane and leave the board after 14 days | Lanes stay about current work; nothing is deleted from the database. |

## B. Security review (Cato)

| Decision | Why |
|---|---|
| Logout bumps a per-user `tokenVersion`, which revokes every session of that user | A 7-day JWT cannot otherwise be revoked. |
| `trust proxy` is OFF, and Express binds to `127.0.0.1` | Next's rewrite proxy does not append `X-Forwarded-For`, so trusting that header would let a client pick its own rate-limit bucket by forging it. Consequence: the per-IP login limit (10/min) is effectively a global cap on login attempts, which is fine for 3 users. |
| Login limits: 10 per minute (global, see above), and 20 failures per 15 minutes per username | The per-username limit still stops guessing one account, whatever the source. |
| Bidi override characters (U+202A-202E, U+2066-2069) are stripped from titles and descriptions | A task cannot visually impersonate other text. ZWNJ and LRM/RLM are kept because Persian needs them. |
| JSON-only requests and an Origin check, on top of SameSite=Lax | Sibling subdomains and other localhost ports are same-site, so SameSite alone is not enough. |
| Strict Zod schemas (unknown keys are rejected) and `sanitizeFilter` | Fields like `creator` cannot be injected, and `{"$ne": ...}` operator injection is blocked. |
| `rev` compare-and-set on PATCH (3 retries, then 409) | Two edits at once cannot silently overwrite each other or record a wrong "from" value. |
| Strong SHA-256 ETag over the response body | `updatedAt` does not change on delete, so only a payload hash catches deletions. |
| Activity capped at 100 entries and left out of `GET /tasks`; new `GET /tasks/:id` for the modal | Keeps the 5-second poll small. |
| `color` is an enum | Tailwind needs complete class names, and the API must not accept arbitrary style input. |
| Passwords 8 to 72 bytes (lowered from 12 at the team's request, and the three seed passwords may be equal); login with more than 72 bytes always fails | bcrypt ignores bytes past 72, so a longer password would be weaker than it looks. |
| `user:add` reads the password from an env var or a hidden prompt only | Arguments end up in shell history and the process list. |
| `HOST` must be a loopback address | Express must not be reachable directly, where a client could forge `X-Forwarded-For`. |
| `Cache-Control: no-store` on `/auth/me`, `/users` and `/tasks/:id` | Per-user data must not be kept by shared caches. |

## C. Stack choices

| Decision | Why |
|---|---|
| Express 5 | Async errors reach the error handler without wrapper code. |
| Mongoose 9 | Current major version; `sanitizeFilter` and `strictQuery` are used. |
| Zod 4 | Validates request bodies and env vars with one library. |
| Next 16, so the auth gate is `proxy.ts` and not `middleware.ts` | Next 16 renamed the middleware file. |
| Tailwind 4 with CSS-first configuration | No separate JS config file; theme values live in CSS. |
| Vazirmatn through the `vazirmatn` npm package and `next/font/local` | Works offline and makes no runtime Google requests. |
| Vitest for both apps (supertest for HTTP tests) | One test runner for both, with TypeScript and ESM support out of the box. |

## D. UX and design

| Decision | Why |
|---|---|
| Web runs on port 3100 | Port 3000 is often taken by other dev servers. |
| `GET /tasks` returns done tasks completed in the last 30 days, but the UI hides done tasks older than 14 days | The API window is wider than the UI window, so the UI can narrow it without an API change. |
| Card scrim is `bg-black/30` (spec: black/20) and blob opacity is 28 to 30% (spec: 30 to 40%) | Deliberate deviation from the spec: these values were chosen to reach WCAG AA contrast for Persian text on glass. A measured contrast check is still open. |
| Done tasks sorted by completion date, newest first | The most recent finishes are the most relevant. |
| The edit modal diffs against the task as it was when opened | A poll that brings a teammate's change cannot be reverted by saving a stale form; only changed fields are sent. |
| Your own writes never pulse, and polling pauses while a mutation is in flight | Your change is not reported as someone else's, and a poll landing mid-save cannot overwrite the optimistic state. |
| Touch drag needs a ~220 ms press-and-hold | Quick vertical swipes still scroll the lanes. |
| Lanes have a minimum width of 18 rem from the `lg` breakpoint, so three fit at 1024 px | Below `lg` each lane is a full-width snap-scroll pane. |
| Deleted users render as an empty name | Tasks keep their history, and no raw ID is shown. |
| The project is not a git repository | The user did not ask for one. |

## Known limitations

- The per-username login limit lets anyone lock a user out for 15 minutes. Accepted for a trusted team.
- Any user can edit or delete any task. This is by design (A4).
- Not verified yet: touch drag, keyboard Space-drag, reduced-motion emulation, four or more lanes, Lighthouse, and screen-reader behaviour.

## Added after the first review

| Decision | Why |
|---|---|
| Login accepts the display name (`MR M`, `mr-m`, `m`) as well as the username | People type their name, not a lowercase id. Every spelling maps to the same account and the same per-username limit bucket. |
| In-app "change password" (`POST /api/auth/password`), plus the `user:reset` CLI | No email exists to send reset links, so a signed-in user changes their own password (current password required, 10 wrong guesses per 15 minutes), and a forgotten one is reset by whoever runs the server. Both sign out every other session. |
| A wrong current password answers 403, not 401 | The web client treats 401 as "signed out" and would log the user out. |
| Light and dark themes via CSS variables; saved in localStorage; first visit follows the OS | One set of token names, two value sets. An inline script sets the theme before first paint so there is no dark flash. |
| Accent is baby blue (`#89cff0`), used only as a fill; text and thin rings use `accent-ink` (the same blue in dark, a deeper blue `#0b6a9a` in light) | Baby blue on a light surface is only 1.6:1, so it cannot carry text. |
