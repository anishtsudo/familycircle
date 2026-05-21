import { Router } from 'express'
import { asyncHandler } from '../middleware/asyncHandler'
import { requireAuth } from '../middleware/auth.middleware'
import {
  requireChildUser,
  requireParentUser,
} from '../middleware/authorize.middleware'
import * as locationController from '../controllers/location.controller'

const router = Router()

router.post(
  '/',
  requireAuth,
  requireChildUser,
  asyncHandler(locationController.create),
)

router.get(
  '/sharing',
  requireAuth,
  requireChildUser,
  asyncHandler(locationController.getSharing),
)

router.patch(
  '/sharing',
  requireAuth,
  requireChildUser,
  asyncHandler(locationController.patchSharing),
)

router.get(
  '/children/latest',
  requireAuth,
  requireParentUser,
  asyncHandler(locationController.listLatestForChildren),
)

export default router
