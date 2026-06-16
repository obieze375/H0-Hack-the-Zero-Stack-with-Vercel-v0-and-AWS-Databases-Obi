'use client';

import { useEffect, useState } from 'react';
import { fetchLeaderboard, type LeaderboardEntry } from '@/lib/api';

export function LeaderboardTable({
  limit = 25,
  highlightUserId,
}: {
  limit?: number;
  highlightUserId?: string;
}) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchLeaderboard(limit)
      .then((data) => {
        if (active) setEntries(data.entries);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [limit]);

  if (loading) {
    return <p className="text-slate-300">Loading global rankings…</p>;
  }

  if (error) {
    return (
      <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">
        {error}
      </p>
    );
  }

  if (!entries.length) {
    return (
      <p className="rounded-xl border border-white/10 bg-white/5 p-6 text-slate-300">
        No scores yet. Be the first pilot on the global board.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-white/5 text-slate-300">
          <tr>
            <th className="px-4 py-3 font-medium">Rank</th>
            <th className="px-4 py-3 font-medium">Pilot</th>
            <th className="px-4 py-3 font-medium">Best Score</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const highlighted = highlightUserId === entry.userId;
            return (
              <tr
                key={entry.userId}
                className={`border-t border-white/5 ${highlighted ? 'bg-amber-400/10' : ''}`}
              >
                <td className="px-4 py-3 font-semibold text-amber-300">
                  #{entry.rank}
                </td>
                <td className="px-4 py-3">{entry.username}</td>
                <td className="px-4 py-3 font-mono">{entry.bestScore}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
