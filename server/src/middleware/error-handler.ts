import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

interface PgErrorShape {
  code?: string;
  constraint?: string;
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
    return;
  }

  const pgErr = (err as { cause?: PgErrorShape })?.cause ?? (err as PgErrorShape);
  if (pgErr?.code === '23505') {
    res.status(409).json({
      error: {
        code: 'UNIQUE_CONFLICT',
        message: 'A conflicting record already exists.',
      },
    });
    return;
  }
  if (pgErr?.code === '23503') {
    res.status(400).json({
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced record does not exist.',
      },
    });
    return;
  }
  if (pgErr?.code === '22P02') {
    res.status(400).json({
      error: {
        code: 'INVALID_INPUT',
        message: 'Invalid identifier or value format.',
      },
    });
    return;
  }

  logger.error('Unhandled request error', {
    method: req.method,
    path: req.path,
    error: err instanceof Error ? err.message : 'Unknown error',
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}
