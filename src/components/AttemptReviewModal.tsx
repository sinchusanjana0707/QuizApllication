import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, MinusCircle, X, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AttemptDetail } from '../types';

interface AttemptReviewModalProps {
  resultId: number;
  onClose: () => void;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function AttemptReviewModal({ resultId, onClose }: AttemptReviewModalProps) {
  const [detail, setDetail] = useState<AttemptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<AttemptDetail>(`/api/student/attempts/${resultId}`)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load attempt details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resultId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-lg">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500">
              {detail ? `${detail.result.subjectName} · ${detail.result.subjectCode}` : 'Attempt review'}
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-slate-900">
              {detail ? detail.result.quizTitle : 'Loading attempt...'}
            </h2>
            {detail?.result.studentName && (
              <p className="mt-1 text-xs text-slate-500">
                Student: {detail.result.studentName}
                {detail.result.studentUsn ? ` · ${detail.result.studentUsn}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label="Close review"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          ) : detail ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Final Score</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {detail.result.score}/{detail.result.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Percentage</p>
                  <p
                    className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                      detail.result.passed ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {detail.result.percentage.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Accuracy</p>
                  <p className="mt-1 text-sm font-medium text-slate-800 tabular-nums mt-2">
                    {detail.result.correctCount} correct · {detail.result.wrongCount} wrong
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Time Taken</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-mono tabular-nums text-slate-800">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatSeconds(detail.result.timeTakenSeconds)}
                    {detail.result.autoSubmitted ? ' (auto)' : ''}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {detail.items.map((item, idx) => (
                  <div
                    key={item.questionId}
                    className="border border-slate-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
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
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : item.selectedOptionId === null ? (
                          <MinusCircle className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {item.marksAwarded}/{item.marks} pts
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.options.map((opt) => {
                        const isSelected = opt.id === item.selectedOptionId;
                        const isCorrect = opt.isCorrect;
                        let classes = 'border-slate-200 bg-slate-50/50 text-slate-700';
                        if (isCorrect) {
                          classes = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                        } else if (isSelected && !isCorrect) {
                          classes = 'border-rose-300 bg-rose-50 text-rose-900';
                        }
                        return (
                          <div
                            key={opt.id}
                            className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start justify-between gap-2 ${classes}`}
                          >
                            <span>
                              <span className="font-mono font-semibold mr-2">{opt.label}.</span>
                              {opt.text}
                            </span>
                            {isCorrect && <span className="shrink-0 text-emerald-700">Correct</span>}
                            {isSelected && !isCorrect && (
                              <span className="shrink-0 text-rose-700">Your choice</span>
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
            </>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close Review
          </button>
        </div>
      </div>
    </div>
  );
}
