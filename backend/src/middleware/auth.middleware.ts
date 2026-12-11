import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import type { UserRole } from '../types/express.js';

interface JwtPayloadClaims {
  sub?: unknown;
  email?: unknown;
  role?: unknown;
}

function isValidRole(role: unknown): role is UserRole {
  return role === 'user' || role === 'admin';
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Authentication token is required'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Authentication token is required'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayloadClaims;
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      !isValidRole(decoded.role)
    ) {
      next(new UnauthorizedError('Invalid authentication token'));
      return;
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

function requireRole(role: UserRole, message: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    if (req.user.role !== role) {
      next(new ForbiddenError(message));
      return;
    }

    next();
  };
}

export const requireAdmin = requireRole('admin', 'Admin access required');
export const requireUser = requireRole('user', 'Standard user account required to book tickets');
