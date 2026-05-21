import type { RequestHandler } from 'express'
import { HttpError } from '../middleware/httpError'
import { listAuditLogsVisibleToParent } from '../services/auditTimeline.service'
import { auditLogsQuerySchema } from '../validation/audit.schema'

/** Parent-only scoped audit timeline for households where the viewer is PARENT. */
export const listForParentViewer: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw new HttpError(401, 'Unauthorized')
    }
    const parsed = auditLogsQuerySchema.parse(req.query)
    const limit = parsed.limit ?? 50
    const logs = await listAuditLogsVisibleToParent({
      parentUserId: req.user.id,
      take: limit,
    })
    res.status(200).json({ logs, limit })
  } catch (err) {
    next(err)
  }
}
