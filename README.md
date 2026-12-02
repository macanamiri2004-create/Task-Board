# TEM Board

A small internal task board for a three-person team (MR T, MR E, MR M). Each person has a lane.
Anyone can create a task for anyone, set its priority, and see what everyone is working on.
The UI is in Persian and right-to-left. The API speaks JSON.

**Why two servers?** The browser only talks to Next.js on port 3100. Next forwards `/api/*` to
Express on port 4000 (a rewrite in `web/next.config.ts`). One origin means no CORS, and the login
cookie is first-party.

## Stack

| Part | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, lucide-react, @dnd-kit/core, TanStack Query 5, date-fns-jalali and react-multi-date-picker (Jalali dates), Vazirmatn font |
| Backend | Express 5, Mongoose 9, Zod 4, bcrypt, jsonwebtoken, helmet, cookie-parser, express-rate-limit |
| Database | MongoDB 7 (local install or Docker) |
| Tests | Vitest 5 + supertest (API), Vitest 5 (web) |

## Folder layout

```
Task Board/
  package.json          root helper scripts (no dependencies)
  DECISIONS.md          why each choice was made
  README.md
  api/                  Express + Mongoose
    src/
      server.ts         starts the HTTP server on HOST:PORT
      app.ts            builds the Express app (middleware order is here)
      config.ts         checks env vars at boot, exits on a bad one
      db.ts             MongoDB connection
      routes/           auth.ts, tasks.ts, users.ts
      middleware/       cookie check, CSRF, rate limits, errors, request log
      models/           User.ts, Task.ts
      lib/              Zod schemas, password rules, sort order, PATCH logic
      scripts/          seed.ts (MR T/E/M), userAdd.ts (a 4th person)
    test/               Vitest + supertest tests
  web/                  Next.js
    app/                "/" (board) and "/login"; layout sets lang="fa" dir="rtl"
    components/         board/, modal/, ui/
    lib/                API client, polling hooks, sort, Persian strings (fa.ts)
    proxy.ts            login gate (checks the cookie exists; the API is the real guard)
    next.config.ts      /api rewrite and security headers
```

## Prerequisites

- **Node.js 22 or newer.** `api/package.json` sets `engines.node` to `>=22`. Check with `node -v`.
- **MongoDB 7** on `127.0.0.1:27017`. Either install MongoDB Community locally, or run it in Docker:

  ```
  docker run -d --name tem-mongo -p 127.0.0.1:27017:27017 mongo:7
  ```

  `127.0.0.1:` in the port mapping means only your own computer can reach the database.
  Next time: `docker start tem-mongo`.

## Setup (in this order)

Run every command from the `Task Board` folder unless a step says otherwise.

1. **Install dependencies for both apps.**

   ```
   npm run install:all
   ```

   `api/` and `web/` are two separate npm projects, so each needs its own `npm install`.

2. **Create the API env file.** Copy the example (PowerShell):

   ```
   Copy-Item api\.env.example api\.env
   ```

   `api\.env` holds secrets and is git-ignored. Never commit it.

3. **Generate `JWT_SECRET`** and paste the output into `api/.env`, replacing the `CHANGE_ME...` line:

   ```
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

   The secret signs login tokens. Anyone who knows it can forge a login. The API refuses to
   start if the value is shorter than 32 characters or still the placeholder.

4. **Set the three seed passwords** in `api/.env`: `SEED_PASSWORD_T`, `SEED_PASSWORD_E`,
   `SEED_PASSWORD_M`. Each must be 8 to 72 bytes (for plain English letters, 8 to 72 characters). The three may be
   the same, but different passwords are safer. Store them somewhere safe: you need them to log in as
   MR T, MR E and MR M.

   You log in with the username (`t`, `e`, `m`) or the display name: `MR M`, `mr m` and `m` all work. The database stores only bcrypt hashes, never the passwords themselves.

5. **Web env file: usually not needed.** `web/.env.example` sets `API_ORIGIN=http://127.0.0.1:4000`,
   which is also the default. Copy it to `web/.env` only if the API runs somewhere else. Set it
   before `npm run build` as well, because rewrites are compiled in.

6. **Create the users** (and optionally demo tasks):

   ```
   npm run seed
   npm run seed:demo
   ```

   `seed` creates the users `t`, `e` and `m` (shown as MR T, MR E, MR M). Running it again keeps
   existing users. It still needs all three `SEED_PASSWORD_*` values set. `seed:demo` adds 8 demo
   tasks, but only when the database has no tasks yet. It refuses to run when `NODE_ENV=production`.

   The `SEED_PASSWORD_*` values are read only by `npm run seed` and `seed:demo`. Once the users
   exist, you may blank them in `api/.env` so passwords do not sit there in plain text. The server
   does not need them. To change a password later, set the values again and run
   `npm run seed -- --reset-passwords`, which also signs that user out everywhere.

7. **Start the API** (terminal 1):

   ```
   npm run dev:api
   ```

   It listens on `127.0.0.1:4000` and restarts when you save a file. Wait for a `listening` line.

8. **Start the web app** (terminal 2):

   ```
   npm run dev:web
   ```

9. **Open http://localhost:3100** and log in as `t` with `SEED_PASSWORD_T`.

**Why port 3100?** Port 3000 is the default for many dev servers, so it is often taken. The port is
set in `web/package.json` (`next dev -p 3100`). `WEB_ORIGIN` in `api/.env` must match the address
in your browser exactly (`http://localhost:3100`, no trailing slash). If it does not, login fails
with `403 BAD_ORIGIN`.

## Root scripts

| Command | What it does |
|---|---|
| `npm run install:all` | `npm install` in `api/` and `web/` |
| `npm run dev:api` | API with auto-restart on save (port 4000) |
| `npm run dev:web` | Web dev server (port 3100) |
| `npm run seed` | Creates users `t`, `e`, `m` (needs `SEED_PASSWORD_*` in `api/.env`) |
| `npm run seed:demo` | Seed, plus 8 demo tasks if there are none yet (not in production) |
| `npm run user:add -- ...` | Adds a 4th person (see below) |
| `npm run user:reset -- --username m` | Sets a new password for someone who forgot theirs (see below) |
| `npm run test` | API tests, then web tests |
| `npm run typecheck` | TypeScript check for both apps |
| `npm run lint` | ESLint for the web app |
| `npm run build` | Compiles the API to `api/dist` and builds the web app |

## Changing or resetting a password

**You know your password:** open the user menu (your name, top left) and choose "تغییر گذرواژه" (Change password). It asks for the current password and the new one twice. Other sessions of yours are signed out.

**Someone forgot theirs:** whoever runs the server resets it from the project folder (the password is read from an environment variable or a hidden prompt, never from the command line):

```
$env:USER_RESET_PASSWORD='new-password'; npm run user:reset -- --username m
Remove-Item Env:USER_RESET_PASSWORD
```

The user is signed out everywhere and can log in with the new password. The login page tells people to ask for this.

## Light and dark mode

The sun/moon button in the top bar (and on the login page) switches theme. The choice is saved in the browser; the first visit follows the system setting. The accent colour is baby blue in both themes.

## Adding a 4th person

```
npm run user:add -- --username x --name "MR X" --color rose
```

- `--username`: lowercase letters, digits or `_`, up to 32 characters.
- `--name`: display name, up to 40 characters.
- `--color`: one of `cyan`, `violet`, `amber`, `rose`, `emerald`, `sky`. The first three are used by MR T, E and M.
- Password: 8 to 72 bytes. The script asks for it twice, with no echo.

To skip the prompt, set the password in an environment variable (PowerShell):

```
$env:USER_ADD_PASSWORD='your-long-passphrase'; npm run user:add -- --username x --name "MR X" --color rose
Remove-Item Env:USER_ADD_PASSWORD
```

**Why not on the command line?** A password typed as an argument ends up in shell history and in
the process list, so the script refuses a `--password` argument. Note that the environment line
above is still saved in PowerShell's history. The hidden prompt (no env var) is the safer choice.

The new lane appears automatically. Once there are more than three lanes, the board scrolls sideways.

## How login works

- `POST /api/auth/login` checks the password with bcrypt. On success, the API sets a cookie
  named `tem_session`. It is `httpOnly` (JavaScript cannot read it), `SameSite=Lax` (other sites
  cannot send it on a POST) and lasts 7 days.
- The browser sends the cookie by itself. The app never stores the token in JavaScript,
  localStorage or the URL.
- `web/proxy.ts` only checks that the cookie exists, so it can redirect to `/login` quickly.
  The API is the real check: a missing, expired or revoked cookie gets `401`, and the UI sends you to `/login`.
- **Logout signs the user out everywhere.** It increases a per-user `tokenVersion` in the
  database. Old tokens no longer match, so sessions in other browsers stop working too.

## How realtime works (polling)

- The board asks `GET /api/tasks` every 5 seconds. Polling pauses when the tab is hidden,
  refetches when you come back to the tab, and pauses while one of your saves is in flight.
- Each response has an `ETag`, a hash of the response body. The browser sends it back as
  `If-None-Match`. If nothing changed, the API answers `304 Not Modified` with no body. This is why idle polling is cheap.
- **To see the 304s:** press F12, open the **Network** tab, and type `tasks` in the filter. After
  a few seconds, the rows for `tasks` show status `304`.
- When a poll shows a change made by someone else, that card pulses briefly.

## Tests

- **API:** `npm run test` (or `npm --prefix api run test`). MongoDB must be running. Tests use the
  database `tem_board_test`, which is dropped before and after the run. The test config refuses any
  database name that does not end in `_test`, and it uses its own throwaway JWT secret. Your dev
  database and `api/.env` are not used.
  They cover: login and its rate limits, the auth guard and revoked sessions, CSRF and Origin
  checks, validation, create/update/delete, the activity log, concurrent edits, ETag and 304,
  boot-time config checks, password rules and sort order.
- **Web:** pure logic only: sort order, dates, done-task visibility, highlight pulses and the safe
  `next` redirect.

## Security summary

- **Login limits:** 10 attempts per minute in total (the API does not trust `X-Forwarded-For`, so
  every request counts as one client), and 20 failed attempts per 15 minutes per username
  (successful logins do not count toward that second limit).
- **CSRF:** every non-GET request must be JSON (HTML forms cannot send JSON), and a browser-sent
  `Origin` must equal `WEB_ORIGIN`. This is on top of `SameSite=Lax`.
- **Loopback only:** the API binds to `127.0.0.1` (the config rejects other addresses), so only
  the Next proxy can reach it.
- **No sign-up route.** Users are created only by the CLI scripts.
- **Strict input:** Zod schemas reject unknown fields. Mongo operator injection is blocked.
- **Headers:** helmet on the API. Next sends a Content Security Policy, `X-Frame-Options: DENY`
  and other headers. `/api/auth/me`, `/api/users` and `/api/tasks/:id` send `Cache-Control: no-store`.
- **Errors:** the client gets an error code and message, never a stack trace.

## Production notes

- With `NODE_ENV=production`, the cookie gets the `Secure` flag, so browsers only send it over
  HTTPS. Serve the app over HTTPS, for example behind a reverse proxy.
- The API does not trust `X-Forwarded-For` (trust proxy is off). Rate limits therefore count all
  clients together, not per client. Forwarded headers are never used to pick a rate-limit bucket.
- `API_ORIGIN` is read when `next build` runs, because rewrites are baked into the build. If you
  change it, run `npm run build` again.
- Set `WEB_ORIGIN` to the public origin, for example `https://board.example.com`.
- Build and run:

  ```
  npm run build
  npm --prefix api start
  npm --prefix web start
  ```

  `api start` runs `node dist/server.js` with `api/.env`. `web start` serves port 3100.
- `seed:demo` is refused in production.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `localhost:3000` shows another app, or the board does not load | The board is on port 3100. Open http://localhost:3100. If 3100 is taken too, stop that app, or change the port in `web/package.json` and `WEB_ORIGIN` together, then restart both servers. |
| API exits at start with a Mongo connection error | MongoDB is not running. Run `docker start tem-mongo`, or start the MongoDB service. Check `MONGODB_URI` in `api/.env` (it should be `mongodb://127.0.0.1:27017/tem_board`). |
| `Invalid or missing environment variables: ...` | The API prints variable names only. Fix those lines in `api/.env`. `JWT_SECRET` must be 32+ characters and not the placeholder. |
| `429 RATE_LIMITED` on login | Too many attempts. Wait a minute for the overall limit, or 15 minutes if it is the per-username limit. The counters live in memory, so restarting `npm run dev:api` also clears them (for development only). |
| Login returns `403 BAD_ORIGIN` | `WEB_ORIGIN` does not match the address in your browser. `127.0.0.1:3100` and `localhost:3100` are different origins. |
| Login keeps bouncing you to `/login` after you change `JWT_SECRET` | Tokens signed with the old secret are rejected. Log in again. If it still loops, delete the `tem_session` cookie in DevTools (Application, then Cookies) and log in again. |
| `seed` says `Missing SEED_PASSWORD_T` (or E/M) | The value is empty in `api/.env`, or the variable is missing. `seed` needs all three even when the users already exist. |
| `user:add` says the password is missing | There is no TTY and no `USER_ADD_PASSWORD`. Run it in a normal terminal, or set the variable. |

API logs are one JSON line per request (method, path, status, time). They never include bodies,
cookies or passwords.

## Known limitations

- Anyone on the team can edit or delete any task. This is by design; the activity log shows who did what.
- Not yet verified: touch drag, keyboard Space-drag, reduced-motion emulation, four or more lanes,
  Lighthouse, and screen reader behaviour.
