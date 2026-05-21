import { AuditAction, Prisma, UserRole } from '@prisma/client'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { prisma } from '../prisma/client'
import { HttpError } from '../middleware/httpError'
import { hashPassword, verifyPassword } from './password'
import { userPublicSelect } from './user.select'
import { logAudit, logAuditTx } from './audit.service'

export type UserPublic = Prisma.UserGetPayload<{ select: typeof userPublicSelect }>

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new HttpError(500, 'Server misconfigured: JWT_SECRET is not set', {
      code: 'SERVER_MISCONFIGURED',
    })
  }
  return secret
}

/** Issues an access JWT. Throws `HttpError` if signing fails so the caller can map to HTTP. */
export function signAccessToken(userId: string, role: UserRole): string {
  try {
    const expiresIn =
      process.env.JWT_EXPIRES_IN?.trim().replace(/;$/, '') || '7d'
    const options: SignOptions = {
      expiresIn: expiresIn as SignOptions['expiresIn'],
    }
    const payload = { sub: userId, role }
    return jwt.sign(payload, getJwtSecret(), options)
  } catch (err) {
    console.error('[auth/signAccessToken] JWT sign failed', err)
    throw new HttpError(500, 'Could not issue session token', {
      code: 'TOKEN_ISSUE',
      exposeMessageInProduction: true,
    })
  }
}

export async function registerParent(input: {
  email: string
  password: string
  displayName: string
}): Promise<{ user: UserPublic; token: string }> {
  const normalizedEmail = input.email.trim().toLowerCase()

  let hashed: string
  try {
    hashed = await hashPassword(input.password)
  } catch (err) {
    console.error('[auth/registerParent] password hashing failed', err)
    throw new HttpError(
      400,
      'Unable to process password. Try a shorter password (bcrypt limit is 72 bytes).',
    )
  }

  let user: UserPublic
  try {
    user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: normalizedEmail,
          password: hashed,
          displayName: input.displayName.trim(),
          role: UserRole.PARENT,
        },
        select: userPublicSelect,
      })
      await logAuditTx(tx, {
        actorId: created.id,
        action: AuditAction.REGISTER,
        targetId: created.id,
      })
      return created
    })
  } catch (err) {
    console.error('[auth/registerParent] prisma transaction failed', err)
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      console.error('[auth/registerParent] prisma known request', {
        code: err.code,
        meta: err.meta,
      })
    }
    throw err
  }

  try {
    const token = signAccessToken(user.id, user.role)
    return { user, token }
  } catch (err) {
    console.error(
      '[auth/registerParent] JWT issue after user persisted — user id:',
      user.id,
      err,
    )
    throw err
  }
}

export async function login(input: {
  email: string
  password: string
}): Promise<{ user: UserPublic; token: string }> {
  const email = input.email.trim().toLowerCase()

  let user
  try {
    user = await prisma.user.findUnique({
      where: { email },
    })
  } catch (err) {
    console.error('[auth/login] prisma user lookup failed', { email }, err)
    throw err
  }
  if (!user) {
    throw new HttpError(401, 'Invalid credentials')
  }

  try {
    const ok = await verifyPassword(input.password, user.password)
    if (!ok) {
      throw new HttpError(401, 'Invalid credentials')
    }
  } catch (err) {
    if (err instanceof HttpError) throw err
    console.error('[auth/login] password verification failed unexpectedly', err)
    throw new HttpError(401, 'Invalid credentials')
  }

  let token: string
  try {
    token = signAccessToken(user.id, user.role)
  } catch (err) {
    console.error('[auth/login] token issue', err)
    throw err
  }

  try {
    await logAudit({
      actorId: user.id,
      action: AuditAction.LOGIN,
      targetId: user.id,
    })
  } catch (auditErr) {
    /** Auth already succeeded — do not fail the HTTP response because audit writes can break deploys (missing table, etc.). */
    console.error('[auth/login] audit log failed after successful credential check', auditErr)
  }

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      createdAt: user.createdAt,
    },
  }
}

/** Loads the current user for an already-verified JWT (used by `GET /api/auth/me`). */
export async function getPublicUserForAuthenticatedSession(
  userId: string,
  tokenRole: UserRole,
): Promise<UserPublic> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userPublicSelect,
  })
  if (!user) {
    throw new HttpError(401, 'Unauthorized')
  }
  if (user.role !== tokenRole) {
    throw new HttpError(401, 'Unauthorized')
  }
  return user
}
