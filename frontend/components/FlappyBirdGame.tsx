'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchMyRank, submitScore } from '@/lib/api';
import {
  getStoredUser,
  getToken,
  updateStoredUser,
} from '@/lib/auth';
import type { User } from '@/lib/api';

declare global {
  interface Window {
    __flappyBirdInit?: (config: {
      onGameOver?: (score: number) => void;
      bestScore?: number;
    }) => void;
  }
}

export function FlappyBirdGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);

    const token = getToken();
    if (token) {
      fetchMyRank(token)
        .then((data) => setRank(data.rank))
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (!canvasRef.current) return;

      await loadStylesheet('/flappy-bird/style.css');
      await loadScript('/flappy-bird/main.js');

      if (cancelled || !window.__flappyBirdInit) return;

      const token = getToken();
      const bestScore = getStoredUser()?.bestScore || 0;

      window.__flappyBirdInit({
        bestScore,
        onGameOver: async (score) => {
          if (!token) {
            setStatus('Log in to save your score to the global leaderboard.');
            return;
          }
          try {
            const result = await submitScore(token, score);
            const currentUser = getStoredUser();
            if (currentUser) {
              const updated = {
                ...currentUser,
                bestScore: result.bestScore,
                gamesPlayed: result.gamesPlayed,
              };
              updateStoredUser(updated);
              setUser(updated);
            }
            setStatus(
              result.isBest
                ? `New personal best: ${result.bestScore}! Score submitted globally.`
                : `Score ${score} submitted. Personal best: ${result.bestScore}.`,
            );
            const rankData = await fetchMyRank(token);
            setRank(rankData.rank);
          } catch (err) {
            setStatus(
              err instanceof Error ? err.message : 'Failed to submit score.',
            );
          }
        },
      });

      if (!cancelled) setReady(true);
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
      <aside className="card space-y-4 p-5">
        <h2 className="text-xl font-semibold">Flight deck</h2>
        {user ? (
          <div className="space-y-2 text-sm text-slate-300">
            <p>
              Pilot: <span className="text-white">@{user.username}</span>
            </p>
            <p>
              Personal best:{' '}
              <span className="font-mono text-amber-300">{user.bestScore}</span>
            </p>
            <p>
              Global rank:{' '}
              <span className="font-mono text-amber-300">
                {rank ? `#${rank}` : 'Unranked'}
              </span>
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-300">
            <p>Guest mode: scores are local only.</p>
            <Link href="/register" className="btn-primary w-full">
              Create account
            </Link>
            <Link href="/login" className="btn-secondary w-full">
              Log in
            </Link>
          </div>
        )}
        <p className="text-xs text-slate-400">
          Click or press spacebar to flap. Scores sync to DynamoDB through a
          serverless API when signed in.
        </p>
        {status && (
          <p className="rounded-lg bg-white/10 px-3 py-2 text-sm text-amber-100">
            {status}
          </p>
        )}
      </aside>

      <div className="card flex flex-col items-center p-4">
        <div className="flappy-shell w-full max-w-[360px]">
          <canvas
            id="game"
            ref={canvasRef}
            width={300}
            height={500}
            className="mx-auto block rounded-xl border border-black/20 shadow-2xl"
          />
          <p
            id="description"
            className="game-description mt-3 text-center text-sm text-slate-300"
          >
            {ready ? "Press spacebar or click to begin" : 'Loading game assets…'}
          </p>
        </div>
      </div>
    </div>
  );
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

function loadStylesheet(href: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`link[href="${href}"]`)) {
      resolve();
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`Failed to load ${href}`));
    document.head.appendChild(link);
  });
}
