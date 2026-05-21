import { z } from 'zod'

export const createFamilyBodySchema = z.object({
  name: z.string().trim().min(1),
})

export const familyIdParamSchema = z.object({
  familyId: z.string().uuid(),
})
