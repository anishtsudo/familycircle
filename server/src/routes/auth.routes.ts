import { Router } from 'express'
import type { NextFunction, Request, Response } from 'express'
import { asyncHandler } from '../middleware/asyncHandler'
import { requireAuth } from '../middleware/auth.middleware'
import * as authController from '../controllers/auth.controller'

const router = Router()

function debugAuthIngress(
  route: '/register' | '/login',
): (req: Request, _res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    const contentLengthRaw = req.headers['content-length']
    const safe = {
      route,
      method: req.method,
      path: req.path,
      originalUrl: req.originalUrl.slice(0, 200),
      ip: req.ip ?? req.socket?.remoteAddress,
      forwardedFor: req.headers['x-forwarded-for']
        ? String(req.headers['x-forwarded-for']).slice(0, 80)
        : undefined,
      contentType: req.headers['content-type'],
      contentLength:
        typeof contentLengthRaw === 'string'
          ? Number.parseInt(contentLengthRaw, 10)
          : undefined,
      userAgent: req.headers['user-agent']
        ? String(req.headers['user-agent']).slice(0, 160)
        : undefined,
    }
    console.log('[auth] request ingress', safe)
    next()
  }
}

router.post('/register', debugAuthIngress('/register'), asyncHandler(authController.register))

router.post('/login', debugAuthIngress('/login'), asyncHandler(authController.login))

router.get('/me', requireAuth, asyncHandler(authController.me))

/** Logs auth failures once per request before the global `errorHandler`. */
router.use((err: unknown, req: Request, _res: Response, next: NextFunction) => {
  console.error('[auth/routes] error', {
    method: req.method,
    path: req.path,
    originalUrl: req.originalUrl.slice(0, 200),
  })
  console.error(err)
  next(err)
})

export default router
