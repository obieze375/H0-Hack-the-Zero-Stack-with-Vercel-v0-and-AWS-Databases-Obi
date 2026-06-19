'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { resetPassword } from '@/lib/api';

export function ResetPasswordForm() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await resetPassword({ email, code, newPassword });
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Enter reset code</h1>
      <p className="text-sm text-slate-300">
        Use the 6-digit code from your email along with a new password.
      </p>
      <label className="block space-y-1 text-sm">
        <span>Email address</span>
        <input
          type="email"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>6-digit reset code</span>
        <input
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 font-mono"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          pattern="\d{6}"
          maxLength={6}
          required
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>New password</span>
        <input
          type="password"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={8}
          required
        />
      </label>
      {message && (
        <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? 'Updating password…' : 'Update password'}
      </button>
      <p className="text-center text-sm text-slate-400">
        <Link href="/forgot-password" className="text-amber-300 hover:underline">
          Request a new code
        </Link>
        {' · '}
        <Link href="/login" className="text-amber-300 hover:underline">
          Back to login
        </Link>
      </p>
    </form>
  );
}
