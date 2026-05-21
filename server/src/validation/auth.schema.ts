import { z } from 'zod'

export const registerBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().trim().min(1),
})

export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})
