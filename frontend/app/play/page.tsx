'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { FlappyBirdGame } from '@/components/FlappyBirdGame';
import { PlayModeSelector } from '@/components/PlayModeSelector';
import type { PlayMode } from '@/lib/guest';

function PlayContent() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get('mode');
  const mode: PlayMode | null =
    modeParam === 'guest' || modeParam === 'account' ? modeParam : null;

  if (!mode) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Choose how to play</h1>
          <p className="text-slate-300">
            Play as a guest (local scores only) or sign in to compete on the
            global leaderboard.
          </p>
        </div>
        <PlayModeSelector />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            {mode === 'guest' ? 'Guest play' : 'Ranked play'}
          </h1>
          <p className="text-slate-300">
            {mode === 'guest'
              ? 'No account required. Scores stay on this device.'
              : 'Signed-in pilots submit scores to the global leaderboard.'}
          </p>
        </div>
        <Link href="/play" className="btn-secondary text-sm">
          Switch mode
        </Link>
      </div>
      <FlappyBirdGame mode={mode} />
    </div>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<p className="text-slate-300">Loading play mode…</p>}>
      <PlayContent />
    </Suspense>
  );
}
