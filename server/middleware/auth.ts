import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from '../db.ts';

// Ephemeral secure fallback per process when JWT_SECRET env var is unset
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET
    : EPHEMERAL_JWT_SECRET;
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: 'farmer' | 'buyer' | 'admin';
  preferred_language: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      preferred_language: user.preferred_language,
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

export function verifyToken(token: string): AuthUser {
  const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
  return decoded;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = verifyToken(token);
    const db = getDb();
    const row = db
      .prepare('SELECT id, email, name, role, preferred_language, is_active FROM users WHERE id = ?')
      .get(decoded.id) as (AuthUser & { is_active: number }) | undefined;

    if (!row || !row.is_active) {
      res.status(401).json({ error: 'Account is inactive or not found.' });
      return;
    }

    req.user = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      preferred_language: row.preferred_language,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = verifyToken(authHeader.slice(7).trim());
      req.user = decoded;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireRole(...allowedRoles: Array<'farmer' | 'buyer' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

// Simple sliding-window rate limiter for sensitive endpoints
const rateBuckets = new Map<string, number[]>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') {
      next();
      return;
    }
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}
