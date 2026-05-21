import { z } from 'zod'

export const createChildBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().trim().min(1),
})
