# FamilyCircle client

Vite + React + TypeScript + Tailwind for the household dashboard.

## Prerequisites

Node 22+ recommended (matching Vite 6 toolchain expectations).

## Install & scripts

```bash
npm install
npm run dev
npm run build
```

`npm run build` performs `tsc` type-checks for `src/` and `vite.config.ts`, then emits static assets to `dist/`.

## Connecting to the API (auth / CORS)

**Development**

1. Start the backend from [`../server`](../server) (`npm run dev`). Use **`PORT`** in **`server/.env`** or default **3000**.

2. **Vite reads `server/.env`** and sets the **`/api` proxy** to **`http://127.0.0.1:${PORT}`** automatically. Override only if needed with **`client/.env.development.local`**:

   ```env
   VITE_PROXY_TARGET=http://127.0.0.1:5000
   ```

3. **Leave `VITE_API_URL` unset** in typical local dev so Axios uses **`baseURL ''`**: requests hit **`http://localhost:5173/api/...`** and Vite forwards **`/api`** to the backend (no mismatched `.env` ports).

Alternatively, from **`familycircle/`** run **`npm run dev`** to start API + client together (`concurrently`).

**Production**

Build with an absolute **`VITE_API_URL`** (no trailing slash) pointing at your deployed API, **or** host the SPA behind the same origin as `/api` and leave **`VITE_API_URL` unset so requests stay relative.

## Auth responses

`/api/auth/login` and `/api/auth/register` return `{ token, user }`; the Axios client persists them (`familycircle_session`).

Persisted credentials:

| Key | Purpose |
| --- | --- |
| `familycircle_session` | JSON `{ "token": string, "user": PublicUser }` |
| `familycircle_activeFamilyId` | Household UUID |

JWT metadata is read with `jwt-decode` for route guards; role still comes from the stored `user` object.

### Session restore & validation

On startup the client:

1. Purges corrupt or locally-invalid sessions (bad JSON, expired JWT, user fields that disagree with token claims).
2. If a session remains, performs one **`GET /api/auth/me`** request with the **`Authorization: Bearer`** header. The server verifies the JWT signature and returns the current `PublicUser` row (revoked/unknown users get **401**, which clears storage). Network errors or **5xx** responses leave the local session intact so the UI still loads offline; expiry stays enforced client-side via **`exp`**.

Until this optional network round-trip finishes, **`authReady`** stays false so **`ProtectedRoute`**, **`HomeRedirect`**, and **`AppShell`** do not flash dashboard chrome or mis-route logged-out users.
