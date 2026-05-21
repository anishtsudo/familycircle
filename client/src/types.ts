export type UserRole = 'PARENT' | 'CHILD'

export type PublicUser = {
  id: string
  email: string
  displayName: string
  role: UserRole
  createdAt: string
}

export type AuthSession = {
  token: string
  user: PublicUser
}

export type JwtAccessPayload = {
  sub: string
  role: UserRole
  iat?: number
  exp?: number
}

export type SpendingStatus = 'PENDING' | 'APPROVED' | 'DENIED'

/** Values persisted in Prisma `AuditAction` (`GET /api/audit/logs`). */
export type HouseholdAuditAction =
  | 'LOGIN'
  | 'REGISTER'
  | 'CREATE_FAMILY'
  | 'CREATE_CHILD_ACCOUNT'
  | 'CREATE_SPENDING_REQUEST'
  | 'APPROVE_SPENDING_REQUEST'
  | 'DENY_SPENDING_REQUEST'
  | 'CREATE_LOCATION_UPDATE'

/** Parent-visible audit row merged across households where the viewer is PARENT. */
export type HouseholdAuditLogEntry = {
  id: string
  createdAt: string
  action: HouseholdAuditAction
  label: string
  actor: { id: string; displayName: string }
  targetLabel: string | null
}

/** Row returned by `GET /api/families/:familyId/members`. */
export type FamilyMemberRow = {
  id: string
  userId: string
  familyId: string
  relationship: 'PARENT' | 'CHILD'
  createdAt: string
  user: PublicUser
}

/** Summary from `GET /api/families` (parent’s households). */
export type FamilySummary = {
  id: string
  name: string
  createdAt: string
}

export type SpendingRequest = {
  id: string
  familyId: string
  /** Child account that created the request (Prisma: `requesterId`). */
  requesterId: string
  amount: string | number
  description: string
  status: SpendingStatus
  reviewedAt?: string | null
  /** Parent who approved/denied when set (Prisma: `reviewerId`). */
  reviewerId?: string | null
  createdAt: string
  updatedAt?: string
}

/** One child’s latest shared location (`GET /api/locations/children/latest`). */
export type ChildLatestLocation = {
  userId: string
  displayName: string
  /** When false, parents never receive coordinates; `latest` is always null. */
  locationSharingEnabled: boolean
  latest: {
    latitude: number
    longitude: number
    city: string
    createdAt: string
  } | null
}
