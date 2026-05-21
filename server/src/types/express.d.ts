import type { FamilyMember, UserRole } from '@prisma/client'

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole }
      familyMembership?: FamilyMember
    }
  }
}

export {}
