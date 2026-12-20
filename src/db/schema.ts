import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('student'), // 'student' | 'teacher'
  usn: text('usn'),
  department: text('department').notNull().default('Computer Science & Engineering'),
  semester: integer('semester'),
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  accent: text('accent').notNull().default('blue'), // 'blue' | 'indigo' | 'violet'
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const quizzes = pgTable('quizzes', {
  id: serial('id').primaryKey(),
  subjectId: integer('subject_id')
    .references(() => subjects.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  difficulty: text('difficulty').notNull().default('Intermediate'), // 'Beginner' | 'Intermediate' | 'Advanced'
  durationMinutes: integer('duration_minutes').notNull().default(10),
  totalMarks: integer('total_marks').notNull().default(10),
  passPercentage: integer('pass_percentage').notNull().default(40),
  isPublished: boolean('is_published').notNull().default(true),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  prompt: text('prompt').notNull(),
  marks: integer('marks').notNull().default(2),
  explanation: text('explanation'),
  orderIndex: integer('order_index').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const options = pgTable('options', {
  id: serial('id').primaryKey(),
  questionId: integer('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(), // 'A' | 'B' | 'C' | 'D'
  text: text('text').notNull(),
  isCorrect: boolean('is_correct').notNull().default(false),
});

export const results = pgTable('results', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  score: integer('score').notNull(),
  totalMarks: integer('total_marks').notNull(),
  percentage: doublePrecision('percentage').notNull(),
  correctCount: integer('correct_count').notNull(),
  wrongCount: integer('wrong_count').notNull(),
  unansweredCount: integer('unanswered_count').notNull(),
  timeTakenSeconds: integer('time_taken_seconds').notNull(),
  autoSubmitted: boolean('auto_submitted').notNull().default(false),
  passed: boolean('passed').notNull().default(false),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
});

export const quizHistory = pgTable('quiz_history', {
  id: serial('id').primaryKey(),
  resultId: integer('result_id')
    .references(() => results.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  questionId: integer('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull(),
  selectedOptionId: integer('selected_option_id').references(() => options.id, {
    onDelete: 'set null',
  }),
  correctOptionId: integer('correct_option_id').references(() => options.id, {
    onDelete: 'set null',
  }),
  isCorrect: boolean('is_correct').notNull().default(false),
  marksAwarded: integer('marks_awarded').notNull().default(0),
});

export const usersRelations = relations(users, ({ many }) => ({
  results: many(results),
  sessions: many(userSessions),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  quizzes: many(quizzes),
}));

export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [quizzes.subjectId],
    references: [subjects.id],
  }),
  questions: many(questions),
  results: many(results),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  quiz: one(quizzes, {
    fields: [questions.quizId],
    references: [quizzes.id],
  }),
  options: many(options),
}));

export const optionsRelations = relations(options, ({ one }) => ({
  question: one(questions, {
    fields: [options.questionId],
    references: [questions.id],
  }),
}));

export const resultsRelations = relations(results, ({ one, many }) => ({
  user: one(users, {
    fields: [results.userId],
    references: [users.id],
  }),
  quiz: one(quizzes, {
    fields: [results.quizId],
    references: [quizzes.id],
  }),
  history: many(quizHistory),
}));
