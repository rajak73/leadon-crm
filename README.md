# LeadOS

[![CI](https://github.com/rajak73/leadon-crm/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rajak73/leadon-crm/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/Live_demo-leadon--crm--web.vercel.app-000000?logo=vercel&logoColor=white)](https://leadon-crm-web.vercel.app)

A CRM for one company and its sales team, built around Instagram: DMs and comments land in a
shared inbox, an AI assistant answers them and saves the customer's name and phone number as a
lead. It also covers contacts, a deals pipeline, tasks, notes, AI lead scoring and simple
automation. One deployment serves one company (it is not multi-tenant).

- **Backend:** Node.js 22, Express 5 and TypeScript, with Prisma on PostgreSQL
- **Frontend:** React 19 (Vite), Tailwind CSS v4, TanStack Query and Radix UI
- **One process:** in production the API also serves the web app, so a single server and a
  single Postgres database is all you run

## Features

- **Instagram inbox:** DMs and post comments in one place, with AI replies (automatic, as
  drafts to approve, or off) that ask for the customer's name and phone number and save them to
  the lead. Replies follow the language the customer writes in, e.g. Hindi or Hinglish.
- **Leads:** search and filters, bulk actions, CSV import and export, and converting a lead
  into a contact and a deal
- **Call and WhatsApp:** one tap from any phone number; WhatsApp opens with a greeting. Leads
  that share a phone number are flagged, and CSV imports skip numbers you already have.
- **Contacts**
- **Pipelines:** a drag-and-drop kanban board, several pipelines, and custom stages
- **Tasks:** due dates, reminders and priorities, grouped into Overdue, Today and Upcoming
- **Notes and activity:** a timeline on every lead, contact and deal
- **AI lead scoring:** uses Gemini, Groq or OpenAI, whichever key is set. Without a key it
  falls back to a built-in rules scorer, and no data leaves your server.
- **Workflows:** automation in three steps: _when_ something happens, _only if_ conditions
  match, _then_ do something. Actions: change status, assign (to a person or round robin),
  add a tag, create a task, notify, rescore, or call a webhook.
- **Dashboard:** KPIs, charts and team performance
- **Team:** Admin and Member roles, with in-app notifications
- **Interface:** a clean light design, works on phones, keyboard accessible, and a
  <kbd>⌘K</kbd> command palette

## Getting started

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/rajak73/leadon-crm?quickstart=1)

The quickest start is the dev container: open the repo in GitHub Codespaces (button above), or in
VS Code with Dev Containers: Reopen in Container. It comes with Node 22, pnpm and Postgres 16,
installs the dependencies, writes `.env` and migrates the database. Then run
`pnpm db:seed -- --demo` and `pnpm dev`.

To set it up on your own machine instead: you need Node 22 or newer, pnpm 9 (`corepack enable`) and PostgreSQL 16 running locally
(e.g. `brew install postgresql@16 && brew services start postgresql@16`).

```bash
pnpm install
cp .env.example .env            # the defaults work for local development (keep NODE_ENV=development)
createdb leados_v2
pnpm db:migrate                 # creates the tables
pnpm db:seed -- --demo          # creates an admin account plus demo data (omit --demo for an empty CRM)
pnpm dev                        # API on :4000, web app on http://localhost:5173
```

The seed prints the admin login. You can choose it with `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD` in `.env`. If you skip the seed, the app opens a first-run setup screen
where you create the admin account.

## Scripts

| Command                                        | What it does                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                     | Runs the API and web app with hot reload                                                               |
| `pnpm build`                                   | Builds the shared package, the API and the web app                                                     |
| `pnpm start`                                   | Starts the built API; with `NODE_ENV=production` it also serves the built web app                      |
| `pnpm test`                                    | Runs all tests (Postgres at `TEST_DATABASE_URL`, default `postgresql://localhost:5432/leados_v2_test`) |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | Code checks                                                                                            |
| `pnpm db:migrate`                              | Applies database migrations                                                                            |
| `pnpm db:migrate:create`                       | Creates a migration after you change `prisma/schema.prisma`                                            |
| `pnpm db:seed`                                 | Creates the first admin (`-- --demo` adds sample data)                                                 |
| `pnpm db:studio`                               | Opens Prisma Studio to browse the data                                                                 |

## Deploying

LeadOS ships as one Docker image (API + built web app on one origin) that needs a
PostgreSQL database. The container applies pending migrations on every start.

```bash
docker build -f infra/docker/api.Dockerfile -t leados .
docker run -p 4000:4000 -e DATABASE_URL="postgresql://…" -e JWT_SECRET="$(openssl rand -base64 48)" leados
```

Put it behind HTTPS and set `TRUST_PROXY` if a reverse proxy sits in front (see below). See
[`.env.example`](.env.example) for every setting.

**Run one instance.** Background jobs (Instagram processing, auto-replies, task reminders), the
row locks in `lib/lock.ts` and the rate-limit counters live in the process, so the API is designed
for a single instance. Instagram webhook deliveries are stored in the database before they are
acknowledged and replayed after a restart, so a deploy does not lose a DM or comment.

**`NODE_ENV` must be `production` (or unset) on a server.** The development conveniences — a
built-in JWT secret, accepting unsigned Instagram webhooks, the Instagram sandbox — are only
enabled when `NODE_ENV` is explicitly `development` or `test`. If `NODE_ENV` is unset the API
applies production rules: it refuses to start without `DATABASE_URL` and a `JWT_SECRET` of at
least 32 characters.

### Behind a proxy (`TRUST_PROXY`)

Rate limits use the client IP for sign-in attempts and anonymous requests (signed-in requests are
limited per user). Set `TRUST_PROXY` to the number of proxies in front of the API so it reads the
right address from `X-Forwarded-For`:

| Setup                                                     | `TRUST_PROXY` |
| --------------------------------------------------------- | ------------- |
| Render (or any single load balancer)                      | `1` or `true` |
| Vercel serving the web app and rewriting `/api` to Render | `2`           |
| Nothing in front (local)                                  | `false`       |

In production the API logs a warning at start-up when `TRUST_PROXY` is not set.

### Render + Neon

1. **Database (Neon):** create a project in the region closest to your Render region (e.g.
   Render Singapore → AWS Asia Pacific (Singapore)). From **Connect**, copy the **pooled**
   connection string (host contains `-pooler`) and the direct one (pooling off).
2. **Web service (Render):** New → Web Service → this repository.
   - Runtime: **Docker**, Dockerfile path `infra/docker/api.Dockerfile`, Docker context `.`
   - Health check path: `/api/health`
   - Leave build and start commands empty (the Dockerfile defines them).
3. **Environment variables:**

   | Key                                                  | Value                                                                          |
   | ---------------------------------------------------- | ------------------------------------------------------------------------------ |
   | `DATABASE_URL`                                       | Neon pooled connection string                                                  |
   | `DATABASE_DIRECT_URL`                                | Neon direct connection string (used for migrations)                            |
   | `JWT_SECRET`                                         | `openssl rand -base64 48`                                                      |
   | `ENCRYPTION_KEY`                                     | `openssl rand -base64 48` (encrypts the stored Instagram token)                |
   | `APP_ORIGIN`                                         | the service URL, e.g. `https://leados.onrender.com`                            |
   | `TRUST_PROXY`                                        | `true` (`2` if a Vercel frontend rewrites `/api` here)                         |
   | `GROQ_API_KEY` / `GEMINI_API_KEY` / `OPENAI_API_KEY` | optional, one AI key                                                           |
   | `META_APP_SECRET`                                    | required for Instagram webhooks (unsigned webhooks are rejected in production) |
   | `META_WEBHOOK_VERIFY_TOKEN`                          | optional, any random string                                                    |
   | `INSTAGRAM_APP_ID` / `INSTAGRAM_APP_SECRET`          | optional, enables "Connect with Instagram" (sign-in instead of a pasted token) |

   Render sets `PORT` itself; the image sets `NODE_ENV=production`.

4. **First login:** open the service URL. With an empty database the app shows a first-run
   screen where you create the admin account.
5. **Data from the previous LeadOS (optional):** before anyone creates an account, copy one
   organization from the old database into the new, empty one. The old database is only
   read. Users keep their email and password.
   ```bash
   DATABASE_URL="<new database, direct>" pnpm db:migrate
   DATABASE_URL="<new database, direct>" LEGACY_DATABASE_URL="<old database>" pnpm db:import-legacy -- --dry-run
   DATABASE_URL="<new database, direct>" LEGACY_DATABASE_URL="<old database>" pnpm db:import-legacy
   ```
   Add `-- --org <slug>` when the old database has several organizations. Notifications,
   simulated messages and follow-up rules are not copied; reconnect Instagram afterwards.
6. **Instagram (optional):** in the Meta dashboard set the webhook callback to
   `https://<your-service>/api/webhooks/instagram` with the same verify token, then connect
   the account in Settings → Instagram — with "Connect with Instagram" when `INSTAGRAM_APP_ID`
   and `INSTAGRAM_APP_SECRET` are set, or by pasting a long-lived token.

## Project layout

```
server           Express API: src/modules/<area>/ (routes + service), src/lib/ (shared helpers)
client           React app: src/features/<area>/ (pages), src/components/ui/ (design system)
packages/shared  Enums, zod validation schemas and API types used by both apps
prisma/          Database schema and migrations
docs/API.md      API reference
```

### Vercel (Frontend) + Render (Backend API)

If you prefer splitting the frontend and backend instead of running the single Docker container:

**1. Backend API (Render Node service):**

- **Root Directory:** _(leave blank)_
- **Build Command:** `pnpm install --prod=false && pnpm build --filter=@leados/server`
- **Start Command:** `node server/dist/scripts/migrate.js && pnpm start` (applies pending
  migrations, then starts the API; the Docker image does the same on every start)
- **Health check path:** `/api/health`
- **Environment variables:** the same as in the Render + Neon table above, plus:

  | Key           | Value                                                                         |
  | ------------- | ----------------------------------------------------------------------------- |
  | `NODE_ENV`    | `production` (a Node service does not set it for you)                         |
  | `JWT_SECRET`  | `openssl rand -base64 48`; the API refuses to start without 32+ characters    |
  | `TRUST_PROXY` | `2` (Vercel's rewrite and Render's load balancer both sit in front)           |
  | `APP_ORIGIN`  | the Vercel URL, e.g. `https://your-app.vercel.app` (users open the app there) |

**2. Frontend (Vercel):**

- **Root Directory:** `client`
- **Build & Install Commands:** _(leave as default)_
- [`client/vercel.json`](client/vercel.json) rewrites `/api/*` to
  `https://leadon-crm.onrender.com`. Vercel rewrites cannot read environment variables, so
  change that URL to your Render service before deploying.

## Contributing

Pull requests are welcome. Issues labelled [good first issue](https://github.com/rajak73/leadon-crm/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) touch a few files and
say where to start and how to test; [help wanted](https://github.com/rajak73/leadon-crm/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) issues are bigger and come with a
suggested approach. Comment on one to claim it, then follow the [contributing guide](https://github.com/rajak73/.github/blob/main/CONTRIBUTING.md) and [Getting started](#getting-started). Found a bug or have an idea? Open an issue.
