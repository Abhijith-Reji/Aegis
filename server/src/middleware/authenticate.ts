import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { db } from '../db/index.js';
import { users, type UserRole } from '../db/schema.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayloadShape {
  sub?: string;
  role?: UserRole;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw unauthorized('Missing authentication token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw unauthorized('Missing authentication token');
    }

    let decoded: JwtPayloadShape;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayloadShape;
    } catch {
      throw unauthorized('Invalid or expired session token');
    }

    if (!decoded.sub) {
      throw unauthorized('Invalid session token payload');
    }

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
      })
      .from(users)
      .where(eq(users.id, decoded.sub))
      .limit(1);

    const user = rows[0];
    if (!user) {
      throw unauthorized('Account no longer exists');
    }
    if (user.status !== 'active') {
      throw forbidden('Account is deactivated. Contact a clinic administrator.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(forbidden());
      return;
    }
    next();
  };
}
