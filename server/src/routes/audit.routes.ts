import { Router } from 'express'
import { asyncHandler } from '../middleware/asyncHandler'
import * as auditController from '../controllers/audit.controller'
import { requireAuth } from '../middleware/auth.middleware'
import { requireParentUser } from '../middleware/authorize.middleware'

const router = Router()

router.get(
  '/logs',
  requireAuth,
  requireParentUser,
  asyncHandler(auditController.listForParentViewer),
)

export default router
