import { z } from 'zod'

export const createLocationBodySchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  city: z.string().max(200).optional().default(''),
})

export const updateLocationSharingBodySchema = z.object({
  enabled: z.boolean(),
})
