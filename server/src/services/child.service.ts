import type { Prisma } from '@prisma/client'
import {
  AuditAction,
  FamilyRelationship,
  UserRole,
} from '@prisma/client'
import { prisma } from '../prisma/client'
import { HttpError } from '../middleware/httpError'
import { logAudit } from './audit.service'
import { hashPassword } from './password'
import { userPublicSelect } from './user.select'

export type ChildUserPublic = Prisma.UserGetPayload<{
  select: typeof userPublicSelect
}>

export async function createChildAccount(
  actorParentUserId: string,
  familyId: string,
  input: { email: string; password: string; displayName: string },
): Promise<ChildUserPublic> {
  const parentMembership = await prisma.familyMember.findFirst({
    where: {
      userId: actorParentUserId,
      familyId,
      relationship: FamilyRelationship.PARENT,
    },
  })
  if (!parentMembership) {
    throw new HttpError(403, 'Forbidden')
  }

  const hashed = await hashPassword(input.password)

  const child = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        password: hashed,
        displayName: input.displayName,
        role: UserRole.CHILD,
      },
      select: userPublicSelect,
    })
    await tx.familyMember.create({
      data: {
        userId: created.id,
        familyId,
        relationship: FamilyRelationship.CHILD,
      },
    })
    return created
  })

  await logAudit({
    actorId: actorParentUserId,
    action: AuditAction.CREATE_CHILD_ACCOUNT,
    targetId: child.id,
  })

  return child
}
