# FamilyCircle

Monorepo-style layout for a family management app.

## Run frontend + backend together

From **`familycircle/`**:

```bash
npm install           # installs `concurrently` at repo root
npm install --prefix server
npm install --prefix client
npm run dev
```

Starts **Express** (`server`, default port from `server/.env` **`PORT`**, or **3000**) and **Vite** (`client` on **5173**). The client proxies **`/api/*`** to the backend; Vite reads **`server/.env`** `PORT` via a path **anchored to `client/vite.config.ts`** (not `process.cwd()`), so the proxy stays correct even when Vite is launched from the repo root with **`--config client/vite.config.ts`**. Override with **`client/.env.development` → `VITE_PROXY_TARGET`** if needed.

If you see **network errors**, **ECONNREFUSED**, or **failed fetch** hitting **`/api/...`** in dev: treat that as **`server not running`**, **`PORT`/listener mismatch**, or **Vite proxy pointing at the wrong origin** until proven otherwise — not “a frontend bug”. Confirm **`GET http://127.0.0.1:${PORT}/api/health`** on the API host first, then the Vite log line **`[vite] proxy /api →`** matches that port.

## Structure

- **`client/`** — Frontend placeholder (see [`client/README.md`](client/README.md)).
- **`server/`** — Express + TypeScript API with Prisma (PostgreSQL).

## Server setup

Prisma expects **`server/prisma/schema.prisma`**. Run all **`prisma`** / **`npm`** DB commands with **`server/` as the working directory**, or use the repo-root shortcuts below.

**From `familycircle/server/`:**

```bash
cd server
cp .env.example .env
# Edit .env with DATABASE_URL and JWT_SECRET

npm install
npm run prisma:migrate -- --name init
npm run dev
```

**From `familycircle/` (repo root):**

```bash
npm install --prefix server
npm run db:migrate -- --name init
npm run server:dev
```

If you see **“Could not find Prisma Schema”**, you ran Prisma from the wrong folder (e.g. home directory or repo root without `--prefix server`). Fix: **`cd server`** then rerun, or use **`npm run db:migrate`** from the repo root as above.

### Useful server scripts

| Script | Purpose |
|--------|---------|
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Create/apply migrations (`-- --name my_migration`) |
| `npm run prisma:push` | Push schema without migrations (prototypes only) |
| `npm run prisma:studio` | Open Prisma Studio |

All resolve **`./prisma/schema.prisma`** relative to **`server/`**.

API base path: **`/api`**. Health: **`GET /api/health`**. Auth: **`POST /api/auth/register`**, **`POST /api/auth/login`**. Families: **`GET /api/families`** (parent’s households), **`POST /api/families`**, **`GET /api/families/:familyId`**, **`GET /api/families/:familyId/members`**, **`POST /api/families/:familyId/children`**. Spending: **`POST /api/families/:familyId/spending-requests`** (child), **`GET …/spending-requests`**, **`POST …/:requestId/approve`** / **`deny`** (parent).

Public registration creates **PARENT** users only. **CHILD** accounts are created by an authenticated parent in a family.

## Environment

See [`server/.env.example`](server/.env.example). Required: **`DATABASE_URL`**, **`JWT_SECRET`**, **`PORT`**.

Frontend dev proxy and **`VITE_PROXY_TARGET`** / **`VITE_API_URL`** are documented in [`client/README.md`](client/README.md).

