import { Router } from 'express'
import { asyncHandler } from '../middleware/asyncHandler'
import { requireAuth } from '../middleware/auth.middleware'
import {
  requireChildMemberOfFamily,
  requireChildUser,
  requireFamilyMember,
  requireParentMemberOfFamily,
  requireParentUser,
} from '../middleware/authorize.middleware'
import * as familyController from '../controllers/family.controller'
import * as childController from '../controllers/child.controller'
import * as spendingRequestController from '../controllers/spendingRequest.controller'

const router = Router()

router.post(
  '/',
  requireAuth,
  requireParentUser,
  asyncHandler(familyController.create),
)

router.get(
  '/',
  requireAuth,
  requireParentUser,
  asyncHandler(familyController.listMine),
)

router.get(
  '/:familyId/members',
  requireAuth,
  requireFamilyMember,
  asyncHandler(familyController.listMembers),
)

router.get(
  '/:familyId/spending-requests',
  requireAuth,
  requireFamilyMember,
  asyncHandler(spendingRequestController.list),
)

router.get(
  '/:familyId',
  requireAuth,
  requireFamilyMember,
  asyncHandler(familyController.getById),
)

router.post(
  '/:familyId/children',
  requireAuth,
  requireParentUser,
  requireParentMemberOfFamily,
  asyncHandler(childController.create),
)

router.post(
  '/:familyId/spending-requests',
  requireAuth,
  requireChildUser,
  requireChildMemberOfFamily,
  asyncHandler(spendingRequestController.create),
)

router.post(
  '/:familyId/spending-requests/:requestId/approve',
  requireAuth,
  requireParentUser,
  requireParentMemberOfFamily,
  asyncHandler(spendingRequestController.approve),
)

router.post(
  '/:familyId/spending-requests/:requestId/deny',
  requireAuth,
  requireParentUser,
  requireParentMemberOfFamily,
  asyncHandler(spendingRequestController.deny),
)

export default router
