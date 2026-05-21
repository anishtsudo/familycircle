import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

/**
 * Directory containing this file (`client/`). Using this instead of `process.cwd()` fixes proxy port
 * detection when Vite is launched from the monorepo root (e.g. `vite --config client/vite.config.ts`),
 * where `resolve(cwd, '..', 'server')` incorrectly pointed outside the repo.
 */
const clientDir = path.dirname(fileURLToPath(import.meta.url))

/**
 * Reads `PORT=...` from `../server/.env` so Vite's proxy stays in sync without duplicating PORT in `.env.development`.
 */
function readServerEnvPort(): number | undefined {
  const envPath = path.resolve(clientDir, '..', 'server', '.env')
  try {
    const text = fs.readFileSync(envPath, 'utf8')
    const line = text.split(/\r?\n/).find((l) => /^\s*PORT\s*=/.test(l))
    if (!line) return undefined
    const value = line.split('=').slice(1).join('=').trim()
    const unquoted = value.replace(/^["']|["']$/g, '')
    const n = Number.parseInt(unquoted, 10)
    return Number.isFinite(n) && n > 0 ? n : undefined
  } catch {
    return undefined
  }
}

/** Where `/api/**` is forwarded in dev (`npm run dev`) and `vite preview` when Axios uses relative URLs. */
function proxyTarget(mode: string): string {
  const env = loadEnv(mode, clientDir, '')
  const fromProxy = env.VITE_PROXY_TARGET?.trim().replace(/\/$/, '')
  if (fromProxy) return fromProxy
  /** If only `VITE_API_URL` is set during dev (points at local API host:port). */
  const fromApi = env.VITE_API_URL?.trim().replace(/\/$/, '')
  if (mode === 'development' && fromApi?.startsWith('http')) return fromApi
  const syncedPort = readServerEnvPort()
  const port = syncedPort ?? 3000
  return `http://127.0.0.1:${port}`
}

export default defineConfig(({ mode }) => {
  const target = proxyTarget(mode)
  if (mode === 'development') {
    console.log('[vite] proxy /api →', target)
  }
  const apiProxy = {
    '/api': {
      target,
      changeOrigin: true,
    },
  } as const

  const env = loadEnv(mode, clientDir, '')
  const devPort = Number.parseInt(env.VITE_CLIENT_PORT ?? '5173', 10) || 5173
  const previewPort = Number.parseInt(env.VITE_PREVIEW_PORT ?? '4173', 10) || 4173

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: devPort,
      proxy: apiProxy,
    },
    preview: {
      port: previewPort,
      proxy: apiProxy,
    },
  }
})
