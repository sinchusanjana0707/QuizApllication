import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { apiRequest, setMemorySessionToken } from '../lib/api';
import { signInWithGoogle } from '../lib/firebase';
import type { User, UserRole } from '../types';

interface AuthViewProps {
  initialRole?: UserRole;
  onSuccess: (user: User, usedFirebase: boolean) => void;
  onBack: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AuthView({
  initialRole = 'student',
  onSuccess,
  onBack,
  onNotify,
}: AuthViewProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [setupStatus, setSetupStatus] = useState<{ hasTeacher: boolean; inviteRequired: boolean } | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [usn, setUsn] = useState('');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [semester, setSemester] = useState('4');
  const [inviteCode, setInviteCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ hasTeacher: boolean; inviteRequired: boolean }>('/api/auth/setup-status', {}, null)
      .then((res) => {
        setSetupStatus(res);
        setSetupError(null);
      })
      .catch((err) => {
        setSetupStatus(null);
        setSetupError(
          err instanceof Error
            ? err.message
            : 'Unable to reach the authentication server right now.',
        );
      });
  }, []);

  const canRegisterTeacher =
    role === 'teacher' && (setupStatus ? !setupStatus.hasTeacher || setupStatus.inviteRequired : false);

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setError(null);
    if (nextRole === 'teacher' && setupStatus && setupStatus.hasTeacher && !setupStatus.inviteRequired) {
      setMode('login');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>(
          '/api/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({
              email: email.trim(),
              password,
              expectedRole: role,
            }),
          },
          null,
        );
        setMemorySessionToken(res.token);
        onNotify('success', `Welcome back, ${res.user.fullName}.`);
        onSuccess(res.user, false);
      } else {
        if (!fullName.trim() || fullName.trim().length < 2) {
          setError('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          setSubmitting(false);
          return;
        }
        const res = await apiRequest<{ token: string; user: User }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role,
              usn: usn.trim() || null,
              department,
              semester: role === 'student' ? Number(semester) : null,
              inviteCode: inviteCode.trim() || undefined,
            }),
          },
          null,
        );
        setMemorySessionToken(res.token);
        onNotify(
          'success',
          role === 'teacher'
            ? 'Faculty account created successfully.'
            : 'Student registration completed.',
        );
        onSuccess(res.user, false);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      setMemorySessionToken(null);
      const res = await apiRequest<{ user: User }>(
        '/api/auth/firebase-sync',
        {
          method: 'POST',
          body: JSON.stringify({
            role,
            inviteCode: inviteCode.trim() || undefined,
          }),
        },
        idToken,
      );
      onNotify('success', `Signed in as ${res.user.fullName}.`);
      onSuccess(res.user, true);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      let message = 'Google sign-in could not be completed.';
      if (raw.includes('popup-closed')) {
        message = 'Sign-in window was closed before completing.';
      } else if (raw.includes('popup-blocked')) {
        message = 'Your browser blocked the Google sign-in popup. Please allow popups and try again.';
      } else if (raw.includes('unauthorized-domain')) {
        message =
          'This domain is not authorized for Google Sign-In yet. Use email & password or add this domain in Firebase Auth settings.';
      } else if (raw.includes('operation-not-allowed')) {
        message = 'Google Sign-In is disabled in Firebase Authentication settings. Use email & password instead.';
      } else if (raw) {
        message = raw;
      }
      setError(message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen paper-canvas flex flex-col relative">
      <div className="lv-grain" aria-hidden="true" />
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between relative z-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 lv-lbl cursor-pointer whitespace-nowrap"
          style={{ color: 'var(--cobalt)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to archive
        </button>
        <span className="lv-lbl whitespace-nowrap" style={{ color: 'var(--cobalt)' }}>
          QUIZ MASTER — AMC ENGINEERING
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-8 relative z-10">
        <div
          className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
          style={{ background: 'var(--sheet)', border: '1px solid var(--rule-soft)' }}
        >
          {/* Left editorial visual panel */}
          <div
            className="lg:col-span-5 relative hidden lg:flex flex-col justify-between p-10 overflow-hidden"
            style={{ background: 'var(--cobalt)', color: 'var(--sheet)' }}
          >
            <div className="relative z-10">
              <p className="lv-lbl" style={{ color: '#c7d3ff' }}>
                AMC ENGINEERING COLLEGE
              </p>
              <h2
                className="mt-4 text-3xl font-semibold leading-tight tracking-tight"
                style={{ fontFamily: 'var(--sans)', color: 'var(--sheet)' }}
              >
                {role === 'teacher'
                  ? 'Manage assessments and student progress in one place.'
                  : 'Prepare smarter with timed engineering assessments.'}
              </h2>
              <p
                className="mt-5 text-base leading-relaxed"
                style={{ fontFamily: 'var(--serif)', color: '#e6ebff' }}
              >
                {role === 'teacher'
                  ? 'Create subjects, publish timed MCQ quizzes, configure marks, and inspect live class analytics backed by SQL storage.'
                  : 'Take timed quizzes across Java, Python, C, DBMS, Computer Networks, and Mathematics with automatic grading and detailed review.'}
              </p>
            </div>

            <div
              className="relative z-10 pt-8 space-y-2 text-xs"
              style={{ borderTop: '1px solid rgba(255,255,255,0.2)', color: '#e6ebff' }}
            >
              <div className="flex items-center justify-between">
                <span>Role separation</span>
                <span className="font-mono text-white">Student · Faculty</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Grading mode</span>
                <span className="font-mono text-white">Server-verified MCQ</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Database storage</span>
                <span className="font-mono text-white">Persistent SQL</span>
              </div>
            </div>
          </div>

          {/* Right auth form */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-1 p-1 w-fit" style={{ background: 'var(--paper)' }}>
              <button
                type="button"
                onClick={() => handleRoleSwitch('student')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  role === 'student'
                    ? 'bg-[#1F3FB0] text-[#F3F0EA]'
                    : 'text-[#6D6A63] hover:text-[#141414]'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('teacher')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  role === 'teacher'
                    ? 'bg-[#1F3FB0] text-[#F3F0EA]'
                    : 'text-[#6D6A63] hover:text-[#141414]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Teacher Portal
              </button>
            </div>

            <div className="mt-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {role === 'teacher'
                  ? mode === 'login'
                    ? 'Faculty Sign In'
                    : setupStatus && !setupStatus.hasTeacher
                      ? 'Set Up First Faculty Account'
                      : 'Register Faculty Account'
                  : mode === 'login'
                    ? 'Student Sign In'
                    : 'Create Student Account'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                {role === 'teacher' && mode === 'register' && setupStatus && !setupStatus.hasTeacher
                  ? 'No faculty account exists yet. Create the first administrator account with your chosen email and password.'
                  : role === 'teacher'
                    ? 'Access subject management, quiz builder, student directory, and performance reports.'
                    : 'Sign in to access your dashboard, timed quizzes, previous attempts, and leaderboard.'}
              </p>
            </div>

            {setupError && (
              <div className="mt-5 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
                {setupError}
              </div>
            )}

            {role === 'teacher' && setupStatus && !setupStatus.hasTeacher && mode === 'login' && (
              <div className="mt-5 px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">
                No faculty account exists yet. Switch to{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold underline cursor-pointer"
                >
                  Register
                </button>{' '}
                to create the first faculty account
                {setupStatus.inviteRequired ? ' using your configured Faculty Invite Code.' : '.'}
              </div>
            )}

            <div className="mt-5 flex items-center gap-6 border-b border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`pb-2.5 text-xs font-semibold uppercase tracking-widest border-b-2 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'border-[#1F3FB0] text-[#1F3FB0]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              {(role === 'student' || canRegisterTeacher) && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`pb-2.5 text-xs font-semibold uppercase tracking-widest border-b-2 transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'border-[#1F3FB0] text-[#1F3FB0]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Register
                </button>
              )}
            </div>

            {error && (
              <div className="mt-5 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {error}
              </div>
            )}

            {role === 'teacher' && setupStatus?.inviteRequired && mode === 'login' && (
              <div className="mt-5">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Faculty Invite Code{' '}
                  <span className="font-normal text-slate-500">
                    (only needed for first-time Google sign-in as faculty)
                  </span>
                </label>
                <input
                  type="password"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Leave blank if you already have a faculty account"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {googleLoading ? 'Signing in...' : 'Continue with Google'}
              </button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>or use email and password</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={role === 'teacher' ? 'Dr. Kavitha Menon' : 'Karthik Gowda'}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={role === 'teacher' ? 'faculty@amceducation.in' : 'student@amceducation.in'}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    required
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {role === 'teacher' ? 'Employee ID' : 'USN / Roll Number'}
                    </label>
                    <input
                      type="text"
                      value={usn}
                      onChange={(e) => setUsn(e.target.value)}
                      placeholder={role === 'teacher' ? 'AMC-FAC-104' : '1AM23CS045'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Department
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    >
                      <option>Computer Science & Engineering</option>
                      <option>Information Science & Engineering</option>
                      <option>AI & Machine Learning</option>
                      <option>Electronics & Communication</option>
                      <option>Mechanical Engineering</option>
                    </select>
                  </div>
                </div>
              )}

              {mode === 'register' && role === 'student' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {mode === 'register' && role === 'teacher' && setupStatus?.inviteRequired && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Faculty Invite Code
                  </label>
                  <input
                    type="password"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Enter configured faculty code"
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 paper-btn-cobalt text-xs font-semibold uppercase tracking-widest cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                    ? `Sign in as ${role === 'teacher' ? 'Teacher' : 'Student'}`
                    : role === 'teacher'
                      ? 'Create Faculty Account'
                      : 'Register as Student'}
              </button>
            </form>

            <div className="mt-5 text-sm text-slate-600 text-center">
              {role === 'student' ? (
                mode === 'login' ? (
                  <>
                    New student at AMC Engineering College?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError(null);
                      }}
                      className="font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      Register here
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      Sign in instead
                    </button>
                  </>
                )
              ) : canRegisterTeacher ? (
                mode === 'login' ? (
                  <>
                    {setupStatus && !setupStatus.hasTeacher
                      ? 'First time setting up Quiz Master? '
                      : 'Have a faculty invite code? '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError(null);
                      }}
                      className="font-semibold text-violet-700 hover:underline cursor-pointer"
                    >
                      {setupStatus && !setupStatus.hasTeacher
                        ? 'Create first faculty account'
                        : 'Register faculty account'}
                    </button>
                  </>
                ) : (
                  <>
                    Already have a faculty account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="font-semibold text-violet-700 hover:underline cursor-pointer"
                    >
                      Back to faculty login
                    </button>
                  </>
                )
              ) : (
                <span className="text-xs text-slate-500">
                  Faculty accounts are managed by the department administrator.
                </span>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
