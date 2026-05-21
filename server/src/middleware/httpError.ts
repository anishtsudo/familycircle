export type HttpErrorOptions = {
  /** Stable optional API code exposed to JSON clients alongside `message`. */
  code?: string
  /**
   * When false and `NODE_ENV===production'` with status ≥ 500, responses use a generic message
   * (logged in full server-side).
   */
  exposeMessageInProduction?: boolean
}

export class HttpError extends Error {
  public readonly code?: string
  /** When false (default for server errors ≥500), suppress internal message body in production. */
  public readonly exposeMessageInProduction: boolean

  constructor(
    public readonly statusCode: number,
    message: string,
    options?: HttpErrorOptions,
  ) {
    super(message)
    this.name = 'HttpError'
    this.code = options?.code
    const status = statusCode
    this.exposeMessageInProduction =
      options?.exposeMessageInProduction ??
      (typeof status === 'number' ? status >= 400 && status < 500 : true)
  }
}
