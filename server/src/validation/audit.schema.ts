import { z } from 'zod'

/** `GET /api/audit/logs` — parent-visible activity timeline (default 50, max 100). */
export const auditLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
})
