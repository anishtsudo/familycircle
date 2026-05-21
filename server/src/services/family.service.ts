import { AuditAction, FamilyRelationship } from '@prisma/client'
import { HttpError } from '../middleware/httpError'
import { prisma } from '../prisma/client'
import { logAuditTx } from './audit.service'
import { userPublicSelect } from './user.select'

export async function listFamiliesForParent(parentUserId: string) {
  const memberships = await prisma.familyMember.findMany({
    where: {
      userId: parentUserId,
      relationship: FamilyRelationship.PARENT,
    },
    orderBy: { createdAt: 'asc' },
    select: {
      family: {
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      },
    },
  })
  return memberships.map((m) => m.family)
}

export async function createFamilyForParent(
  parentUserId: string,
  name: string,
): Promise<NonNullable<Awaited<ReturnType<typeof getFamilyWithRelations>>>> {
  const family = await prisma.$transaction(async (tx) => {
    const created = await tx.family.create({
      data: { name },
    })
    await tx.familyMember.create({
      data: {
        userId: parentUserId,
        familyId: created.id,
        relationship: FamilyRelationship.PARENT,
      },
    })
    await logAuditTx(tx, {
      actorId: parentUserId,
      action: AuditAction.CREATE_FAMILY,
      targetId: created.id,
    })
    return created
  })

  const full = await getFamilyWithRelations(family.id)
  if (!full) {
    throw new HttpError(500, 'Family missing after create', {
      code: 'FAMILY_CREATE_INCONSISTENT',
    })
  }
  return full
}

export async function getFamilyWithRelations(familyId: string) {
  return prisma.family.findUnique({
    where: { id: familyId },
    select: {
      id: true,
      name: true,
      createdAt: true,
      members: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          userId: true,
          familyId: true,
          relationship: true,
          createdAt: true,
          user: { select: userPublicSelect },
        },
      },
    },
  })
}

export async function listFamilyMembersWithUsers(familyId: string) {
  return prisma.familyMember.findMany({
    where: { familyId },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      userId: true,
      familyId: true,
      relationship: true,
      createdAt: true,
      user: { select: userPublicSelect },
    },
  })
}
