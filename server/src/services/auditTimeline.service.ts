import { AuditAction } from '@prisma/client'
import { prisma } from '../prisma/client'

export type AuditLogPublicRow = {
  id: string
  createdAt: string
  action: AuditAction
  /** Human-readable summary for the activity column. */
  label: string
  actor: { id: string; displayName: string }
  /** Extra context where helpful (amount, memo, city, household name…). */
  targetLabel: string | null
}

function shortenMemo(s: string, max = 72): string {
  const t = s.trim().replace(/\s+/g, ' ')
  return t.length <= max ? t : `${t.slice(0, Math.max(max - 1, 3))}…`
}

export function verbForAuditAction(action: AuditAction): string {
  switch (action) {
    case AuditAction.LOGIN:
      return 'Signed in'
    case AuditAction.REGISTER:
      return 'Registered'
    case AuditAction.CREATE_FAMILY:
      return 'Created household'
    case AuditAction.CREATE_CHILD_ACCOUNT:
      return 'Added child account'
    case AuditAction.CREATE_SPENDING_REQUEST:
      return 'Submitted spending request'
    case AuditAction.APPROVE_SPENDING_REQUEST:
      return 'Approved spending request'
    case AuditAction.DENY_SPENDING_REQUEST:
      return 'Denied spending request'
    case AuditAction.CREATE_LOCATION_UPDATE:
      return 'Shared location'
    default: {
      const _exhaustive: never = action
      return String(_exhaustive)
    }
  }
}

type RawAuditRow = {
  id: string
  actorId: string
  action: string
  targetId: string | null
  createdAt: Date
}

function isAuditAction(v: string): v is AuditAction {
  return (Object.values(AuditAction) as string[]).includes(v)
}

/**
 * Rows from `AuditLog` that belong to households where `parentUserId` is PARENT.
 * Enforced in SQL — no cross-household leakage when the JWT parent is honest.
 */
export async function listAuditLogsVisibleToParent(opts: {
  parentUserId: string
  take: number
}): Promise<AuditLogPublicRow[]> {
  const { parentUserId, take } = opts
  const capped = Math.min(Math.max(Math.floor(take), 1), 100)

  const rawRows = await prisma.$queryRaw<RawAuditRow[]>`
SELECT al.id,
       al."actorId",
       al.action::text AS action,
       al."targetId",
       al."createdAt"
FROM "AuditLog" al
WHERE (
  al.action IN ('LOGIN', 'REGISTER')
  AND EXISTS (
    SELECT 1
    FROM "FamilyMember" fm_parent
    INNER JOIN "FamilyMember" fm_member ON fm_member."familyId" = fm_parent."familyId"
    WHERE fm_parent."userId" = ${parentUserId}::uuid
      AND fm_parent.relationship = 'PARENT'
      AND fm_member."userId" = al."actorId"
  )
)
OR (
  al.action = 'CREATE_FAMILY'
  AND al."targetId" IN (
    SELECT fm."familyId"
    FROM "FamilyMember" fm
    WHERE fm."userId" = ${parentUserId}::uuid
      AND fm.relationship = 'PARENT'
  )
)
OR (
  al.action = 'CREATE_CHILD_ACCOUNT'
  AND EXISTS (
    SELECT 1
    FROM "FamilyMember" fm_parent
    INNER JOIN "FamilyMember" fm_child ON fm_child."familyId" = fm_parent."familyId"
    WHERE fm_parent."userId" = ${parentUserId}::uuid
      AND fm_parent.relationship = 'PARENT'
      AND fm_child.relationship = 'CHILD'
      AND fm_child."userId" = al."targetId"
  )
)
OR (
  al.action IN (
    'CREATE_SPENDING_REQUEST',
    'APPROVE_SPENDING_REQUEST',
    'DENY_SPENDING_REQUEST'
  )
  AND EXISTS (
    SELECT 1
    FROM "SpendingRequest" sr
    INNER JOIN "FamilyMember" fm ON fm."familyId" = sr."familyId"
    WHERE sr.id = al."targetId"
      AND fm."userId" = ${parentUserId}::uuid
      AND fm.relationship = 'PARENT'
  )
)
OR (
  al.action = 'CREATE_LOCATION_UPDATE'
  AND EXISTS (
    SELECT 1
    FROM "LocationUpdate" lu
    INNER JOIN "FamilyMember" fm_child ON fm_child."userId" = lu."userId"
    INNER JOIN "FamilyMember" fm_parent ON fm_parent."familyId" = fm_child."familyId"
    WHERE lu.id = al."targetId"
      AND fm_child.relationship = 'CHILD'
      AND fm_parent."userId" = ${parentUserId}::uuid
      AND fm_parent.relationship = 'PARENT'
  )
)
ORDER BY al."createdAt" DESC
LIMIT ${capped}`

  if (rawRows.length === 0) {
    return []
  }

  const actorIds = [...new Set(rawRows.map((r) => r.actorId))]
  const actors = await prisma.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, displayName: true },
  })
  const actorNameById = new Map(actors.map((u) => [u.id, u.displayName]))

  const familyTargetIds = rawRows
    .filter((r) => r.targetId && isAuditAction(r.action) && r.action === AuditAction.CREATE_FAMILY)
    .map((r) => r.targetId!) as string[]
  const spendingTargetIds = rawRows
    .filter((r) => {
      if (!r.targetId || !isAuditAction(r.action)) return false
      return (
        r.action === AuditAction.CREATE_SPENDING_REQUEST ||
        r.action === AuditAction.APPROVE_SPENDING_REQUEST ||
        r.action === AuditAction.DENY_SPENDING_REQUEST
      )
    })
    .map((r) => r.targetId!) as string[]
  const childUserTargetIds = rawRows
    .filter((r) => r.targetId && isAuditAction(r.action) && r.action === AuditAction.CREATE_CHILD_ACCOUNT)
    .map((r) => r.targetId!) as string[]
  const locationTargetIds = rawRows
    .filter((r) => r.targetId && isAuditAction(r.action) && r.action === AuditAction.CREATE_LOCATION_UPDATE)
    .map((r) => r.targetId!) as string[]

  const [families, spendRows, children, locations] = await Promise.all([
    prisma.family.findMany({
      where: { id: { in: familyTargetIds } },
      select: { id: true, name: true },
    }),
    prisma.spendingRequest.findMany({
      where: { id: { in: spendingTargetIds } },
      select: { id: true, amount: true, description: true },
    }),
    prisma.user.findMany({
      where: { id: { in: childUserTargetIds } },
      select: { id: true, displayName: true },
    }),
    prisma.locationUpdate.findMany({
      where: { id: { in: locationTargetIds } },
      select: { id: true, city: true },
    }),
  ])

  const familyNameById = new Map(families.map((f) => [f.id, f.name]))
  const spendingById = new Map(
    spendRows.map((sr) => [
      sr.id,
      {
        amount: sr.amount.toString(),
        description: sr.description,
      },
    ]),
  )
  const childNameById = new Map(children.map((c) => [c.id, c.displayName]))
  const locationCityById = new Map(locations.map((l) => [l.id, l.city]))

  return rawRows.flatMap((r): AuditLogPublicRow[] => {
    if (!isAuditAction(r.action)) {
      return []
    }
    const action = r.action
    const actorName =
      actorNameById.get(r.actorId)?.trim() || 'Unknown member'
    const verb = verbForAuditAction(action)
    let targetLabel: string | null = null
    switch (action) {
      case AuditAction.CREATE_FAMILY:
        if (r.targetId && familyNameById.has(r.targetId)) {
          targetLabel = familyNameById.get(r.targetId) ?? null
        }
        break
      case AuditAction.CREATE_CHILD_ACCOUNT:
        if (r.targetId && childNameById.has(r.targetId)) {
          targetLabel = childNameById.get(r.targetId) ?? null
        }
        break
      case AuditAction.CREATE_SPENDING_REQUEST:
      case AuditAction.APPROVE_SPENDING_REQUEST:
      case AuditAction.DENY_SPENDING_REQUEST:
        if (r.targetId) {
          const sr = spendingById.get(r.targetId)
          if (sr) {
            targetLabel = `$${sr.amount} — ${shortenMemo(sr.description)}`
          }
        }
        break
      case AuditAction.CREATE_LOCATION_UPDATE:
        if (r.targetId && locationCityById.has(r.targetId)) {
          const city = locationCityById.get(r.targetId)?.trim()
          targetLabel = city || null
        }
        break
      case AuditAction.LOGIN:
      case AuditAction.REGISTER:
        targetLabel = null
        break
      default:
        break
    }

    let label = verb
    if (targetLabel && action !== AuditAction.CREATE_LOCATION_UPDATE) {
      label = `${verb}: ${targetLabel}`
    } else if (targetLabel && action === AuditAction.CREATE_LOCATION_UPDATE) {
      label = `${verb} (${targetLabel})`
    }

    return [
      {
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        action,
        label,
        actor: { id: r.actorId, displayName: actorName },
        targetLabel,
      },
    ]
  })
}
