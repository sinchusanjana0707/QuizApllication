import { useEffect, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { LeaderboardEntry, Subject } from '../types';

interface LeaderboardViewProps {
  subjects: Subject[];
  currentUserId?: number;
  compact?: boolean;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function LeaderboardView({ subjects, currentUserId, compact = false }: LeaderboardViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const query = selectedSubjectId ? `?subjectId=${selectedSubjectId}` : '';
    apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/leaderboard${query}`, {}, null)
      .then((res) => {
        if (active) setEntries(res.leaderboard);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load rankings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSubjectId]);

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-6">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Leaderboard</h2>
            <p className="mt-1 text-sm text-slate-600">
              Ranked by average quiz percentage, total marks earned, and completion speed.
            </p>
          </div>
        </div>
      )}

      {/* Interactive filter controls */}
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
        {subjects.map((sub) => (
          <button
            key={sub.id}
            type="button"
            onClick={() => setSelectedSubjectId(sub.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedSubjectId === sub.id
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {sub.name}
          </button>
        ))}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-800">No ranked attempts yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Complete a quiz in this subject to appear on the leaderboard.
          </p>
        </div>
      ) : (
        <>
          {!compact && topThree.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topThree.map((entry) => {
                const isFirst = entry.rank === 1;
                return (
                  <div
                    key={entry.userId}
                    className={`rounded-2xl p-6 border ${
                      isFirst
                        ? 'bg-[#1F3FB0] text-[#F3F0EA] border-transparent'
                        : 'bg-[#F3F0EA] border-[#141414]/15 text-[#141414]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono font-semibold ${
                          isFirst ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        Rank #{entry.rank}
                      </span>
                      <Award
                        className={`w-5 h-5 ${
                          isFirst ? 'text-amber-300' : entry.rank === 2 ? 'text-slate-400' : 'text-amber-600'
                        }`}
                      />
                    </div>
                    <h3 className="mt-3 text-lg font-bold tracking-tight truncate">
                      {entry.fullName}
                    </h3>
                    <p
                      className={`text-xs mt-0.5 truncate ${
                        isFirst ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {entry.usn || 'AMC Student'} · {entry.department}
                    </p>
                    <div className="mt-5 flex items-baseline justify-between">
                      <span className="text-3xl font-bold tabular-nums font-display">
                        {entry.avgPercentage.toFixed(1)}%
                      </span>
                      <span
                        className={`text-xs tabular-nums ${
                          isFirst ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {entry.totalScore}/{entry.totalPossible} pts · {entry.attempts} attempts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 w-16">Rank</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4 hidden md:table-cell">Department</th>
                    <th className="py-3 px-4 text-right">Attempts</th>
                    <th className="py-3 px-4 text-right">Total Marks</th>
                    <th className="py-3 px-4 text-right hidden sm:table-cell">Avg Time</th>
                    <th className="py-3 px-4 text-right">Average</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {entries.map((row) => {
                    const isMe = currentUserId !== undefined && row.userId === currentUserId;
                    return (
                      <tr
                        key={row.userId}
                        className={`transition-colors ${
                          isMe ? 'bg-indigo-50/60' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-700">
                          #{row.rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {row.fullName}
                            {isMe && (
                              <span className="ml-2 text-xs font-medium text-indigo-700">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {row.usn || 'AMC Student'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 hidden md:table-cell">
                          {row.department}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.attempts}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.totalScore}/{row.totalPossible}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">
                          {formatDuration(row.avgTimeSeconds)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                          {row.avgPercentage.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
