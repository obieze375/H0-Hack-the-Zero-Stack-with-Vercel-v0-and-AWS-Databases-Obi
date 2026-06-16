'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { loginUser } from '@/lib/api';
import { saveSession } from '@/lib/auth';

export function LoginForm() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await loginUser({ identifier, password });
      saveSession(result.token, result.user);
      window.location.href = '/play';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="text-sm text-slate-300">
        Log in with your email or username to sync scores globally.
      </p>
      <label className="block space-y-1 text-sm">
        <span>Email or username</span>
        <input
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Password</span>
        <input
          type="password"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? 'Signing in…' : 'Log in'}
      </button>
      <p className="text-center text-sm text-slate-400">
        New pilot?{' '}
        <Link href="/register" className="text-amber-300 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
