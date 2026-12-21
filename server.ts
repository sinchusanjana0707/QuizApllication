import dotenv from 'dotenv';
dotenv.config();

import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  options,
  questions,
  quizHistory,
  quizzes,
  results,
  subjects,
  userSessions,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  createDbSession,
  hashPassword,
  hashSessionToken,
  requireAuth,
  requireTeacher,
  toSafeUser,
  verifyPassword,
  type AuthRequest,
} from './src/lib/auth-helpers.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Helper to parse positive integer route params safely
function parseId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const val = Number(raw);
  return Number.isSafeInteger(val) && val > 0 ? val : null;
}

// Helper to recalculate quiz totalMarks from its questions
async function syncQuizTotalMarks(quizId: number): Promise<number> {
  const sumRows = await db
    .select({ total: sql<number>`coalesce(sum(${questions.marks}), 0)::int` })
    .from(questions)
    .where(eq(questions.quizId, quizId));
  const totalMarks = sumRows[0]?.total ?? 0;
  await db.update(quizzes).set({ totalMarks }).where(eq(quizzes.id, quizId));
  return totalMarks;
}

// Helper to safely extract user-friendly error message
function sendServerError(res: express.Response, logLabel: string, error: unknown): void {
  console.error(logLabel, error);
  const causeCode =
    (error as { code?: string; cause?: { code?: string } })?.code ||
    (error as { cause?: { code?: string } })?.cause?.code;
  if (causeCode === 'ECONNREFUSED' || causeCode === 'ENOTFOUND') {
    res.status(503).json({
      error:
        'Database connection failed. Set DATABASE_URL (for Render Postgres) or SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME in your server environment variables.',
    });
    return;
  }
  res.status(500).json({ error: 'Unable to complete this request right now. Please try again.' });
}

// Zod Schemas
const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
  role: z.enum(['student', 'teacher']).default('student'),
  usn: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().min(2).max(100).optional(),
  semester: z.coerce.number().int().min(1).max(8).optional().nullable(),
  inviteCode: z.string().trim().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  expectedRole: z.enum(['student', 'teacher']).optional(),
});

const subjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().min(2).max(20),
  description: z.string().trim().min(4).max(300),
  accent: z.enum(['blue', 'indigo', 'violet']).default('blue'),
});

const quizSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(6).max(400),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
  durationMinutes: z.coerce.number().int().min(1).max(180),
  passPercentage: z.coerce.number().int().min(10).max(100).default(40),
  isPublished: z.boolean().default(true),
});

const questionSchema = z.object({
  prompt: z.string().trim().min(5).max(800),
  marks: z.coerce.number().int().min(1).max(20).default(2),
  explanation: z.string().trim().max(600).optional().nullable(),
  options: z.array(z.string().trim().min(1).max(300)).length(4),
  correctIndex: z.coerce.number().int().min(0).max(3),
});

const submitQuizSchema = z.object({
  answers: z.record(z.string(), z.coerce.number().int().positive()).default({}),
  timeTakenSeconds: z.coerce.number().int().min(0).max(36000).default(0),
  autoSubmitted: z.boolean().default(false),
});

// Constant-time string comparison for optional invite code
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ============================================================
// AUTH ROUTES
// ============================================================

app.get('/api/auth/setup-status', async (_req, res) => {
  try {
    await ensureSeeded();
    const teacherRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.role, 'teacher'), eq(users.isSample, false)));
    const hasTeacher = (teacherRows[0]?.count ?? 0) > 0;
    const inviteRequired = Boolean((process.env['TEACHER_INVITE_CODE'] ?? '').trim());
    res.json({ hasTeacher, inviteRequired });
  } catch (error) {
    sendServerError(res, 'Setup status failed:', error);
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check your registration details.' });
      return;
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();

    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    let role: 'student' | 'teacher' = 'student';
    if (data.role === 'teacher') {
      const configuredCode = (process.env['TEACHER_INVITE_CODE'] ?? '').trim();
      const teacherRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(and(eq(users.role, 'teacher'), eq(users.isSample, false)));
      const hasTeacher = (teacherRows[0]?.count ?? 0) > 0;

      if (configuredCode) {
        if (!data.inviteCode || !safeEqual(data.inviteCode, configuredCode)) {
          res.status(403).json({ error: 'Invalid faculty invite code.' });
          return;
        }
        role = 'teacher';
      } else if (!hasTeacher) {
        // First-run teacher claim locks automatically once a teacher exists
        role = 'teacher';
      } else {
        // No invite code configured and a teacher already exists — restrict self-promotion
        res.status(403).json({
          error: 'Teacher registration requires a faculty invite code configured in server settings.',
        });
        return;
      }
    }

    const passwordHash = hashPassword(data.password);
    const uid = `local:${crypto.randomUUID()}`;
    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: data.fullName,
        passwordHash,
        role,
        usn: data.usn ? data.usn.toUpperCase() : null,
        department: data.department || 'Computer Science & Engineering',
        semester: role === 'student' ? data.semester ?? 4 : null,
        isSample: false,
      })
      .returning();

    const token = await createDbSession(created.id);
    res.status(201).json({ token, user: toSafeUser(created) });
  } catch (error: unknown) {
    const pgCode =
      (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    sendServerError(res, 'Registration failed:', error);
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];

    if (!user || user.isSample || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (parsed.data.expectedRole && user.role !== parsed.data.expectedRole) {
      res.status(403).json({
        error:
          parsed.data.expectedRole === 'teacher'
            ? 'This account is registered as a student. Please use the Student Login tab.'
            : 'This account is registered as a teacher. Please use the Teacher Login tab.',
      });
      return;
    }

    const token = await createDbSession(user.id);
    res.json({ token, user: toSafeUser(user) });
  } catch (error) {
    sendServerError(res, 'Login failed:', error);
  }
});

app.post('/api/auth/firebase-sync', async (req, res) => {
  try {
    await ensureSeeded();
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google sign-in token.' });
      return;
    }
    const idToken = header.slice('Bearer '.length).trim();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email ?? '').toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Google account email is required.' });
      return;
    }

    const requestedRole = req.body?.role === 'teacher' ? 'teacher' : 'student';
    const initialAdminEmail = (process.env['INITIAL_ADMIN_EMAIL'] ?? '').trim().toLowerCase();
    const existingRows = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);

    if (existingRows.length > 0) {
      const existing = existingRows[0];
      if (requestedRole === 'teacher' && existing.role !== 'teacher') {
        res.status(403).json({
          error: 'This Google account is registered as a student. Use Student Login to continue.',
        });
        return;
      }
      res.json({ user: toSafeUser(existing) });
      return;
    }

    // Check if an email/password account already owns this verified email
    const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail.length > 0 && !byEmail[0].isSample) {
      if (!decoded.email_verified) {
        res.status(403).json({
          error: 'Please verify your Google email address before linking to an existing account.',
        });
        return;
      }
      const existing = byEmail[0];
      const [updated] = await db
        .update(users)
        .set({ uid: decoded.uid })
        .where(eq(users.id, existing.id))
        .returning();
      res.json({ user: toSafeUser(updated) });
      return;
    }

    const teacherCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.role, 'teacher'), eq(users.isSample, false)));
    const hasTeacher = (teacherCountRows[0]?.count ?? 0) > 0;
    const configuredCode = (process.env['TEACHER_INVITE_CODE'] ?? '').trim();

    let assignedRole: 'student' | 'teacher' = 'student';
    if (initialAdminEmail && email === initialAdminEmail) {
      assignedRole = 'teacher';
    } else if (requestedRole === 'teacher') {
      if (configuredCode && req.body?.inviteCode && safeEqual(String(req.body.inviteCode), configuredCode)) {
        assignedRole = 'teacher';
      } else if (!configuredCode && !hasTeacher) {
        assignedRole = 'teacher';
      } else {
        res.status(403).json({
          error: configuredCode
            ? 'Please provide the valid faculty invite code to register as a teacher.'
            : 'Teacher access is already claimed. Sign in as a student or contact faculty.',
        });
        return;
      }
    }

    const fullName = decoded.name?.trim() || email.split('@')[0];
    const [created] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        fullName,
        role: assignedRole,
        department: 'Computer Science & Engineering',
        semester: assignedRole === 'student' ? 4 : null,
        isSample: false,
      })
      .returning();

    res.json({ user: toSafeUser(created) });
  } catch (error) {
    console.error('Firebase sync failed:', error);
    res.status(401).json({ error: 'Unable to verify Google sign-in token.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.currentUser });
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      if (token) {
        const tokenHash = hashSessionToken(token);
        await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
      }
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Logout failed:', error);
  }
});

// ============================================================
// PUBLIC & SHARED QUERY HELPERS
// ============================================================

async function loadSubjectsWithStats() {
  const rows = await db
    .select({
      id: subjects.id,
      name: subjects.name,
      code: subjects.code,
      description: subjects.description,
      accent: subjects.accent,
      quizCount: sql<number>`count(distinct ${quizzes.id})::int`,
      questionCount: sql<number>`count(distinct ${questions.id})::int`,
      avgPercentage: sql<number | null>`round(avg(${results.percentage})::numeric, 1)::float`,
    })
    .from(subjects)
    .leftJoin(quizzes, eq(quizzes.subjectId, subjects.id))
    .leftJoin(questions, eq(questions.quizId, quizzes.id))
    .leftJoin(results, eq(results.quizId, quizzes.id))
    .groupBy(subjects.id)
    .orderBy(asc(subjects.name));

  return rows.map((r) => ({
    ...r,
    accent: (r.accent === 'indigo' || r.accent === 'violet' ? r.accent : 'blue') as 'blue' | 'indigo' | 'violet',
  }));
}

async function loadLeaderboard(subjectId?: number | null) {
  const baseQuery = db
    .select({
      userId: users.id,
      fullName: users.fullName,
      usn: users.usn,
      department: users.department,
      semester: users.semester,
      attempts: sql<number>`count(${results.id})::int`,
      totalScore: sql<number>`coalesce(sum(${results.score}), 0)::int`,
      totalPossible: sql<number>`coalesce(sum(${results.totalMarks}), 0)::int`,
      avgPercentage: sql<number>`coalesce(round(avg(${results.percentage})::numeric, 1), 0)::float`,
      bestPercentage: sql<number>`coalesce(round(max(${results.percentage})::numeric, 1), 0)::float`,
      avgTimeSeconds: sql<number>`coalesce(round(avg(${results.timeTakenSeconds})::numeric, 0), 0)::int`,
    })
    .from(results)
    .innerJoin(users, eq(results.userId, users.id))
    .innerJoin(quizzes, eq(results.quizId, quizzes.id));

  const grouped = subjectId
    ? await baseQuery
        .where(eq(quizzes.subjectId, subjectId))
        .groupBy(users.id)
        .orderBy(desc(sql`avg(${results.percentage})`), desc(sql`sum(${results.score})`), asc(sql`avg(${results.timeTakenSeconds})`))
    : await baseQuery
        .groupBy(users.id)
        .orderBy(desc(sql`avg(${results.percentage})`), desc(sql`sum(${results.score})`), asc(sql`avg(${results.timeTakenSeconds})`));

  return grouped.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}

app.get('/api/public/overview', async (_req, res) => {
  try {
    await ensureSeeded();
    const [subjectStats, leaderboardRows, countRows] = await Promise.all([
      loadSubjectsWithStats(),
      loadLeaderboard(null),
      Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(subjects),
        db.select({ count: sql<number>`count(*)::int` }).from(quizzes),
        db.select({ count: sql<number>`count(*)::int` }).from(questions),
        db.select({ count: sql<number>`count(*)::int` }).from(users).where(eq(users.role, 'student')),
        db.select({ count: sql<number>`count(*)::int` }).from(results),
      ]),
    ]);

    res.json({
      counts: {
        subjects: countRows[0][0]?.count ?? 0,
        quizzes: countRows[1][0]?.count ?? 0,
        questions: countRows[2][0]?.count ?? 0,
        students: countRows[3][0]?.count ?? 0,
        attempts: countRows[4][0]?.count ?? 0,
      },
      subjects: subjectStats,
      topLeaderboard: leaderboardRows.slice(0, 5),
    });
  } catch (error) {
    sendServerError(res, 'Public overview failed:', error);
  }
});

app.get('/api/subjects', async (_req, res) => {
  try {
    await ensureSeeded();
    const data = await loadSubjectsWithStats();
    res.json({ subjects: data });
  } catch (error) {
    sendServerError(res, 'Failed to fetch subjects:', error);
  }
});

app.get('/api/quizzes', async (req, res) => {
  try {
    await ensureSeeded();
    const subjectIdParam = typeof req.query.subjectId === 'string' ? parseId(req.query.subjectId) : null;

    const whereClause = subjectIdParam
      ? and(eq(quizzes.subjectId, subjectIdParam), eq(quizzes.isPublished, true))
      : eq(quizzes.isPublished, true);

    const rows = await db
      .select({
        id: quizzes.id,
        subjectId: quizzes.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        subjectAccent: subjects.accent,
        title: quizzes.title,
        description: quizzes.description,
        difficulty: quizzes.difficulty,
        durationMinutes: quizzes.durationMinutes,
        totalMarks: quizzes.totalMarks,
        passPercentage: quizzes.passPercentage,
        isPublished: quizzes.isPublished,
        questionCount: sql<number>`count(distinct ${questions.id})::int`,
        attemptCount: sql<number>`count(distinct ${results.id})::int`,
        createdAt: quizzes.createdAt,
      })
      .from(quizzes)
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .leftJoin(questions, eq(questions.quizId, quizzes.id))
      .leftJoin(results, eq(results.quizId, quizzes.id))
      .where(whereClause)
      .groupBy(quizzes.id, subjects.id)
      .orderBy(asc(subjects.name), asc(quizzes.title));

    res.json({ quizzes: rows });
  } catch (error) {
    sendServerError(res, 'Failed to fetch quizzes:', error);
  }
});

app.get('/api/teacher/quizzes', requireTeacher, async (_req, res) => {
  try {
    await ensureSeeded();
    const rows = await db
      .select({
        id: quizzes.id,
        subjectId: quizzes.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        subjectAccent: subjects.accent,
        title: quizzes.title,
        description: quizzes.description,
        difficulty: quizzes.difficulty,
        durationMinutes: quizzes.durationMinutes,
        totalMarks: quizzes.totalMarks,
        passPercentage: quizzes.passPercentage,
        isPublished: quizzes.isPublished,
        questionCount: sql<number>`count(distinct ${questions.id})::int`,
        attemptCount: sql<number>`count(distinct ${results.id})::int`,
        createdAt: quizzes.createdAt,
      })
      .from(quizzes)
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .leftJoin(questions, eq(questions.quizId, quizzes.id))
      .leftJoin(results, eq(results.quizId, quizzes.id))
      .groupBy(quizzes.id, subjects.id)
      .orderBy(asc(subjects.name), asc(quizzes.title));

    res.json({ quizzes: rows });
  } catch (error) {
    sendServerError(res, 'Failed to fetch teacher quizzes:', error);
  }
});

app.get('/api/leaderboard', async (req, res) => {
  try {
    await ensureSeeded();
    const subjectIdParam = typeof req.query.subjectId === 'string' ? parseId(req.query.subjectId) : null;
    const leaderboard = await loadLeaderboard(subjectIdParam);
    res.json({ leaderboard });
  } catch (error) {
    sendServerError(res, 'Failed to load leaderboard:', error);
  }
});

// ============================================================
// STUDENT QUIZ & RESULTS ROUTES
// ============================================================

app.get('/api/quizzes/:id/take', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quizId = parseId(req.params.id);
    if (!quizId) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const quizRows = await db
      .select({
        id: quizzes.id,
        subjectId: quizzes.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        title: quizzes.title,
        description: quizzes.description,
        difficulty: quizzes.difficulty,
        durationMinutes: quizzes.durationMinutes,
        totalMarks: quizzes.totalMarks,
        passPercentage: quizzes.passPercentage,
        isPublished: quizzes.isPublished,
      })
      .from(quizzes)
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .where(eq(quizzes.id, quizId))
      .limit(1);

    const quiz = quizRows[0];
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }
    if (!quiz.isPublished && req.currentUser?.role !== 'teacher') {
      res.status(403).json({ error: 'This quiz is not currently published.' });
      return;
    }

    const questionRows = await db
      .select()
      .from(questions)
      .where(eq(questions.quizId, quizId))
      .orderBy(asc(questions.orderIndex), asc(questions.id));

    const qIds = questionRows.map((q) => q.id);
    const optionRows =
      qIds.length > 0
        ? await db
            .select({
              id: options.id,
              questionId: options.questionId,
              label: options.label,
              text: options.text,
            })
            .from(options)
            .where(inArray(options.questionId, qIds))
            .orderBy(asc(options.label))
        : [];

    const optionsByQ = new Map<number, typeof optionRows>();
    for (const opt of optionRows) {
      const list = optionsByQ.get(opt.questionId) ?? [];
      list.push(opt);
      optionsByQ.set(opt.questionId, list);
    }

    res.json({
      quiz,
      questions: questionRows.map((q) => ({
        id: q.id,
        quizId: q.quizId,
        prompt: q.prompt,
        marks: q.marks,
        orderIndex: q.orderIndex,
        options: optionsByQ.get(q.id) ?? [],
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to load quiz:', error);
  }
});

app.post('/api/quizzes/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quizId = parseId(req.params.id);
    if (!quizId) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const parsed = submitQuizSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid submission payload.' });
      return;
    }

    const quizRows = await db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        subjectId: quizzes.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        durationMinutes: quizzes.durationMinutes,
        passPercentage: quizzes.passPercentage,
      })
      .from(quizzes)
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .where(eq(quizzes.id, quizId))
      .limit(1);

    const quiz = quizRows[0];
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    const questionRows = await db
      .select()
      .from(questions)
      .where(eq(questions.quizId, quizId))
      .orderBy(asc(questions.orderIndex), asc(questions.id));

    if (questionRows.length === 0) {
      res.status(400).json({ error: 'This quiz has no questions to grade yet.' });
      return;
    }

    const qIds = questionRows.map((q) => q.id);
    const optionRows = await db
      .select()
      .from(options)
      .where(inArray(options.questionId, qIds))
      .orderBy(asc(options.label));

    const optionsByQ = new Map<number, typeof optionRows>();
    for (const opt of optionRows) {
      const list = optionsByQ.get(opt.questionId) ?? [];
      list.push(opt);
      optionsByQ.set(opt.questionId, list);
    }

    let score = 0;
    let totalMarks = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    const gradedItems = questionRows.map((q) => {
      totalMarks += q.marks;
      const qOpts = optionsByQ.get(q.id) ?? [];
      const correctOpt = qOpts.find((o) => o.isCorrect) ?? null;
      const selectedRaw = parsed.data.answers[String(q.id)];
      const selectedOpt = selectedRaw ? qOpts.find((o) => o.id === selectedRaw) ?? null : null;

      let isCorrect = false;
      let marksAwarded = 0;
      if (!selectedOpt) {
        unansweredCount++;
      } else if (correctOpt && selectedOpt.id === correctOpt.id) {
        isCorrect = true;
        marksAwarded = q.marks;
        score += q.marks;
        correctCount++;
      } else {
        wrongCount++;
      }

      return {
        questionId: q.id,
        prompt: q.prompt,
        marks: q.marks,
        marksAwarded,
        explanation: q.explanation,
        selectedOptionId: selectedOpt?.id ?? null,
        correctOptionId: correctOpt?.id ?? null,
        isCorrect,
        options: qOpts.map((o) => ({
          id: o.id,
          label: o.label,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      };
    });

    const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(1)) : 0;
    const passed = percentage >= quiz.passPercentage;
    const maxSeconds = quiz.durationMinutes * 60 + 10;
    const safeTimeSeconds = Math.min(Math.max(parsed.data.timeTakenSeconds, 1), maxSeconds);

    const [insertedResult] = await db
      .insert(results)
      .values({
        userId: req.currentUser!.id,
        quizId,
        score,
        totalMarks,
        percentage,
        correctCount,
        wrongCount,
        unansweredCount,
        timeTakenSeconds: safeTimeSeconds,
        autoSubmitted: parsed.data.autoSubmitted,
        passed,
      })
      .returning();

    for (const item of gradedItems) {
      await db.insert(quizHistory).values({
        resultId: insertedResult.id,
        userId: req.currentUser!.id,
        quizId,
        questionId: item.questionId,
        selectedOptionId: item.selectedOptionId,
        correctOptionId: item.correctOptionId,
        isCorrect: item.isCorrect,
        marksAwarded: item.marksAwarded,
      });
    }

    res.status(201).json({
      result: {
        id: insertedResult.id,
        quizId: quiz.id,
        quizTitle: quiz.title,
        subjectId: quiz.subjectId,
        subjectName: quiz.subjectName,
        subjectCode: quiz.subjectCode,
        score,
        totalMarks,
        percentage,
        correctCount,
        wrongCount,
        unansweredCount,
        timeTakenSeconds: safeTimeSeconds,
        autoSubmitted: parsed.data.autoSubmitted,
        passed,
        submittedAt: insertedResult.submittedAt,
      },
      items: gradedItems,
    });
  } catch (error) {
    sendServerError(res, 'Failed to submit quiz:', error);
  }
});

app.get('/api/student/attempts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: results.id,
        quizId: results.quizId,
        quizTitle: quizzes.title,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        score: results.score,
        totalMarks: results.totalMarks,
        percentage: results.percentage,
        correctCount: results.correctCount,
        wrongCount: results.wrongCount,
        unansweredCount: results.unansweredCount,
        timeTakenSeconds: results.timeTakenSeconds,
        autoSubmitted: results.autoSubmitted,
        passed: results.passed,
        submittedAt: results.submittedAt,
      })
      .from(results)
      .innerJoin(quizzes, eq(results.quizId, quizzes.id))
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .where(eq(results.userId, req.currentUser!.id))
      .orderBy(desc(results.submittedAt));

    res.json({ attempts: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load attempts:', error);
  }
});

app.get('/api/student/attempts/:resultId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resultId = parseId(req.params.resultId);
    if (!resultId) {
      res.status(400).json({ error: 'Invalid result ID.' });
      return;
    }

    const resRows = await db
      .select({
        id: results.id,
        userId: results.userId,
        quizId: results.quizId,
        quizTitle: quizzes.title,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        score: results.score,
        totalMarks: results.totalMarks,
        percentage: results.percentage,
        correctCount: results.correctCount,
        wrongCount: results.wrongCount,
        unansweredCount: results.unansweredCount,
        timeTakenSeconds: results.timeTakenSeconds,
        autoSubmitted: results.autoSubmitted,
        passed: results.passed,
        submittedAt: results.submittedAt,
        studentName: users.fullName,
        studentUsn: users.usn,
      })
      .from(results)
      .innerJoin(quizzes, eq(results.quizId, quizzes.id))
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .innerJoin(users, eq(results.userId, users.id))
      .where(eq(results.id, resultId))
      .limit(1);

    const resultRow = resRows[0];
    if (!resultRow) {
      res.status(404).json({ error: 'Quiz attempt not found.' });
      return;
    }

    if (resultRow.userId !== req.currentUser!.id && req.currentUser!.role !== 'teacher') {
      res.status(403).json({ error: 'You can only view your own quiz results.' });
      return;
    }

    const historyRows = await db
      .select({
        questionId: quizHistory.questionId,
        prompt: questions.prompt,
        marks: questions.marks,
        explanation: questions.explanation,
        selectedOptionId: quizHistory.selectedOptionId,
        correctOptionId: quizHistory.correctOptionId,
        isCorrect: quizHistory.isCorrect,
        marksAwarded: quizHistory.marksAwarded,
        orderIndex: questions.orderIndex,
      })
      .from(quizHistory)
      .innerJoin(questions, eq(quizHistory.questionId, questions.id))
      .where(eq(quizHistory.resultId, resultId))
      .orderBy(asc(questions.orderIndex), asc(questions.id));

    const qIds = historyRows.map((h) => h.questionId);
    const optRows =
      qIds.length > 0
        ? await db.select().from(options).where(inArray(options.questionId, qIds)).orderBy(asc(options.label))
        : [];

    const optionsByQ = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optionsByQ.get(o.questionId) ?? [];
      list.push(o);
      optionsByQ.set(o.questionId, list);
    }

    res.json({
      result: resultRow,
      items: historyRows.map((h) => ({
        questionId: h.questionId,
        prompt: h.prompt,
        marks: h.marks,
        marksAwarded: h.marksAwarded,
        explanation: h.explanation,
        selectedOptionId: h.selectedOptionId,
        correctOptionId: h.correctOptionId,
        isCorrect: h.isCorrect,
        options: (optionsByQ.get(h.questionId) ?? []).map((o) => ({
          id: o.id,
          label: o.label,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to load attempt detail:', error);
  }
});

app.get('/api/student/analytics', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.currentUser!.id;
    const rows = await db
      .select({
        id: results.id,
        percentage: results.percentage,
        score: results.score,
        passed: results.passed,
        submittedAt: results.submittedAt,
        quizTitle: quizzes.title,
        subjectName: subjects.name,
        subjectCode: subjects.code,
      })
      .from(results)
      .innerJoin(quizzes, eq(results.quizId, quizzes.id))
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
      .where(eq(results.userId, userId))
      .orderBy(asc(results.submittedAt));

    const totalAttempts = rows.length;
    const avgPercentage =
      totalAttempts > 0 ? Number((rows.reduce((a, r) => a + r.percentage, 0) / totalAttempts).toFixed(1)) : 0;
    const bestPercentage = totalAttempts > 0 ? Math.max(...rows.map((r) => r.percentage)) : 0;
    const passedCount = rows.filter((r) => r.passed).length;
    const totalMarksEarned = rows.reduce((a, r) => a + r.score, 0);

    const subjectMap = new Map<string, { subjectCode: string; sum: number; count: number }>();
    for (const r of rows) {
      const entry = subjectMap.get(r.subjectName) ?? { subjectCode: r.subjectCode, sum: 0, count: 0 };
      entry.sum += r.percentage;
      entry.count += 1;
      subjectMap.set(r.subjectName, entry);
    }

    const bySubject = Array.from(subjectMap.entries()).map(([subjectName, v]) => ({
      subjectName,
      subjectCode: v.subjectCode,
      avgPercentage: Number((v.sum / v.count).toFixed(1)),
      attempts: v.count,
    }));

    const trend = rows.slice(-8).map((r, idx) => ({
      label: `#${idx + 1}`,
      quizTitle: r.quizTitle,
      percentage: r.percentage,
    }));

    res.json({
      totalAttempts,
      avgPercentage,
      bestPercentage,
      passedCount,
      totalMarksEarned,
      bySubject,
      trend,
    });
  } catch (error) {
    sendServerError(res, 'Failed to load student analytics:', error);
  }
});

// ============================================================
// TEACHER / ADMIN ROUTES
// ============================================================

app.get('/api/teacher/analytics', requireTeacher, async (_req, res) => {
  try {
    await ensureSeeded();
    const [counts, allResults, recentRows] = await Promise.all([
      Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(users).where(eq(users.role, 'student')),
        db.select({ count: sql<number>`count(*)::int` }).from(subjects),
        db.select({ count: sql<number>`count(*)::int` }).from(quizzes),
        db.select({ count: sql<number>`count(*)::int` }).from(questions),
      ]),
      db
        .select({
          percentage: results.percentage,
          passed: results.passed,
          subjectName: subjects.name,
          subjectCode: subjects.code,
        })
        .from(results)
        .innerJoin(quizzes, eq(results.quizId, quizzes.id))
        .innerJoin(subjects, eq(quizzes.subjectId, subjects.id)),
      db
        .select({
          id: results.id,
          quizId: results.quizId,
          quizTitle: quizzes.title,
          subjectId: subjects.id,
          subjectName: subjects.name,
          subjectCode: subjects.code,
          score: results.score,
          totalMarks: results.totalMarks,
          percentage: results.percentage,
          correctCount: results.correctCount,
          wrongCount: results.wrongCount,
          unansweredCount: results.unansweredCount,
          timeTakenSeconds: results.timeTakenSeconds,
          autoSubmitted: results.autoSubmitted,
          passed: results.passed,
          submittedAt: results.submittedAt,
          studentName: users.fullName,
          studentUsn: users.usn,
          studentEmail: users.email,
          department: users.department,
        })
        .from(results)
        .innerJoin(users, eq(results.userId, users.id))
        .innerJoin(quizzes, eq(results.quizId, quizzes.id))
        .innerJoin(subjects, eq(quizzes.subjectId, subjects.id))
        .orderBy(desc(results.submittedAt))
        .limit(8),
    ]);

    const totalAttempts = allResults.length;
    const avgPercentage =
      totalAttempts > 0
        ? Number((allResults.reduce((acc, r) => acc + r.percentage, 0) / totalAttempts).toFixed(1))
        : 0;
    const passRate =
      totalAttempts > 0
        ? Number(((allResults.filter((r) => r.passed).length / totalAttempts) * 100).toFixed(1))
        : 0;

    const subjectMap = new Map<string, { subjectCode: string; sum: number; count: number }>();
    const bands = [
      { band: '0–39%', min: 0, max: 39.99, count: 0 },
      { band: '40–59%', min: 40, max: 59.99, count: 0 },
      { band: '60–79%', min: 60, max: 79.99, count: 0 },
      { band: '80–100%', min: 80, max: 100.1, count: 0 },
    ];

    for (const r of allResults) {
      const entry = subjectMap.get(r.subjectName) ?? { subjectCode: r.subjectCode, sum: 0, count: 0 };
      entry.sum += r.percentage;
      entry.count += 1;
      subjectMap.set(r.subjectName, entry);

      for (const b of bands) {
        if (r.percentage >= b.min && r.percentage <= b.max) {
          b.count++;
          break;
        }
      }
    }

    res.json({
      totalStudents: counts[0][0]?.count ?? 0,
      totalSubjects: counts[1][0]?.count ?? 0,
      totalQuizzes: counts[2][0]?.count ?? 0,
      totalQuestions: counts[3][0]?.count ?? 0,
      totalAttempts,
      avgPercentage,
      passRate,
      bySubject: Array.from(subjectMap.entries()).map(([subjectName, v]) => ({
        subjectName,
        subjectCode: v.subjectCode,
        attempts: v.count,
        avgPercentage: Number((v.sum / v.count).toFixed(1)),
      })),
      scoreDistribution: bands.map(({ band, count }) => ({ band, count })),
      recentAttempts: recentRows,
    });
  } catch (error) {
    sendServerError(res, 'Failed to load teacher analytics:', error);
  }
});

app.post('/api/teacher/subjects', requireTeacher, async (req: AuthRequest, res) => {
  try {
    const parsed = subjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid subject details.' });
      return;
    }

    const [created] = await db
      .insert(subjects)
      .values({
        name: parsed.data.name,
        code: parsed.data.code.toUpperCase(),
        description: parsed.data.description,
        accent: parsed.data.accent,
        createdBy: req.currentUser!.id,
      })
      .returning();

    res.status(201).json({ subject: created });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code || (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'A subject with this name or code already exists.' });
      return;
    }
    sendServerError(res, 'Failed to create subject:', error);
  }
});

app.put('/api/teacher/subjects/:id', requireTeacher, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid subject ID.' });
      return;
    }
    const parsed = subjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid subject details.' });
      return;
    }
    const [updated] = await db
      .update(subjects)
      .set({
        name: parsed.data.name,
        code: parsed.data.code.toUpperCase(),
        description: parsed.data.description,
        accent: parsed.data.accent,
      })
      .where(eq(subjects.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    res.json({ subject: updated });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code || (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'Another subject already uses this name or code.' });
      return;
    }
    sendServerError(res, 'Failed to update subject:', error);
  }
});

app.delete('/api/teacher/subjects/:id', requireTeacher, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid subject ID.' });
      return;
    }
    const deleted = await db.delete(subjects).where(eq(subjects.id, id)).returning({ id: subjects.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to delete subject:', error);
  }
});

app.post('/api/teacher/quizzes', requireTeacher, async (req: AuthRequest, res) => {
  try {
    const parsed = quizSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quiz details.' });
      return;
    }

    const [created] = await db
      .insert(quizzes)
      .values({
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        description: parsed.data.description,
        difficulty: parsed.data.difficulty,
        durationMinutes: parsed.data.durationMinutes,
        totalMarks: 0,
        passPercentage: parsed.data.passPercentage,
        isPublished: parsed.data.isPublished,
        createdBy: req.currentUser!.id,
      })
      .returning();

    res.status(201).json({ quiz: created });
  } catch (error) {
    sendServerError(res, 'Failed to create quiz:', error);
  }
});

app.put('/api/teacher/quizzes/:id', requireTeacher, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }
    const parsed = quizSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quiz details.' });
      return;
    }

    const [updated] = await db
      .update(quizzes)
      .set({
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        description: parsed.data.description,
        difficulty: parsed.data.difficulty,
        durationMinutes: parsed.data.durationMinutes,
        passPercentage: parsed.data.passPercentage,
        isPublished: parsed.data.isPublished,
      })
      .where(eq(quizzes.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }
    res.json({ quiz: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update quiz:', error);
  }
});

app.delete('/api/teacher/quizzes/:id', requireTeacher, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }
    const deleted = await db.delete(quizzes).where(eq(quizzes.id, id)).returning({ id: quizzes.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to delete quiz:', error);
  }
});

app.get('/api/teacher/quizzes/:id/questions', requireTeacher, async (req, res) => {
  try {
    const quizId = parseId(req.params.id);
    if (!quizId) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const qRows = await db
      .select()
      .from(questions)
      .where(eq(questions.quizId, quizId))
      .orderBy(asc(questions.orderIndex), asc(questions.id));

    const qIds = qRows.map((q) => q.id);
    const optRows =
      qIds.length > 0
        ? await db.select().from(options).where(inArray(options.questionId, qIds)).orderBy(asc(options.label))
        : [];

    const optionsByQ = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optionsByQ.get(o.questionId) ?? [];
      list.push(o);
      optionsByQ.set(o.questionId, list);
    }

    res.json({
      questions: qRows.map((q) => ({
        id: q.id,
        quizId: q.quizId,
        prompt: q.prompt,
        marks: q.marks,
        explanation: q.explanation,
        orderIndex: q.orderIndex,
        options: (optionsByQ.get(q.id) ?? []).map((o) => ({
          id: o.id,
          label: o.label,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch quiz questions:', error);
  }
});

app.post('/api/teacher/quizzes/:id/questions', requireTeacher, async (req, res) => {
  try {
    const quizId = parseId(req.params.id);
    if (!quizId) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all four options and mark the correct answer.' });
      return;
    }

    const maxIdxRows = await db
      .select({ maxIdx: sql<number>`coalesce(max(${questions.orderIndex}), -1)::int` })
      .from(questions)
      .where(eq(questions.quizId, quizId));

    const [createdQ] = await db
      .insert(questions)
      .values({
        quizId,
        prompt: parsed.data.prompt,
        marks: parsed.data.marks,
        explanation: parsed.data.explanation || null,
        orderIndex: (maxIdxRows[0]?.maxIdx ?? -1) + 1,
      })
      .returning();

    const labels: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const createdOptions = [];
    for (let i = 0; i < 4; i++) {
      const [opt] = await db
        .insert(options)
        .values({
          questionId: createdQ.id,
          label: labels[i],
          text: parsed.data.options[i],
          isCorrect: i === parsed.data.correctIndex,
        })
        .returning();
      createdOptions.push(opt);
    }

    const totalMarks = await syncQuizTotalMarks(quizId);
    res.status(201).json({
      question: { ...createdQ, options: createdOptions },
      totalMarks,
    });
  } catch (error) {
    sendServerError(res, 'Failed to add question:', error);
  }
});

app.put('/api/teacher/questions/:id', requireTeacher, async (req, res) => {
  try {
    const questionId = parseId(req.params.id);
    if (!questionId) {
      res.status(400).json({ error: 'Invalid question ID.' });
      return;
    }

    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question details.' });
      return;
    }

    const [updatedQ] = await db
      .update(questions)
      .set({
        prompt: parsed.data.prompt,
        marks: parsed.data.marks,
        explanation: parsed.data.explanation || null,
      })
      .where(eq(questions.id, questionId))
      .returning();

    if (!updatedQ) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    await db.delete(options).where(eq(options.questionId, questionId));
    const labels: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const createdOptions = [];
    for (let i = 0; i < 4; i++) {
      const [opt] = await db
        .insert(options)
        .values({
          questionId,
          label: labels[i],
          text: parsed.data.options[i],
          isCorrect: i === parsed.data.correctIndex,
        })
        .returning();
      createdOptions.push(opt);
    }

    const totalMarks = await syncQuizTotalMarks(updatedQ.quizId);
    res.json({ question: { ...updatedQ, options: createdOptions }, totalMarks });
  } catch (error) {
    sendServerError(res, 'Failed to update question:', error);
  }
});

app.delete('/api/teacher/questions/:id', requireTeacher, async (req, res) => {
  try {
    const questionId = parseId(req.params.id);
    if (!questionId) {
      res.status(400).json({ error: 'Invalid question ID.' });
      return;
    }
    const [deleted] = await db.delete(questions).where(eq(questions.id, questionId)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const totalMarks = await syncQuizTotalMarks(deleted.quizId);
    res.json({ ok: true, totalMarks });
  } catch (error) {
    sendServerError(res, 'Failed to delete question:', error);
  }
});

app.get('/api/teacher/students', requireTeacher, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        usn: users.usn,
        department: users.department,
        semester: users.semester,
        isSample: users.isSample,
        createdAt: users.createdAt,
        attemptCount: sql<number>`count(${results.id})::int`,
        avgPercentage: sql<number | null>`round(avg(${results.percentage})::numeric, 1)::float`,
        bestPercentage: sql<number | null>`round(max(${results.percentage})::numeric, 1)::float`,
      })
      .from(users)
      .leftJoin(results, eq(results.userId, users.id))
      .where(eq(users.role, 'student'))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt));

    res.json({ students: rows });
  } catch (error) {
    sendServerError(res, 'Failed to fetch students:', error);
  }
});

app.get('/api/teacher/results', requireTeacher, async (req, res) => {
  try {
    const subjectIdParam = typeof req.query.subjectId === 'string' ? parseId(req.query.subjectId) : null;
    const quizIdParam = typeof req.query.quizId === 'string' ? parseId(req.query.quizId) : null;

    const conditions = [];
    if (subjectIdParam) conditions.push(eq(subjects.id, subjectIdParam));
    if (quizIdParam) conditions.push(eq(quizzes.id, quizIdParam));

    const query = db
      .select({
        id: results.id,
        quizId: results.quizId,
        quizTitle: quizzes.title,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        score: results.score,
        totalMarks: results.totalMarks,
        percentage: results.percentage,
        correctCount: results.correctCount,
        wrongCount: results.wrongCount,
        unansweredCount: results.unansweredCount,
        timeTakenSeconds: results.timeTakenSeconds,
        autoSubmitted: results.autoSubmitted,
        passed: results.passed,
        submittedAt: results.submittedAt,
        studentName: users.fullName,
        studentUsn: users.usn,
        studentEmail: users.email,
        department: users.department,
      })
      .from(results)
      .innerJoin(users, eq(results.userId, users.id))
      .innerJoin(quizzes, eq(results.quizId, quizzes.id))
      .innerJoin(subjects, eq(quizzes.subjectId, subjects.id));

    const rows =
      conditions.length > 0
        ? await query.where(and(...conditions)).orderBy(desc(results.submittedAt))
        : await query.orderBy(desc(results.submittedAt));

    res.json({ results: rows });
  } catch (error) {
    sendServerError(res, 'Failed to fetch results:', error);
  }
});

// ============================================================
// VITE MIDDLEWARE & STATIC FALLBACK
// ============================================================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Quiz Master server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
