import {
  AuditAction,
  FamilyRelationship,
  SpendingRequestStatus,
  UserRole,
} from '@prisma/client'
import { prisma } from '../prisma/client'
import { HttpError } from '../middleware/httpError'
import { logAuditTx } from './audit.service'

const spendingRequestPublicSelect = {
  id: true,
  familyId: true,
  requesterId: true,
  amount: true,
  description: true,
  status: true,
  reviewedAt: true,
  reviewerId: true,
  createdAt: true,
  updatedAt: true,
} as const

export type SpendingRequestPublic = {
  id: string
  familyId: string
  /** Child user who submitted the request (stored as `requesterId` in DB). */
  requesterId: string
  amount: string
  description: string
  status: SpendingRequestStatus
  reviewedAt: Date | null
  /** Parent user who approved/denied, when applicable (stored as `reviewerId` in DB). */
  reviewerId: string | null
  createdAt: Date
  updatedAt: Date
}

function mapSpendingRequest(row: {
  id: string
  familyId: string
  requesterId: string
  amount: { toString(): string }
  description: string
  status: SpendingRequestStatus
  reviewedAt: Date | null
  reviewerId: string | null
  createdAt: Date
  updatedAt: Date
}): SpendingRequestPublic {
  return {
    ...row,
    amount: row.amount.toString(),
  }
}

/**
 * Create: requester must be UserRole.CHILD and FamilyRelationship.CHILD for the family.
 * List: parents see all requests in the family; children see only requests they created.
 */
export async function createSpendingRequest(input: {
  familyId: string
  requesterId: string
  amount: string
  description: string
}): Promise<SpendingRequestPublic> {
  const [user, membership] = await Promise.all([
    prisma.user.findUnique({ where: { id: input.requesterId } }),
    prisma.familyMember.findFirst({
      where: {
        userId: input.requesterId,
        familyId: input.familyId,
        relationship: FamilyRelationship.CHILD,
      },
    }),
  ])
  if (!user || user.role !== UserRole.CHILD) {
    throw new HttpError(403, 'Forbidden')
  }
  if (!membership) {
    throw new HttpError(403, 'Forbidden')
  }

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.spendingRequest.create({
      data: {
        familyId: input.familyId,
        requesterId: input.requesterId,
        amount: input.amount,
        description: input.description,
        status: SpendingRequestStatus.PENDING,
      },
      select: spendingRequestPublicSelect,
    })
    await logAuditTx(tx, {
      actorId: input.requesterId,
      action: AuditAction.CREATE_SPENDING_REQUEST,
      targetId: row.id,
    })
    return row
  })

  return mapSpendingRequest(created)
}

export async function listSpendingRequestsForMember(input: {
  familyId: string
  userId: string
  role: UserRole
}): Promise<SpendingRequestPublic[]> {
  const rows = await prisma.spendingRequest.findMany({
    where:
      input.role === UserRole.PARENT
        ? { familyId: input.familyId }
        : { familyId: input.familyId, requesterId: input.userId },
    orderBy: { createdAt: 'desc' },
    select: spendingRequestPublicSelect,
  })
  return rows.map(mapSpendingRequest)
}

export async function approveSpendingRequest(input: {
  familyId: string
  requestId: string
  parentUserId: string
}): Promise<SpendingRequestPublic> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.spendingRequest.findFirst({
      where: { id: input.requestId, familyId: input.familyId },
      select: { status: true },
    })
    if (!existing) {
      throw new HttpError(404, 'Not found')
    }
    if (existing.status !== SpendingRequestStatus.PENDING) {
      throw new HttpError(409, 'Request is not pending')
    }
    const row = await tx.spendingRequest.update({
      where: { id: input.requestId },
      data: {
        status: SpendingRequestStatus.APPROVED,
        reviewerId: input.parentUserId,
        reviewedAt: new Date(),
      },
      select: spendingRequestPublicSelect,
    })
    await logAuditTx(tx, {
      actorId: input.parentUserId,
      action: AuditAction.APPROVE_SPENDING_REQUEST,
      targetId: row.id,
    })
    return row
  })
  return mapSpendingRequest(updated)
}

export async function denySpendingRequest(input: {
  familyId: string
  requestId: string
  parentUserId: string
}): Promise<SpendingRequestPublic> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.spendingRequest.findFirst({
      where: { id: input.requestId, familyId: input.familyId },
      select: { status: true },
    })
    if (!existing) {
      throw new HttpError(404, 'Not found')
    }
    if (existing.status !== SpendingRequestStatus.PENDING) {
      throw new HttpError(409, 'Request is not pending')
    }
    const row = await tx.spendingRequest.update({
      where: { id: input.requestId },
      data: {
        status: SpendingRequestStatus.DENIED,
        reviewerId: input.parentUserId,
        reviewedAt: new Date(),
      },
      select: spendingRequestPublicSelect,
    })
    await logAuditTx(tx, {
      actorId: input.parentUserId,
      action: AuditAction.DENY_SPENDING_REQUEST,
      targetId: row.id,
    })
    return row
  })
  return mapSpendingRequest(updated)
}
