import { z } from 'zod'
import { familyIdParamSchema } from './family.schema'

export const spendingRequestIdParamSchema = z.object({
  familyId: z.string().uuid(),
  requestId: z.string().uuid(),
})

const amountSchema = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'string' ? v.trim() : String(v)))
  .refine((s) => /^\d+(\.\d{1,2})?$/.test(s), 'Invalid amount')
  .refine((s) => {
    const n = Number(s)
    return n > 0 && n <= 99_999_999.99
  }, 'Amount out of range')

export const createSpendingRequestBodySchema = z.object({
  amount: amountSchema,
  description: z.string().trim().min(1).max(2000),
})

export const listSpendingRequestsParamsSchema = familyIdParamSchema
