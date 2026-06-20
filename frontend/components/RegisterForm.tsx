'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { registerUser } from '@/lib/api';
import { saveSession } from '@/lib/auth';

export function RegisterForm() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await registerUser({ email, username, password });
      saveSession(result.token, result.user);
      window.location.href = '/play';
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Registration failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Join the global flock</h1>
      <p className="text-sm text-slate-300">
        Create an account with email, username, and password to track your rank.
      </p>
      <label className="block space-y-1 text-sm">
        <span>Email</span>
        <input
          type="email"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Username</span>
        <input
          className={`w-full rounded-xl border bg-slate-900 px-3 py-2 ${
            error?.toLowerCase().includes('username')
              ? 'border-red-400/60'
              : 'border-white/10'
          }`}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            if (error?.toLowerCase().includes('username')) {
              setError(null);
            }
          }}
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9_]{3,20}"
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
          minLength={8}
          required
        />
      </label>
      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? 'Creating account…' : 'Create account'}
      </button>
      <p className="text-center text-sm text-slate-400">
        Already flying?{' '}
        <Link href="/login" className="text-amber-300 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
