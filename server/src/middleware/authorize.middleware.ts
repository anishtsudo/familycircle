import { FamilyRelationship, UserRole } from '@prisma/client'
import type { RequestHandler } from 'express'
import { prisma } from '../prisma/client'
import { familyIdParamSchema } from '../validation/family.schema'
import { HttpError } from './httpError'

export const requireParentUser: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new HttpError(401, 'Unauthorized'))
    return
  }
  if (req.user.role !== UserRole.PARENT) {
    next(new HttpError(403, 'Forbidden'))
    return
  }
  next()
}

export const requireChildUser: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new HttpError(401, 'Unauthorized'))
    return
  }
  if (req.user.role !== UserRole.CHILD) {
    next(new HttpError(403, 'Forbidden'))
    return
  }
  next()
}

export const requireFamilyMember: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.user) {
      next(new HttpError(401, 'Unauthorized'))
      return
    }
    const parsed = familyIdParamSchema.safeParse(req.params)
    if (!parsed.success) {
      next(parsed.error)
      return
    }
    const { familyId } = parsed.data
    const membership = await prisma.familyMember.findFirst({
      where: {
        userId: req.user.id,
        familyId,
      },
    })
    if (!membership) {
      next(new HttpError(403, 'Forbidden'))
      return
    }
    req.familyMembership = membership
    next()
  } catch (err) {
    next(err)
  }
}

export const requireChildMemberOfFamily: RequestHandler = async (
  req,
  _res,
  next,
) => {
  try {
    if (!req.user) {
      next(new HttpError(401, 'Unauthorized'))
      return
    }
    const parsed = familyIdParamSchema.safeParse(req.params)
    if (!parsed.success) {
      next(parsed.error)
      return
    }
    const { familyId } = parsed.data
    const membership = await prisma.familyMember.findFirst({
      where: {
        userId: req.user.id,
        familyId,
        relationship: FamilyRelationship.CHILD,
      },
    })
    if (!membership) {
      next(new HttpError(403, 'Forbidden'))
      return
    }
    req.familyMembership = membership
    next()
  } catch (err) {
    next(err)
  }
}

export const requireParentMemberOfFamily: RequestHandler = async (
  req,
  _res,
  next,
) => {
  try {
    if (!req.user) {
      next(new HttpError(401, 'Unauthorized'))
      return
    }
    const parsed = familyIdParamSchema.safeParse(req.params)
    if (!parsed.success) {
      next(parsed.error)
      return
    }
    const { familyId } = parsed.data
    const membership = await prisma.familyMember.findFirst({
      where: {
        userId: req.user.id,
        familyId,
        relationship: FamilyRelationship.PARENT,
      },
    })
    if (!membership) {
      next(new HttpError(403, 'Forbidden'))
      return
    }
    req.familyMembership = membership
    next()
  } catch (err) {
    next(err)
  }
}
