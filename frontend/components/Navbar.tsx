'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { clearSession, getStoredUser } from '@/lib/auth';
import type { User } from '@/lib/api';

export function Navbar() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
    const onStorage = () => setUser(getStoredUser());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const logout = () => {
    clearSession();
    setUser(null);
    window.location.href = '/';
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          <span className="text-amber-300">Flappy</span> Global
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link href="/play" className="hover:text-amber-300">
            Play
          </Link>
          <Link href="/leaderboard" className="hover:text-amber-300">
            Leaderboard
          </Link>
          {user ? (
            <>
              <span className="hidden text-slate-300 sm:inline">
                @{user.username}
              </span>
              <button onClick={logout} className="btn-secondary px-3 py-1.5 text-xs">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-secondary px-3 py-1.5 text-xs">
                Log in
              </Link>
              <Link href="/register" className="btn-primary px-3 py-1.5 text-xs">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
