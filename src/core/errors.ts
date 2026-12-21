export class SkillCenterError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: unknown

  constructor(code: string, message: string, status = 400, details?: unknown) {
    super(message)
    this.name = 'SkillCenterError'
    this.code = code
    this.status = status
    this.details = details
  }
}

export function toPublicError(error: unknown): {
  status: number
  body: { error: { code: string; message: string; details?: unknown } }
} {
  if (error instanceof SkillCenterError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
    }
  }
  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: error instanceof Error ? error.message : String(error),
      },
    },
  }
}
