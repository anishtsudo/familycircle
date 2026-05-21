import { AuditAction, FamilyRelationship, UserRole } from '@prisma/client'
import { HttpError } from '../middleware/httpError'
import { prisma } from '../prisma/client'
import { logAuditTx } from './audit.service'

export async function createLocationUpdate(
  childUserId: string,
  input: { latitude: number; longitude: number; city: string },
) {
  const prefs = await prisma.user.findUnique({
    where: { id: childUserId },
    select: { locationSharingEnabled: true },
  })
  if (!prefs) {
    throw new HttpError(404, 'User not found')
  }
  if (!prefs.locationSharingEnabled) {
    throw new HttpError(
      403,
      'Location sharing is turned off. Enable it on your dashboard to share a snapshot.',
    )
  }
  const city = input.city.trim() || 'Unknown'
  return prisma.$transaction(async (tx) => {
    const row = await tx.locationUpdate.create({
      data: {
        userId: childUserId,
        latitude: input.latitude,
        longitude: input.longitude,
        city,
      },
    })
    await logAuditTx(tx, {
      actorId: childUserId,
      action: AuditAction.CREATE_LOCATION_UPDATE,
      targetId: row.id,
    })
    return row
  })
}

export type ChildLatestLocationRow = {
  userId: string
  displayName: string
  /** Child’s current preference. When false, `latest` is always null for parents. */
  locationSharingEnabled: boolean
  latest: {
    latitude: number
    longitude: number
    city: string
    createdAt: string
  } | null
}

export async function getLocationSharingEnabled(userId: string): Promise<boolean> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { locationSharingEnabled: true },
  })
  if (!row) {
    throw new HttpError(404, 'User not found')
  }
  return row.locationSharingEnabled
}

export async function setLocationSharingEnabled(
  userId: string,
  enabled: boolean,
): Promise<boolean> {
  const row = await prisma.user.update({
    where: { id: userId },
    data: { locationSharingEnabled: enabled },
    select: { locationSharingEnabled: true },
  })
  return row.locationSharingEnabled
}

/**
 * Latest location for each child that shares a household with this parent.
 */
export async function listLatestChildLocationsForParent(
  parentUserId: string,
): Promise<ChildLatestLocationRow[]> {
  const parentMemberships = await prisma.familyMember.findMany({
    where: {
      userId: parentUserId,
      relationship: FamilyRelationship.PARENT,
    },
    select: { familyId: true },
  })
  const familyIds = parentMemberships.map((m) => m.familyId)
  if (familyIds.length === 0) {
    return []
  }

  const childMemberships = await prisma.familyMember.findMany({
    where: {
      familyId: { in: familyIds },
      relationship: FamilyRelationship.CHILD,
    },
    select: { userId: true },
  })
  const childIds = [...new Set(childMemberships.map((r) => r.userId))]
  if (childIds.length === 0) {
    return []
  }

  const users = await prisma.user.findMany({
    where: {
      id: { in: childIds },
      role: UserRole.CHILD,
    },
    select: { id: true, displayName: true, locationSharingEnabled: true },
    orderBy: { displayName: 'asc' },
  })

  const allUpdates = await prisma.locationUpdate.findMany({
    where: { userId: { in: childIds } },
    orderBy: { createdAt: 'desc' },
  })

  const latestByUser = new Map<
    string,
    { latitude: number; longitude: number; city: string; createdAt: Date }
  >()
  for (const row of allUpdates) {
    if (!latestByUser.has(row.userId)) {
      latestByUser.set(row.userId, {
        latitude: row.latitude,
        longitude: row.longitude,
        city: row.city,
        createdAt: row.createdAt,
      })
    }
  }

  return users.map((u) => {
    const hit = latestByUser.get(u.id)
    const sharingOn = u.locationSharingEnabled
    return {
      userId: u.id,
      displayName: u.displayName,
      locationSharingEnabled: sharingOn,
      latest:
        sharingOn && hit
          ? {
              latitude: hit.latitude,
              longitude: hit.longitude,
              city: hit.city,
              createdAt: hit.createdAt.toISOString(),
            }
          : null,
    }
  })
}
