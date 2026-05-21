import { Prisma } from '@prisma/client'
import type { NextFunction, Request, Response } from 'express'
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken'
import { ZodError } from 'zod'
import { GENERIC_SERVER_MESSAGE } from './errorMessages'
import { HttpError } from './httpError'

const isProd = () => process.env.NODE_ENV === 'production'

function sanitizeDevDetail(message: string, maxLen = 800): string {
  const condensed = message.replace(/\s+/g, ' ').trim()
  return condensed.slice(0, maxLen)
}

function devDetailFromUnknown(err: unknown): string | undefined {
  if (isProd()) return undefined
  if (err instanceof Error) return sanitizeDevDetail(`${err.name}: ${err.message}`)
  return sanitizeDevDetail(String(err))
}

type JsonBody = {
  message: string
  code?: string
  issues?: ReturnType<ZodError['flatten']>
  detail?: string
}

function jsonResponse(res: Response, status: number, body: JsonBody): void {
  const payload = { ...body }
  if (payload.detail !== undefined && isProd()) {
    delete payload.detail
  }
  res.status(status).json(payload)
}

function logServerError(routeHint: string, err: unknown): void {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(routeHint, {
      prismaCode: err.code,
      meta: err.meta,
      message: err.message,
    })
    return
  }
  if (err instanceof Prisma.PrismaClientValidationError) {
    console.error(routeHint, { prismaValidation: err.message })
    return
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error(routeHint, { prismaInit: err.message })
    return
  }
  if (err instanceof Prisma.PrismaClientRustPanicError) {
    console.error(routeHint, { prismaPanic: err.message })
    return
  }
  if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    console.error(routeHint, { prismaUnknownRequest: err.message })
    return
  }
  if (err instanceof Error) {
    console.error(routeHint, {
      name: err.name,
      message: err.message,
      stack: err.stack,
    })
    return
  }
  console.error(routeHint, err)
}

function isEmailUniqueViolation(err: Prisma.PrismaClientKnownRequestError): boolean {
  if (err.code !== 'P2002') return false
  const target = err.meta?.target
  if (!target) return false
  const parts = Array.isArray(target)
    ? target.map((x) => String(x).toLowerCase())
    : typeof target === 'string'
      ? [target.toLowerCase()]
      : []
  return parts.some((p) => p.includes('email'))
}

function prismaKnownRequestStatus(err: Prisma.PrismaClientKnownRequestError): number {
  const map: Partial<Record<string, number>> = {
    P2002: 409,
    P2003: 400,
    P2025: 404,
    P2014: 400,
    P2011: 400,
  }
  return map[err.code] ?? 400
}

function clientMessageForPrismaKnown(
  err: Prisma.PrismaClientKnownRequestError,
): { message: string; code?: string } {
  if (err.code === 'P2002') {
    if (isEmailUniqueViolation(err)) {
      return { message: 'An account with this email already exists', code: 'DUPLICATE_EMAIL' }
    }
    return { message: 'This conflicts with existing data.', code: 'UNIQUE_VIOLATION' }
  }
  if (err.code === 'P2003') {
    return { message: 'Invalid reference.', code: 'FOREIGN_KEY_VIOLATION' }
  }
  if (err.code === 'P2025') {
    return { message: 'That record was not found.', code: 'NOT_FOUND' }
  }
  return { message: GENERIC_SERVER_MESSAGE, code: 'DATABASE_ERROR' }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const hint = `[error] ${req.method} ${req.path}`

  if (err instanceof ZodError) {
    jsonResponse(res, 400, {
      message: 'Validation error',
      code: 'VALIDATION_ERROR',
      issues: err.flatten(),
    })
    return
  }

  if (err instanceof JsonWebTokenError || err instanceof TokenExpiredError) {
    jsonResponse(res, 401, { message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logServerError(hint, err)
    const { message, code } = clientMessageForPrismaKnown(err)
    const status = prismaKnownRequestStatus(err)
    jsonResponse(res, status, {
      message,
      code,
      detail: devDetailFromUnknown(err),
    })
    return
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    logServerError(hint, err)
    jsonResponse(res, 400, {
      message: GENERIC_SERVER_MESSAGE,
      code: 'DATABASE_VALIDATION',
      detail: devDetailFromUnknown(err),
    })
    return
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logServerError(hint, err)
    jsonResponse(res, 503, {
      message: 'Service temporarily unavailable. Please try again.',
      code: 'DATABASE_UNAVAILABLE',
      detail: devDetailFromUnknown(err),
    })
    return
  }

  if (
    err instanceof Prisma.PrismaClientRustPanicError ||
    err instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    logServerError(hint, err)
    jsonResponse(res, 503, {
      message: GENERIC_SERVER_MESSAGE,
      code: 'DATABASE_ERROR',
      detail: devDetailFromUnknown(err),
    })
    return
  }

  if (err instanceof HttpError) {
    if (err.statusCode >= 500) {
      logServerError(hint, err)
    }
    const body: JsonBody = {
      message:
        isProd() && err.statusCode >= 500 && !err.exposeMessageInProduction
          ? GENERIC_SERVER_MESSAGE
          : err.message,
      code: err.code,
    }
    if (!isProd() && err.statusCode >= 500 && !err.exposeMessageInProduction) {
      body.detail = sanitizeDevDetail(err.message)
    }
    jsonResponse(res, err.statusCode, body)
    return
  }

  logServerError(hint, err)
  jsonResponse(res, 500, {
    message: isProd() ? GENERIC_SERVER_MESSAGE : err instanceof Error ? err.message : GENERIC_SERVER_MESSAGE,
    code: 'INTERNAL_ERROR',
    detail: isProd() ? undefined : devDetailFromUnknown(err),
  })
}
