import type { RequestHandler } from 'express'
import {
  createFamilyBodySchema,
  familyIdParamSchema,
} from '../validation/family.schema'
import * as familyService from '../services/family.service'
import { HttpError } from '../middleware/httpError'

export const listMine: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[families/listMine] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const families = await familyService.listFamiliesForParent(req.user.id)
    console.log('[families/listMine] success', {
      status: 200,
      count: families.length,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ families })
  } catch (err) {
    console.error('[families/listMine] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const create: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[families/create] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const body = createFamilyBodySchema.parse(req.body)
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const family = await familyService.createFamilyForParent(
      req.user.id,
      body.name,
    )
    console.log('[families/create] success', {
      status: 201,
      familyId: family.id,
      durationMs: Date.now() - t0,
    })
    res.status(201).json({ family })
  } catch (err) {
    console.error('[families/create] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const getById: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[families/getById] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId } = familyIdParamSchema.parse(req.params)
    const family = await familyService.getFamilyWithRelations(familyId)
    if (!family) {
      throw new HttpError(404, 'Not found')
    }
    console.log('[families/getById] success', {
      status: 200,
      familyId,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ family })
  } catch (err) {
    console.error('[families/getById] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const listMembers: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[families/listMembers] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId } = familyIdParamSchema.parse(req.params)
    const members = await familyService.listFamilyMembersWithUsers(familyId)
    console.log('[families/listMembers] success', {
      status: 200,
      familyId,
      memberCount: members.length,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ members })
  } catch (err) {
    console.error('[families/listMembers] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}
