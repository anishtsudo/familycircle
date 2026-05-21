import type { RequestHandler } from 'express'
import { HttpError } from '../middleware/httpError'
import * as childService from '../services/child.service'
import { createChildBodySchema } from '../validation/child.schema'
import { familyIdParamSchema } from '../validation/family.schema'

export const create: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const { familyId } = familyIdParamSchema.parse(req.params)
  const body = createChildBodySchema.parse(req.body)
  const user = await childService.createChildAccount(
    req.user.id,
    familyId,
    body,
  )
  res.status(201).json({ user })
}
