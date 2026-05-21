import type { RequestHandler } from 'express'
import {
  createSpendingRequestBodySchema,
  listSpendingRequestsParamsSchema,
  spendingRequestIdParamSchema,
} from '../validation/spendingRequest.schema'
import * as spendingRequestService from '../services/spendingRequest.service'
import { HttpError } from '../middleware/httpError'

export const create: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[spending/create] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId } = listSpendingRequestsParamsSchema.parse(req.params)
    const body = createSpendingRequestBodySchema.parse(req.body)
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const spendingRequest = await spendingRequestService.createSpendingRequest({
      familyId,
      requesterId: req.user.id,
      amount: body.amount,
      description: body.description,
    })
    console.log('[spending/create] success', {
      status: 201,
      familyId,
      requestId: spendingRequest.id,
      durationMs: Date.now() - t0,
    })
    res.status(201).json({ spendingRequest })
  } catch (err) {
    console.error('[spending/create] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const list: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[spending/list] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId } = listSpendingRequestsParamsSchema.parse(req.params)
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const spendingRequests =
      await spendingRequestService.listSpendingRequestsForMember({
        familyId,
        userId: req.user.id,
        role: req.user.role,
      })
    console.log('[spending/list] success', {
      status: 200,
      familyId,
      count: spendingRequests.length,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ spendingRequests })
  } catch (err) {
    console.error('[spending/list] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const approve: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[spending/approve] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId, requestId } = spendingRequestIdParamSchema.parse(
      req.params,
    )
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const spendingRequest = await spendingRequestService.approveSpendingRequest(
      {
        familyId,
        requestId,
        parentUserId: req.user.id,
      },
    )
    console.log('[spending/approve] success', {
      status: 200,
      requestId,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ spendingRequest })
  } catch (err) {
    console.error('[spending/approve] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const deny: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[spending/deny] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const { familyId, requestId } = spendingRequestIdParamSchema.parse(
      req.params,
    )
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const spendingRequest = await spendingRequestService.denySpendingRequest({
      familyId,
      requestId,
      parentUserId: req.user.id,
    })
    console.log('[spending/deny] success', {
      status: 200,
      requestId,
      durationMs: Date.now() - t0,
    })
    res.status(200).json({ spendingRequest })
  } catch (err) {
    console.error('[spending/deny] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}
