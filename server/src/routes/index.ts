import { Router } from 'express'
import auditRoutes from './audit.routes'
import authRoutes from './auth.routes'
import familyRoutes from './family.routes'
import locationRoutes from './location.routes'

const router = Router()

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' })
})

router.use('/auth', authRoutes)
router.use('/audit', auditRoutes)
router.use('/families', familyRoutes)
router.use('/locations', locationRoutes)

export default router
