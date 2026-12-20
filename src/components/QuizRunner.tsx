import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AttemptDetail, QuizTakePayload } from '../types';

interface QuizRunnerProps {
  quizId: number;
  onExit: () => void;
  onCompleted: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizRunner({ quizId, onExit, onCompleted, onNotify }: QuizRunnerProps) {
  const [payload, setPayload] = useState<QuizTakePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(600);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultDetail, setResultDetail] = useState<AttemptDetail | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const submittedRef = useRef<boolean>(false);
  const answersRef = useRef<Record<number, number>>({});

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<QuizTakePayload>(`/api/quizzes/${quizId}/take`)
      .then((res) => {
        if (!active) return;
        setPayload(res);
        setRemainingSeconds(res.quiz.durationMinutes * 60);
        startTimeRef.current = Date.now();
        submittedRef.current = false;
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to start quiz.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [quizId]);

  const submitQuiz = useCallback(
    async (autoSubmitted: boolean) => {
      if (submittedRef.current || !payload) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmSubmit(false);

      const elapsedSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      const answerPayload: Record<string, number> = {};
      for (const [qId, optId] of Object.entries(answersRef.current)) {
        answerPayload[String(qId)] = optId;
      }

      try {
        const res = await apiRequest<AttemptDetail>(`/api/quizzes/${quizId}/submit`, {
          method: 'POST',
          body: JSON.stringify({
            answers: answerPayload,
            timeTakenSeconds: elapsedSeconds,
            autoSubmitted,
          }),
        });
        setResultDetail(res);
        onCompleted();
        onNotify(
          'success',
          autoSubmitted
            ? 'Time expired — your quiz was automatically submitted and graded.'
            : 'Quiz submitted and graded successfully.',
        );
      } catch (err) {
        submittedRef.current = false;
        const msg = err instanceof Error ? err.message : 'Failed to submit quiz.';
        setError(msg);
        onNotify('error', msg);
      } finally {
        setSubmitting(false);
      }
    },
    [onCompleted, onNotify, payload, quizId],
  );

  // Live countdown timer with automatic submit at 00:00
  useEffect(() => {
    if (!payload || resultDetail || loading || payload.questions.length === 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void submitQuiz(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading, payload, resultDetail, submitQuiz]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Loading quiz questions...</p>
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Unable to load quiz</h2>
          <p className="text-sm text-slate-600">{error || 'Quiz data is unavailable.'}</p>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer"
          >
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  // Post-submission Results & Review Screen
  if (resultDetail) {
    const r = resultDetail.result;
    return (
      <div className="min-h-screen paper-canvas py-10 px-6 relative">
        <div className="lv-grain" aria-hidden="true" />
        <div className="max-w-4xl mx-auto space-y-6 animate-enter relative z-10">
          <div className="paper-sheet overflow-hidden">
            <div style={{ background: 'var(--cobalt)', color: 'var(--sheet)' }} className="p-8">
              <p className="text-xs font-mono text-indigo-100">
                {r.subjectName} · {r.subjectCode}
                {r.autoSubmitted ? ' · Auto-submitted' : ''}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">{r.quizTitle}</h1>
              <p className="mt-2 text-sm text-indigo-100">
                {r.passed
                  ? 'Congratulations — you passed this assessment.'
                  : 'Keep practicing — review the correct answers below and try again.'}
              </p>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-white/20">
                <div>
                  <p className="text-xs text-indigo-100">Final Score</p>
                  <p className="mt-1 text-3xl font-bold font-mono tabular-nums">
                    {r.score}/{r.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-indigo-100">Percentage</p>
                  <p className="mt-1 text-3xl font-bold font-mono tabular-nums">
                    {r.percentage.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-indigo-100">Correct / Wrong</p>
                  <p className="mt-1 text-xl font-bold font-mono tabular-nums mt-2">
                    {r.correctCount} / {r.wrongCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-indigo-100">Time Taken</p>
                  <p className="mt-1 text-xl font-bold font-mono tabular-nums mt-2">
                    {formatClock(r.timeTakenSeconds)}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/60">
              <div className="text-sm text-slate-600 tabular-nums">
                Status:{' '}
                <span className={r.passed ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                  {r.passed ? 'Passed' : 'Needs improvement'}
                </span>
                {' · '}
                {r.unansweredCount} unanswered
              </div>
              <button
                type="button"
                onClick={onExit}
                className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Answer Review</h2>
              {resultDetail.items.map((item, idx) => (
                <div
                  key={item.questionId}
                  className="border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {idx + 1}. {item.prompt}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 tabular-nums ${
                        item.isCorrect
                          ? 'text-emerald-700'
                          : item.selectedOptionId === null
                            ? 'text-slate-500'
                            : 'text-rose-700'
                      }`}
                    >
                      {item.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : item.selectedOptionId === null ? (
                        <MinusCircle className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      {item.marksAwarded}/{item.marks}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {item.options.map((opt) => {
                      const isSelected = opt.id === item.selectedOptionId;
                      const isCorrect = opt.isCorrect;
                      let style = 'border-slate-200 bg-slate-50/50 text-slate-700';
                      if (isCorrect) {
                        style = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                      } else if (isSelected) {
                        style = 'border-rose-300 bg-rose-50 text-rose-900';
                      }
                      return (
                        <div
                          key={opt.id}
                          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start justify-between gap-2 ${style}`}
                        >
                          <span>
                            <span className="font-mono font-semibold mr-2">{opt.label}.</span>
                            {opt.text}
                          </span>
                          {isCorrect && <span className="shrink-0 text-emerald-700">Correct</span>}
                          {isSelected && !isCorrect && (
                            <span className="shrink-0 text-rose-700">Your answer</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {item.explanation && (
                    <p className="text-xs text-slate-600 pt-2 border-t border-slate-100 leading-relaxed">
                      <span className="font-semibold text-slate-800">Explanation: </span>
                      {item.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (payload.questions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">{payload.quiz.title}</h2>
          <p className="text-sm text-slate-600">
            This quiz has no questions yet. Ask your teacher to add questions before starting.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer"
          >
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = payload.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const totalQuestions = payload.questions.length;
  const progressPct = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const lowTime = remainingSeconds <= 60;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Compact Sticky Quiz Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-mono text-slate-500 truncate">
              {payload.quiz.subjectName} · {payload.quiz.subjectCode}
            </p>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {payload.quiz.title}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border font-mono tabular-nums text-sm font-semibold ${
                lowTime
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatClock(remainingSeconds)}
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              disabled={submitting}
              className="px-4 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          </div>
        </div>
        <div className="h-1 bg-slate-100 w-full">
          <div
            className="h-full bg-[#1F3FB0] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Question Area */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono font-medium">
              Question {currentIndex + 1} of {totalQuestions}
            </span>
            <span className="font-mono">{currentQuestion.marks} marks</span>
          </div>

          <h2 className="text-xl font-bold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          <div className="space-y-3">
            {currentQuestion.options.map((opt) => {
              const selected = answers[currentQuestion.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: opt.id,
                    }))
                  }
                  className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all duration-150 flex items-start gap-3.5 cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-50/70 text-slate-900 ring-1 ring-indigo-500'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-semibold shrink-0 ${
                      selected
                        ? 'paper-btn-cobalt'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="text-sm leading-relaxed pt-0.5">{opt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>

            {answers[currentQuestion.id] !== undefined && (
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[currentQuestion.id];
                    return next;
                  })
                }
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Clear selection
              </button>
            )}

            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                Finish & Submit
              </button>
            )}
          </div>
        </section>

        {/* Right Question Navigator */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Question Navigator</h3>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {answeredCount} answered · {totalQuestions - answeredCount} remaining
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {payload.questions.map((q, idx) => {
              const isAnswered = answers[q.id] !== undefined;
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-10 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-indigo-600 paper-btn-cobalt'
                      : isAnswered
                        ? 'border-blue-300 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Total marks</span>
              <span className="font-mono font-semibold text-slate-900">
                {payload.quiz.totalMarks}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Pass threshold</span>
              <span className="font-mono font-semibold text-slate-900">
                {payload.quiz.passPercentage}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Duration</span>
              <span className="font-mono font-semibold text-slate-900">
                {payload.quiz.durationMinutes} min
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="w-full py-2 text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
          >
            Exit quiz without submitting
          </button>
        </aside>
      </main>

      {/* In-app Submit Confirmation Modal */}
      {confirmSubmit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-lg">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Submit your quiz?</h3>
              <p className="mt-2 text-sm text-slate-600">
                You have answered <span className="font-semibold">{answeredCount}</span> of{' '}
                <span className="font-semibold">{totalQuestions}</span> questions.
                {totalQuestions - answeredCount > 0 &&
                  ` ${totalQuestions - answeredCount} unanswered question(s) will receive zero marks.`}
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                onClick={() => void submitQuiz(false)}
                disabled={submitting}
                className="px-5 py-2 rounded-lg paper-btn-cobalt text-sm font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Grading...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
