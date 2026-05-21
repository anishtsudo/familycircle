import type { Prisma } from '@prisma/client'

export const userPublicSelect = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect
