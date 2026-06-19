'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getStoredUser } from '@/lib/auth';
import { setPlayMode, type PlayMode } from '@/lib/guest';

export function PlayModeSelector() {
  const router = useRouter();

  const choose = (mode: PlayMode) => {
    setPlayMode(mode);
    if (mode === 'account' && !getStoredUser()) {
      router.push('/login?next=/play&mode=account');
      return;
    }
    router.push(`/play?mode=${mode}`);
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
      <button
        type="button"
        onClick={() => choose('guest')}
        className="card group p-6 text-left transition hover:border-amber-300/40 hover:bg-amber-300/5"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
          Guest pilot
        </p>
        <h2 className="mt-2 text-2xl font-bold">Play without signing in</h2>
        <p className="mt-3 text-sm text-slate-300">
          Jump in instantly. Scores stay on this device only and will not appear
          on the global leaderboard.
        </p>
        <span className="mt-6 inline-flex text-sm font-medium text-amber-300 group-hover:underline">
          Start guest game →
        </span>
      </button>

      <button
        type="button"
        onClick={() => choose('account')}
        className="card group p-6 text-left transition hover:border-sky-300/40 hover:bg-sky-300/5"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
          Registered pilot
        </p>
        <h2 className="mt-2 text-2xl font-bold">Play with an account</h2>
        <p className="mt-3 text-sm text-slate-300">
          Save scores to DynamoDB and compete on the worldwide leaderboard.
          Requires a free account.
        </p>
        <span className="mt-6 inline-flex text-sm font-medium text-sky-300 group-hover:underline">
          Play ranked →
        </span>
      </button>

      <p className="md:col-span-2 text-center text-sm text-slate-400">
        New here?{' '}
        <Link href="/register" className="text-amber-300 hover:underline">
          Create an account
        </Link>{' '}
        or{' '}
        <Link href="/leaderboard" className="text-amber-300 hover:underline">
          view the leaderboard
        </Link>
      </p>
    </div>
  );
}
