export type UserRole = 'student' | 'teacher';

export interface User {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  usn: string | null;
  department: string;
  semester: number | null;
  createdAt: string;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  description: string;
  accent: 'blue' | 'indigo' | 'violet';
  quizCount: number;
  questionCount: number;
  avgPercentage: number | null;
}

export interface QuizSummary {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  subjectAccent: 'blue' | 'indigo' | 'violet';
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  durationMinutes: number;
  totalMarks: number;
  passPercentage: number;
  isPublished: boolean;
  questionCount: number;
  attemptCount: number;
  createdAt: string;
}

export interface QuizOptionPublic {
  id: number;
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface QuizOptionAdmin extends QuizOptionPublic {
  isCorrect: boolean;
}

export interface QuizQuestionPublic {
  id: number;
  quizId: number;
  prompt: string;
  marks: number;
  orderIndex: number;
  options: QuizOptionPublic[];
}

export interface QuizQuestionAdmin {
  id: number;
  quizId: number;
  prompt: string;
  marks: number;
  explanation: string | null;
  orderIndex: number;
  options: QuizOptionAdmin[];
}

export interface QuizTakePayload {
  quiz: {
    id: number;
    subjectId: number;
    subjectName: string;
    subjectCode: string;
    title: string;
    description: string;
    difficulty: string;
    durationMinutes: number;
    totalMarks: number;
    passPercentage: number;
  };
  questions: QuizQuestionPublic[];
}

export interface AttemptSummary {
  id: number;
  quizId: number;
  quizTitle: string;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  score: number;
  totalMarks: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  timeTakenSeconds: number;
  autoSubmitted: boolean;
  passed: boolean;
  submittedAt: string;
  studentName?: string;
  studentUsn?: string | null;
  studentEmail?: string;
  department?: string;
}

export interface AttemptReviewItem {
  questionId: number;
  prompt: string;
  marks: number;
  marksAwarded: number;
  explanation: string | null;
  selectedOptionId: number | null;
  correctOptionId: number | null;
  isCorrect: boolean;
  options: QuizOptionAdmin[];
}

export interface AttemptDetail {
  result: AttemptSummary;
  items: AttemptReviewItem[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  fullName: string;
  usn: string | null;
  department: string;
  semester: number | null;
  attempts: number;
  totalScore: number;
  totalPossible: number;
  avgPercentage: number;
  bestPercentage: number;
  avgTimeSeconds: number;
}

export interface PublicOverview {
  counts: {
    subjects: number;
    quizzes: number;
    questions: number;
    students: number;
    attempts: number;
  };
  subjects: Subject[];
  topLeaderboard: LeaderboardEntry[];
}

export interface StudentAnalytics {
  totalAttempts: number;
  avgPercentage: number;
  bestPercentage: number;
  passedCount: number;
  totalMarksEarned: number;
  bySubject: Array<{
    subjectName: string;
    subjectCode: string;
    avgPercentage: number;
    attempts: number;
  }>;
  trend: Array<{
    label: string;
    quizTitle: string;
    percentage: number;
  }>;
}

export interface TeacherAnalytics {
  totalStudents: number;
  totalSubjects: number;
  totalQuizzes: number;
  totalQuestions: number;
  totalAttempts: number;
  avgPercentage: number;
  passRate: number;
  bySubject: Array<{
    subjectName: string;
    subjectCode: string;
    attempts: number;
    avgPercentage: number;
  }>;
  scoreDistribution: Array<{
    band: string;
    count: number;
  }>;
  recentAttempts: AttemptSummary[];
}

export interface StudentRecord {
  id: number;
  fullName: string;
  email: string;
  usn: string | null;
  department: string;
  semester: number | null;
  isSample: boolean;
  attemptCount: number;
  avgPercentage: number | null;
  bestPercentage: number | null;
  createdAt: string;
}
