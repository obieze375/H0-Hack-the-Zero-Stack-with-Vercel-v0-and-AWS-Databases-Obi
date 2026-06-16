'use client';

import { useEffect, useState } from 'react';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { getStoredUser } from '@/lib/auth';

export default function LeaderboardPage() {
  const [userId, setUserId] = useState<string | undefined>();

  useEffect(() => {
    setUserId(getStoredUser()?.userId);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Global leaderboard</h1>
        <p className="text-slate-300">
          Rankings are stored in DynamoDB and queried through a serverless API.
        </p>
      </div>
      <LeaderboardTable limit={50} highlightUserId={userId} />
    </div>
  );
}
