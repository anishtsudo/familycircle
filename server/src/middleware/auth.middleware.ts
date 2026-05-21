import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import type { UserRole } from '@prisma/client'
import { HttpError } from './httpError'

export const requireAuth: RequestHandler = (req, _res, next) => {
  try {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new HttpError(401, 'Unauthorized')
    }
    const token = header.slice('Bearer '.length).trim()
    const secret = process.env.JWT_SECRET
    if (!secret) {
      throw new Error('JWT_SECRET is required')
    }
    const decoded = jwt.verify(token, secret) as jwt.JwtPayload & {
      role?: UserRole
    }
    const sub = decoded.sub
    const role = decoded.role
    if (typeof sub !== 'string' || !sub) {
      throw new HttpError(401, 'Unauthorized')
    }
    if (role !== 'PARENT' && role !== 'CHILD') {
      throw new HttpError(401, 'Unauthorized')
    }
    req.user = { id: sub, role }
    next()
  } catch (err) {
    if (err instanceof HttpError) {
      next(err)
      return
    }
    next(err)
  }
}
