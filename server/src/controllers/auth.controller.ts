import type { RequestHandler } from 'express'
import { loginBodySchema, registerBodySchema } from '../validation/auth.schema'
import * as authService from '../services/auth.service'
import { HttpError } from '../middleware/httpError'

export const register: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[auth/register] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const body = registerBodySchema.parse(req.body)
    console.log('[auth/register] validation ok', {
      email: body.email.trim().toLowerCase(),
      displayNameLength: body.displayName.trim().length,
      passwordLength: body.password.length,
    })

    const result = await authService.registerParent(body)

    console.log('[auth/register] success', {
      status: 201,
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      tokenIssuedChars: typeof result.token === 'string' ? result.token.length : 0,
      durationMs: Date.now() - t0,
    })
    res.status(201).json(result)
  } catch (err) {
    console.error('[auth/register] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

export const login: RequestHandler = async (req, res, next) => {
  const t0 = Date.now()
  console.log('[auth/login] controller start', {
    ip: req.ip ?? req.socket?.remoteAddress,
    path: req.path,
  })
  try {
    const body = loginBodySchema.parse(req.body)
    console.log('[auth/login] validation ok', {
      email: body.email.trim().toLowerCase(),
      passwordLength: body.password.length,
    })

    const result = await authService.login(body)

    console.log('[auth/login] success', {
      status: 200,
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      tokenIssuedChars: typeof result.token === 'string' ? result.token.length : 0,
      durationMs: Date.now() - t0,
    })
    res.status(200).json(result)
  } catch (err) {
    console.error('[auth/login] controller failure', {
      durationMs: Date.now() - t0,
      err,
    })
    next(err)
  }
}

/** Returns the authenticated user for a valid Bearer token (session introspection). */
export const me: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const user = await authService.getPublicUserForAuthenticatedSession(
    req.user.id,
    req.user.role,
  )
  res.status(200).json({ user })
}
