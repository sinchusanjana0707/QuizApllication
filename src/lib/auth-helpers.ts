import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq, and, gt } from 'drizzle-orm';
import { adminAuth } from './firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, userSessions } from '../db/schema.ts';

export type SafeUser = {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'student' | 'teacher';
  usn: string | null;
  department: string;
  semester: number | null;
  createdAt: Date;
};

export interface AuthRequest extends Request {
  currentUser?: SafeUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function toSafeUser(row: typeof users.$inferSelect): SafeUser {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    fullName: row.fullName,
    role: row.role === 'teacher' ? 'teacher' : 'student',
    usn: row.usn,
    department: row.department,
    semester: row.semester,
    createdAt: row.createdAt,
  };
}

export async function createDbSession(userId: number): Promise<string> {
  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(userSessions).values({ userId, tokenHash, expiresAt });
  return rawToken;
}

async function resolveUserFromToken(token: string): Promise<SafeUser | null> {
  // 1. Check opaque custom session tokens stored in PostgreSQL
  const tokenHash = hashSessionToken(token);
  const sessionRows = await db
    .select({ user: users })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, new Date())))
    .limit(1);

  if (sessionRows.length > 0) {
    return toSafeUser(sessionRows[0].user);
  }

  // 2. Fallback to cryptographic Firebase ID token verification
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase();
    if (!email) return null;

    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    if (existing.length > 0) {
      return toSafeUser(existing[0]);
    }

    const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail.length > 0 && !byEmail[0].isSample) {
      return toSafeUser(byEmail[0]);
    }

    const initialAdminEmail = (process.env['INITIAL_ADMIN_EMAIL'] ?? '').trim().toLowerCase();
    const role = initialAdminEmail && email === initialAdminEmail ? 'teacher' : 'student';
    const fullName = decoded.name?.trim() || email.split('@')[0];

    const inserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        fullName,
        role,
        department: 'Computer Science & Engineering',
        semester: role === 'student' ? 4 : null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, fullName },
      })
      .returning();

    return toSafeUser(inserted[0]);
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }
  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    req.currentUser = user;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(500).json({ error: 'Authentication service failed. Please try again.' });
  }
}

export async function requireTeacher(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireAuth(req, res, () => {
    if (req.currentUser?.role !== 'teacher') {
      res.status(403).json({ error: 'Teacher or administrator access is required.' });
      return;
    }
    next();
  });
}
