import 'dotenv/config'

import { createApp } from './app'
import { prisma } from './prisma/client'
import type { Server } from 'node:http'

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is required')
  process.exit(1)
}

if (process.env.NODE_ENV !== 'production') {
  console.log(
    `[server] JWT_SECRET is set (${process.env.JWT_SECRET.length} characters; value not logged)`,
  )
}

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000

/** Align with local Vite proxy (`http://127.0.0.1:${PORT}`); override with HOST=0.0.0.0 if needed. */
const HOST = process.env.HOST?.trim() || '127.0.0.1'

/** Effective listen endpoint for proxies / curl */
console.log(
  `[server] Will bind HOST=${HOST} PORT=${PORT} (from server/.env + dotenv)`,
)

const app = createApp()

let httpServer: Server | undefined

async function start(): Promise<void> {
  try {
    await prisma.$connect()
    console.log('[server] Prisma connected to database')
  } catch (err) {
    console.error(
      '[server] Prisma database connection failed — check DATABASE_URL, network, and migrations.',
    )
    console.error(err)
    process.exit(1)
  }

  httpServer = app.listen(PORT, HOST, () => {
    console.log(`[server] Listening on http://${HOST}:${PORT}`)
    console.log(
      `[server] Auth: POST http://${HOST}:${PORT}/api/auth/register, /api/auth/login · GET http://${HOST}:${PORT}/api/auth/me`,
    )
    console.log(`[server] Health: GET http://${HOST}:${PORT}/api/health`)
  })

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[server] Port ${PORT} is already in use. Set PORT in server/.env or stop the other process.`,
      )
    } else {
      console.error('[server] HTTP server error:', err)
    }
    process.exit(1)
  })
}

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, shutting down`)
  httpServer?.close(() => console.log('[server] HTTP server closed'))
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

void start()
