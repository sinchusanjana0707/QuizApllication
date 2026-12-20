import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowLeft } from 'lucide-react';
import {
  apiRequest,
  getMemorySessionToken,
  registerFirebaseTokenGetter,
  setMemorySessionToken,
} from './lib/api';
import { auth, firebaseLogOut } from './lib/firebase';
import type { PublicOverview, QuizSummary, User, UserRole } from './types';
import { ArchiveHero } from './components/ArchiveHero';
import { ToastStack, type ToastMessage } from './components/Toast';

const AuthView = lazy(() =>
  import('./components/AuthView').then((m) => ({ default: m.AuthView })),
);
const LeaderboardView = lazy(() =>
  import('./components/LeaderboardView').then((m) => ({ default: m.LeaderboardView })),
);
const QuizRunner = lazy(() =>
  import('./components/QuizRunner').then((m) => ({ default: m.QuizRunner })),
);
const StudentDashboard = lazy(() =>
  import('./components/StudentDashboard').then((m) => ({ default: m.StudentDashboard })),
);
const TeacherDashboard = lazy(() =>
  import('./components/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })),
);

function ViewFallback() {
  return (
    <div
      className="min-h-screen paper-canvas flex items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="lv-grain" aria-hidden="true" />
      <p className="lv-lbl relative z-10" style={{ color: 'var(--cobalt)' }}>
        Loading…
      </p>
    </div>
  );
}

type AppView = 'landing' | 'auth' | 'student' | 'teacher' | 'quiz' | 'leaderboard';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [authInitialRole, setAuthInitialRole] = useState<UserRole>('student');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [pendingQuizId, setPendingQuizId] = useState<number | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<number | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadArchiveData = useCallback(async () => {
    try {
      const [ov, qz] = await Promise.all([
        apiRequest<PublicOverview>('/api/public/overview', {}, null),
        apiRequest<{ quizzes: QuizSummary[] }>('/api/quizzes', {}, null),
      ]);
      setOverview(ov);
      setQuizzes(qz.quizzes);
    } catch (err) {
      console.error('Failed to load archive data:', err);
    }
  }, []);

  useEffect(() => {
    void loadArchiveData();
  }, [loadArchiveData, refreshToken]);

  useEffect(() => {
    registerFirebaseTokenGetter(async () => {
      await auth.authStateReady();
      if (!auth.currentUser) return null;
      return auth.currentUser.getIdToken();
    });

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (getMemorySessionToken()) return;
      if (!fbUser) return;
      try {
        const token = await fbUser.getIdToken();
        const res = await apiRequest<{ user: User }>('/api/auth/me', {}, token);
        setCurrentUser(res.user);
      } catch {
        // Not synced yet
      }
    });

    return () => {
      unsub();
      registerFirebaseTokenGetter(null);
    };
  }, []);

  const handleOpenAuth = (role: UserRole) => {
    if (currentUser && currentUser.role === role) {
      setView(role === 'teacher' ? 'teacher' : 'student');
      return;
    }
    setAuthInitialRole(role);
    setView('auth');
  };

  const handleStartQuizFromHero = (quizId: number) => {
    if (currentUser) {
      setActiveQuizId(quizId);
      setView('quiz');
    } else {
      setPendingQuizId(quizId);
      setAuthInitialRole('student');
      setView('auth');
      notify('success', 'Sign in as a student to start this timed quiz.');
    }
  };

  const handleAuthSuccess = (user: User) => {
    setCurrentUser(user);
    setRefreshToken((r) => r + 1);
    if (pendingQuizId !== null && user.role === 'student') {
      setActiveQuizId(pendingQuizId);
      setPendingQuizId(null);
      setView('quiz');
      return;
    }
    setPendingQuizId(null);
    setView(user.role === 'teacher' ? 'teacher' : 'student');
  };

  const handleLogout = async () => {
    try {
      const memToken = getMemorySessionToken();
      if (memToken) {
        await apiRequest('/api/auth/logout', { method: 'POST' }, memToken).catch(() => {});
        setMemorySessionToken(null);
      }
      if (auth.currentUser) {
        await firebaseLogOut().catch(() => {});
      }
    } finally {
      setCurrentUser(null);
      setActiveQuizId(null);
      setPendingQuizId(null);
      setView('landing');
      notify('success', 'You have signed out.');
    }
  };

  const handleLaunchQuiz = (quizId: number) => {
    setActiveQuizId(quizId);
    setView('quiz');
  };

  return (
    <>
      {view === 'landing' && (
        <ArchiveHero
          overview={overview}
          quizzes={quizzes}
          currentUser={currentUser}
          onStartQuiz={handleStartQuizFromHero}
          onOpenAuth={handleOpenAuth}
          onOpenDashboard={() =>
            setView(currentUser?.role === 'teacher' ? 'teacher' : 'student')
          }
          onOpenLeaderboard={() => setView('leaderboard')}
        />
      )}

      <Suspense fallback={<ViewFallback />}>
        {view === 'auth' && (
          <AuthView
            initialRole={authInitialRole}
            onSuccess={handleAuthSuccess}
            onBack={() => {
              setPendingQuizId(null);
              setView('landing');
            }}
            onNotify={notify}
          />
        )}

        {view === 'leaderboard' && (
          <div className="min-h-screen paper-canvas">
            <div className="lv-grain" aria-hidden="true" />
            <header
              className="sticky top-0 z-30 border-b"
              style={{ background: 'var(--paper)', borderColor: 'var(--rule-soft)' }}
            >
              <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() =>
                    setView(
                      currentUser
                        ? currentUser.role === 'teacher'
                          ? 'teacher'
                          : 'student'
                        : 'landing',
                    )
                  }
                  className="inline-flex items-center gap-2 lv-lbl cursor-pointer"
                  style={{ color: 'var(--cobalt)' }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <span className="lv-lbl" style={{ color: 'var(--cobalt)' }}>
                  QUIZ MASTER · LEADERBOARD
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const first = quizzes[0];
                    if (first) handleStartQuizFromHero(first.id);
                    else handleOpenAuth('student');
                  }}
                  className="px-4 py-2 lv-lbl paper-btn-cobalt cursor-pointer"
                >
                  Start Quiz
                </button>
              </div>
            </header>
            <main className="max-w-6xl mx-auto px-6 py-10 relative z-10">
              <LeaderboardView
                subjects={overview?.subjects ?? []}
                currentUserId={currentUser?.id}
              />
            </main>
          </div>
        )}

        {view === 'student' && currentUser && (
          <StudentDashboard
            user={currentUser}
            refreshToken={refreshToken}
            onStartQuiz={handleLaunchQuiz}
            onLogout={() => void handleLogout()}
            onHome={() => setView('landing')}
          />
        )}

        {view === 'teacher' && currentUser && currentUser.role === 'teacher' && (
          <TeacherDashboard
            user={currentUser}
            onLogout={() => void handleLogout()}
            onHome={() => setView('landing')}
            onNotify={notify}
          />
        )}

        {view === 'quiz' && activeQuizId !== null && currentUser && (
          <QuizRunner
            quizId={activeQuizId}
            onExit={() => {
              setActiveQuizId(null);
              setView(currentUser.role === 'teacher' ? 'teacher' : 'student');
              setRefreshToken((r) => r + 1);
            }}
            onCompleted={() => setRefreshToken((r) => r + 1)}
            onNotify={notify}
          />
        )}
      </Suspense>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
