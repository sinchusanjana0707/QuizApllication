import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import type {
  AttemptSummary,
  QuizQuestionAdmin,
  QuizSummary,
  StudentRecord,
  Subject,
  TeacherAnalytics,
  User,
} from '../types';
import { AttemptReviewModal } from './AttemptReviewModal';
import { JavaGuidePanel } from './JavaGuidePanel';
import { LeaderboardView } from './LeaderboardView';

interface TeacherDashboardProps {
  user: User;
  onLogout: () => void;
  onHome: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type TeacherTab =
  | 'overview'
  | 'subjects'
  | 'quizzes'
  | 'students'
  | 'results'
  | 'leaderboard'
  | 'mysql';

export function TeacherDashboard({ user, onLogout, onHome, onNotify }: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<TeacherAnalytics | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [results, setResults] = useState<AttemptSummary[]>([]);
  const [studentQuery, setStudentQuery] = useState('');
  const [resultSubjectFilter, setResultSubjectFilter] = useState<number | ''>('');
  const [reviewResultId, setReviewResultId] = useState<number | null>(null);

  // Subject form state
  const [editingSubjectId, setEditingSubjectId] = useState<number | null>(null);
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subAccent, setSubAccent] = useState<'blue' | 'indigo' | 'violet'>('blue');
  const [subSaving, setSubSaving] = useState(false);
  const [deleteSubjectId, setDeleteSubjectId] = useState<number | null>(null);

  // Quiz form state
  const [editingQuizId, setEditingQuizId] = useState<number | null>(null);
  const [quizFormOpen, setQuizFormOpen] = useState(false);
  const [qSubjectId, setQSubjectId] = useState<number>(0);
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qDifficulty, setQDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [qDuration, setQDuration] = useState('10');
  const [qPassPct, setQPassPct] = useState('40');
  const [qPublished, setQPublished] = useState(true);
  const [quizSaving, setQuizSaving] = useState(false);
  const [deleteQuizId, setDeleteQuizId] = useState<number | null>(null);

  // Question builder state
  const [managingQuiz, setManagingQuiz] = useState<QuizSummary | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionAdmin[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [promptText, setPromptText] = useState('');
  const [marksValue, setMarksValue] = useState('2');
  const [explanationText, setExplanationText] = useState('');
  const [optTexts, setOptTexts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctIdx, setCorrectIdx] = useState<number>(0);
  const [questionSaving, setQuestionSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [anaRes, subRes, quizRes, stuRes, resRes] = await Promise.all([
        apiRequest<TeacherAnalytics>('/api/teacher/analytics'),
        apiRequest<{ subjects: Subject[] }>('/api/subjects', {}, null),
        apiRequest<{ quizzes: QuizSummary[] }>('/api/teacher/quizzes'),
        apiRequest<{ students: StudentRecord[] }>('/api/teacher/students'),
        apiRequest<{ results: AttemptSummary[] }>('/api/teacher/results'),
      ]);
      setAnalytics(anaRes);
      setSubjects(subRes.subjects);
      setQuizzes(quizRes.quizzes);
      setStudents(stuRes.students);
      setResults(resRes.results);
      if (subRes.subjects.length > 0 && qSubjectId === 0) {
        setQSubjectId(subRes.subjects[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load faculty dashboard.');
    } finally {
      setLoading(false);
    }
  }, [qSubjectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Load questions when managing a quiz
  const openQuestionManager = async (quiz: QuizSummary) => {
    setManagingQuiz(quiz);
    resetQuestionForm();
    setLoadingQuestions(true);
    try {
      const res = await apiRequest<{ questions: QuizQuestionAdmin[] }>(
        `/api/teacher/quizzes/${quiz.id}/questions`,
      );
      setQuizQuestions(res.questions);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load questions.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setPromptText('');
    setMarksValue('2');
    setExplanationText('');
    setOptTexts(['', '', '', '']);
    setCorrectIdx(0);
  };

  const startEditQuestion = (q: QuizQuestionAdmin) => {
    setEditingQuestionId(q.id);
    setPromptText(q.prompt);
    setMarksValue(String(q.marks));
    setExplanationText(q.explanation || '');
    const padded: [string, string, string, string] = [
      q.options[0]?.text ?? '',
      q.options[1]?.text ?? '',
      q.options[2]?.text ?? '',
      q.options[3]?.text ?? '',
    ];
    setOptTexts(padded);
    const cIndex = q.options.findIndex((o) => o.isCorrect);
    setCorrectIdx(cIndex >= 0 ? cIndex : 0);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingQuiz) return;
    if (optTexts.some((t) => !t.trim())) {
      onNotify('error', 'Please fill in all four answer options.');
      return;
    }
    setQuestionSaving(true);
    try {
      const body = {
        prompt: promptText.trim(),
        marks: Number(marksValue),
        explanation: explanationText.trim() || null,
        options: optTexts.map((t) => t.trim()),
        correctIndex: correctIdx,
      };
      if (editingQuestionId) {
        await apiRequest(`/api/teacher/questions/${editingQuestionId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        onNotify('success', 'Question updated.');
      } else {
        await apiRequest(`/api/teacher/quizzes/${managingQuiz.id}/questions`, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        onNotify('success', 'Question added and quiz total marks updated.');
      }
      resetQuestionForm();
      const refreshed = await apiRequest<{ questions: QuizQuestionAdmin[] }>(
        `/api/teacher/quizzes/${managingQuiz.id}/questions`,
      );
      setQuizQuestions(refreshed.questions);
      void loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save question.');
    } finally {
      setQuestionSaving(false);
    }
  };

  const handleDeleteQuestion = async (questionId: number) => {
    if (!managingQuiz) return;
    try {
      await apiRequest(`/api/teacher/questions/${questionId}`, { method: 'DELETE' });
      onNotify('success', 'Question deleted.');
      const refreshed = await apiRequest<{ questions: QuizQuestionAdmin[] }>(
        `/api/teacher/quizzes/${managingQuiz.id}/questions`,
      );
      setQuizQuestions(refreshed.questions);
      void loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete question.');
    }
  };

  // Subject CRUD handlers
  const openCreateSubject = () => {
    setEditingSubjectId(null);
    setSubName('');
    setSubCode('');
    setSubDesc('');
    setSubAccent('blue');
    setSubjectFormOpen(true);
  };

  const openEditSubject = (s: Subject) => {
    setEditingSubjectId(s.id);
    setSubName(s.name);
    setSubCode(s.code);
    setSubDesc(s.description);
    setSubAccent(s.accent);
    setSubjectFormOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubSaving(true);
    try {
      const payload = {
        name: subName.trim(),
        code: subCode.trim().toUpperCase(),
        description: subDesc.trim(),
        accent: subAccent,
      };
      if (editingSubjectId) {
        await apiRequest(`/api/teacher/subjects/${editingSubjectId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'Subject updated successfully.');
      } else {
        await apiRequest('/api/teacher/subjects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'Subject added successfully.');
      }
      setSubjectFormOpen(false);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save subject.');
    } finally {
      setSubSaving(false);
    }
  };

  const handleConfirmDeleteSubject = async () => {
    if (!deleteSubjectId) return;
    try {
      await apiRequest(`/api/teacher/subjects/${deleteSubjectId}`, { method: 'DELETE' });
      onNotify('success', 'Subject deleted.');
      setDeleteSubjectId(null);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete subject.');
    }
  };

  // Quiz CRUD handlers
  const openCreateQuiz = () => {
    setEditingQuizId(null);
    setQSubjectId(subjects[0]?.id ?? 0);
    setQTitle('');
    setQDesc('');
    setQDifficulty('Intermediate');
    setQDuration('10');
    setQPassPct('40');
    setQPublished(true);
    setQuizFormOpen(true);
  };

  const openEditQuiz = (q: QuizSummary) => {
    setEditingQuizId(q.id);
    setQSubjectId(q.subjectId);
    setQTitle(q.title);
    setQDesc(q.description);
    setQDifficulty(q.difficulty);
    setQDuration(String(q.durationMinutes));
    setQPassPct(String(q.passPercentage));
    setQPublished(q.isPublished);
    setQuizFormOpen(true);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuizSaving(true);
    try {
      const payload = {
        subjectId: Number(qSubjectId),
        title: qTitle.trim(),
        description: qDesc.trim(),
        difficulty: qDifficulty,
        durationMinutes: Number(qDuration),
        passPercentage: Number(qPassPct),
        isPublished: qPublished,
      };
      if (editingQuizId) {
        await apiRequest(`/api/teacher/quizzes/${editingQuizId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'Quiz updated.');
      } else {
        await apiRequest('/api/teacher/quizzes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'Quiz created. Click Manage Questions to add MCQs.');
      }
      setQuizFormOpen(false);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save quiz.');
    } finally {
      setQuizSaving(false);
    }
  };

  const handleConfirmDeleteQuiz = async () => {
    if (!deleteQuizId) return;
    try {
      await apiRequest(`/api/teacher/quizzes/${deleteQuizId}`, { method: 'DELETE' });
      onNotify('success', 'Quiz deleted.');
      setDeleteQuizId(null);
      if (managingQuiz?.id === deleteQuizId) setManagingQuiz(null);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete quiz.');
    }
  };

  const filteredStudents = students.filter((s) => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      (s.usn || '').toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    );
  });

  const filteredResults = resultSubjectFilter
    ? results.filter((r) => r.subjectId === Number(resultSubjectFilter))
    : results;

  const navItems: Array<{ id: TeacherTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'subjects', label: 'Subjects', icon: BookOpen },
    { id: 'quizzes', label: 'Quizzes & Questions', icon: ClipboardList },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'results', label: 'Results', icon: BarChart3 },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'mysql', label: 'Java / MySQL Guide', icon: Database },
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
          <p className="text-xs text-violet-700 font-medium mt-0.5 hidden lg:block">
            Faculty &amp; Admin Console
          </p>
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
                    ? 'bg-violet-50 text-violet-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-violet-700' : 'text-slate-400'}`} />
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

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 truncate">
              AMC Engineering College · Faculty Dashboard
            </p>
            <h1 className="text-lg font-bold text-slate-900 truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {activeTab === 'subjects' && (
              <button
                type="button"
                onClick={openCreateSubject}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Subject
              </button>
            )}
            {activeTab === 'quizzes' && (
              <button
                type="button"
                onClick={openCreateQuiz}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Quiz
              </button>
            )}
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
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Registered Students</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {analytics?.totalStudents ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Subjects / Quizzes</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {analytics?.totalSubjects ?? 0}
                    <span className="text-lg text-slate-400"> / {analytics?.totalQuizzes ?? 0}</span>
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Cohort Average</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-blue-700">
                    {analytics?.avgPercentage.toFixed(1) ?? '0.0'}%
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Pass Rate</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-violet-700">
                    {analytics?.passRate.toFixed(1) ?? '0.0'}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <h2 className="text-base font-bold text-slate-900">Average Score by Subject</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mean student percentage across all graded attempts
                  </p>
                  <div className="h-64 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.bySubject ?? []}>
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
                        <Bar dataKey="avgPercentage" name="Average %" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <h2 className="text-base font-bold text-slate-900">Score Distribution</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Number of attempts grouped by percentage band
                  </p>
                  <div className="h-64 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.scoreDistribution ?? []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="band"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip />
                        <Bar dataKey="count" name="Attempts" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">Recent Submissions</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('results')}
                    className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                  >
                    View all results
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Quiz</th>
                        <th className="py-3 px-4 text-right">Score</th>
                        <th className="py-3 px-4 text-right">Percent</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {(analytics?.recentAttempts ?? []).map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{r.studentName}</p>
                            <p className="text-xs font-mono text-slate-500">{r.studentUsn || r.studentEmail}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-slate-900">{r.quizTitle}</p>
                            <p className="text-xs text-slate-500">{r.subjectName}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {r.score}/{r.totalMarks}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {r.percentage.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setReviewResultId(r.id)}
                              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : activeTab === 'subjects' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {subjects.map((s) => (
                <div
                  key={s.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <p className="text-xs font-mono text-slate-500">{s.code}</p>
                    <h3 className="mt-1 text-lg font-bold text-slate-900">{s.name}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.description}</p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 tabular-nums">
                      {s.quizCount} quizzes · {s.questionCount} MCQs
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditSubject(s)}
                        className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700 cursor-pointer"
                        aria-label={`Edit ${s.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteSubjectId(s.id)}
                        className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        aria-label={`Delete ${s.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : activeTab === 'quizzes' ? (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Quiz Title</th>
                        <th className="py-3 px-4">Subject</th>
                        <th className="py-3 px-4 text-right">Duration</th>
                        <th className="py-3 px-4 text-right">MCQs</th>
                        <th className="py-3 px-4 text-right">Total Marks</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {quizzes.map((q) => (
                        <tr key={q.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{q.title}</p>
                            <p className="text-xs text-slate-500">{q.difficulty}</p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">
                            {q.subjectName} · <span className="font-mono text-xs">{q.subjectCode}</span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {q.durationMinutes} min
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {q.questionCount}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {q.totalMarks}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs font-medium ${
                                q.isPublished ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {q.isPublished ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void openQuestionManager(q)}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 whitespace-nowrap cursor-pointer"
                              >
                                Questions
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditQuiz(q)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700 cursor-pointer"
                                aria-label="Edit quiz"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteQuizId(q.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                aria-label="Delete quiz"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'students' ? (
            <div className="space-y-5">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Search by name, USN, email, or department..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">USN</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-right">Sem</th>
                        <th className="py-3 px-4 text-right">Attempts</th>
                        <th className="py-3 px-4 text-right">Avg %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">
                              {s.fullName}
                              {s.isSample && (
                                <span className="ml-2 text-xs font-normal text-slate-400">
                                  (sample)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">{s.email}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                            {s.usn || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{s.department}</td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {s.semester ?? '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {s.attemptCount}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {s.avgPercentage !== null ? `${s.avgPercentage.toFixed(1)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'results' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={resultSubjectFilter}
                  onChange={(e) =>
                    setResultSubjectFilter(e.target.value ? Number(e.target.value) : '')
                  }
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="">All subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-500 tabular-nums">
                  Showing {filteredResults.length} attempt(s)
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Quiz</th>
                        <th className="py-3 px-4 text-right">Marks</th>
                        <th className="py-3 px-4 text-right">Percent</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredResults.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{r.studentName}</p>
                            <p className="text-xs font-mono text-slate-500">
                              {r.studentUsn || r.studentEmail}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-slate-900">{r.quizTitle}</p>
                            <p className="text-xs text-slate-500">
                              {r.subjectName} · {new Date(r.submittedAt).toLocaleDateString()}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {r.score}/{r.totalMarks}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {r.percentage.toFixed(1)}%
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs font-medium ${
                                r.passed ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {r.passed ? 'Passed' : 'Failed'}
                              {r.autoSubmitted ? ' (auto)' : ''}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setReviewResultId(r.id)}
                              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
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
            </div>
          ) : activeTab === 'leaderboard' ? (
            <LeaderboardView subjects={subjects} />
          ) : (
            <JavaGuidePanel />
          )}
        </main>
      </div>

      {/* Subject Modal */}
      {subjectFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveSubject}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingSubjectId ? 'Edit Subject' : 'Add Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setSubjectFormOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject Name</label>
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                required
                placeholder="Operating Systems"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject Code</label>
              <input
                type="text"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                required
                placeholder="BCS404"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                value={subDesc}
                onChange={(e) => setSubDesc(e.target.value)}
                required
                rows={3}
                placeholder="Processes, scheduling, deadlocks, paging, and file systems."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubjectFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subSaving}
                className="px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {subSaving ? 'Saving...' : 'Save Subject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quiz Modal */}
      {quizFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveQuiz}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingQuizId ? 'Edit Quiz' : 'Create Quiz'}
              </h3>
              <button
                type="button"
                onClick={() => setQuizFormOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                <select
                  value={qSubjectId}
                  onChange={(e) => setQSubjectId(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Difficulty</label>
                <select
                  value={qDifficulty}
                  onChange={(e) =>
                    setQDifficulty(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quiz Title</label>
              <input
                type="text"
                value={qTitle}
                onChange={(e) => setQTitle(e.target.value)}
                required
                placeholder="Java Collections & Streams"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                value={qDesc}
                onChange={(e) => setQDesc(e.target.value)}
                required
                rows={2}
                placeholder="Test understanding of List, Set, Map, and Stream pipelines."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={qDuration}
                  onChange={(e) => setQDuration(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pass Threshold (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={qPassPct}
                  onChange={(e) => setQPassPct(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={qPublished}
                onChange={(e) => setQPublished(e.target.checked)}
                className="rounded border-slate-300"
              />
              Published (visible to students)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuizFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={quizSaving}
                className="px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {quizSaving ? 'Saving...' : 'Save Quiz'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Question Builder Modal */}
      {managingQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {managingQuiz.subjectName} · {managingQuiz.durationMinutes} min
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  Questions: {managingQuiz.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManagingQuiz(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Form */}
              <form onSubmit={handleSaveQuestion} className="lg:col-span-5 space-y-3.5">
                <h4 className="text-sm font-bold text-slate-900">
                  {editingQuestionId ? 'Edit Question' : 'Add New Question'}
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Question Prompt
                  </label>
                  <textarea
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    required
                    rows={3}
                    placeholder="Write the multiple-choice question..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Four Options (select the correct answer)
                  </label>
                  {(['A', 'B', 'C', 'D'] as const).map((label, idx) => (
                    <div key={label} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correctOption"
                        checked={correctIdx === idx}
                        onChange={() => setCorrectIdx(idx)}
                        aria-label={`Mark option ${label} as correct`}
                        className="cursor-pointer"
                      />
                      <span className="text-xs font-mono font-semibold w-4 text-slate-500">
                        {label}
                      </span>
                      <input
                        type="text"
                        value={optTexts[idx]}
                        onChange={(e) => {
                          const next = [...optTexts] as [string, string, string, string];
                          next[idx] = e.target.value;
                          setOptTexts(next);
                        }}
                        required
                        placeholder={`Option ${label}`}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Marks</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={marksValue}
                      onChange={(e) => setMarksValue(e.target.value)}
                      required
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Explanation (optional)
                    </label>
                    <input
                      type="text"
                      value={explanationText}
                      onChange={(e) => setExplanationText(e.target.value)}
                      placeholder="Shown after submission"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={questionSaving}
                    className="flex-1 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {questionSaving
                      ? 'Saving...'
                      : editingQuestionId
                        ? 'Update Question'
                        : 'Add Question'}
                  </button>
                  {editingQuestionId && (
                    <button
                      type="button"
                      onClick={resetQuestionForm}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {/* Existing Questions */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    Question Bank ({quizQuestions.length})
                  </h4>
                  <span className="text-xs font-mono text-slate-500">
                    Total marks: {quizQuestions.reduce((acc, q) => acc + q.marks, 0)}
                  </span>
                </div>

                {loadingQuestions ? (
                  <div className="h-32 rounded-xl bg-slate-100 animate-pulse" />
                ) : quizQuestions.length === 0 ? (
                  <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-sm text-slate-500">
                    No questions added yet. Use the form on the left to add MCQs.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {quizQuestions.map((q, idx) => (
                      <div key={q.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {idx + 1}. {q.prompt}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs font-mono text-slate-500 mr-1">
                              {q.marks}m
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditQuestion(q)}
                              className="p-1 text-slate-400 hover:text-blue-700 cursor-pointer"
                              aria-label="Edit question"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteQuestion(q.id)}
                              className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                              aria-label="Delete question"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {q.options.map((opt) => (
                            <div
                              key={opt.id}
                              className={`px-2.5 py-1.5 rounded-md border ${
                                opt.isCorrect
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium'
                                  : 'border-slate-100 bg-slate-50 text-slate-600'
                              }`}
                            >
                              <span className="font-mono mr-1.5">{opt.label}.</span>
                              {opt.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmations */}
      {deleteSubjectId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-lg">
            <h3 className="text-lg font-bold text-slate-900">Delete subject?</h3>
            <p className="text-sm text-slate-600">
              This will permanently remove the subject along with all its quizzes, questions, and
              recorded attempts.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteSubjectId(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteSubject()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteQuizId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-lg">
            <h3 className="text-lg font-bold text-slate-900">Delete quiz?</h3>
            <p className="text-sm text-slate-600">
              All questions and student results for this quiz will be permanently deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteQuizId(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteQuiz()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewResultId !== null && (
        <AttemptReviewModal
          resultId={reviewResultId}
          onClose={() => setReviewResultId(null)}
        />
      )}
    </div>
  );
}
