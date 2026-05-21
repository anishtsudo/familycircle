import type { AuditAction as AuditActionEnum, Prisma } from '@prisma/client'
import { prisma } from '../prisma/client'

/**
 * Stored `targetId` convention:
 * - LOGIN / REGISTER: same UUID as `actorId` (the user who authenticated).
 * - CREATE_FAMILY: the new family's id.
 * - CREATE_CHILD_ACCOUNT: the new child user's id.
 * - CREATE_SPENDING_REQUEST: the new spending request's id.
 * - APPROVE_SPENDING_REQUEST / DENY_SPENDING_REQUEST: the spending request id.
 * - CREATE_LOCATION_UPDATE: the new LocationUpdate row’s id (child actor).
 */
export async function logAudit(input: {
  actorId: string
  action: AuditActionEnum
  targetId?: string | null
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        targetId: input.targetId ?? null,
      },
    })
  } catch (err) {
    console.error('[audit/logAudit] create failed', {
      actorId: input.actorId,
      action: input.action,
      targetId: input.targetId,
    })
    console.error(err)
    throw err
  }
}

/** Use inside `prisma.$transaction` so user + audit stay atomic. */
export async function logAuditTx(
  tx: Prisma.TransactionClient,
  input: {
    actorId: string
    action: AuditActionEnum
    targetId?: string | null
  },
): Promise<void> {
  try {
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        targetId: input.targetId ?? null,
      },
    })
  } catch (err) {
    console.error('[audit/logAuditTx] create failed', {
      actorId: input.actorId,
      action: input.action,
      targetId: input.targetId,
    })
    console.error(err)
    throw err
  }
}
