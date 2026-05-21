import type { NextFunction, Request, RequestHandler, Response } from 'express'

/** Wraps route handlers so rejected promises reach Express error middleware. */
export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}
