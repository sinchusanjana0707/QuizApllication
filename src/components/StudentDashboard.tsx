import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import type {
  AttemptSummary,
  QuizSummary,
  StudentAnalytics,
  Subject,
  User,
} from '../types';
import { AttemptReviewModal } from './AttemptReviewModal';
import { LeaderboardView } from './LeaderboardView';

interface StudentDashboardProps {
  user: User;
  initialSubjectId?: number | null;
  refreshToken: number;
  onStartQuiz: (quizId: number) => void;
  onLogout: () => void;
  onHome: () => void;
}

type StudentTab = 'overview' | 'quizzes' | 'history' | 'leaderboard' | 'profile';

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function StudentDashboard({
  user,
  initialSubjectId = null,
  refreshToken,
  onStartQuiz,
  onLogout,
  onHome,
}: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>(initialSubjectId ? 'quizzes' : 'overview');
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(initialSubjectId);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewResultId, setReviewResultId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [subRes, quizRes, attRes, anaRes] = await Promise.all([
        apiRequest<{ subjects: Subject[] }>('/api/subjects', {}, null),
        apiRequest<{ quizzes: QuizSummary[] }>('/api/quizzes', {}, null),
        apiRequest<{ attempts: AttemptSummary[] }>('/api/student/attempts'),
        apiRequest<StudentAnalytics>('/api/student/analytics'),
      ]);
      setSubjects(subRes.subjects);
      setQuizzes(quizRes.quizzes);
      setAttempts(attRes.attempts);
      setAnalytics(anaRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  const filteredQuizzes = selectedSubjectId
    ? quizzes.filter((q) => q.subjectId === selectedSubjectId)
    : quizzes;

  const navItems: Array<{ id: StudentTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'quizzes', label: 'Subjects & Quizzes', icon: BookOpen },
    { id: 'history', label: 'Attempt History', icon: History },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen paper-canvas flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#F3F0EA] border-b lg:border-b-0 lg:border-r border-[#141414]/15 flex flex-col shrink-0">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between lg:block">
          <button
            type="button"
            onClick={onHome}
            className="text-lg font-bold tracking-tight text-slate-900 font-display cursor-pointer"
          >
            Quiz Master
          </button>
          <p className="text-xs text-slate-500 mt-0.5 hidden lg:block">Student Workspace</p>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-indigo-700' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-100">
          <div className="px-2 mb-3">
            <p className="text-sm font-semibold text-slate-900 truncate">{user.fullName}</p>
            <p className="text-xs font-mono text-slate-500 truncate">
              {user.usn || user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 truncate">
              Student Dashboard · {user.department}
            </p>
            <h1 className="text-lg font-bold text-slate-900 truncate">
              Welcome, {user.fullName}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('quizzes')}
              className="px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Start Quiz
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-700 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 bg-slate-200/70 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : activeTab === 'overview' ? (
            <>
              {/* Metrics Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Quizzes Taken</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {analytics?.totalAttempts ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Average Score</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-blue-700">
                    {analytics?.avgPercentage.toFixed(1) ?? '0.0'}%
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Best Score</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-violet-700">
                    {analytics?.bestPercentage.toFixed(1) ?? '0.0'}%
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Marks Earned</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {analytics?.totalMarksEarned ?? 0}
                  </p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <h2 className="text-base font-bold text-slate-900">Subject Performance</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your average percentage across attempted subjects
                  </p>
                  <div className="h-60 mt-4">
                    {analytics && analytics.bySubject.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.bySubject}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="subjectName"
                            tick={{ fontSize: 11, fill: '#475569' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Bar dataKey="avgPercentage" name="Average %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-slate-500">
                        Complete your first quiz to see subject analytics.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <h2 className="text-base font-bold text-slate-900">Recent Score Trend</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Percentage progression across your last attempts
                  </p>
                  <div className="h-60 mt-4">
                    {analytics && analytics.trend.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={analytics.trend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: '#475569' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="percentage"
                            name="Score %"
                            stroke="#1d4ed8"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: '#7c3aed' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-slate-500">
                        Your progress curve will appear after attempting quizzes.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Subject Launch */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900">Available Quizzes</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('quizzes')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Browse all subjects
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {quizzes.slice(0, 6).map((q) => (
                    <div
                      key={q.id}
                      className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4 hover:border-indigo-300 transition-colors"
                    >
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {q.subjectName} · {q.difficulty}
                        </p>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">{q.title}</h3>
                        <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                          {q.questionCount} questions · {q.durationMinutes} min · {q.totalMarks} marks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartQuiz(q.id)}
                        disabled={q.questionCount === 0}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-40 cursor-pointer"
                      >
                        Start Quiz
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : activeTab === 'quizzes' ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Subjects &amp; Quizzes
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Filter by subject and start any published timed assessment.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit max-w-full overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedSubjectId(null)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedSubjectId === null
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Subjects
                </button>
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSubjectId(s.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedSubjectId === s.id
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>

              {filteredQuizzes.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                  No published quizzes available for this subject yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredQuizzes.map((q) => (
                    <div
                      key={q.id}
                      className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
                    >
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {q.subjectName} · {q.subjectCode} · {q.difficulty}
                        </p>
                        <h3 className="mt-1.5 text-lg font-bold text-slate-900">{q.title}</h3>
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                          {q.description}
                        </p>
                      </div>
                      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-slate-500 tabular-nums flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {q.durationMinutes} min
                          </span>
                          <span>{q.questionCount} MCQs</span>
                          <span>{q.totalMarks} marks</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartQuiz(q.id)}
                          disabled={q.questionCount === 0}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-40 cursor-pointer"
                        >
                          Start Quiz
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'history' ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Attempt History
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your private record of submitted quizzes and answer reviews.
                </p>
              </div>

              {attempts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-800">No quiz attempts yet</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('quizzes')}
                    className="px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold cursor-pointer"
                  >
                    Take your first quiz
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-3 px-4">Quiz</th>
                          <th className="py-3 px-4">Subject</th>
                          <th className="py-3 px-4 text-right">Score</th>
                          <th className="py-3 px-4 text-right">Percent</th>
                          <th className="py-3 px-4 text-right hidden sm:table-cell">Time</th>
                          <th className="py-3 px-4 hidden md:table-cell">Result</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {attempts.map((a) => (
                          <tr key={a.id} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900">{a.quizTitle}</p>
                              <p className="text-xs text-slate-500">
                                {new Date(a.submittedAt).toLocaleDateString()}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600">{a.subjectName}</td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                              {a.score}/{a.totalMarks}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                              {a.percentage.toFixed(1)}%
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">
                              {formatSeconds(a.timeTakenSeconds)}
                            </td>
                            <td className="py-3.5 px-4 hidden md:table-cell">
                              <span
                                className={`text-xs font-medium ${
                                  a.passed ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                {a.passed ? 'Passed' : 'Failed'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setReviewResultId(a.id)}
                                className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer whitespace-nowrap"
                              >
                                Review
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'leaderboard' ? (
            <LeaderboardView subjects={subjects} currentUserId={user.id} />
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">Student Profile</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Registered account information for AMC Engineering College assessments.
                </p>
              </div>
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Full Name</dt>
                  <dd className="font-semibold text-slate-900">{user.fullName}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-medium text-slate-900">{user.email}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">USN / Roll Number</dt>
                  <dd className="font-mono text-slate-900">{user.usn || 'Not provided'}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="text-slate-900 text-right">{user.department}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Semester</dt>
                  <dd className="font-mono text-slate-900">
                    {user.semester ? `Semester ${user.semester}` : '—'}
                  </dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Member Since</dt>
                  <dd className="font-mono text-slate-900">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </main>
      </div>

      {reviewResultId !== null && (
        <AttemptReviewModal
          resultId={reviewResultId}
          onClose={() => setReviewResultId(null)}
        />
      )}
    </div>
  );
}
